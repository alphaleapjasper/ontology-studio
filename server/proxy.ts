import type { Context } from 'hono';

/** Paths served by the upstream Auto Ontology web app. Everything else is the SPA. */
export const PROXIED_PREFIXES = ['/api/', '/.well-known/', '/oauth/', '/_next/'] as const;
export const isProxied = (path: string) =>
	PROXIED_PREFIXES.some((p) => path.startsWith(p) || path === p.slice(0, -1));

// RFC 9110 §7.6.1 hop-by-hop headers, plus ones the runtime must set itself.
const HOP_BY_HOP = new Set([
	'connection',
	'keep-alive',
	'proxy-authenticate',
	'proxy-authorization',
	'te',
	'trailer',
	'transfer-encoding',
	'upgrade',
	'host',
	'content-length',
]);

export type Fetcher = (req: Request) => Response | Promise<Response>;

/**
 * Reverse-proxy the request to the upstream gateway.
 *
 * - Cookies, `x-api-key` and the Origin header pass through unchanged, so Better Auth sessions work.
 * - Request and response bodies are streamed: multipart uploads and SSE chat responses are never buffered.
 * - Redirects are returned to the browser, not followed (SSO and OAuth flows depend on that).
 */
export function createProxy(upstream: URL, fetcher: Fetcher = (r) => fetch(r)) {
	return async (c: Context) => {
		const incoming = c.req.raw;
		const src = new URL(incoming.url);
		const target = new URL(src.pathname + src.search, upstream);

		const headers = new Headers();
		incoming.headers.forEach((v, k) => {
			if (!HOP_BY_HOP.has(k.toLowerCase())) headers.set(k, v);
		});
		const fwdFor = incoming.headers.get('x-forwarded-for');
		const clientIp =
			c.env && typeof (c.env as { ip?: string }).ip === 'string' ? (c.env as { ip: string }).ip : undefined;
		if (clientIp) headers.set('x-forwarded-for', fwdFor ? `${fwdFor}, ${clientIp}` : clientIp);
		headers.set('x-forwarded-host', incoming.headers.get('x-forwarded-host') ?? src.host);
		headers.set(
			'x-forwarded-proto',
			incoming.headers.get('x-forwarded-proto') ?? src.protocol.replace(':', ''),
		);

		const hasBody = !['GET', 'HEAD'].includes(incoming.method);
		let res: Response;
		try {
			res = await fetcher(
				new Request(target, {
					method: incoming.method,
					headers,
					body: hasBody ? incoming.body : undefined,
					redirect: 'manual',
					signal: incoming.signal,
					// Required by fetch to stream a request body.
					...(hasBody ? { duplex: 'half' } : {}),
				} as RequestInit),
			);
		} catch (e) {
			if (incoming.signal.aborted) return new Response(null, { status: 499 });
			return c.json(
				{ error: 'The Auto Ontology service is unreachable.', detail: (e as Error).message },
				502,
			);
		}

		const out = new Headers();
		res.headers.forEach((v, k) => {
			const key = k.toLowerCase();
			if (!HOP_BY_HOP.has(key) && key !== 'set-cookie' && key !== 'content-encoding') out.set(k, v);
		});
		// Multiple Set-Cookie headers must stay separate.
		for (const cookie of res.headers.getSetCookie?.() ?? []) out.append('set-cookie', cookie);
		const encoding = res.headers.get('content-encoding');
		if (encoding && encoding !== 'identity') {
			// fetch() already decoded the body; drop the stale length/encoding pair.
			out.delete('content-length');
		}
		if (res.headers.get('content-type')?.includes('text/event-stream')) {
			out.set('cache-control', 'no-cache, no-transform');
			out.set('x-accel-buffering', 'no');
		}
		return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out });
	};
}
