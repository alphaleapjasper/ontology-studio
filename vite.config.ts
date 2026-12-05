import { fileURLToPath } from 'node:url';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const upstream = env.UPSTREAM_URL;
	const studioMode = env.STUDIO_MODE ?? (upstream ? 'live' : 'demo');

	return {
		plugins: [
			tanstackRouter({ target: 'react', autoCodeSplitting: true, quoteStyle: 'single' }),
			react(),
			babel({ presets: [reactCompilerPreset()] }),
			tailwindcss(),
			{
				// Dev-only twin of the gateway's /config.js so `bun dev` behaves like production.
				name: 'studio-runtime-config',
				configureServer(server) {
					server.middlewares.use('/config.js', (_req, res) => {
						res.setHeader('content-type', 'application/javascript');
						res.end(
							`window.__STUDIO_CONFIG__=${JSON.stringify({ mode: studioMode, helpUrl: env.STUDIO_HELP_URL || undefined })};`,
						);
					});
				},
			},
		],
		resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
		server: {
			port: 5173,
			proxy: upstream
				? Object.fromEntries(
						['/api', '/.well-known', '/oauth', '/_next'].map((p) => [
							p,
							{ target: upstream, changeOrigin: false, ws: false },
						]),
					)
				: undefined,
		},
		worker: { format: 'es' },
		build: {
			target: 'es2022',
			sourcemap: true,
			chunkSizeWarningLimit: 900,
			rolldownOptions: {
				output: {
					// Stable vendor chunks cache across releases; app code changes don't bust them.
					advancedChunks: {
						groups: [
							{ name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
							{ name: 'tanstack', test: /node_modules[\\/]@tanstack[\\/]/ },
							{
								name: 'motion',
								test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/,
							},
							{
								name: 'ui',
								test: /node_modules[\\/](@radix-ui|radix-ui|@floating-ui|cmdk|sonner|lucide-react)[\\/]/,
							},
						],
					},
				},
			},
		},
	};
});
