import { Check, ChevronDown, Code2, Download, Loader2, Table2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useState } from 'react';
import {
	Bar,
	BarChart,
	CartesianGrid,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts';
import { SqlBlock } from '@/components/SqlEditor';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { downloadBlob, toCsv } from '@/lib/format';
import { spring } from '@/lib/motion';
import type { ChartSpec, Step } from './useChat';

/* ---------- Minimal, safe markdown: paragraphs, **bold**, `code`, bullet lists. ---------- */
function inline(text: string) {
	return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g).map((part, i) =>
		part.startsWith('**') && part.endsWith('**') ? (
			<strong key={i} className="font-semibold text-fg">
				{part.slice(2, -2)}
			</strong>
		) : part.length > 2 &&
			((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) ? (
			<em key={i} className="text-fg">
				{part.slice(1, -1)}
			</em>
		) : part.startsWith('`') && part.endsWith('`') ? (
			<code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
				{part.slice(1, -1)}
			</code>
		) : (
			<Fragment key={i}>{part}</Fragment>
		),
	);
}

export function Markdown({ text }: { text: string }) {
	const blocks = text.trim().split(/\n{2,}/);
	return (
		<div className="space-y-2.5 text-[0.9375rem] text-fg-muted leading-relaxed">
			{blocks.map((b, i) => {
				const lines = b.split('\n');
				if (lines.every((l) => /^\s*[-*] /.test(l)))
					return (
						<ul key={i} className="list-disc space-y-1 pl-5">
							{lines.map((l, j) => (
								<li key={j}>{inline(l.replace(/^\s*[-*] /, ''))}</li>
							))}
						</ul>
					);
				return <p key={i}>{inline(b)}</p>;
			})}
		</div>
	);
}

/* ---------- Agent steps ---------- */
const nodeLabel: Record<string, string> = {
	retrieve: 'Finding the right concepts',
	run_sql: 'Writing and checking SQL',
	submit: 'Running the query',
};

export function StepTimeline({ steps, streaming }: { steps: Step[]; streaming: boolean }) {
	const [open, setOpen] = useState(true);
	if (!steps.length && streaming)
		return (
			<div className="flex items-center gap-2 text-fg-muted text-sm">
				<Loader2 className="size-4 animate-spin text-accent" /> Thinking…
			</div>
		);
	if (!steps.length) return null;
	const isOpen = streaming || open;
	return (
		<div className="text-sm">
			{!streaming && (
				<button
					type="button"
					onClick={() => setOpen(!open)}
					className="mb-1 flex items-center gap-1 text-fg-subtle text-xs hover:text-fg"
				>
					<ChevronDown className={cn('size-3.5 transition-transform', !open && '-rotate-90')} />
					{steps.length} steps
				</button>
			)}
			<AnimatePresence initial={false}>
				{isOpen && (
					<motion.ol
						initial={{ height: 0, opacity: 0 }}
						animate={{ height: 'auto', opacity: 1 }}
						exit={{ height: 0, opacity: 0 }}
						transition={spring.snappy}
						// Markers sit inside the list's padding so the height animation never clips them.
						className="relative space-y-2.5 overflow-hidden pl-6 before:absolute before:top-2 before:bottom-2 before:left-[0.4375rem] before:w-px before:bg-border before:content-['']"
					>
						{steps.map((s, i) => (
							<motion.li
								key={`${s.node}-${i}`}
								initial={{ opacity: 0, x: -6 }}
								animate={{ opacity: 1, x: 0 }}
								transition={spring.snappy}
								className="relative"
							>
								<span
									className={cn(
										'-left-6 absolute top-[0.1875rem] grid size-3.5 place-items-center rounded-full border-2 bg-surface',
										s.done ? 'border-success' : 'border-accent',
									)}
								>
									{s.done ? (
										<Check className="size-2 text-success" strokeWidth={4} />
									) : (
										<span className="size-1.5 animate-pulse rounded-full bg-accent" />
									)}
								</span>
								<div className={cn('font-medium', s.done ? 'text-fg-muted' : 'text-fg')}>
									{nodeLabel[s.node] ?? s.node}
								</div>
								{s.thought && <div className="text-fg-subtle text-xs">{s.thought}</div>}
							</motion.li>
						))}
					</motion.ol>
				)}
			</AnimatePresence>
		</div>
	);
}

/* ---------- Result table ---------- */
const fmt = (v: unknown) =>
	typeof v === 'number'
		? v.toLocaleString(undefined, { maximumFractionDigits: 2 })
		: v == null
			? '—'
			: String(v);

export function ResultTable({ rows }: { rows: Record<string, unknown>[] }) {
	const cols = Object.keys(rows[0] ?? {});
	const shown = rows.slice(0, 50);
	return (
		<div className="overflow-hidden rounded-lg border border-border">
			<div className="max-h-80 overflow-auto">
				<table className="w-full text-sm">
					<thead className="sticky top-0 bg-bg-subtle text-left text-fg-muted text-xs">
						<tr>
							{cols.map((c) => (
								<th
									key={c}
									className={cn(
										'whitespace-nowrap px-3 py-2 font-medium font-mono',
										typeof rows[0]?.[c] === 'number' && 'text-right',
									)}
								>
									{c}
								</th>
							))}
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{shown.map((r, i) => (
							<tr key={i} className="hover:bg-bg-subtle">
								{cols.map((c) => (
									<td
										key={c}
										className={cn(
											'whitespace-nowrap px-3 py-1.5',
											typeof r[c] === 'number' && 'text-right tabular-nums',
										)}
									>
										{fmt(r[c])}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{rows.length > shown.length && (
				<div className="border-border border-t px-3 py-1.5 text-fg-subtle text-xs">
					Showing 50 of {rows.length} rows. Download CSV for all.
				</div>
			)}
		</div>
	);
}

export function ResultTabs({ sql, rows }: { sql?: string | null; rows?: Record<string, unknown>[] }) {
	const [tab, setTab] = useState<'data' | 'sql' | null>(null);
	if (!sql && !rows?.length) return null;
	return (
		<div>
			<div className="flex flex-wrap items-center gap-1">
				{!!rows?.length && (
					<Button
						variant={tab === 'data' ? 'soft' : 'ghost'}
						size="xs"
						onClick={() => setTab(tab === 'data' ? null : 'data')}
					>
						<Table2 /> {rows.length} row{rows.length === 1 ? '' : 's'}
					</Button>
				)}
				{sql && (
					<Button
						variant={tab === 'sql' ? 'soft' : 'ghost'}
						size="xs"
						onClick={() => setTab(tab === 'sql' ? null : 'sql')}
					>
						<Code2 /> SQL
					</Button>
				)}
				{!!rows?.length && (
					<Button
						variant="ghost"
						size="xs"
						onClick={() => downloadBlob(new Blob([toCsv(rows)], { type: 'text/csv' }), 'answer.csv')}
					>
						<Download /> CSV
					</Button>
				)}
			</div>
			<AnimatePresence initial={false} mode="wait">
				{tab && (
					<motion.div
						key={tab}
						initial={{ height: 0, opacity: 0 }}
						animate={{ height: 'auto', opacity: 1 }}
						exit={{ height: 0, opacity: 0 }}
						transition={spring.snappy}
						className="overflow-hidden"
					>
						<div className="pt-2">
							{tab === 'sql' && sql ? (
								<SqlBlock value={sql} maxHeight="320px" />
							) : rows ? (
								<ResultTable rows={rows} />
							) : null}
						</div>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}

/* ---------- Charts ---------- */
const seriesColor = (c: string | undefined, i: number) =>
	c === 'amber' ? 'var(--warning)' : c ? c : i === 0 ? 'var(--accent)' : 'var(--e-table)';

function formatValue(v: number, f?: string) {
	if (f === 'currency')
		return new Intl.NumberFormat(undefined, {
			style: 'currency',
			currency: 'USD',
			notation: v >= 1e5 ? 'compact' : 'standard',
			maximumFractionDigits: v >= 1e5 ? 2 : 0,
		}).format(v);
	if (f === 'percent') return `${(v * 100).toFixed(1)}%`;
	return new Intl.NumberFormat(undefined, {
		notation: v >= 1e5 ? 'compact' : 'standard',
		maximumFractionDigits: 2,
	}).format(v);
}

export function ChartView({ spec }: { spec: ChartSpec }) {
	if (spec.kpis?.length)
		return (
			<div className="grid gap-2 @xl:grid-cols-2 @3xl:grid-cols-3">
				{spec.kpis.map((k) => (
					<div key={k.label} className="rounded-lg border border-border bg-bg-subtle p-3">
						<div className="text-fg-muted text-xs">{k.label}</div>
						<div
							className={cn(
								'mt-1 font-semibold text-2xl tabular-nums tracking-tight',
								k.tone === 'accent' && 'text-accent',
								k.tone === 'warn' && 'text-warning',
								k.tone === 'good' && 'text-success',
							)}
						>
							{k.value}
						</div>
						{k.sub && <div className="mt-0.5 truncate text-fg-subtle text-xs">{k.sub}</div>}
					</div>
				))}
			</div>
		);
	const data = spec.data ?? [];
	const series = spec.series ?? [];
	const xKey = spec.x?.key ?? Object.keys(data[0] ?? {})[0] ?? '';
	if (!data.length || !series.length) return null;
	const longLabels = data.some((d) => String(d[xKey] ?? '').length > 14);
	const horizontal = spec.type === 'hbar' || (spec.type !== 'line' && spec.type !== 'area' && longLabels);
	const axis = { stroke: 'var(--fg-subtle)', fontSize: 11, tickLine: false, axisLine: false } as const;
	const tooltip = (
		<Tooltip
			cursor={{ fill: 'var(--muted)' }}
			contentStyle={{
				background: 'var(--surface)',
				border: '1px solid var(--border)',
				borderRadius: 8,
				fontSize: 12,
				boxShadow: 'var(--shadow-md)',
			}}
			formatter={(v) => formatValue(Number(v), spec.y?.format)}
		/>
	);
	const height = horizontal ? Math.max(180, data.length * 36 + 30) : 260;
	return (
		<figure className="rounded-lg border border-border p-3">
			{spec.title && <figcaption className="font-medium text-sm">{spec.title}</figcaption>}
			{spec.subtitle && <p className="text-fg-subtle text-xs">{spec.subtitle}</p>}
			{series.length > 1 && (
				<div className="mt-2 flex gap-3 text-fg-muted text-xs">
					{series.map((s, i) => (
						<span key={s.key} className="flex items-center gap-1.5">
							<span className="size-2 rounded-sm" style={{ background: seriesColor(s.color, i) }} />
							{s.label ?? s.key}
						</span>
					))}
				</div>
			)}
			<div className="mt-3" style={{ height }}>
				<ResponsiveContainer>
					{spec.type === 'line' || spec.type === 'area' ? (
						<LineChart data={data} margin={{ left: 4, right: 12, top: 4 }}>
							<CartesianGrid vertical={false} stroke="var(--border)" />
							<XAxis dataKey={xKey} {...axis} />
							<YAxis {...axis} tickFormatter={(v) => formatValue(v, spec.y?.format)} width={56} />
							{tooltip}
							{series.map((s, i) => (
								<Line
									key={s.key}
									dataKey={s.key}
									name={s.label ?? s.key}
									stroke={seriesColor(s.color, i)}
									strokeWidth={2}
									dot={false}
								/>
							))}
						</LineChart>
					) : (
						<BarChart
							data={data}
							layout={horizontal ? 'vertical' : 'horizontal'}
							margin={{ left: 4, right: 12, top: 4 }}
							barCategoryGap="22%"
						>
							<CartesianGrid horizontal={!horizontal} vertical={horizontal} stroke="var(--border)" />
							{horizontal ? (
								<>
									<XAxis type="number" {...axis} tickFormatter={(v) => formatValue(v, spec.y?.format)} />
									<YAxis
										type="category"
										dataKey={xKey}
										{...axis}
										width={180}
										tickFormatter={(v: string) => (v.length > 28 ? `${v.slice(0, 27)}…` : v)}
									/>
								</>
							) : (
								<>
									<XAxis
										dataKey={xKey}
										{...axis}
										interval={0}
										tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)}
									/>
									<YAxis {...axis} tickFormatter={(v) => formatValue(v, spec.y?.format)} width={56} />
								</>
							)}
							{tooltip}
							{series.map((s, i) => (
								<Bar
									key={s.key}
									dataKey={s.key}
									name={s.label ?? s.key}
									fill={seriesColor(s.color, i)}
									radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
									maxBarSize={36}
								/>
							))}
						</BarChart>
					)}
				</ResponsiveContainer>
			</div>
		</figure>
	);
}
