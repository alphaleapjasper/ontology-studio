const WORDS =
	`customer customers purchase order orders number id name bill to category categories buying group groups primary contact person
people delivery method methods city cities credit limit account opened date standard discount percentage is on hold payment days phone
website url salesperson expected under supply backordered picking completed when comments line lines stock item items description package
packages type types quantity unit price tax rate picked invoice invoices note total dry chiller confirmed time returned data profit amount
extended special deal deals start end transaction transactions outstanding balance finalized excluding supplier suppliers reference bank
outers outer received last receipt color colors brand size lead per barcode recommended retail typical weight marketing holding holdings
hand bin location stocktake cost reorder level target occurred vehicle registration sensor recorded temperature temperatures compressed
cold room country countries formal iso alpha3 code continent region subregion latest population state province provinces territory full
preferred employee email address logon system parameter parameters line1 postal application settings ordered sales v needs`
		.split(/\s+/)
		.filter(Boolean)
		.sort((a, b) => b.length - a.length);

const KNOWN = new Set(WORDS);

/**
 * Split lowercase concatenations ("customerpurchaseordernumber") into words.
 * Only splits when the whole string is made of known words (fewest words wins),
 * so unknown words like "objective" stay intact instead of becoming "Objecti Ve".
 */
export function segment(raw: string): string[] {
	if (raw.includes('_')) return raw.split('_').filter(Boolean);
	const n = raw.length;
	const best: (string[] | null)[] = Array(n + 1).fill(null);
	best[0] = [];
	for (let i = 0; i < n; i++) {
		const prev = best[i];
		if (!prev) continue;
		for (let j = i + 1; j <= n; j++) {
			const w = raw.slice(i, j);
			// Single letters only count as a word at the very start (e.g. "v" for views).
			if (!KNOWN.has(w) || (w.length === 1 && i > 0)) continue;
			const cand = [...prev, w];
			if (!best[j] || cand.length < best[j]!.length) best[j] = cand;
		}
	}
	return best[n] ?? [raw];
}

const SPECIAL: Record<string, string> = {
	id: 'ID',
	url: 'URL',
	iso: 'ISO',
	usd: 'USD',
	alpha3: 'Alpha-3',
	v: 'View',
};

export function humanize(raw: string): string {
	return segment(raw)
		.map((w) => SPECIAL[w] ?? w[0]!.toUpperCase() + w.slice(1))
		.join(' ');
}

export const lower = (s: string) => s.toLowerCase();
