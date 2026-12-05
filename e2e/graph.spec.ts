import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

test('graph renders, switches layout and focuses a node', async ({ page }) => {
	await signIn(page, '/graph');
	const nodes = page.locator('.react-flow__node-term');
	await expect(nodes.first()).toBeVisible();
	expect(await nodes.count()).toBeGreaterThan(10);

	await page.getByRole('button', { name: /Organic/ }).click();
	await page.getByRole('menuitem', { name: /Layered/ }).click();
	await expect(page.getByRole('button', { name: /Layered/ })).toBeVisible();

	await nodes.first().click({ button: 'right' });
	await page.getByRole('menuitem', { name: /Focus here/ }).click();
	await expect(page).toHaveURL(/focus=/);
	await expect(page.getByRole('radiogroup', { name: 'Hops' })).toBeVisible();
});

test('change set: add a term, publish it, then restore the snapshot', async ({ page }) => {
	await signIn(page, '/graph?layer=hybrid');
	await expect(page.locator('.react-flow__node').first()).toBeVisible();
	await page.getByRole('button', { name: /^Edit$/ }).click();
	await page.getByRole('button', { name: /^Term$/ }).click();
	const add = page.getByRole('dialog');
	await add.getByPlaceholder('e.g. Customer Order').fill('Loyalty Member');
	await add.getByPlaceholder('Search tables…').fill('people');
	await page.keyboard.press('Enter');
	await add.getByRole('button', { name: 'Stage term' }).click();
	await expect(page.locator('.react-flow__node', { hasText: 'Loyalty Member' })).toBeVisible();

	await page.getByRole('button', { name: /Changes/ }).click();
	await page.getByRole('button', { name: /Review & publish/ }).click();
	const publish = page.getByRole('dialog', { name: 'Publish changes' });
	await expect(publish.getByText('Loyalty Member')).toBeVisible();
	await publish.getByRole('button', { name: 'Publish', exact: true }).click();
	await expect(page.getByText(/Published 1 change/)).toBeVisible();

	await page.goto('/glossary');
	await expect(page.getByText('Loyalty Member').first()).toBeVisible();

	await page.goto('/graph');
	await page.getByRole('button', { name: /^Edit$/ }).click();
	await page.getByRole('button', { name: /Changes/ }).click();
	await page.getByRole('tab', { name: 'Snapshots' }).click();
	await page.getByRole('button', { name: 'Restore' }).first().click();
	await page
		.getByRole('dialog', { name: 'Restore this snapshot?' })
		.getByRole('button', { name: 'Restore' })
		.click();
	await expect(page.getByText('Model restored from snapshot')).toBeVisible();
	await page.goto('/glossary');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await expect(page.getByText('Loyalty Member')).toHaveCount(0);
});
