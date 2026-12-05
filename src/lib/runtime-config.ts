export type StudioMode = 'demo' | 'live';

export interface StudioConfig {
	/** `demo` runs the in-browser mock API; `live` talks to an Auto Ontology gateway. */
	mode: StudioMode;
	/** Optional label shown in the UI for the connected deployment (e.g. "Production"). */
	environmentLabel?: string;
	/** Optional URL of the MCP server shown on the Overview "Connect agents" step. */
	mcpUrl?: string;
}

declare global {
	interface Window {
		__STUDIO_CONFIG__?: Partial<StudioConfig>;
	}
}

export const config: StudioConfig = {
	mode: 'demo',
	...(typeof window !== 'undefined' ? window.__STUDIO_CONFIG__ : {}),
};

export const isDemo = config.mode === 'demo';
