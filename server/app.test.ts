// @vitest-environment node
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { ConfigError, readConfig } from './config';
import { inlineScriptHashes } from './security';

const INDEX =
	'<!doctype html><html><head><script>window.x=1</script><script src="/config.js"></script></head><body><div id="root"></div></body></html>';

/** A stub of the upstream Auto Ontology gateway. */
function upstream() {
	const seen: Request[] = [];
	const app = new Hono();
	app.use('*', async (c, next) => {
		seen.push(c.req.raw.clone());
		await next();
	});
	app.post('/api/auth/sign-in/email', (c) => {
		c.header('set-cookie', 'session=abc; Path=/; HttpOnly', { append: true });
		c.header('set-cookie', 'csrf=xyz; Path=/', { append: true });
		return c.json({ user: { id: 'u1' } });
	});
	app.get('/api/terms', (c) =>
		c.json({
			cookie: c.req.header('cookie') ?? null,
			key: c.req.header('x-api-key') ?? null,
			proto: c.req.header('x-forwarded-proto'),
			host: c.req.header('x-forwarded-host'),
			q: c.req.query('limit'),
		}),
	);
	app.post('/api/model/import', async (c) => {
		const form = await c.req.formData();
		const file = form.get('file') as File;
		return c.json({ name: file.name, text: await file.text(), replace: c.req.query('replace') });
	});
	app.post('/api/chat/completions', (c) =>
		streamSSE(c, async (s) => {
			await s.writeSSE({ data: JSON.stringify({ type: 'step', phase: 'start', node: 'retrieve' }) });
			await s.writeSSE({ data: '[DONE]' });
		}),
	);
	app.get('/api/auth/sso/callback/okta', (c) => c.redirect('/glossary', 302));
	return { app, seen };
}

let dir: string;
beforeAll(async () => {
	dir = await mkdtemp(join(tmpdir(), 'studio-'));
	await writeFile(join(dir, 'index.html'), INDEX);
	await mkdir(join(dir, 'assets'));
	await writeFile(join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
	await writeFile(join(dir, 'favicon.svg'), '<svg/>');
});

const live = (fetcher?: (r: Request) => Promise<Response>) => {
	const up = upstream();
	const cfg = { ...readConfig({ UPSTREAM_URL: 'http://upstream.test:3000' }), staticDir: dir };
	return { app: createApp(cfg, { fetcher: fetcher ?? ((r) => up.app.fetch(r)) }), up };
};

describe('config', () => {
	it('defaults to demo mode without an upstream', () => {
		expect(readConfig({}).mode).toBe('demo');
	});
	it('switches to live mode when UPSTREAM_URL is set', () => {
		const c = readConfig({ UPSTREAM_URL: 'http://web:3000' });
		expect(c.mode).toBe('live');
		expect(c.upstreamUrl?.host).toBe('web:3000');
	});
	it('explains missing or invalid settings', () => {
		expect(() => readConfig({ STUDIO_MODE: 'live' })).toThrow(ConfigError);
		expect(() => readConfig({ UPSTREAM_URL: 'not a url' })).toThrow(/not a valid URL/);
		expect(() => readConfig({ PORT: 'abc' })).toThrow(/PORT/);
	});
});

describe('static and runtime config', () => {
	it('serves runtime config without secrets', async () => {
		const { app } = live();
		const res = await app.request('/config.js');
		const body = await res.text();
		expect(body).toContain('"mode":"live"');
		expect(body).not.toContain('upstream.test');
		expect(res.headers.get('cache-control')).toBe('no-store');
	});
	it('falls back to index.html for app routes, with a CSP that allows its inline script', async () => {
		const { app } = live();
		const res = await app.request('/glossary/some-term');
		expect(res.status).toBe(200);
		expect(await res.text()).toContain('<div id="root">');
		const csp = res.headers.get('content-security-policy') ?? '';
		expect(csp).toContain(inlineScriptHashes(INDEX)[0]);
		expect(csp).toContain("frame-ancestors 'none'");
		expect(res.headers.get('x-content-type-options')).toBe('nosniff');
	});
	it('caches hashed assets forever and refuses path traversal', async () => {
		const { app } = live();
		const asset = await app.request('/assets/app-abc123.js');
		expect(asset.headers.get('cache-control')).toContain('immutable');
		expect(asset.headers.get('content-type')).toContain('javascript');
		expect((await app.request('/assets/missing.js')).status).toBe(404);
		expect((await app.request('/..%2f..%2fetc%2fpasswd.txt')).status).toBe(404);
	});
	it('reports health', async () => {
		const { app } = live();
		expect(await (await app.request('/healthz')).json()).toEqual({ ok: true, mode: 'live' });
	});
});

describe('proxy', () => {
	it('keeps every Set-Cookie header separate', async () => {
		const { app } = live();
		const res = await app.request('/api/auth/sign-in/email', {
			method: 'POST',
			body: '{}',
			headers: { 'content-type': 'application/json' },
		});
		expect(res.headers.getSetCookie()).toEqual(['session=abc; Path=/; HttpOnly', 'csrf=xyz; Path=/']);
	});
	it('forwards cookies, API keys, query strings and X-Forwarded headers', async () => {
		const { app } = live();
		const res = await app.request('http://studio.example.com/api/terms?limit=5', {
			headers: { cookie: 'session=abc', 'x-api-key': 'k1', connection: 'keep-alive' },
		});
		expect(await res.json()).toEqual({
			cookie: 'session=abc',
			key: 'k1',
			proto: 'http',
			host: 'studio.example.com',
			q: '5',
		});
	});
	it('streams multipart uploads through unchanged', async () => {
		const { app } = live();
		const form = new FormData();
		form.append('file', new Blob(['semantic_layer: {}'], { type: 'application/x-yaml' }), 'model.yaml');
		const res = await app.request('/api/model/import?replace=true', { method: 'POST', body: form });
		expect(await res.json()).toEqual({ name: 'model.yaml', text: 'semantic_layer: {}', replace: 'true' });
	});
	it('streams SSE without buffering hints', async () => {
		const { app } = live();
		const res = await app.request('/api/chat/completions', { method: 'POST', body: '{}' });
		expect(res.headers.get('content-type')).toContain('text/event-stream');
		expect(res.headers.get('x-accel-buffering')).toBe('no');
		expect(res.headers.get('content-encoding')).toBeNull();
		const text = await res.text();
		expect(text).toContain('"node":"retrieve"');
		expect(text).toContain('[DONE]');
	});
	it('returns redirects to the browser instead of following them', async () => {
		const { app } = live();
		const res = await app.request('/api/auth/sso/callback/okta');
		expect(res.status).toBe(302);
		expect(res.headers.get('location')).toBe('/glossary');
	});
	it('answers 502 with a clear message when the upstream is down', async () => {
		const { app } = live(() => Promise.reject(new Error('ECONNREFUSED')));
		const res = await app.request('/api/terms');
		expect(res.status).toBe(502);
		expect((await res.json()).error).toMatch(/unreachable/);
	});
});

describe('demo mode', () => {
	it('does not proxy the API', async () => {
		const app = createApp({ ...readConfig({}), staticDir: dir });
		const res = await app.request('/api/terms');
		expect(res.status).toBe(404);
		expect((await res.json()).error).toMatch(/demo mode/);
	});
});
