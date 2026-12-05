import { createHash } from 'node:crypto';

/** SHA-256 hashes of inline <script> blocks in index.html, for the CSP. */
export function inlineScriptHashes(html: string): string[] {
	const out: string[] = [];
	for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
		const body = m[1] ?? '';
		if (body.trim()) out.push(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
	}
	return out;
}

export function securityHeaders(opts: { scriptHashes: string[]; hsts: boolean }): Record<string, string> {
	const csp = [
		"default-src 'self'",
		`script-src 'self' ${opts.scriptHashes.join(' ')}`.trim(),
		// Motion, CodeMirror and charts set inline styles.
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data: blob:",
		"font-src 'self' data:",
		"connect-src 'self'",
		// The layout engine runs in a module worker; demo mode uses a service worker.
		"worker-src 'self' blob:",
		"frame-ancestors 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"object-src 'none'",
	].join('; ');
	return {
		'content-security-policy': csp,
		'x-content-type-options': 'nosniff',
		'referrer-policy': 'strict-origin-when-cross-origin',
		'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
		'cross-origin-opener-policy': 'same-origin',
		...(opts.hsts ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
	};
}
