import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
	test: {
		environment: 'happy-dom',
		environmentOptions: { happyDOM: { url: 'http://localhost' } },
		include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
		setupFiles: ['./src/test/setup.ts'],
	},
});
