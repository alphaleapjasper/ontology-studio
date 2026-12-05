import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	timeout: 45_000,
	expect: { timeout: 10_000 },
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'off',
		reducedMotion: 'reduce',
	},
	projects: [
		{
			name: 'chromium',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1440, height: 900 },
				// Set PW_CHROMIUM_PATH to use a pre-installed Chromium instead of `playwright install`.
				launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
			},
		},
	],
	webServer: {
		// The production build, served by the real gateway, in demo mode.
		command: `bun run build && PORT=${PORT} STUDIO_MODE=demo bun server/index.ts`,
		url: `http://localhost:${PORT}/healthz`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
	},
});
