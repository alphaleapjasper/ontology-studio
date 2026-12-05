import { expect, type Page } from '@playwright/test';

/**
 * Open a page as the demo admin. The demo backend may already have a session;
 * if Studio redirects to /login, sign in with the pre-filled demo account.
 */
export async function signIn(page: Page, path = '/') {
	await page.goto(path);
	const main = page.locator('#main');
	const login = page.getByRole('button', { name: /^sign in/i });
	await expect(main.or(login).first()).toBeVisible();
	if (await login.isVisible()) {
		await login.click();
		await page.waitForURL((u) => !u.pathname.startsWith('/login'));
		if (new URL(page.url()).pathname !== path.split('?')[0]) await page.goto(path);
	}
	await expect(main).toBeVisible();
}
