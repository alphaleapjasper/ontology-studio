import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('signs in to the overview with a getting-started checklist', async ({ page }) => {
	await signIn(page);
	await expect(page.getByText('Get your ontology production-ready')).toBeVisible();
	await expect(page.getByRole('navigation').getByRole('link', { name: 'Graph' })).toBeVisible();
});

test('command palette searches the model and navigates', async ({ page }) => {
	await signIn(page);
	await page.keyboard.press('ControlOrMeta+k');
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('combobox').fill('customer');
	await dialog
		.getByRole('option', { name: /^Customer .*Term/ })
		.first()
		.click();
	await expect(page).toHaveURL(/\/glossary\//);
	await expect(page.getByRole('heading', { level: 1, name: /^Customer\b(?! \w)/ })).toBeVisible();
});

test('toggles the theme', async ({ page }) => {
	await signIn(page);
	const html = page.locator('html');
	const wasDark = await html.evaluate((el) => el.classList.contains('dark'));
	await page.getByRole('button', { name: 'Toggle theme' }).click();
	await expect(html).toHaveClass(wasDark ? /^(?!.*\bdark\b)/ : /\bdark\b/);
});

test('unknown routes show a friendly not-found page', async ({ page }) => {
	await signIn(page);
	await page.goto('/definitely-not-here');
	await expect(page.getByText(/not found|doesn.t exist/i).first()).toBeVisible();
});
