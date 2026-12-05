import { createApp } from './app';
import { ConfigError, readConfig } from './config';

let cfg: ReturnType<typeof readConfig>;
try {
	cfg = readConfig(process.env);
} catch (e) {
	if (e instanceof ConfigError) {
		console.error(`✖ ${e.message}`);
		process.exit(1);
	}
	throw e;
}

const app = createApp(cfg);
const server = Bun.serve({
	port: cfg.port,
	hostname: cfg.hostname,
	// Chat answers stream over SSE for a while; upstream sends keep-alive pings.
	idleTimeout: 120,
	fetch: (req, srv) => app.fetch(req, { ip: srv.requestIP(req)?.address }),
});

console.log(`Ontology Studio (${cfg.mode} mode) on http://${server.hostname}:${server.port}`);
if (cfg.mode === 'live') {
	console.log(`→ proxying /api, /.well-known, /oauth and /_next to ${cfg.upstreamUrl}`);
	console.log(
		'  Make sure the upstream APP_URL is set to the address people use to open Studio, so sign-in cookies and SSO callbacks match.',
	);
	fetch(new URL('/api/health', cfg.upstreamUrl!))
		.then((r) => !r.ok && console.warn(`⚠ Upstream answered ${r.status} on /api/health.`))
		.catch(() =>
			console.warn(`⚠ Could not reach ${cfg.upstreamUrl}. Studio will keep retrying on each request.`),
		);
}

for (const sig of ['SIGINT', 'SIGTERM'] as const)
	process.on(sig, () => {
		server.stop();
		process.exit(0);
	});
