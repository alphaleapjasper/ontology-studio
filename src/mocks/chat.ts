import { commit, db } from './db';
import { randomId } from './ids';
import { globalSearch } from './search';

type Event = Record<string, unknown>;
interface Script {
	match: RegExp;
	terms: string[];
	joins?: string;
	sql: string;
	rows: Record<string, unknown>[];
	answer: string;
	chart?: Record<string, unknown>;
}

const SCRIPTS: Script[] = [
	{
		match: /sushi|pennsylvania/i,
		terms: ['Invoice Line (revenue)', 'Stock Item', 'State Province', 'Invoice'],
		joins: 'invoice line → invoice → customer → city → state province',
		sql: "SELECT SUM(il.extendedprice) AS revenue, COUNT(*) AS invoice_lines\nFROM sales.invoicelines il\nJOIN sales.invoices i ON il.invoiceid = i.invoiceid\nJOIN warehouse.stockitems si ON il.stockitemid = si.stockitemid\nJOIN sales.customers c ON i.customerid = c.customerid\nJOIN application.cities ct ON c.deliverycityid = ct.cityid\nJOIN application.stateprovinces sp ON ct.stateprovinceid = sp.stateprovinceid\nWHERE si.stockitemname = 'USB food flash drive - sushi roll'\n  AND sp.stateprovincename = 'Pennsylvania'\n  AND i.invoicedate >= '2015-06-01' AND i.invoicedate < '2015-07-01'",
		rows: [{ revenue: 588.8, invoice_lines: 3 }],
		answer:
			'Revenue for **USB food flash drive - sushi roll** in **Pennsylvania** in June 2015 was **$588.80**, from 3 invoice lines.',
		chart: {
			title: 'June 2015 · Pennsylvania',
			kpis: [
				{ label: 'Revenue', value: '$588.80', sub: 'USB food flash drive - sushi roll', tone: 'accent' },
				{ label: 'Invoice lines', value: '3' },
			],
		},
	},
	{
		match: /(product|item|sku).*(revenue|sales|sell)|(revenue|sales).*(product|item)|top.*product/i,
		terms: ['Invoice Line (revenue)', 'Stock Item'],
		joins: 'invoice line → stock item',
		sql: 'SELECT si.stockitemname, SUM(il.extendedprice) AS revenue, COUNT(DISTINCT i.customerid) AS customers\nFROM sales.invoicelines il\nJOIN sales.invoices i ON il.invoiceid = i.invoiceid\nJOIN warehouse.stockitems si ON il.stockitemid = si.stockitemid\nWHERE NOT i.iscreditnote\nGROUP BY si.stockitemname\nORDER BY revenue DESC\nLIMIT 6',
		rows: [
			{ stockitemname: 'Air cushion machine (Blue)', revenue: 5525010.0, customers: 663 },
			{ stockitemname: '20 mm Double sided bubble wrap 50m', revenue: 3881925.0, customers: 657 },
			{ stockitemname: 'Ride on toy sedan car (Black) 1/12 scale', revenue: 3510450.0, customers: 640 },
			{ stockitemname: 'Ride on toy sedan car (Red) 1/12 scale', revenue: 3449640.0, customers: 642 },
			{ stockitemname: 'Furry animal socks (Pink) M', revenue: 1971320.5, customers: 659 },
			{ stockitemname: 'USB food flash drive - sushi roll', revenue: 1462440.0, customers: 655 },
		],
		answer:
			'The **Air cushion machine (Blue)** drives the most revenue ($5.53M across 663 customers), followed by **20 mm double-sided bubble wrap** ($3.88M) and the two **ride-on toy sedan cars** (~$3.5M each). Revenue excludes credit notes, per the certified `revenue` metric.',
		chart: {
			type: 'hbar',
			title: 'Top products by revenue',
			subtitle: 'Invoiced, excluding credit notes',
			x: { key: 'stockitemname' },
			y: { label: 'Revenue', format: 'currency' },
			series: [{ key: 'revenue', label: 'Revenue' }],
			data: [],
		},
	},
	{
		match: /credit hold/i,
		terms: ['Customer'],
		sql: 'SELECT COUNT(*) AS customers_on_hold\nFROM sales.customers c\nWHERE c.isoncredithold',
		rows: [{ customers_on_hold: 12 }],
		answer: '**12 customers** are currently on credit hold and cannot place new orders until they pay.',
		chart: {
			title: 'Credit hold',
			kpis: [{ label: 'Customers on hold', value: '12', sub: 'of 663 customers', tone: 'warn' }],
		},
	},
	{
		match: /reorder|restock|replenish/i,
		terms: ['Stock Item Holding (items_below_reorder)', 'Stock Item'],
		joins: 'stock item holding → stock item',
		sql: 'SELECT si.stockitemname, h.quantityonhand, h.reorderlevel\nFROM warehouse.stockitemholdings h\nJOIN warehouse.stockitems si ON si.stockitemid = h.stockitemid\nWHERE h.quantityonhand < h.reorderlevel\nORDER BY h.quantityonhand',
		rows: [
			{ stockitemname: 'Halloween zombie mask (Light Brown) L', quantityonhand: 4, reorderlevel: 20 },
			{
				stockitemname: 'Ride on big wheel monster truck (Black) 1/12 scale',
				quantityonhand: 7,
				reorderlevel: 10,
			},
			{ stockitemname: 'Tape dispenser (Red)', quantityonhand: 12, reorderlevel: 30 },
		],
		answer:
			'**3 stock items** are below their reorder level. The most urgent is the *Halloween zombie mask (Light Brown) L*, with 4 on hand against a reorder level of 20.',
		chart: {
			type: 'bar',
			title: 'On hand vs reorder level',
			x: { key: 'stockitemname' },
			y: { label: 'Units' },
			series: [
				{ key: 'quantityonhand', label: 'On hand' },
				{ key: 'reorderlevel', label: 'Reorder level', color: 'amber' },
			],
			data: [],
		},
	},
	{
		match: /ad spend|roas|return on ad/i,
		terms: ['Ad Spend (total_ad_spend)', 'Invoice Line (revenue)', 'Stock Item'],
		joins: 'ad spend → stock item ← invoice line (cross-database: marketing_analytics ↔ wideworldimporters)',
		sql: 'WITH spend AS (\n  SELECT stock_item_id, SUM(spend_usd) AS spend\n  FROM core.ad_spend_daily\n  GROUP BY stock_item_id\n), rev AS (\n  SELECT il.stockitemid, SUM(il.extendedprice) AS revenue\n  FROM sales.invoicelines il\n  GROUP BY il.stockitemid\n)\nSELECT si.stockitemname, rev.revenue / NULLIF(spend.spend, 0) AS roas\nFROM spend JOIN rev ON rev.stockitemid = spend.stock_item_id\nJOIN warehouse.stockitems si ON si.stockitemid = spend.stock_item_id\nORDER BY roas DESC LIMIT 5',
		rows: [
			{ stockitemname: 'USB food flash drive - sushi roll', roas: 14.2 },
			{ stockitemname: 'USB missile launcher (Green)', roas: 9.8 },
			{ stockitemname: 'Ride on toy sedan car (Red) 1/12 scale', roas: 6.1 },
		],
		answer:
			'Return on ad spend is highest for the **USB food flash drive - sushi roll** (14.2×). Note: *Ad Spend* is not yet certified and joins across two databases, so treat this as provisional until a steward reviews the term.',
		chart: {
			type: 'bar',
			title: 'Return on ad spend by product',
			x: { key: 'stockitemname' },
			y: { label: 'ROAS', format: 'number' },
			series: [{ key: 'roas', label: 'ROAS' }],
			data: [],
		},
	},
];

interface Run {
	events: Event[];
	listeners: Set<(e: Event | null) => void>;
	done: boolean;
	cancelled: boolean;
}
const runs = new Map<string, Run>();
export const chatPacing = { ms: 520 };

function fallback(question: string): Script {
	const hits = globalSearch(question.split(/\s+/).filter((w) => w.length > 3)[0] ?? question, {
		synonyms: true,
		objects: ['Term'],
	}).slice(0, 3);
	const names = hits.map((h) => h.name);
	return {
		match: /.*/,
		terms: names,
		sql: '',
		rows: [],
		answer: names.length
			? `This demo runs a few scripted analyses, so I can't execute arbitrary SQL here. In the ontology, your question maps to ${names.map((n) => `**${n}**`).join(', ')}. Connect a live Auto Ontology deployment to get real answers, or try one of the suggested questions.`
			: "This demo runs a few scripted analyses, and I couldn't map your question to any term in the ontology. Try one of the suggested questions, or add the missing concept to the glossary.",
	};
}

export function startRun(question: string, conversationId: string | null) {
	const key = conversationId ?? randomId();
	const run: Run = { events: [], listeners: new Set(), done: false, cancelled: false };
	runs.set(key, run);
	const script = SCRIPTS.find((s) => s.match.test(question)) ?? fallback(question);
	const emit = (e: Event | null) => {
		if (run.cancelled && e) return;
		if (e) run.events.push(e);
		else run.done = true;
		for (const l of run.listeners) l(e);
	};
	const rows = script.rows;
	const steps: (() => void)[] = [
		() =>
			emit({
				type: 'step',
				phase: 'start',
				node: 'retrieve',
				thought: 'Searching the semantic layer for the business terms in the question',
			}),
		() =>
			emit({
				type: 'step',
				phase: 'end',
				node: 'retrieve',
				thought: script.terms.length
					? `Resolved terms: ${script.terms.join(', ')}`
					: 'No matching terms found',
			}),
	];
	if (script.sql) {
		steps.push(
			() =>
				emit({
					type: 'step',
					phase: 'start',
					node: 'run_sql',
					thought: script.joins ? `Joining ${script.joins}` : 'Drafting the query',
				}),
			() => emit({ type: 'sql', node: 'run_sql', sql: script.sql }),
			() =>
				emit({
					type: 'step',
					phase: 'end',
					node: 'run_sql',
					thought: 'Validated table and column names against the catalog, checked filter values',
				}),
		);
	}
	steps.push(
		() =>
			emit({ type: 'step', phase: 'start', node: 'submit', thought: 'Executing and composing the answer' }),
		() =>
			emit({
				type: 'result',
				answer: {
					response: script.answer,
					sql_code: script.sql || null,
					sql_response_from_db: rows,
					thoughts: null,
				},
			}),
		() => emit({ type: 'step', phase: 'end', node: 'submit', thought: null }),
	);
	if (conversationId && script.chart) {
		const chart = { ...script.chart, ...(Array.isArray(script.chart.data) ? { data: rows } : {}) };
		steps.push(() =>
			emit({ type: 'charts', content: `\`\`\`chart\n${JSON.stringify(chart)}\n\`\`\``, sql_response: rows }),
		);
	}
	steps.push(() => {
		const conv = conversationId ? db().conversations.find((c) => c.id === conversationId) : null;
		if (conv && !run.cancelled) {
			const at = new Date().toISOString();
			conv.messages.push({
				id: randomId(),
				conversation_id: conv.id,
				role: 'assistant',
				content: script.answer,
				sql_code: script.sql || null,
				sql_response: rows,
				created_at: at,
			});
			conv.updated_at = at;
		}
		db().analytics.push({
			id: randomId(),
			user_id: db().sessionUserId ?? '',
			source: 'app',
			question,
			answer: script.answer,
			sql: script.sql || null,
			success: !!script.sql,
			duration_ms: steps.length * chatPacing.ms,
			created_at: new Date().toISOString(),
		});
		commit();
		emit(null);
	});
	let i = 0;
	const tick = () => {
		if (run.cancelled) return emit(null);
		steps[i++]?.();
		if (i < steps.length) setTimeout(tick, chatPacing.ms * (0.6 + Math.random() * 0.8));
	};
	setTimeout(tick, 250);
	return key;
}

/** Stream a run's events as SSE: replay what already happened, then follow live. */
export function streamRun(key: string): ReadableStream<Uint8Array> {
	const enc = new TextEncoder();
	const run = runs.get(key);
	return new ReadableStream({
		start(controller) {
			const send = (e: Event | null) => {
				try {
					controller.enqueue(enc.encode(e ? `data: ${JSON.stringify(e)}\n\n` : 'data: [DONE]\n\n'));
					if (!e) controller.close();
				} catch {
					// client went away
				}
			};
			if (!run) return send(null);
			for (const e of run.events) send(e);
			if (run.done) return send(null);
			controller.enqueue(enc.encode(': ping\n\n'));
			run.listeners.add(send);
		},
		cancel() {
			// Reader closed; keep the run going so /watch can re-attach.
		},
	});
}

export const isRunning = (key: string) => {
	const r = runs.get(key);
	return !!r && !r.done;
};

export function cancelRun(key: string) {
	const r = runs.get(key);
	if (!r || r.done) return false;
	r.cancelled = true;
	return true;
}
