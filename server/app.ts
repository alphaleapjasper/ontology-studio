import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { publicConfig, type ServerConfig } from './config';
import { createProxy, type Fetcher, isProxied } from './proxy';
import { inlineScriptHashes, securityHeaders } from './security';

const MIME: Record<string, string> = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.map': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.webp': 'image/webp',
	'.ico': 'image/x-icon',
	'.woff2': 'font/woff2',
	'.woff': 'font/woff',
	'.txt': 'text/plain; charset=utf-8',
	'.webmanifest': 'application/manifest+json',
};

export interface AppOptions {
	/** Override how the proxy reaches the upstream (used by tests). */
	fetcher?: Fetcher;
}

export function createApp(cfg: ServerConfig, opts: AppOptions = {}) {
	const app = new Hono();
	const root = resolve(cfg.staticDir);
	let indexHtml: Promise<string | null> | null = null;
	const loadIndex = () => (indexHtml ??= readFile(join(root, 'index.html'), 'utf8').catch(() => null));
	let headers: Promise<Record<string, string>> | null = null;
	const security = () =>
		(headers ??= loadIndex().then((html) =>
			securityHeaders({ scriptHashes: html ? inlineScriptHashes(html) : [], hsts: cfg.hsts }),
		));

	app.get('/healthz', (c) => c.json({ ok: true, mode: cfg.mode }));

	app.get('/config.js', (c) => {
		c.header('content-type', 'text/javascript; charset=utf-8');
		c.header('cache-control', 'no-store');
		return c.body(`window.__STUDIO_CONFIG__=${JSON.stringify(publicConfig(cfg))};`);
	});

	if (cfg.mode === 'live' && cfg.upstreamUrl) {
		const proxy = createProxy(cfg.upstreamUrl, opts.fetcher);
		app.all('*', async (c, next) => (isProxied(c.req.path) ? proxy(c) : next()));
	} else {
		// Demo mode: the API lives in the browser's service worker. Anything reaching here is a miss.
		app.all('/api/*', (c) =>
			c.json({ error: 'Studio is running in demo mode; there is no API server.' }, 404),
		);
	}

	app.use('*', compress());
	app.use('*', async (c, next) => {
		await next();
		for (const [k, v] of Object.entries(await security())) c.res.headers.set(k, v);
	});

	app.on(['GET', 'HEAD'], '*', async (c) => {
		const path = decodeURIComponent(c.req.path);
		const file = normalize(join(root, path));
		if (file !== root && !file.startsWith(root + sep)) return c.notFound();
		const ext = extname(file);
		if (ext && ext !== '.html') {
			try {
				const s = await stat(file);
				if (s.isFile()) {
					const immutable = path.startsWith('/assets/');
					return new Response(c.req.method === 'HEAD' ? null : await readFile(file), {
						headers: {
							'content-type': MIME[ext] ?? 'application/octet-stream',
							'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
						},
					});
				}
			} catch {
				// fall through
			}
			return c.text('Not found', 404);
		}
		// SPA fallback: every app route renders index.html; the router takes it from there.
		const html = await loadIndex();
		if (!html) return c.text('Studio has not been built. Run `bun run build` first.', 503);
		c.header('cache-control', 'no-cache');
		return c.html(html);
	});

	return app;
}
