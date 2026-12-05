import { createFileRoute, Link } from '@tanstack/react-router';
import { MessagesSquare, Network, Pencil, Plus, Sigma, Tag } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import { usePermission } from '@/api/hooks/session';
import { termDetailQuery, useTerm, useTermAttributes, useTermMetrics } from '@/api/hooks/terms';
import type { ColumnAttribute, SqlAttribute } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { Page } from '@/components/PageHeader';
import { SqlBlock } from '@/components/SqlEditor';
import { CertBadge } from '@/components/semantic/CertBadge';
import { CertifyToggle, InlineEdit } from '@/components/semantic/InlineEdit';
import { OwnerPicker } from '@/components/semantic/OwnerPicker';
import { TagEditor } from '@/components/semantic/TagPicker';
import { ZoneChips } from '@/components/semantic/ZoneChips';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls';
import { LinkRow, SampleValues } from '@/features/inspector/parts';
import { useAttributeSave, useCanEdit, useMetricSave, useTermSave } from '@/features/semantic/edit';
import { type MetricDraft, MetricEditor } from '@/features/semantic/MetricEditor';
import { EntityIcon } from '@/lib/entities';
import { formatDate, timeAgo } from '@/lib/format';
import { useUi } from '@/lib/ui-store';

export const Route = createFileRoute('/_app/glossary/$termId')({
	validateSearch: z.object({
		tab: z.enum(['overview', 'attributes', 'metrics', 'relationships']).optional(),
	}),
	staticData: { crumb: 'Term' },
	loader: async ({ context, params }) => {
		const t = await context.queryClient.ensureQueryData(termDetailQuery(params.termId)).catch(() => null);
		return { crumb: t?.name ?? 'Term' };
	},
	component: TermPage,
});

function TermPage() {
	const { termId } = Route.useParams();
	const { tab = 'overview' } = Route.useSearch();
	const navigate = Route.useNavigate();
	const term = useTerm(termId);
	const attrs = useTermAttributes(termId);
	const metrics = useTermMetrics(termId);
	const canEdit = useCanEdit();
	const can = usePermission();
	const save = useTermSave();
	const [metric, setMetric] = useState<MetricDraft | null>(null);

	if (term.isLoading)
		return (
			<Page>
				<Skeleton className="h-8 w-72" />
				<Skeleton className="mt-3 h-4 w-full max-w-xl" />
				<Skeleton className="mt-8 h-64 w-full" />
			</Page>
		);
	if (!term.data)
		return (
			<Page>
				<EmptyState
					title="Term not found"
					description="It may have been removed or renamed by a regeneration."
					action={
						<Button asChild variant="secondary">
							<Link to="/glossary">Back to glossary</Link>
						</Button>
					}
				/>
			</Page>
		);
	const t = term.data;
	const editable = canEdit(t.owner_id);
	const certifiedAttrs = attrs.data?.filter((a) => a.certified).length ?? 0;

	return (
		<Page>
			<header className="grid gap-4 pb-6">
				<div className="flex flex-wrap items-start gap-4">
					<span className="grid size-11 place-items-center rounded-xl bg-e-term/12 text-e-term">
						<EntityIcon type="Term" className="size-5" />
					</span>
					<div className="min-w-0 flex-1">
						<div className="flex items-center gap-2">
							<h1 className="min-w-0 max-w-xl">
								<InlineEdit
									label="term name"
									value={t.name}
									disabled={!editable}
									onSave={(name) => save(t, { name }, 'Term renamed')}
									textClassName="font-semibold text-2xl tracking-tight"
								/>
							</h1>
							<CertifyToggle
								label="name"
								certified={t.name_certified}
								disabled={!editable}
								onToggle={(v) => save(t, { name_certified: v })}
							/>
						</div>
						<div className="mt-1.5 flex flex-wrap items-center gap-2 text-fg-muted text-sm">
							<CertBadge value={t.certification as never} />
							<ZoneChips zones={t.zones} max={4} />
							<span>· Updated {timeAgo(t.modified)}</span>
						</div>
					</div>
					<div className="flex items-center gap-2">
						<Button variant="secondary" asChild>
							<Link to="/graph" search={{ focus: t.id } as never}>
								<Network /> View in graph
							</Link>
						</Button>
						{can('chat', 'use') && (
							<Button variant="secondary" asChild>
								<Link to="/ask" search={{ new: true, q: `Tell me about ${t.name}` } as never}>
									<MessagesSquare /> Ask
								</Link>
							</Button>
						)}
					</div>
				</div>
			</header>

			<Tabs
				value={tab}
				onValueChange={(v) =>
					navigate({ search: { tab: v === 'overview' ? undefined : (v as never) }, replace: true })
				}
			>
				<TabsList>
					<TabsTrigger value="overview">Overview</TabsTrigger>
					<TabsTrigger value="attributes" count={attrs.data?.length}>
						Attributes
					</TabsTrigger>
					<TabsTrigger value="metrics" count={metrics.data?.length}>
						Metrics
					</TabsTrigger>
					<TabsTrigger value="relationships" count={(t.related_terms?.length ?? 0) + (t.tables?.length ?? 0)}>
						Relationships
					</TabsTrigger>
				</TabsList>

				<TabsContent value="overview" className="grid gap-5 pt-5 @3xl:grid-cols-[minmax(0,1fr)_20rem]">
					<Card className="p-5">
						<div className="mb-2 flex items-center justify-between">
							<h2 className="font-medium text-fg-subtle text-xs uppercase tracking-wider">Definition</h2>
							<CertifyToggle
								label="description"
								certified={t.description_certified}
								disabled={!editable || !t.description}
								onToggle={(v) => save(t, { description_certified: v })}
							/>
						</div>
						<InlineEdit
							label="description"
							multiline
							value={t.description}
							disabled={!editable}
							placeholder="Write a clear business definition. Agents and analysts will rely on it."
							onSave={(description) => save(t, { description }, 'Definition saved')}
							textClassName="text-[0.9375rem] leading-relaxed"
						/>
						{!!t.synonyms?.length && (
							<div className="mt-5">
								<h3 className="mb-2 font-medium text-fg-subtle text-xs uppercase tracking-wider">Synonyms</h3>
								<div className="flex flex-wrap gap-1.5">
									{t.synonyms.map((s) => (
										<span key={s} className="rounded-md bg-muted px-2 py-0.5 text-sm">
											{s}
										</span>
									))}
								</div>
							</div>
						)}
						<div className="mt-6 grid grid-cols-3 gap-3">
							<Stat
								label="Attributes"
								value={attrs.data?.length}
								hint={`${certifiedAttrs} certified`}
								onClick={() => navigate({ search: { tab: 'attributes' } })}
							/>
							<Stat
								label="Metrics"
								value={metrics.data?.length}
								hint={`${metrics.data?.filter((m) => m.certified).length ?? 0} certified`}
								onClick={() => navigate({ search: { tab: 'metrics' } })}
							/>
							<Stat
								label="Related terms"
								value={t.related_terms?.length}
								hint={`${t.tables?.length ?? 0} tables`}
								onClick={() => navigate({ search: { tab: 'relationships' } })}
							/>
						</div>
					</Card>
					<Card className="grid content-start gap-4 p-5 text-sm">
						<Meta label="Owner">
							<OwnerPicker
								value={t.owner_id}
								disabled={!editable}
								onChange={(owner_id) => save(t, { owner_id }, 'Owner updated')}
								className="-ml-2 w-full"
							/>
						</Meta>
						<Meta label="Tags">
							<TagEditor type="term" id={t.id} tags={t.tags ?? []} />
						</Meta>
						<Meta label="Schemas">{(t.schema_names as string[] | undefined)?.join(', ') || '—'}</Meta>
						<Meta label="Created">
							{formatDate(t.created)}
							{t.created_by_user?.name && <span className="text-fg-muted"> by {t.created_by_user.name}</span>}
						</Meta>
						<Meta label="Last modified">
							{formatDate(t.modified, true)}
							{t.modified_by_user?.name && (
								<span className="text-fg-muted"> by {t.modified_by_user.name}</span>
							)}
						</Meta>
					</Card>
				</TabsContent>

				<TabsContent value="attributes" className="pt-5">
					<AttributesTable rows={attrs.data ?? []} loading={attrs.isLoading} editable={editable} />
				</TabsContent>

				<TabsContent value="metrics" className="grid gap-3 pt-5">
					<div className="flex items-center justify-between">
						<p className="text-fg-muted text-sm">
							Reusable SQL calculations agents can use when answering questions about {t.name}.
						</p>
						{editable && (
							<Button onClick={() => setMetric({ name: '', description: '', expression: '', term_id: t.id })}>
								<Plus /> New metric
							</Button>
						)}
					</div>
					{metrics.data?.length === 0 && (
						<EmptyState
							compact
							icon={<Sigma />}
							title="No metrics yet"
							description="Add a metric such as a total, ratio or count so every agent computes it the same way."
						/>
					)}
					{metrics.data?.map((m) => (
						<MetricCard
							key={m.id}
							m={m}
							editable={canEdit(m.owner_id)}
							onEdit={() =>
								setMetric({
									id: m.id,
									name: m.name ?? '',
									description: m.description ?? '',
									expression: m.expression ?? '',
									term_id: t.id,
								})
							}
						/>
					))}
				</TabsContent>

				<TabsContent value="relationships" className="grid gap-5 pt-5 @2xl:grid-cols-2">
					<Card className="p-5">
						<h2 className="mb-3 font-medium text-sm">Represents tables</h2>
						{t.tables?.map((tb) => (
							<LinkRow
								key={tb.id}
								type="Table"
								name={tb.name}
								onClick={() =>
									useUi
										.getState()
										.inspect({ kind: 'table', id: tb.id, hint: { schemaId: tb.schema_id ?? undefined } })
								}
							/>
						))}
						{!t.tables?.length && (
							<p className="text-fg-subtle text-sm">
								Not linked to any table. Link one in the graph's edit mode.
							</p>
						)}
					</Card>
					<Card className="p-5">
						<h2 className="mb-3 font-medium text-sm">Related terms</h2>
						{t.related_terms?.map((r) => (
							<Link key={r.id} to="/glossary/$termId" params={{ termId: r.id }} className="block">
								<LinkRow type="Term" name={r.name} meta={r.description ?? undefined} />
							</Link>
						))}
						{!t.related_terms?.length && <p className="text-fg-subtle text-sm">No related terms.</p>}
					</Card>
				</TabsContent>
			</Tabs>

			{metric && (
				<MetricEditor
					open
					onOpenChange={(o) => !o && setMetric(null)}
					initial={metric}
					termName={t.name ?? undefined}
				/>
			)}
		</Page>
	);
}

function Stat({
	label,
	value,
	hint,
	onClick,
}: {
	label: string;
	value?: number;
	hint: string;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="rounded-lg border border-border p-3 text-left outline-none transition-colors hover:border-border-strong hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
		>
			<div className="font-semibold text-xl tabular-nums">{value ?? '—'}</div>
			<div className="text-fg text-sm">{label}</div>
			<div className="text-fg-subtle text-xs">{hint}</div>
		</button>
	);
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div className="grid gap-1">
			<span className="text-fg-subtle text-xs">{label}</span>
			<div>{children}</div>
		</div>
	);
}

function AttributesTable({
	rows,
	loading,
	editable,
}: {
	rows: ColumnAttribute[];
	loading: boolean;
	editable: boolean;
}) {
	const save = useAttributeSave();
	const inspect = useUi((s) => s.inspect);
	if (loading) return <Skeleton className="h-64 w-full" />;
	if (!rows.length)
		return (
			<EmptyState
				compact
				icon={<Tag />}
				title="No attributes"
				description="Attributes are generated from the columns of the tables this term represents."
			/>
		);
	return (
		<div className="overflow-x-auto rounded-xl border border-border bg-surface">
			<table className="w-full min-w-[56rem] text-sm">
				<thead className="bg-bg-subtle text-left text-fg-muted text-xs">
					<tr>
						<th className="px-4 py-2.5 font-medium">Attribute</th>
						<th className="px-4 py-2.5 font-medium">Description</th>
						<th className="px-4 py-2.5 font-medium">Source</th>
						<th className="px-4 py-2.5 font-medium">Samples</th>
						<th className="px-4 py-2.5 text-right font-medium">Status</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((a) => {
						const attr = a as ColumnAttribute & { term_id: string };
						return (
							<tr key={a.id} className="border-border border-t align-top hover:bg-muted/30">
								<td className="w-56 px-4 py-2.5">
									<InlineEdit
										label={`name of ${a.name}`}
										value={a.name}
										disabled={!editable}
										onSave={(name) => save(attr, { name })}
										textClassName="font-medium"
									/>
									<span className="font-mono text-[0.6875rem] text-fg-subtle">{a.datatype}</span>
								</td>
								<td className="px-4 py-2.5">
									<InlineEdit
										label={`description of ${a.name}`}
										multiline
										value={a.description}
										disabled={!editable}
										onSave={(description) => save(attr, { description })}
										textClassName="text-fg-muted"
										placeholder="Add a description"
									/>
								</td>
								<td className="w-52 px-4 py-2.5">
									<button
										type="button"
										className="text-left font-mono text-xs hover:text-accent"
										onClick={() =>
											a.primary_column &&
											inspect({
												kind: 'column',
												id: a.primary_column.id,
												hint: { tableId: a.primary_column.table_id ?? undefined },
											})
										}
									>
										{a.primary_column?.table_name}.{a.source_column}
									</button>
									{!!a.referenced_columns?.length && (
										<div className="text-fg-subtle text-xs">+{a.referenced_columns.length} semantic FK</div>
									)}
								</td>
								<td className="w-56 px-4 py-2.5">
									<SampleValues values={a.sample_values} />
								</td>
								<td className="w-32 px-4 py-2.5 text-right">
									<CertifyToggle
										label={a.name ?? 'attribute'}
										certified={a.certified}
										disabled={!editable}
										onToggle={(certified) =>
											save(attr, { certified }, certified ? 'Attribute certified' : 'Certification removed')
										}
									/>
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}

function MetricCard({ m, editable, onEdit }: { m: SqlAttribute; editable: boolean; onEdit: () => void }) {
	const save = useMetricSave();
	return (
		<Card className="p-4">
			<div className="flex items-start gap-3">
				<EntityIcon type="SqlAttribute" boxed />
				<div className="min-w-0 flex-1">
					<div className="flex items-center gap-2">
						<h3 className="font-medium">{m.name}</h3>
						{m.source === 'manual' && (
							<span className="rounded bg-muted px-1.5 text-[0.6875rem] text-fg-muted">Manual</span>
						)}
					</div>
					<p className="mt-0.5 text-fg-muted text-sm">{m.description || 'No description.'}</p>
				</div>
				<CertifyToggle
					label={m.name ?? 'metric'}
					certified={m.certified}
					disabled={!editable}
					onToggle={(certified) => save(m, { certified })}
				/>
				{editable && (
					<Button size="sm" variant="ghost" onClick={onEdit}>
						<Pencil /> Edit
					</Button>
				)}
			</div>
			<SqlBlock value={m.expression ?? ''} className="mt-3" maxHeight="140px" />
		</Card>
	);
}
