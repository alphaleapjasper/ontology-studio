const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const units: [Intl.RelativeTimeFormatUnit, number][] = [
	['year', 31_536_000],
	['month', 2_592_000],
	['week', 604_800],
	['day', 86_400],
	['hour', 3_600],
	['minute', 60],
];

export function timeAgo(input?: string | number | Date | null): string {
	if (!input) return '—';
	const date = new Date(input);
	if (Number.isNaN(date.getTime())) return '—';
	const diff = (date.getTime() - Date.now()) / 1000;
	for (const [unit, secs] of units) {
		if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
	}
	return 'just now';
}

export function formatDate(input?: string | null, withTime = false): string {
	if (!input) return '—';
	const d = new Date(input);
	if (Number.isNaN(d.getTime())) return '—';
	return d.toLocaleString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
	});
}

const nf = new Intl.NumberFormat('en');
export const formatNumber = (n?: number | null) => (n == null ? '—' : nf.format(n));
export const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

export function pluralize(n: number, word: string, plural = `${word}s`) {
	return `${formatNumber(n)} ${n === 1 ? word : plural}`;
}

export function initials(name?: string | null) {
	if (!name) return '?';
	return name
		.split(/[\s@._-]+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((p) => p[0]!.toUpperCase())
		.join('');
}

export function downloadBlob(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toCsv(rows: Record<string, unknown>[]): string {
	if (rows.length === 0) return '';
	const cols = Object.keys(rows[0]!);
	const esc = (v: unknown) => {
		const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
		return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
	};
	return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}
