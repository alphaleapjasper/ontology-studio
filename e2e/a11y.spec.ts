import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers';

const ROUTES = [
	'/',
	'/graph',
	'/glossary',
	'/review',
	'/catalog',
	'/search?q=customer',
	'/ask',
	'/governance/tags',
	'/governance/zones',
	'/admin/generation',
	'/admin/connections',
	'/admin/users',
	'/account/preferences',
];

for (const theme of ['light', 'dark'] as const) {
	test.describe(`${theme} theme`, () => {
		test.use({ colorScheme: theme });
		for (const route of ROUTES)
			test(`no serious accessibility violations on ${route}`, async ({ page }) => {
				await signIn(page, route);
				await page.waitForLoadState('networkidle');
				const results = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
					// The graph canvas is an interactive diagram; React Flow manages its own ARIA.
					.exclude('.react-flow__renderer')
					.analyze();
				const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
				expect(
					serious.map(
						(v) =>
							`${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes
								.slice(0, 3)
								.map((n) => n.target.join(' '))
								.join(' | ')}`,
					),
				).toEqual([]);
			});
	});
}
