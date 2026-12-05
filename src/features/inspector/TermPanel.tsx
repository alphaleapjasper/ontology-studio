import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTerm, useTermAttributes, useTermMetrics } from '@/api/hooks/terms';
import { EmptyState } from '@/components/EmptyState';
import { CertBadge } from '@/components/semantic/CertBadge';
import { CertifyToggle, InlineEdit } from '@/components/semantic/InlineEdit';
import { OwnerPicker } from '@/components/semantic/OwnerPicker';
import { TagEditor } from '@/components/semantic/TagPicker';
import { ZoneChips } from '@/components/semantic/ZoneChips';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { useUi } from '@/lib/ui-store';
import { useCanEdit, useTermSave } from '../semantic/edit';
import { MetricEditor } from '../semantic/MetricEditor';
import { LinkRow, ListSkeleton, PanelSkeleton, Prop, Props, Section, ShowMore } from './parts';

export function TermPanel({ id }: { id: string }) {
	const term = useTerm(id);
	const attrs = useTermAttributes(id);
	const metrics = useTermMetrics(id);
	const inspect = useUi((s) => s.inspect);
	const canEdit = useCanEdit();
	const save = useTermSave();
	const [metricOpen, setMetricOpen] = useState(false);

	if (term.isLoading) return <PanelSkeleton />;
	if (!term.data)
		return (
			<EmptyState compact title="Term not found" description="It may have been removed by a regeneration." />
		);
	const t = term.data;
	const editable = canEdit(t.owner_id);

	return (
		<>
			<div className="grid gap-3 px-5 pt-1 pb-4">
				<div className="flex items-start gap-2">
					<InlineEdit
						label="term name"
						value={t.name}
						disabled={!editable}
						onSave={(name) => save(t, { name }, 'Term renamed')}
						textClassName="font-semibold text-lg tracking-tight"
						className="flex-1"
					/>
					<CertifyToggle
						label="name"
						certified={t.name_certified}
						disabled={!editable}
						onToggle={(v) => save(t, { name_certified: v }, v ? 'Name certified' : 'Certification removed')}
					/>
				</div>
				<div className="flex flex-wrap items-center gap-1.5">
					<CertBadge value={t.certification as never} />
					<ZoneChips zones={t.zones} max={3} />
				</div>
				{!!t.synonyms?.length && (
					<p className="text-fg-muted text-xs">
						Also known as <span className="text-fg">{t.synonyms.join(', ')}</span>
					</p>
				)}
				<div className="flex items-start gap-2">
					<InlineEdit
						label="description"
						multiline
						value={t.description}
						placeholder="Describe what this term means to the business"
						disabled={!editable}
						onSave={(description) => save(t, { description }, 'Description saved')}
						textClassName="text-fg-muted text-sm leading-relaxed"
						className="flex-1"
					/>
					<CertifyToggle
						label="description"
						certified={t.description_certified}
						disabled={!editable || !t.description}
						onToggle={(v) =>
							save(t, { description_certified: v }, v ? 'Description certified' : 'Certification removed')
						}
					/>
				</div>
			</div>

			<Section title="Properties">
				<Props>
					<Prop label="Owner">
						<OwnerPicker
							value={t.owner_id}
							disabled={!editable}
							onChange={(owner_id) => save(t, { owner_id }, 'Owner updated')}
							className="-ml-2"
						/>
					</Prop>
					<Prop label="Tags">
						<TagEditor type="term" id={t.id} tags={t.tags ?? []} />
					</Prop>
					<Prop label="Schemas">
						<span className="text-sm">{(t.schema_names as string[] | undefined)?.join(', ') || '—'}</span>
					</Prop>
				</Props>
			</Section>

			<Section title="Represents" count={t.tables?.length ?? 0}>
				{t.tables?.length ? (
					<ShowMore
						items={t.tables}
						render={(tb) => (
							<LinkRow
								key={tb.id}
								type="Table"
								name={tb.name}
								onClick={() =>
									inspect(
										{ kind: 'table', id: tb.id, hint: { schemaId: tb.schema_id ?? undefined } },
										{ push: true },
									)
								}
							/>
						)}
					/>
				) : (
					<p className="text-fg-subtle text-sm">Not linked to any table.</p>
				)}
			</Section>

			<Section title="Attributes" count={attrs.data?.length}>
				{attrs.isLoading ? (
					<ListSkeleton />
				) : attrs.data?.length ? (
					<ShowMore
						items={attrs.data}
						render={(a) => (
							<LinkRow
								key={a.id}
								type="ColumnAttribute"
								name={a.name}
								meta={
									a.source_column ? `${a.primary_column?.table_name ?? ''}.${a.source_column}` : undefined
								}
								trailing={<CertBadge value={a.certified} compact />}
								onClick={() =>
									inspect({ kind: 'column-attribute', id: a.id, hint: { termId: t.id } }, { push: true })
								}
							/>
						)}
					/>
				) : (
					<p className="text-fg-subtle text-sm">No attributes yet.</p>
				)}
			</Section>

			<Section
				title="Metrics"
				count={metrics.data?.length}
				action={
					editable && (
						<Button size="xs" variant="ghost" onClick={() => setMetricOpen(true)}>
							<Plus /> Add
						</Button>
					)
				}
			>
				{metrics.isLoading ? (
					<ListSkeleton rows={2} />
				) : metrics.data?.length ? (
					<ShowMore
						items={metrics.data}
						render={(m) => (
							<LinkRow
								key={m.id}
								type="SqlAttribute"
								name={m.name}
								meta={m.expression ?? undefined}
								trailing={<CertBadge value={m.certified} compact />}
								onClick={() =>
									inspect({ kind: 'sql-attribute', id: m.id, hint: { termId: t.id } }, { push: true })
								}
							/>
						)}
					/>
				) : (
					<p className="text-fg-subtle text-sm">No metrics. Add one to give agents a trusted calculation.</p>
				)}
			</Section>

			{!!t.related_terms?.length && (
				<Section title="Related terms" count={t.related_terms.length}>
					<ShowMore
						items={t.related_terms}
						render={(r) => (
							<LinkRow
								key={r.id}
								type="Term"
								name={r.name}
								meta={r.description ?? undefined}
								onClick={() => inspect({ kind: 'term', id: r.id }, { push: true })}
							/>
						)}
					/>
				</Section>
			)}

			<Section title="History">
				<Props>
					<Prop label="Created">
						<span className="text-sm">
							{formatDate(t.created, true)}
							{t.created_by_user?.name ? ` · ${t.created_by_user.name}` : ''}
						</span>
					</Prop>
					<Prop label="Modified">
						<span className="text-sm">
							{formatDate(t.modified, true)}
							{t.modified_by_user?.name ? ` · ${t.modified_by_user.name}` : ''}
						</span>
					</Prop>
				</Props>
			</Section>

			<MetricEditor
				open={metricOpen}
				onOpenChange={setMetricOpen}
				termName={t.name ?? undefined}
				initial={{ name: '', description: '', expression: '', term_id: t.id }}
			/>
		</>
	);
}
