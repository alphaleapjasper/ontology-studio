import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDetails } from '@/api/hooks/graph';
import { useDeleteSqlAttribute, useSqlAttribute } from '@/api/hooks/terms';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { SqlBlock } from '@/components/SqlEditor';
import { CertBadge } from '@/components/semantic/CertBadge';
import { CertifyToggle, InlineEdit } from '@/components/semantic/InlineEdit';
import { OwnerPicker } from '@/components/semantic/OwnerPicker';
import { TagEditor } from '@/components/semantic/TagPicker';
import { ZoneChips } from '@/components/semantic/ZoneChips';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { useUi } from '@/lib/ui-store';
import { useAttributeSave, useCanEdit, useMetricSave, useNodeSave } from '../semantic/edit';
import { MetricEditor } from '../semantic/MetricEditor';
import { useAttribute, useColumnSummary, useTableSummary } from './lookups';
import { LinkRow, ListSkeleton, PanelSkeleton, Prop, Props, SampleValues, Section, ShowMore } from './parts';

export function AttributePanel({ id, termHint }: { id: string; termHint?: string }) {
	const { attribute: a, details, isLoading } = useAttribute(id, termHint);
	const inspect = useUi((s) => s.inspect);
	const canEdit = useCanEdit();
	const save = useAttributeSave();
	if (isLoading) return <PanelSkeleton />;
	if (!a) return <EmptyState compact title="Attribute not found" />;
	const editable = canEdit(null);
	const attr = a as typeof a & { term_id: string };
	return (
		<>
			<div className="grid gap-3 px-5 pt-1 pb-4">
				<InlineEdit
					label="attribute name"
					value={a.name}
					disabled={!editable}
					onSave={(name) => save(attr, { name }, 'Attribute renamed')}
					textClassName="font-semibold text-lg tracking-tight"
				/>
				<div className="flex flex-wrap items-center gap-1.5">
					<CertifyToggle
						label="attribute"
						certified={a.certified}
						disabled={!editable}
						onToggle={(v) =>
							save(attr, { certified: v }, v ? 'Attribute certified' : 'Certification removed')
						}
					/>
					<ZoneChips zones={a.zones} />
				</div>
				<InlineEdit
					label="description"
					multiline
					value={a.description}
					placeholder="Describe this attribute"
					disabled={!editable}
					onSave={(description) => save(attr, { description }, 'Description saved')}
					textClassName="text-fg-muted text-sm leading-relaxed"
				/>
			</div>
			<Section title="Properties">
				<Props>
					<Prop label="Term">
						{a.term_name ? (
							<button
								type="button"
								className="text-accent text-sm hover:underline"
								onClick={() => inspect({ kind: 'term', id: String(a.term_id) }, { push: true })}
							>
								{a.term_name}
							</button>
						) : (
							'—'
						)}
					</Prop>
					<Prop label="Data type">
						<span className="font-mono text-xs">{a.datatype ?? '—'}</span>
					</Prop>
					<Prop label="Tags">
						<TagEditor type="column_attribute" id={a.id} tags={a.tags ?? []} />
					</Prop>
					<Prop label="Samples">
						<SampleValues values={a.sample_values} />
					</Prop>
				</Props>
			</Section>
			<Section title="Source columns" count={details.data?.columns?.length}>
				{details.data?.columns?.length ? (
					<ShowMore
						items={details.data.columns}
						render={(c) => (
							<LinkRow
								key={c.id}
								type="Column"
								name={`${c.table_name}.${c.name}`}
								meta={
									c.relationship_types?.includes('SEMANTIC_FK') ? 'Semantic foreign key' : 'Primary source'
								}
								onClick={() =>
									inspect({ kind: 'column', id: c.id, hint: { tableId: c.table_id } }, { push: true })
								}
							/>
						)}
					/>
				) : (
					<ListSkeleton rows={1} />
				)}
			</Section>
		</>
	);
}

export function MetricPanel({ id }: { id: string }) {
	const m = useSqlAttribute(id);
	const inspect = useUi((s) => s.inspect);
	const canEdit = useCanEdit();
	const save = useMetricSave();
	const del = useDeleteSqlAttribute();
	const [editOpen, setEditOpen] = useState(false);
	const [confirm, setConfirm] = useState(false);
	if (m.isLoading) return <PanelSkeleton />;
	if (!m.data) return <EmptyState compact title="Metric not found" />;
	const x = m.data;
	const editable = canEdit(x.owner_id);
	return (
		<>
			<div className="grid gap-3 px-5 pt-1 pb-4">
				<InlineEdit
					label="metric name"
					value={x.name}
					disabled={!editable}
					onSave={(name) => save(x, { name }, 'Metric renamed')}
					textClassName="font-semibold text-lg tracking-tight"
				/>
				<div className="flex flex-wrap items-center gap-1.5">
					<CertifyToggle
						label="metric"
						certified={x.certified}
						disabled={!editable}
						onToggle={(v) => save(x, { certified: v }, v ? 'Metric certified' : 'Certification removed')}
					/>
					<span className="rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] text-fg-muted capitalize">
						{x.source === 'manual' ? 'Created manually' : `Generated · ${x.source}`}
					</span>
				</div>
				<InlineEdit
					label="description"
					multiline
					value={x.description}
					placeholder="Explain what this number means"
					disabled={!editable}
					onSave={(description) => save(x, { description }, 'Description saved')}
					textClassName="text-fg-muted text-sm leading-relaxed"
				/>
			</div>
			<Section
				title="Expression"
				action={
					editable && (
						<Button size="xs" variant="ghost" onClick={() => setEditOpen(true)}>
							<Pencil /> Edit SQL
						</Button>
					)
				}
			>
				<SqlBlock value={x.expression ?? ''} />
			</Section>
			<Section title="Properties">
				<Props>
					<Prop label="Term">
						{x.term_name ? (
							<button
								type="button"
								className="text-accent text-sm hover:underline"
								onClick={() => inspect({ kind: 'term', id: x.term_id! }, { push: true })}
							>
								{x.term_name}
							</button>
						) : (
							'—'
						)}
					</Prop>
					<Prop label="Owner">
						<OwnerPicker
							value={x.owner_id}
							disabled={!editable}
							onChange={(owner_id) => save(x, { owner_id }, 'Owner updated')}
							className="-ml-2"
						/>
					</Prop>
					<Prop label="Tags">
						<TagEditor type="sql_attribute" id={x.id} tags={x.tags ?? []} />
					</Prop>
					<Prop label="Database">
						<span className="text-sm">{x.database_name ?? '—'}</span>
					</Prop>
				</Props>
			</Section>
			{editable && (
				<Section title="Danger zone">
					<Button size="sm" variant="danger-ghost" onClick={() => setConfirm(true)}>
						<Trash2 /> Delete metric
					</Button>
				</Section>
			)}
			<MetricEditor
				open={editOpen}
				onOpenChange={setEditOpen}
				termName={x.term_name ?? undefined}
				initial={{
					id: x.id,
					name: x.name ?? '',
					description: x.description ?? '',
					expression: x.expression ?? '',
					term_id: x.term_id ?? '',
				}}
				onSaved={() => m.refetch()}
			/>
			<ConfirmDialog
				open={confirm}
				onOpenChange={setConfirm}
				title={`Delete “${x.name}”?`}
				description="Agents will no longer be able to use this metric. This can't be undone."
				confirmLabel="Delete"
				destructive
				loading={del.isPending}
				onConfirm={async () => {
					await del.mutateAsync(x.id);
					toast.success('Metric deleted');
					setConfirm(false);
					useUi.getState().inspect(null);
				}}
			/>
		</>
	);
}

type TableDetails = {
	terms?: { id: string; name: string; description?: string | null }[];
	queries?: { id: string; sql: string }[];
};

export function TablePanel({ id, schemaHint }: { id: string; schemaHint?: string }) {
	const { columns, table, isLoading } = useTableSummary(id, schemaHint);
	const details = useDetails<TableDetails>('tables', id);
	const inspect = useUi((s) => s.inspect);
	const canEdit = useCanEdit();
	const save = useNodeSave();
	if (columns.isLoading) return <PanelSkeleton />;
	if (!columns.data) return <EmptyState compact title="Table not found" />;
	const c = columns.data;
	const editable = !!table && canEdit(table.owner_id);
	return (
		<>
			<div className="grid gap-3 px-5 pt-1 pb-4">
				<div>
					<h2 className="font-mono font-semibold text-lg tracking-tight">{c.table_name}</h2>
					<p className="text-fg-subtle text-xs">
						{c.database_name} / {c.schema_name} · {c.table_type === 'view' ? 'View' : 'Table'}
					</p>
				</div>
				{table ? (
					<div className="flex items-start gap-2">
						<InlineEdit
							label="description"
							multiline
							value={table.description}
							placeholder="Describe what this table holds"
							disabled={!editable}
							onSave={(description) => save(table, { description }, 'Description saved')}
							textClassName="text-fg-muted text-sm leading-relaxed"
							className="flex-1"
						/>
						<CertifyToggle
							label="description"
							certified={table.description_certified}
							disabled={!editable || !table.description}
							onToggle={(v) =>
								save(
									table,
									{ description_certified: v },
									v ? 'Description certified' : 'Certification removed',
								)
							}
						/>
					</div>
				) : isLoading ? (
					<ListSkeleton rows={1} />
				) : null}
			</div>
			{table && (
				<Section title="Properties">
					<Props>
						<Prop label="Owner">
							<OwnerPicker
								value={table.owner_id}
								disabled={!editable}
								onChange={(owner_id) => save(table, { owner_id }, 'Owner updated')}
								className="-ml-2"
							/>
						</Prop>
						<Prop label="Tags">
							<TagEditor type="table" id={table.id} tags={table.tags ?? []} />
						</Prop>
						<Prop label="Usage">
							<span className="text-sm">
								{formatNumber(table.sql_count)} queries · {formatNumber(table.terms_count)} terms
							</span>
						</Prop>
					</Props>
				</Section>
			)}
			<Section title="Terms" count={details.data?.terms?.length}>
				{details.isLoading ? (
					<ListSkeleton rows={1} />
				) : details.data?.terms?.length ? (
					<ShowMore
						items={details.data.terms}
						render={(t) => (
							<LinkRow
								key={t.id}
								type="Term"
								name={t.name}
								meta={t.description ?? undefined}
								onClick={() => inspect({ kind: 'term', id: t.id }, { push: true })}
							/>
						)}
					/>
				) : (
					<p className="text-fg-subtle text-sm">No term represents this table yet.</p>
				)}
			</Section>
			<Section title="Columns" count={c.columns_count ?? c.columns?.length}>
				<ShowMore
					items={c.columns ?? []}
					limit={10}
					render={(col) => (
						<LinkRow
							key={col.id}
							type="Column"
							name={col.column_name}
							meta={col.data_type}
							trailing={col.description_certified ? <CertBadge value compact /> : undefined}
							onClick={() => inspect({ kind: 'column', id: col.id, hint: { tableId: id } }, { push: true })}
						/>
					)}
				/>
			</Section>
			{!!details.data?.queries?.length && (
				<Section title="Example queries" count={details.data.queries.length}>
					<SqlBlock value={details.data.queries[0]!.sql} maxHeight="160px" />
				</Section>
			)}
		</>
	);
}

export function ColumnPanel({ id, tableHint }: { id: string; tableHint?: string }) {
	const { details, column, table, tableId, isLoading } = useColumnSummary(id, tableHint);
	const inspect = useUi((s) => s.inspect);
	const canEdit = useCanEdit();
	const save = useNodeSave();
	if (isLoading) return <PanelSkeleton />;
	const editable = canEdit(null);
	const d = details.data;
	return (
		<>
			<div className="grid gap-3 px-5 pt-1 pb-4">
				<div>
					<h2 className="font-mono font-semibold text-lg tracking-tight">
						{column?.column_name ?? 'Column'}
					</h2>
					{table && (
						<button
							type="button"
							className="text-fg-subtle text-xs hover:text-accent"
							onClick={() => tableId && inspect({ kind: 'table', id: tableId }, { push: true })}
						>
							{table.database_name} / {table.schema_name} / {table.table_name}
						</button>
					)}
				</div>
				{column && (
					<div className="flex items-start gap-2">
						<InlineEdit
							label="description"
							multiline
							value={column.description}
							placeholder="Describe this column"
							disabled={!editable}
							onSave={(description) => save(column, { description }, 'Description saved')}
							textClassName="text-fg-muted text-sm leading-relaxed"
							className="flex-1"
						/>
						<CertifyToggle
							label="description"
							certified={column.description_certified}
							disabled={!editable || !column.description}
							onToggle={(v) =>
								save(
									column,
									{ description_certified: v },
									v ? 'Description certified' : 'Certification removed',
								)
							}
						/>
					</div>
				)}
			</div>
			{column && (
				<Section title="Properties">
					<Props>
						<Prop label="Data type">
							<span className="font-mono text-xs">{column.data_type}</span>
						</Prop>
						<Prop label="Constraints">
							<span className="text-sm">
								{[column.is_unique && 'Unique', column.is_nullable === false && 'Not null']
									.filter(Boolean)
									.join(' · ') || '—'}
							</span>
						</Prop>
						<Prop label="Tags">
							<TagEditor type="column" id={column.id} tags={column.tags ?? []} />
						</Prop>
						<Prop label="Samples">
							<SampleValues values={column.sample_values} />
						</Prop>
					</Props>
				</Section>
			)}
			<Section title="Semantics">
				{d?.column_attribute ? (
					<LinkRow
						type="ColumnAttribute"
						name={d.column_attribute.name}
						meta="Attribute sourced from this column"
						onClick={() => inspect({ kind: 'column-attribute', id: d.column_attribute!.id }, { push: true })}
					/>
				) : (
					<p className="text-fg-subtle text-sm">No attribute is sourced from this column.</p>
				)}
			</Section>
			{(d?.foreign_key_column || !!d?.referencing_columns?.length) && (
				<Section title="Relationships">
					{d?.foreign_key_column && (
						<LinkRow
							type="Column"
							name={`${d.foreign_key_column.table_name}.${d.foreign_key_column.name}`}
							meta="References (foreign key)"
							onClick={() =>
								inspect(
									{
										kind: 'column',
										id: d.foreign_key_column!.id!,
										hint: { tableId: d.foreign_key_column!.table_id },
									},
									{ push: true },
								)
							}
						/>
					)}
					{d?.referencing_columns?.map((r) => (
						<LinkRow
							key={r.id}
							type="Column"
							name={`${r.table_name}.${r.name}`}
							meta="Referenced by"
							onClick={() =>
								inspect({ kind: 'column', id: r.id!, hint: { tableId: r.table_id } }, { push: true })
							}
						/>
					))}
				</Section>
			)}
		</>
	);
}
