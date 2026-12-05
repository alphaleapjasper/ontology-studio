import { createFileRoute, Link } from '@tanstack/react-router';
import { ChevronRight, Database, Network, PanelRight, Search, Table2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { useColumns, useDatabases, useSchemas, useTables } from '@/api/hooks/catalog';
import { useDetails } from '@/api/hooks/graph';
import type { TableSummary } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/FacetFilter';
import { CertBadge } from '@/components/semantic/CertBadge';
import { CertifyToggle, InlineEdit } from '@/components/semantic/InlineEdit';
import { OwnerChip, OwnerPicker } from '@/components/semantic/OwnerPicker';
import { TagEditor, TagList } from '@/components/semantic/TagPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { useCanEdit, useNodeSave } from '@/features/semantic/edit';
import { cn } from '@/lib/cn';
import { EntityIcon } from '@/lib/entities';
import { formatNumber } from '@/lib/format';
import { fadeUp, stagger } from '@/lib/motion';
import { useUi } from '@/lib/ui-store';

const search = z.object({
	db: z.string().optional().catch(undefined),
	schema: z.string().optional().catch(undefined),
	table: z.string().optional().catch(undefined),
});
type CatalogSearch = z.infer<typeof search>;

export const Route = createFileRoute('/_app/catalog')({
	staticData: { crumb: 'Catalog' },
	validateSearch: search,
	component: CatalogPage,
});

function CatalogPage() {
	const s = Route.useSearch();
	return (
		<div className="flex h-full min-h-0">
			<aside className="flex w-72 shrink-0 flex-col border-border border-r bg-bg-subtle max-lg:hidden">
				<CatalogTree selected={s} />
			</aside>
			<div className="min-w-0 flex-1 overflow-y-auto">
				<AnimatePresence mode="wait" initial={false}>
					<motion.div
						key={`${s.db}|${s.schema}|${s.table}`}
						initial={{ opacity: 0, y: 6 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.18 }}
						className="@container mx-auto w-full max-w-6xl px-6 py-6 lg:px-8"
					>
						{s.table && s.schema ? (
							<TableView tableId={s.table} schemaId={s.schema} dbId={s.db} />
						) : s.schema ? (
							<SchemaView schemaId={s.schema} dbId={s.db} />
						) : s.db ? (
							<DatabaseView dbId={s.db} />
						) : (
							<CatalogHome />
						)}
					</motion.div>
				</AnimatePresence>
			</div>
		</div>
	);
}

/* ---------------- Tree ---------------- */

function CatalogTree({ selected }: { selected: CatalogSearch }) {
	const dbs = useDatabases();
	const [open, setOpen] = useState<Set<string>>(
		() => new Set([selected.db, selected.schema].filter(Boolean) as string[]),
	);
	const [q, setQ] = useState('');
	useEffect(() => {
		setOpen((o) => {
			const n = new Set(o);
			if (selected.db) n.add(selected.db);
			if (selected.schema) n.add(selected.schema);
			return n;
		});
	}, [selected.db, selected.schema]);
	const toggle = (id: string) =>
		setOpen((o) => {
			const n = new Set(o);
			n.has(id) ? n.delete(id) : n.add(id);
			return n;
		});
	return (
		<>
			<div className="flex items-center gap-2 border-border border-b px-3 py-3">
				<SearchInput value={q} onChange={setQ} placeholder="Filter tables…" className="h-8 flex-1" />
			</div>
			<nav aria-label="Catalog" className="flex-1 overflow-y-auto p-2 text-sm">
				{dbs.isLoading && <TreeSkeleton />}
				{dbs.data?.map((d) => (
					<div key={d.id}>
						<TreeRow
							depth={0}
							open={open.has(d.id) || !!q}
							onToggle={() => toggle(d.id)}
							active={selected.db === d.id && !selected.schema}
							to={{ db: d.id }}
							icon={<EntityIcon type="Database" />}
							label={d.name ?? d.id}
							count={d.num_of_schemas ?? undefined}
						/>
						{(open.has(d.id) || !!q) && (
							<SchemaBranch dbId={d.id} open={open} toggle={toggle} selected={selected} q={q} />
						)}
					</div>
				))}
			</nav>
		</>
	);
}

function SchemaBranch({
	dbId,
	open,
	toggle,
	selected,
	q,
}: {
	dbId: string;
	open: Set<string>;
	toggle: (id: string) => void;
	selected: CatalogSearch;
	q: string;
}) {
	const schemas = useSchemas(dbId);
	if (schemas.isLoading) return <TreeSkeleton depth={1} />;
	return (
		<>
			{schemas.data?.map((sc) => (
				<div key={sc.id}>
					<TreeRow
						depth={1}
						open={open.has(sc.id) || !!q}
						onToggle={() => toggle(sc.id)}
						active={selected.schema === sc.id && !selected.table}
						to={{ db: dbId, schema: sc.id }}
						icon={<EntityIcon type="Schema" />}
						label={sc.schema_name ?? sc.id}
						count={sc.tables_count ?? undefined}
					/>
					{(open.has(sc.id) || !!q) && <TableBranch dbId={dbId} schemaId={sc.id} selected={selected} q={q} />}
				</div>
			))}
		</>
	);
}

function TableBranch({
	dbId,
	schemaId,
	selected,
	q,
}: {
	dbId: string;
	schemaId: string;
	selected: CatalogSearch;
	q: string;
}) {
	const tables = useTables(schemaId);
	if (tables.isLoading) return <TreeSkeleton depth={2} />;
	const list = (tables.data ?? []).filter((t) => !q || t.name?.toLowerCase().includes(q.toLowerCase()));
	if (q && !list.length) return null;
	return (
		<>
			{list.map((t) => (
				<TreeRow
					key={t.id}
					depth={2}
					active={selected.table === t.id}
					to={{ db: dbId, schema: schemaId, table: t.id }}
					icon={<EntityIcon type={t.table_type === 'view' ? 'View' : 'Table'} />}
					label={t.name ?? t.id}
					mono
					trailing={
						t.description_certified ? (
							<span className="size-1.5 rounded-full bg-success" title="Description certified" />
						) : undefined
					}
				/>
			))}
		</>
	);
}

function TreeRow({
	depth,
	open,
	onToggle,
	active,
	to,
	icon,
	label,
	count,
	mono,
	trailing,
}: {
	depth: number;
	open?: boolean;
	onToggle?: () => void;
	active: boolean;
	to: CatalogSearch;
	icon: React.ReactNode;
	label: string;
	count?: number;
	mono?: boolean;
	trailing?: React.ReactNode;
}) {
	return (
		<div
			className={cn(
				'group relative flex h-8 items-center rounded-md pr-2',
				active
					? 'bg-surface text-fg shadow-sm ring-1 ring-border'
					: 'text-fg-muted hover:bg-muted hover:text-fg',
			)}
			style={{ paddingLeft: depth * 14 + 4 }}
		>
			{onToggle ? (
				<button
					type="button"
					onClick={onToggle}
					aria-label={open ? `Collapse ${label}` : `Expand ${label}`}
					aria-expanded={open}
					className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-border/60"
				>
					<ChevronRight className={cn('size-3.5 transition-transform duration-150', open && 'rotate-90')} />
				</button>
			) : (
				<span className="w-7 shrink-0" />
			)}
			<Link
				to="/catalog"
				search={to}
				onClick={() => !open && onToggle?.()}
				className={cn(
					'flex min-w-0 flex-1 items-center gap-2 py-1 pl-1 outline-none focus-visible:underline',
					mono && 'font-mono text-[0.8125rem]',
				)}
			>
				{icon}
				<span className="truncate">{label}</span>
			</Link>
			{trailing}
			{count != null && <span className="ml-1 text-fg-subtle text-xs tabular-nums">{count}</span>}
		</div>
	);
}

function TreeSkeleton({ depth = 0 }: { depth?: number }) {
	return (
		<div className="space-y-1.5 py-1" style={{ paddingLeft: depth * 14 + 28 }}>
			<Skeleton className="h-4 w-3/4" />
			<Skeleton className="h-4 w-1/2" />
		</div>
	);
}

/* ---------------- Views ---------------- */

function Crumbs({ items }: { items: { label: string; to: CatalogSearch }[] }) {
	return (
		<nav aria-label="Location" className="mb-2 flex flex-wrap items-center gap-1 text-fg-subtle text-xs">
			<Link to="/catalog" className="hover:text-fg">
				Catalog
			</Link>
			{items.map((i) => (
				<span key={i.label} className="flex items-center gap-1">
					<ChevronRight className="size-3" />
					<Link to="/catalog" search={i.to} className="hover:text-fg">
						{i.label}
					</Link>
				</span>
			))}
		</nav>
	);
}

function CatalogHome() {
	const dbs = useDatabases();
	return (
		<>
			<header className="mb-6">
				<h1 className="font-semibold text-xl tracking-tight">Catalog</h1>
				<p className="mt-1 text-fg-muted text-sm">
					The physical data the ontology is built on. Describe and certify tables and columns so generation
					and agents understand them.
				</p>
			</header>
			{dbs.isLoading ? (
				<div className="grid gap-3 @xl:grid-cols-2 @3xl:grid-cols-3">
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} className="h-32 rounded-xl" />
					))}
				</div>
			) : !dbs.data?.length ? (
				<EmptyState
					icon={<Database />}
					title="No data sources yet"
					description="Connect a database and run generation to build your catalog."
					action={
						<Button asChild>
							<Link to="/admin/connections">Connect a source</Link>
						</Button>
					}
				/>
			) : (
				<motion.div
					variants={stagger()}
					initial="hidden"
					animate="show"
					className="grid gap-3 @xl:grid-cols-2 @3xl:grid-cols-3"
				>
					{dbs.data.map((d) => (
						<motion.div key={d.id} variants={fadeUp}>
							<Link to="/catalog" search={{ db: d.id }} className="group block h-full">
								<Card className="h-full p-4 transition-[border-color,box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-hover:border-border-strong group-hover:shadow-md">
									<div className="flex items-center gap-3">
										<EntityIcon type="Database" boxed />
										<div className="min-w-0">
											<div className="truncate font-medium">{d.name}</div>
											<div className="text-fg-subtle text-xs capitalize">{d.dialect ?? 'database'}</div>
										</div>
										<ChevronRight className="ml-auto size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" />
									</div>
									<p className="mt-3 line-clamp-2 text-fg-muted text-sm">
										{d.description || 'No description yet.'}
									</p>
									<div className="mt-3 text-fg-subtle text-xs">{formatNumber(d.num_of_schemas)} schemas</div>
								</Card>
							</Link>
						</motion.div>
					))}
				</motion.div>
			)}
		</>
	);
}

function DatabaseView({ dbId }: { dbId: string }) {
	const dbs = useDatabases();
	const d = dbs.data?.find((x) => x.id === dbId);
	const schemas = useSchemas(dbId);
	const canEdit = useCanEdit();
	const save = useNodeSave();
	if (!d && !dbs.isLoading) return <EmptyState icon={<Database />} title="Database not found" />;
	return (
		<>
			<Crumbs items={[]} />
			<EntityHeader type="Database" title={d?.name ?? '…'} sub={d?.dialect ?? undefined}>
				{d && (
					<DescriptionRow
						node={d}
						editable={canEdit(d.owner_id)}
						onSave={save}
						placeholder="Describe what this database is used for"
					/>
				)}
			</EntityHeader>
			<h2 className="mt-8 mb-3 font-medium text-fg-muted text-sm">Schemas</h2>
			<div className="grid gap-3 @xl:grid-cols-2 @3xl:grid-cols-3">
				{schemas.isLoading
					? [0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)
					: schemas.data?.map((sc) => (
							<Link key={sc.id} to="/catalog" search={{ db: dbId, schema: sc.id }} className="group">
								<Card className="h-full p-4 transition-[border-color,box-shadow] group-hover:border-border-strong group-hover:shadow-md">
									<div className="flex items-center gap-2">
										<EntityIcon type="Schema" boxed />
										<span className="font-medium font-mono text-sm">{sc.schema_name}</span>
										<span className="ml-auto text-fg-subtle text-xs">
											{formatNumber(sc.tables_count)} tables
										</span>
									</div>
									<p className="mt-2 line-clamp-2 text-fg-muted text-sm">
										{sc.description || 'No description yet.'}
									</p>
								</Card>
							</Link>
						))}
			</div>
		</>
	);
}

function SchemaView({ schemaId, dbId }: { schemaId: string; dbId?: string }) {
	const dbs = useDatabases();
	const schemas = useSchemas(dbId);
	const sc = schemas.data?.find((x) => x.id === schemaId);
	const d = dbs.data?.find((x) => x.id === dbId);
	const tables = useTables(schemaId);
	const canEdit = useCanEdit();
	const save = useNodeSave();
	const [q, setQ] = useState('');
	const list = (tables.data ?? []).filter(
		(t) => !q || `${t.name} ${t.description}`.toLowerCase().includes(q.toLowerCase()),
	);
	return (
		<>
			<Crumbs items={d ? [{ label: d.name ?? '', to: { db: d.id } }] : []} />
			<EntityHeader type="Schema" title={sc?.schema_name ?? '…'} sub={d?.name ?? undefined}>
				{sc && (
					<DescriptionRow
						node={sc}
						editable={canEdit(sc.owner_id)}
						onSave={save}
						placeholder="Describe this schema"
					/>
				)}
			</EntityHeader>
			<div className="mt-8 mb-3 flex items-center gap-3">
				<h2 className="font-medium text-fg-muted text-sm">
					Tables <span className="text-fg-subtle">{tables.data?.length ?? ''}</span>
				</h2>
				<SearchInput value={q} onChange={setQ} placeholder="Filter…" className="ml-auto h-8 w-56" />
			</div>
			<Card className="overflow-hidden">
				<div className="overflow-x-auto">
					<table className="w-full min-w-[44rem] text-sm">
						<thead className="border-border border-b bg-bg-subtle text-left text-fg-muted text-xs">
							<tr>
								<th className="px-4 py-2 font-medium">Name</th>
								<th className="px-4 py-2 font-medium">Description</th>
								<th className="px-4 py-2 text-right font-medium">Columns</th>
								<th className="px-4 py-2 text-right font-medium">Terms</th>
								<th className="px-4 py-2 font-medium">Owner</th>
								<th className="px-4 py-2 font-medium">Tags</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{tables.isLoading
								? [0, 1, 2, 3].map((i) => (
										<tr key={i}>
											<td colSpan={6} className="px-4 py-3">
												<Skeleton className="h-4" />
											</td>
										</tr>
									))
								: list.map((t) => <TableRow key={t.id} t={t} dbId={dbId} schemaId={schemaId} />)}
						</tbody>
					</table>
				</div>
				{!tables.isLoading && !list.length && (
					<EmptyState
						compact
						icon={<Table2 />}
						title={q ? 'No matching tables' : 'No tables in this schema'}
					/>
				)}
			</Card>
		</>
	);
}

function TableRow({ t, dbId, schemaId }: { t: TableSummary; dbId?: string; schemaId: string }) {
	const navigate = Route.useNavigate();
	return (
		<tr
			className="cursor-pointer transition-colors hover:bg-bg-subtle"
			onClick={() => navigate({ search: { db: dbId, schema: schemaId, table: t.id } })}
		>
			<td className="px-4 py-2.5">
				<Link
					to="/catalog"
					search={{ db: dbId, schema: schemaId, table: t.id }}
					className="flex items-center gap-2 font-medium font-mono text-[0.8125rem] outline-none focus-visible:underline"
					onClick={(e) => e.stopPropagation()}
				>
					<EntityIcon type={t.table_type === 'view' ? 'View' : 'Table'} />
					{t.name}
					{t.description_certified && <CertBadge value compact />}
				</Link>
			</td>
			<td className="max-w-md px-4 py-2.5 text-fg-muted">
				<span className="line-clamp-1">
					{t.description || <span className="text-fg-subtle italic">No description</span>}
				</span>
			</td>
			<td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(t.columns_count)}</td>
			<td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(t.terms_count)}</td>
			<td className="px-4 py-2.5">
				<OwnerChip ownerId={t.owner_id} />
			</td>
			<td className="px-4 py-2.5">
				<TagList tags={t.tags} max={2} />
			</td>
		</tr>
	);
}

type TableDetails = { terms?: { id: string; name: string; description?: string | null }[] };

function TableView({ tableId, schemaId, dbId }: { tableId: string; schemaId: string; dbId?: string }) {
	const tables = useTables(schemaId);
	const t = tables.data?.find((x) => x.id === tableId);
	const cols = useColumns(tableId);
	const details = useDetails<TableDetails>('tables', tableId);
	const inspect = useUi((s) => s.inspect);
	const canEdit = useCanEdit();
	const save = useNodeSave();
	const editable = !!t && canEdit(t.owner_id);
	const c = cols.data;
	const [q, setQ] = useState('');
	const columns = useMemo(
		() =>
			(c?.columns ?? []).filter(
				(x) =>
					!q || `${x.column_name} ${x.description} ${x.data_type}`.toLowerCase().includes(q.toLowerCase()),
			),
		[c, q],
	);
	const certified = (c?.columns ?? []).filter((x) => x.description_certified).length;
	if (!t && !tables.isLoading)
		return (
			<EmptyState
				icon={<Table2 />}
				title="Table not found"
				description="It may have been removed by the last data pull."
			/>
		);
	return (
		<>
			<Crumbs
				items={[
					...(dbId && c?.database_name ? [{ label: c.database_name, to: { db: dbId } }] : []),
					...(c?.schema_name ? [{ label: c.schema_name, to: { db: dbId, schema: schemaId } }] : []),
				]}
			/>
			<EntityHeader
				type={t?.table_type === 'view' ? 'View' : 'Table'}
				title={t?.name ?? '…'}
				mono
				sub={t?.table_type === 'view' ? 'View' : 'Table'}
				actions={
					<>
						<Button variant="secondary" size="sm" asChild>
							<Link to="/graph" search={{ layer: 'hybrid', focus: tableId }}>
								<Network /> Show in graph
							</Link>
						</Button>
						<Button
							variant="secondary"
							size="sm"
							onClick={() =>
								inspect({
									kind: t?.table_type === 'view' ? 'view' : 'table',
									id: tableId,
									hint: { schemaId },
								})
							}
						>
							<PanelRight /> Details
						</Button>
					</>
				}
			>
				{t && (
					<DescriptionRow
						node={t}
						editable={editable}
						onSave={save}
						placeholder="Describe what this table holds"
					/>
				)}
			</EntityHeader>

			<div className="mt-6 grid gap-x-8 gap-y-3 rounded-xl border border-border bg-surface p-4 text-sm shadow-sm @xl:grid-cols-2 @3xl:grid-cols-4">
				<Fact label="Owner">
					{t && (
						<OwnerPicker
							value={t.owner_id}
							disabled={!editable}
							onChange={(owner_id) => save(t, { owner_id }, 'Owner updated')}
							className="-ml-2"
						/>
					)}
				</Fact>
				<Fact label="Tags">
					{t && <TagEditor type="table" id={t.id} tags={t.tags ?? []} readOnly={!editable} />}
				</Fact>
				<Fact label="Columns">
					{formatNumber(c?.columns_count ?? c?.columns?.length)}
					<span className="ml-1 text-fg-subtle">· {certified} certified</span>
				</Fact>
				<Fact label="Usage">{formatNumber(t?.sql_count)} queries</Fact>
			</div>

			{!!details.data?.terms?.length && (
				<div className="mt-6">
					<h2 className="mb-2 font-medium text-fg-muted text-sm">Represented by</h2>
					<div className="flex flex-wrap gap-2">
						{details.data.terms.map((term) => (
							<button
								key={term.id}
								type="button"
								onClick={() => inspect({ kind: 'term', id: term.id })}
								className="inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-sm shadow-sm transition-colors hover:border-border-strong"
							>
								<EntityIcon type="Term" />
								{term.name}
							</button>
						))}
					</div>
				</div>
			)}

			<div className="mt-8 mb-3 flex items-center gap-3">
				<h2 className="font-medium text-fg-muted text-sm">
					Columns <span className="text-fg-subtle">{c?.columns?.length ?? ''}</span>
				</h2>
				<SearchInput value={q} onChange={setQ} placeholder="Filter columns…" className="ml-auto h-8 w-56" />
			</div>
			<Card className="overflow-hidden">
				<div className="overflow-x-auto">
					<table className="w-full min-w-[48rem] text-sm">
						<thead className="border-border border-b bg-bg-subtle text-left text-fg-muted text-xs">
							<tr>
								<th className="w-10 px-4 py-2 font-medium">#</th>
								<th className="px-4 py-2 font-medium">Column</th>
								<th className="px-4 py-2 font-medium">Type</th>
								<th className="px-4 py-2 font-medium">Description</th>
								<th className="px-4 py-2 font-medium">Samples</th>
								<th className="w-10 px-2 py-2" />
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{cols.isLoading
								? [0, 1, 2, 3, 4].map((i) => (
										<tr key={i}>
											<td colSpan={6} className="px-4 py-3">
												<Skeleton className="h-4" />
											</td>
										</tr>
									))
								: columns.map((col) => (
										<tr key={col.id} className="group align-top hover:bg-bg-subtle">
											<td className="px-4 py-2.5 text-fg-subtle tabular-nums">{col.ordinal_position}</td>
											<td className="px-4 py-2.5">
												<button
													type="button"
													onClick={() => inspect({ kind: 'column', id: col.id, hint: { tableId } })}
													className="flex items-center gap-1.5 font-mono text-[0.8125rem] hover:text-accent"
												>
													{col.column_name}
												</button>
											</td>
											<td className="px-4 py-2.5">
												<Badge className="font-mono">{col.data_type}</Badge>
											</td>
											<td className="min-w-64 px-4 py-1.5">
												<InlineEdit
													label="description"
													multiline
													value={col.description}
													placeholder="Add a description"
													disabled={!editable}
													onSave={(description) => save(col, { description }, 'Column description saved')}
													textClassName="text-fg-muted text-sm"
												/>
											</td>
											<td className="max-w-48 px-4 py-2.5">
												<span className="line-clamp-1 font-mono text-fg-subtle text-xs">
													{col.sample_values?.slice(0, 3).join(', ')}
												</span>
											</td>
											<td className="px-2 py-1.5">
												<CertifyToggle
													label="description"
													certified={col.description_certified}
													disabled={!editable || !col.description}
													onToggle={(v) =>
														save(
															col,
															{ description_certified: v },
															v ? 'Description certified' : 'Certification removed',
														)
													}
												/>
											</td>
										</tr>
									))}
						</tbody>
					</table>
				</div>
				{!cols.isLoading && !columns.length && (
					<EmptyState compact icon={<Search />} title="No matching columns" />
				)}
			</Card>
		</>
	);
}

function EntityHeader({
	type,
	title,
	sub,
	mono,
	actions,
	children,
}: {
	type: string;
	title: string;
	sub?: string;
	mono?: boolean;
	actions?: React.ReactNode;
	children?: React.ReactNode;
}) {
	return (
		<header>
			<div className="flex flex-wrap items-start gap-3">
				<EntityIcon type={type} boxed className="size-10 rounded-xl [&_svg]:size-5" />
				<div className="min-w-0 flex-1">
					<h1 className={cn('truncate font-semibold text-xl tracking-tight', mono && 'font-mono')}>
						{title}
					</h1>
					{sub && <p className="text-fg-subtle text-xs capitalize">{sub}</p>}
				</div>
				{actions && <div className="flex gap-2">{actions}</div>}
			</div>
			{children && <div className="mt-3 max-w-3xl">{children}</div>}
		</header>
	);
}

function DescriptionRow({
	node,
	editable,
	onSave,
	placeholder,
}: {
	node: { id: string; description?: string | null; description_certified?: boolean | null } & Record<
		string,
		unknown
	>;
	editable: boolean;
	onSave: ReturnType<typeof useNodeSave>;
	placeholder: string;
}) {
	return (
		<div className="flex items-start gap-2">
			<InlineEdit
				label="description"
				multiline
				value={node.description}
				placeholder={placeholder}
				disabled={!editable}
				onSave={(description) => onSave(node, { description }, 'Description saved')}
				textClassName="text-fg-muted leading-relaxed"
				className="flex-1"
			/>
			<CertifyToggle
				label="description"
				certified={node.description_certified as boolean | undefined}
				disabled={!editable || !node.description}
				onToggle={(v) =>
					onSave(node, { description_certified: v }, v ? 'Description certified' : 'Certification removed')
				}
			/>
		</div>
	);
}

function Fact({ label, children }: { label: string; children?: React.ReactNode }) {
	return (
		<div className="min-w-0">
			<div className="mb-1 text-fg-subtle text-xs">{label}</div>
			<div className="flex min-h-7 items-center">{children}</div>
		</div>
	);
}
