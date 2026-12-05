import { describe, expect, it } from 'vitest';
import { humanize } from './humanize';

describe('humanize', () => {
	it('splits known concatenations', () => {
		expect(humanize('customerpurchaseordernumber')).toBe('Customer Purchase Order Number');
		expect(humanize('stockitemid')).toBe('Stock Item ID');
	});
	it('keeps unknown words whole', () => {
		expect(humanize('objective')).toBe('Objective');
	});
	it('uses underscores when present', () => {
		expect(humanize('campaign_name')).toBe('Campaign Name');
	});
});
