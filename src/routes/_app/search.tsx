import { createFileRoute } from '@tanstack/react-router';
import { BookmarkPlus, ChevronRight, Database, Search as SearchIcon, Tags } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { useDatabases } from '@/api/hooks/catalog';
import { useTags } from '@/api/hooks/governance';
import { useGlobalSearch, useSearchCounts } from '@/api/hooks/search';
import { usePermission } from '@/api/hooks/session';
import type { GlobalSearchFilters, GlobalSearchItem } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { FacetFilter } from '@/components/FacetFilter';
import { Page } from '@/components/PageHeader';
import { CertBadge } from '@/components/semantic/CertBadge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Switch } from '@/components/ui/controls';
import { RuleDialog } from '@/features/governance/RuleDialog';
import { useOpenSearchItem } from '@/features/search/open';
import { cn } from '@/lib/cn';
import { EntityIcon, metaFor } from '@/lib/entities';
import { formatNumber } from '@/lib/format';
import { spring } from '@/lib/motion';
import { useDebounced } from '@/lib/use-debounced';

const TYPES = [
	'Term',
	'ColumnAttribute',
	'SqlAttribute',
	'Table',
	'View',
	'Column',
	'Schema',
	'Database',
] as const;

const search = z.object({
	q: z.string().optional().catch(undefined),
	type: z.string().optional().catch(undefined),
	tags: z.array(z.string()).optional().catch(undefined),
	data: z.array(z.string()).optional().catch(undefined),
	desc: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute('/_app/search')({
	staticData: { crumb: 'Search' },
	validateSearch: search,
	component: SearchPage,
});

function SearchPage() {
	const s = Route.useSearch();
	const navigate = Route.useNavigate();
	const can = usePermission();
	const [text, setText] = useState(s.q ?? '');
	const q = useDebounced(text, 250);
	const input = useRef<HTMLInputElement>(null);
	const set = (patch: Partial<z.infer<typeof search>>) =>
		navigate({ search: (p) => ({ ...p, ...patch }), replace: true });
	useEffect(() => {
		if ((s.q ?? '') !== q) set({ q: q || undefined });
	}, [q]);

	const base: Partial<GlobalSearchFilters> = {
		description: !!s.desc,
		synonyms: true,
		tags: s.tags ?? null,
		data: s.data ?? null,
	};
	const filters: Partial<GlobalSearchFilters> = { ...base, objects: s.type ? [s.type] : null };
	const results = useGlobalSearch(q, filters);
	const counts = useSearchCounts(q, base);
	const tags = useTags();
	const dbs = useDatabases();
	const open = useOpenSearchItem();
	const [saving, setSaving] = useState(false);
	const total = Object.values(counts.data ?? {}).reduce((a, b) => a + b, 0);
	const tooShort = q.trim().length < 2;

	return (
		<Page>
			<div className="relative">
				<SearchIcon className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-4 size-5 text-fg-subtle" />
				<input
					ref={input}
					autoFocus
					value={text}
					onChange={(e) => setText(e.target.value)}
					placeholder="Search terms, attributes, metrics, tables and columns…"
					aria-label="Search the model"
					className="h-14 w-full rounded-xl border border-border bg-surface pr-4 pl-12 text-lg shadow-sm outline-none transition-shadow placeholder:text-fg-subtle focus:border-accent focus:ring-4 focus:ring-accent/15"
				/>
				{results.isFetching && (
					<span className="-translate-y-1/2 absolute top-1/2 right-4 size-2 animate-pulse rounded-full bg-accent" />
				)}
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-2">
				<FacetFilter
					label="Tag"
					icon={<Tags />}
					options={[
						{ value: '(blanks)', label: 'Untagged' },
						...(tags.data?.items ?? []).map((t) => ({ value: t.id, label: t.name })),
					]}
					value={s.tags ?? []}
					onChange={(v) => set({ tags: v.length ? v : undefined })}
				/>
				<FacetFilter
					label="Database"
					icon={<Database />}
					options={(dbs.data ?? []).map((d) => ({ value: d.id, label: d.name ?? d.id }))}
					value={s.data ?? []}
					onChange={(v) => set({ data: v.length ? v : undefined })}
					searchable={false}
				/>
				<label className="flex h-8 items-center gap-2 rounded-md px-2 text-fg-muted text-sm">
					<Switch checked={!!s.desc} onCheckedChange={(v) => set({ desc: v || undefined })} />
					Match descriptions
				</label>
				{can('tag', 'manage') && !tooShort && (
					<Button variant="secondary" size="sm" className="ml-auto" onClick={() => setSaving(true)}>
						<BookmarkPlus /> Save as rule
					</Button>
				)}
			</div>

			{!tooShort && (
				<div
					role="tablist"
					aria-label="Result type"
					className="mt-5 flex flex-wrap gap-1 border-border border-b"
				>
					<TypeTab active={!s.type} onClick={() => set({ type: undefined })} label="All" count={total} />
					{TYPES.filter((t) => counts.data?.[t]).map((t) => (
						<TypeTab
							key={t}
							active={s.type === t}
							onClick={() => set({ type: t })}
							label={metaFor(t).plural}
							count={counts.data?.[t] ?? 0}
							icon={<EntityIcon type={t} />}
						/>
					))}
				</div>
			)}

			<div className="mt-4">
				{tooShort ? (
					<EmptyState
						icon={<SearchIcon />}
						title="Search the whole model"
						description="Type at least two characters. Results include synonyms; turn on description matching to search deeper."
					/>
				) : results.isLoading ? (
					<div className="space-y-2">
						{[0, 1, 2, 3, 4].map((i) => (
							<Skeleton key={i} className="h-16 rounded-xl" />
						))}
					</div>
				) : !results.data?.length ? (
					<EmptyState
						icon={<SearchIcon />}
						title={`No results for “${q}”`}
						description="Try fewer words, clear filters, or match descriptions."
					/>
				) : (
					<Card className="divide-y divide-border overflow-hidden">
						{results.data.map((h, i) => (
							<ResultRow key={`${h.type}-${h.id}`} h={h} q={q} index={i} onOpen={() => open(h)} />
						))}
					</Card>
				)}
				{(results.data?.length ?? 0) >= 200 && (
					<p className="mt-3 text-center text-fg-subtle text-xs">
						Showing the first 200 results. Narrow the search to see more.
					</p>
				)}
			</div>
			<RuleDialog
				open={saving}
				onOpenChange={setSaving}
				initialQuery={q}
				filters={{
					description: !!s.desc,
					synonyms: true,
					objects: s.type ? [s.type] : null,
					tags: s.tags ?? null,
					data: s.data ?? null,
				}}
			/>
		</Page>
	);
}

function TypeTab({
	active,
	onClick,
	label,
	count,
	icon,
}: {
	active: boolean;
	onClick: () => void;
	label: string;
	count: number;
	icon?: React.ReactNode;
}) {
	return (
		<button
			type="button"
			role="tab"
			aria-selected={active}
			onClick={onClick}
			className={cn(
				'relative flex h-9 items-center gap-1.5 px-3 font-medium text-sm transition-colors',
				active ? 'text-fg' : 'text-fg-muted hover:text-fg',
			)}
		>
			{icon}
			{label}
			<span className="text-fg-subtle text-xs tabular-nums">{formatNumber(count)}</span>
			{active && (
				<motion.span
					layoutId="search-tab"
					transition={spring.snappy}
					className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-accent"
				/>
			)}
		</button>
	);
}

function Highlight({ text, q }: { text: string; q: string }) {
	const i = text.toLowerCase().indexOf(q.toLowerCase());
	if (!q || i < 0) return <>{text}</>;
	return (
		<>
			{text.slice(0, i)}
			<mark className="rounded-sm bg-accent-soft px-0.5 text-accent-soft-fg">
				{text.slice(i, i + q.length)}
			</mark>
			{text.slice(i + q.length)}
		</>
	);
}

function ResultRow({
	h,
	q,
	index,
	onOpen,
}: {
	h: GlobalSearchItem;
	q: string;
	index: number;
	onOpen: () => void;
}) {
	const mono = ['Table', 'View', 'Column', 'Schema', 'Database'].includes(h.type);
	return (
		<motion.button
			type="button"
			initial={{ opacity: 0, y: 4 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.2, delay: Math.min(index, 12) * 0.015 }}
			onClick={onOpen}
			className="group flex w-full items-start gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-bg-subtle focus-visible:bg-bg-subtle"
		>
			<EntityIcon type={h.type} boxed className="mt-0.5" />
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<span className={cn('truncate font-medium', mono && 'font-mono text-[0.875rem]')}>
						<Highlight text={h.name ?? ''} q={q} />
					</span>
					{h.certified === true || h.certified === 'certified' ? <CertBadge value compact /> : null}
					<span className="text-fg-subtle text-xs">{metaFor(h.type).label}</span>
				</div>
				{!!h.breadcrumbs?.length && (
					<div className="mt-0.5 flex items-center gap-1 truncate text-fg-subtle text-xs">
						{h.breadcrumbs.map((b, i) => (
							<span key={`${b.type}${b.id ?? i}`} className="flex items-center gap-1">
								{i > 0 && <ChevronRight className="size-3" />}
								{b.name}
							</span>
						))}
					</div>
				)}
				{h.description && (
					<p className="mt-1 line-clamp-2 text-fg-muted text-sm">
						<Highlight text={h.description} q={q} />
					</p>
				)}
				{!!h.synonyms?.length && (
					<p className="mt-1 text-fg-subtle text-xs">
						Also known as <Highlight text={h.synonyms.join(', ')} q={q} />
					</p>
				)}
			</div>
			<ChevronRight className="mt-1 size-4 shrink-0 text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100" />
		</motion.button>
	);
}
