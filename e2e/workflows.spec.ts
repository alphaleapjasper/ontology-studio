import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('review inbox: keyboard triage certifies a term', async ({ page }) => {
	await signIn(page, '/review');
	const list = page.getByRole('listbox', { name: 'Terms to review' });
	await expect(list.getByRole('option').first()).toBeVisible();
	await page.keyboard.press('j');
	const second = list.getByRole('option').nth(1);
	await expect(second).toHaveAttribute('aria-selected', 'true');
	const name = (await second.locator('span span').first().textContent())?.trim() ?? '';
	// Wait for the detail card to load the selected term before certifying it.
	await expect.poll(() => page.getByText(name, { exact: true }).count()).toBeGreaterThan(1);
	await page.keyboard.press('a');
	await expect(
		page
			.locator('[data-sonner-toast]')
			.filter({ hasText: /certified/i })
			.first(),
	).toBeVisible();
	// Certifying moves on to the next term.
	await expect(list.getByRole('option', { selected: true })).not.toContainText(name);
});

test('ask: streams a scripted answer with a chart and SQL', async ({ page }) => {
	await signIn(page, '/ask');
	await page.getByRole('button', { name: /Which products bring in the most revenue/ }).click();
	await expect(page.getByText('Finding the right concepts')).toBeVisible();
	await expect(page.getByText(/Air cushion machine \(Blue\)/).first()).toBeVisible({ timeout: 20_000 });
	await expect(page.getByText('Top products by revenue')).toBeVisible();
	await page.getByRole('button', { name: 'SQL' }).click();
	// The SQL viewer (CodeMirror) is loaded on demand, which can be slow on a cold CI runner.
	await expect(page.locator('.cm-content').last()).toContainText('SUM(il.extendedprice)', {
		timeout: 30_000,
	});
	await expect(
		page.getByRole('navigation', { name: 'Conversations' }).getByText(/Which products bring/),
	).toBeVisible();
});

test('search: saves a search as a tagging rule', async ({ page }) => {
	await signIn(page, '/search?q=phone');
	await expect(page.getByRole('tab', { name: /All/ })).toBeVisible();
	await page.getByRole('button', { name: /Save as rule/ }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'PII' }).click();
	await dialog.getByRole('button', { name: 'Create rule' }).click();
	await expect(page.getByText('Rule created')).toBeVisible();
	await page.getByRole('link', { name: 'Rules' }).click();
	await expect(page.getByText('Tag “phone”')).toBeVisible();
});
