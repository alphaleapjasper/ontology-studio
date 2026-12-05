import { useInfiniteQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
	ArrowDownUp,
	BadgeCheck,
	BookOpenText,
	LayoutGrid,
	Map as MapIcon,
	Rows3,
	Tags,
	UserRound,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { useOwners, useTags, useZones } from '@/api/hooks/governance';
import { fetchTerms, type TermListParams, useTermStats } from '@/api/hooks/terms';
import { qk } from '@/api/keys';
import type { Certification, TermListItem } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { FacetFilter, SearchInput } from '@/components/FacetFilter';
import { HelpLink } from '@/components/HelpLink';
import { Page, PageHeader } from '@/components/PageHeader';
import { CertBadge, certificationOptions } from '@/components/semantic/CertBadge';
import { OwnerChip } from '@/components/semantic/OwnerPicker';
import { TagList } from '@/components/semantic/TagPicker';
import { ZoneChips } from '@/components/semantic/ZoneChips';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/card';
import { Checkbox, Segmented, Select } from '@/components/ui/controls';
import { TermBulkBar } from '@/features/semantic/BulkBar';
import { cn } from '@/lib/cn';
import { formatNumber, pct } from '@/lib/format';
import { useUi } from '@/lib/ui-store';
import { useDebounced } from '@/lib/use-debounced';

const search = z.object({
	q: z.string().optional(),
	cert: z.array(z.enum(['pending', 'partial', 'certified'])).optional(),
	owner: z.array(z.string()).optional(),
	tag: z.array(z.string()).optional(),
	zone: z.array(z.string()).optional(),
	sort: z.enum(['name', 'certification', 'column_attributes', 'sql_attributes', 'related_terms']).optional(),
	desc: z.boolean().optional(),
	view: z.enum(['table', 'cards']).optional(),
});

export const Route = createFileRoute('/_app/glossary/')({
	validateSearch: search,
	component: Glossary,
});

const PAGE = 100;

type Counts = {
	column_attribute_counts?: { term_id: string; count: number }[];
	sql_attribute_counts?: { term_id: string; count: number }[];
};
type Row = TermListItem & { attrs: number; metrics: number };

function useInfiniteTerms(p: Omit<TermListParams, 'skip' | 'limit'>) {
	return useInfiniteQuery({
		queryKey: [...qk.terms.list(p), 'infinite'],
		queryFn: ({ pageParam }) => fetchTerms({ ...p, skip: pageParam, limit: PAGE }),
		initialPageParam: 0,
		getNextPageParam: (last, pages) => {
			const loaded = pages.reduce((n, pg) => n + pg.terms.length, 0);
			return loaded < (last.total ?? 0) ? loaded : undefined;
		},
		placeholderData: (prev) => prev,
	});
}

const sortOptions = [
	{ value: 'name', label: 'Name' },
	{ value: 'certification', label: 'Certification' },
	{ value: 'column_attributes', label: 'Attributes' },
	{ value: 'sql_attributes', label: 'Metrics' },
	{ value: 'related_terms', label: 'Relationships' },
];

function Glossary() {
	const s = Route.useSearch();
	const navigate = useNavigate({ from: Route.fullPath });
	const set = (patch: Partial<z.infer<typeof search>>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
	const [q, setQ] = useState(s.q ?? '');
	const dq = useDebounced(q, 220);
	useEffect(() => {
		if ((s.q ?? '') !== dq) set({ q: dq || undefined });
	}, [dq]);

	const params = {
		query: s.q,
		filter_certifications: s.cert as Certification[] | undefined,
		filter_owner_ids: s.owner,
		filter_tag_ids: s.tag,
		filter_zone_ids: s.zone,
		sort_by: s.sort ?? 'name',
		descending: s.desc,
	};
	const terms = useInfiniteTerms(params);
	const rows: Row[] =
		terms.data?.pages.flatMap((p) => {
			const count = (list: { term_id: string; count: number }[] | undefined, id: string) =>
				list?.find((c) => c.term_id === id)?.count ?? 0;
			const pg = p as typeof p & Counts;
			return (p.terms as TermListItem[]).map((t) => ({
				...t,
				attrs: count(pg.column_attribute_counts, t.id),
				metrics: count(pg.sql_attribute_counts, t.id),
			}));
		}) ?? [];
	const total = terms.data?.pages[0]?.total ?? 0;
	const stats = useTermStats();
	const owners = useOwners();
	const tags = useTags();
	const zones = useZones();
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const view = s.view ?? 'table';
	const filtered = !!(s.q || s.cert?.length || s.owner?.length || s.tag?.length || s.zone?.length);

	return (
		<Page wide>
			<PageHeader
				icon={<BookOpenText />}
				title="Glossary"
				description={
					<>
						The business terms your organisation agrees on, with the attributes and metrics behind each one.{' '}
						<HelpLink page="Key-Ideas">What's a term?</HelpLink>
					</>
				}
				actions={
					stats.data && (
						<div className="flex items-center gap-4 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-sm shadow-xs">
							<span>
								<strong className="font-semibold tabular-nums">{formatNumber(stats.data.total)}</strong>{' '}
								<span className="text-fg-muted">terms</span>
							</span>
							<span className="h-4 w-px bg-border" />
							<span className="flex items-center gap-1.5">
								<BadgeCheck className="size-4 text-success" />
								<strong className="font-semibold tabular-nums">
									{pct(stats.data.certified, stats.data.total)}%
								</strong>{' '}
								<span className="text-fg-muted">certified</span>
							</span>
						</div>
					)
				}
			>
				<div className="flex flex-wrap items-center gap-2">
					<SearchInput value={q} onChange={setQ} placeholder="Search terms and synonyms" className="w-72" />
					<FacetFilter
						label="Status"
						icon={<BadgeCheck />}
						options={certificationOptions.map((o) => ({
							value: o.value,
							label: o.label,
							icon: <CertBadge value={o.value} compact />,
						}))}
						value={s.cert ?? []}
						onChange={(v) => set({ cert: v.length ? (v as Certification[]) : undefined })}
						searchable={false}
					/>
					<FacetFilter
						label="Owner"
						icon={<UserRound />}
						options={(owners.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
						value={s.owner ?? []}
						onChange={(v) => set({ owner: v.length ? v : undefined })}
					/>
					<FacetFilter
						label="Tag"
						icon={<Tags />}
						options={(tags.data?.items ?? []).map((t) => ({
							value: t.id,
							label: t.name,
							count: t.usage_count,
						}))}
						value={s.tag ?? []}
						onChange={(v) => set({ tag: v.length ? v : undefined })}
					/>
					<FacetFilter
						label="Zone"
						icon={<MapIcon />}
						options={(zones.data ?? []).map((z) => ({ value: z.id, label: z.name ?? '' }))}
						value={s.zone ?? []}
						onChange={(v) => set({ zone: v.length ? v : undefined })}
					/>
					{filtered && (
						<Button
							size="sm"
							variant="ghost"
							onClick={() => {
								setQ('');
								navigate({ search: { view: s.view }, replace: true });
							}}
						>
							Reset
						</Button>
					)}
					<div className="ml-auto flex items-center gap-2">
						<span className="text-fg-muted text-sm tabular-nums">
							{terms.isFetching && !terms.isFetchingNextPage ? 'Loading…' : `${formatNumber(total)} results`}
						</span>
						<Select
							size="sm"
							aria-label="Sort by"
							value={params.sort_by}
							onValueChange={(v) => set({ sort: v as never })}
							options={sortOptions}
							className="w-40"
						/>
						<Button
							size="icon-sm"
							variant="ghost"
							aria-label={s.desc ? 'Sort ascending' : 'Sort descending'}
							onClick={() => set({ desc: !s.desc || undefined })}
						>
							<ArrowDownUp className={cn('transition-transform', s.desc && 'rotate-180')} />
						</Button>
						<Segmented
							size="sm"
							aria-label="View"
							value={view}
							onChange={(v) => set({ view: v === 'table' ? undefined : v })}
							options={[
								{ value: 'table', label: <Rows3 className="size-4" />, title: 'Table' },
								{ value: 'cards', label: <LayoutGrid className="size-4" />, title: 'Cards' },
							]}
						/>
					</div>
				</div>
			</PageHeader>

			{terms.isLoading ? (
				<TableSkeleton />
			) : rows.length === 0 ? (
				<EmptyState
					icon={<BookOpenText />}
					title={filtered ? 'No terms match these filters' : 'No terms yet'}
					description={
						filtered
							? 'Try removing a filter or searching for a synonym.'
							: 'Run ontology generation to draft terms from your connected databases.'
					}
					action={
						filtered && (
							<Button variant="secondary" onClick={() => (setQ(''), navigate({ search: {}, replace: true }))}>
								Clear filters
							</Button>
						)
					}
				/>
			) : view === 'cards' ? (
				<CardGrid rows={rows} />
			) : (
				<TermTable
					rows={rows}
					total={total}
					selected={selected}
					setSelected={setSelected}
					onEnd={() => terms.hasNextPage && !terms.isFetchingNextPage && terms.fetchNextPage()}
				/>
			)}
			<TermBulkBar ids={[...selected]} onClear={() => setSelected(new Set())} />
		</Page>
	);
}

function TableSkeleton() {
	return (
		<div className="overflow-hidden rounded-xl border border-border bg-surface">
			{Array.from({ length: 8 }, (_, i) => (
				<div key={i} className="flex items-center gap-4 border-border border-b px-4 py-3.5 last:border-0">
					<Skeleton className="size-4" />
					<div className="grid flex-1 gap-1.5">
						<Skeleton className="h-4 w-48" />
						<Skeleton className="h-3 w-96 max-w-full" />
					</div>
					<Skeleton className="h-5 w-24 rounded-full" />
					<Skeleton className="h-5 w-28" />
				</div>
			))}
		</div>
	);
}

const cols =
	'grid grid-cols-[2.25rem_minmax(14rem,2.4fr)_8.5rem_minmax(8rem,1fr)_minmax(8rem,1fr)_7.5rem_minmax(6rem,0.8fr)] items-center gap-3';

function TermTable({
	rows,
	total,
	selected,
	setSelected,
	onEnd,
}: {
	rows: Row[];
	total: number;
	selected: Set<string>;
	setSelected: (s: Set<string>) => void;
	onEnd: () => void;
}) {
	const parent = useRef<HTMLDivElement>(null);
	const inspect = useUi((s) => s.inspect);
	const active = useUi((s) => (s.inspector?.kind === 'term' ? s.inspector.id : null));
	const navigate = useNavigate();
	const v = useVirtualizer({
		count: rows.length,
		getScrollElement: () => parent.current,
		estimateSize: () => 60,
		overscan: 12,
	});
	const items = v.getVirtualItems();
	useEffect(() => {
		const last = items.at(-1);
		if (last && last.index >= rows.length - 10 && rows.length < total) onEnd();
	}, [items.at(-1)?.index, rows.length, total]);
	const all = rows.length > 0 && rows.every((r) => selected.has(r.id));
	const some = rows.some((r) => selected.has(r.id));

	return (
		<div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-xs">
			<div role="table" aria-label="Terms" aria-rowcount={total} className="min-w-[60rem]">
				<div
					role="row"
					className={cn(
						cols,
						'h-10 border-border border-b bg-bg-subtle px-4 font-medium text-fg-muted text-xs',
					)}
				>
					<span role="columnheader" className="flex items-center">
						<Checkbox
							aria-label="Select all"
							checked={all ? true : some ? 'indeterminate' : false}
							onCheckedChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)))}
						/>
					</span>
					<span role="columnheader">Term</span>
					<span role="columnheader">Status</span>
					<span role="columnheader">Owner</span>
					<span role="columnheader">Tags & zones</span>
					<span role="columnheader">Model</span>
					<span role="columnheader">Schemas</span>
				</div>
				<div ref={parent} className="max-h-[calc(100dvh-17rem)] min-h-64 overflow-y-auto" role="rowgroup">
					<div role="presentation" style={{ height: v.getTotalSize(), position: 'relative' }}>
						{items.map((it) => {
							const r = rows[it.index]!;
							const isSel = selected.has(r.id);
							return (
								<div
									key={r.id}
									role="row"
									tabIndex={0}
									aria-selected={isSel}
									data-index={it.index}
									onClick={() => inspect({ kind: 'term', id: r.id })}
									onDoubleClick={() => navigate({ to: '/glossary/$termId', params: { termId: r.id } })}
									onKeyDown={(e) => {
										if (e.key === 'Enter') navigate({ to: '/glossary/$termId', params: { termId: r.id } });
										if (e.key === ' ') {
											e.preventDefault();
											inspect({ kind: 'term', id: r.id });
										}
										if (e.key === 'ArrowDown')
											(e.currentTarget.nextElementSibling as HTMLElement | null)?.focus();
										if (e.key === 'ArrowUp')
											(e.currentTarget.previousElementSibling as HTMLElement | null)?.focus();
									}}
									style={{
										position: 'absolute',
										top: 0,
										left: 0,
										right: 0,
										height: it.size,
										transform: `translateY(${it.start}px)`,
									}}
									className={cn(
										cols,
										'cursor-pointer border-border border-b px-4 outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
										(active === r.id || isSel) && 'bg-accent-soft/40 hover:bg-accent-soft/50',
									)}
								>
									<span role="cell" className="flex items-center" onClick={(e) => e.stopPropagation()}>
										<Checkbox
											aria-label={`Select ${r.name}`}
											checked={isSel}
											onCheckedChange={() => {
												const n = new Set(selected);
												if (isSel) n.delete(r.id);
												else n.add(r.id);
												setSelected(n);
											}}
										/>
									</span>
									<span role="cell" className="min-w-0">
										<span className="block truncate font-medium text-fg text-sm">{r.name}</span>
										<span className="block truncate text-fg-muted text-xs">
											{r.description || <em className="text-fg-subtle">No description</em>}
										</span>
									</span>
									<span role="cell">
										<CertBadge value={r.certification as Certification} />
									</span>
									<span role="cell" className="min-w-0 overflow-hidden pr-2">
										<OwnerChip ownerId={r.owner_id} className="max-w-full" />
									</span>
									<span role="cell" className="flex min-w-0 flex-wrap gap-1 overflow-hidden">
										<TagList tags={r.tags as never} max={2} />
										<ZoneChips zones={r.zones} max={1} />
									</span>
									<span role="cell" className="text-fg-muted text-xs tabular-nums">
										{r.attrs} attrs · {r.metrics} metrics
									</span>
									<span role="cell" className="truncate text-fg-muted text-xs">
										{(r.schema_names as string[] | undefined)?.join(', ')}
									</span>
								</div>
							);
						})}
					</div>
				</div>
			</div>
		</div>
	);
}

function CardGrid({ rows }: { rows: Row[] }) {
	const inspect = useUi((s) => s.inspect);
	return (
		<div className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-3 @6xl:grid-cols-4">
			{rows.map((r, i) => (
				<motion.button
					type="button"
					key={r.id}
					initial={{ opacity: 0, y: 6 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: Math.min(i, 24) * 0.015 }}
					onClick={() => inspect({ kind: 'term', id: r.id })}
					className="group flex flex-col gap-2 rounded-xl border border-border bg-surface p-4 text-left shadow-xs outline-none transition-all hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
				>
					<div className="flex items-start gap-2">
						<span className="flex-1 font-semibold text-fg">{r.name}</span>
						<CertBadge value={r.certification as Certification} compact />
					</div>
					<p className="line-clamp-3 flex-1 text-fg-muted text-sm">
						{r.description || 'No description yet.'}
					</p>
					<div className="flex items-center justify-between gap-2 pt-1">
						<OwnerChip ownerId={r.owner_id} className="text-xs" />
						<TagList tags={r.tags as never} max={2} />
					</div>
				</motion.button>
			))}
		</div>
	);
}
