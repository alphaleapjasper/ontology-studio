export type StudioMode = 'demo' | 'live';

export interface ServerConfig {
	port: number;
	hostname: string;
	mode: StudioMode;
	/** Base URL of the upstream Auto Ontology web app (its Next.js gateway). Required in live mode. */
	upstreamUrl: URL | null;
	/** Directory with the built SPA (vite build output). */
	staticDir: string;
	environmentLabel?: string;
	mcpUrl?: string;
	/** Where the in-app "Beginner's guide" links point. Defaults to the project wiki. */
	helpUrl?: string;
	/** Send Strict-Transport-Security (only when Studio is served over HTTPS). */
	hsts: boolean;
}

export class ConfigError extends Error {}

/** Read configuration from environment variables. Throws ConfigError with an actionable message. */
export function readConfig(env: Record<string, string | undefined>): ServerConfig {
	const upstreamRaw = env.UPSTREAM_URL?.trim();
	const mode = (env.STUDIO_MODE?.trim() || (upstreamRaw ? 'live' : 'demo')) as StudioMode;
	if (mode !== 'demo' && mode !== 'live')
		throw new ConfigError(`STUDIO_MODE must be "demo" or "live", got "${env.STUDIO_MODE}".`);
	let upstreamUrl: URL | null = null;
	if (mode === 'live') {
		if (!upstreamRaw)
			throw new ConfigError(
				'Live mode needs UPSTREAM_URL, the address of your Auto Ontology web app (for example http://auto-ontology-web:3000).',
			);
		try {
			upstreamUrl = new URL(upstreamRaw);
		} catch {
			throw new ConfigError(`UPSTREAM_URL is not a valid URL: "${upstreamRaw}".`);
		}
		if (!/^https?:$/.test(upstreamUrl.protocol))
			throw new ConfigError('UPSTREAM_URL must use http or https.');
	}
	const port = Number(env.PORT ?? 8080);
	if (!Number.isInteger(port) || port <= 0 || port > 65535)
		throw new ConfigError(`PORT must be a valid port number, got "${env.PORT}".`);
	return {
		port,
		hostname: env.HOST ?? '0.0.0.0',
		mode,
		upstreamUrl,
		staticDir: env.STATIC_DIR ?? 'dist',
		environmentLabel: env.STUDIO_ENVIRONMENT_LABEL || undefined,
		mcpUrl: env.STUDIO_MCP_URL || undefined,
		helpUrl: env.STUDIO_HELP_URL || undefined,
		hsts: env.STUDIO_HSTS === 'true',
	};
}

/** The subset of configuration the browser receives through /config.js. Never put secrets here. */
export function publicConfig(c: ServerConfig) {
	return { mode: c.mode, environmentLabel: c.environmentLabel, mcpUrl: c.mcpUrl, helpUrl: c.helpUrl };
}
