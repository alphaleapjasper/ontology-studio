import { createFileRoute, Link } from '@tanstack/react-router';
import { MoreHorizontal, Pencil, Plus, Tags, Trash2, Wand2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import {
	useCreateTag,
	useDeleteTag,
	useRenameTag,
	useTagObject,
	useTags,
	useTagTargets,
} from '@/api/hooks/governance';
import { usePermission } from '@/api/hooks/session';
import type { TagItem } from '@/api/types';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/FacetFilter';
import { Page, PageHeader } from '@/components/PageHeader';
import { InlineEdit } from '@/components/semantic/InlineEdit';
import { TagChip } from '@/components/semantic/TagPicker';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { useOpenSearchItem } from '@/features/search/open';
import { cn } from '@/lib/cn';
import { EntityIcon } from '@/lib/entities';
import { formatNumber, timeAgo } from '@/lib/format';
import { spring } from '@/lib/motion';

export const Route = createFileRoute('/_app/governance/tags')({
	staticData: { crumb: 'Tags' },
	validateSearch: z.object({ tag: z.string().optional().catch(undefined) }),
	component: TagsPage,
});

const typeOf: Record<string, string> = {
	term: 'Term',
	table: 'Table',
	column: 'Column',
	column_attribute: 'ColumnAttribute',
	sql_attribute: 'SqlAttribute',
	schema: 'Schema',
	database: 'Database',
};

function TagsPage() {
	const { tag } = Route.useSearch();
	const navigate = Route.useNavigate();
	const can = usePermission();
	const manage = can('tag', 'manage');
	const tags = useTags();
	const create = useCreateTag();
	const [q, setQ] = useState('');
	const [adding, setAdding] = useState(false);
	const [name, setName] = useState('');
	const list = (tags.data?.items ?? []).filter((t) => !q || t.name.toLowerCase().includes(q.toLowerCase()));
	const selected = tags.data?.items.find((t) => t.id === tag) ?? null;
	const select = (id?: string) => navigate({ search: { tag: id }, replace: true });

	const submit = () => {
		if (!name.trim()) return;
		create.mutate(name.trim(), {
			onSuccess: (t) => {
				setName('');
				setAdding(false);
				select(t.id);
				toast.success(`Tag “${t.name}” created`);
			},
			onError: (e) => toast.error((e as Error).message),
		});
	};

	return (
		<Page wide>
			<PageHeader
				icon={<Tags />}
				title="Tags"
				description="Label anything in the model — terms, attributes, metrics, tables and columns. Agents and search can filter by tag, and rules apply tags automatically."
				actions={
					<>
						<Button variant="secondary" asChild>
							<Link to="/governance/rules">
								<Wand2 /> Rules
							</Link>
						</Button>
						{manage && (
							<Button onClick={() => setAdding(true)}>
								<Plus /> New tag
							</Button>
						)}
					</>
				}
			/>
			<div className="grid gap-4 @3xl:grid-cols-[22rem_1fr]">
				<Card className="flex max-h-[calc(100vh-14rem)] min-h-80 flex-col overflow-hidden">
					<div className="border-border border-b p-2">
						<SearchInput value={q} onChange={setQ} placeholder="Filter tags…" className="h-8" />
					</div>
					<AnimatePresence initial={false}>
						{adding && (
							<motion.form
								initial={{ height: 0, opacity: 0 }}
								animate={{ height: 'auto', opacity: 1 }}
								exit={{ height: 0, opacity: 0 }}
								transition={spring.snappy}
								className="overflow-hidden border-border border-b"
								onSubmit={(e) => {
									e.preventDefault();
									submit();
								}}
							>
								<div className="flex gap-2 p-2">
									<Input
										autoFocus
										value={name}
										onChange={(e) => setName(e.target.value)}
										placeholder="Tag name"
										onKeyDown={(e) => e.key === 'Escape' && setAdding(false)}
										className="h-8"
									/>
									<Button size="sm" type="submit" disabled={!name.trim()} loading={create.isPending}>
										Add
									</Button>
									<Button
										size="icon-sm"
										variant="ghost"
										type="button"
										aria-label="Cancel"
										onClick={() => setAdding(false)}
									>
										<X />
									</Button>
								</div>
							</motion.form>
						)}
					</AnimatePresence>
					<ul className="flex-1 overflow-y-auto p-1.5">
						{tags.isLoading &&
							[0, 1, 2, 3].map((i) => (
								<li key={i} className="p-2">
									<Skeleton className="h-5" />
								</li>
							))}
						{list.map((t) => (
							<li key={t.id}>
								<button
									type="button"
									onClick={() => select(t.id)}
									className={cn(
										'relative flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors',
										tag === t.id ? 'bg-accent-soft' : 'hover:bg-muted',
									)}
								>
									<TagChip name={t.name} />
									<span className="ml-auto text-fg-subtle text-xs tabular-nums">
										{formatNumber(t.usage_count ?? 0)}
									</span>
								</button>
							</li>
						))}
						{!tags.isLoading && !list.length && (
							<EmptyState compact icon={<Tags />} title={q ? 'No matching tags' : 'No tags yet'} />
						)}
					</ul>
				</Card>
				<div className="min-w-0">
					{selected ? (
						<TagDetail key={selected.id} tag={selected} manage={manage} onDeleted={() => select(undefined)} />
					) : (
						<Card className="grid h-full min-h-80 place-items-center">
							<EmptyState
								icon={<Tags />}
								title="Select a tag"
								description="See everything it labels, rename it, or remove it from items."
							/>
						</Card>
					)}
				</div>
			</div>
		</Page>
	);
}

function TagDetail({
	tag,
	manage,
	onDeleted,
}: {
	tag: { id: string; name: string; created?: string; usage_count?: number };
	manage: boolean;
	onDeleted: () => void;
}) {
	const targets = useTagTargets(tag.id);
	const rename = useRenameTag();
	const del = useDeleteTag();
	const untag = useTagObject();
	const open = useOpenSearchItem();
	const [confirm, setConfirm] = useState(false);
	const [editing, setEditing] = useState(false);
	const byType = new Map<string, TagItem[]>();
	for (const t of targets.data ?? []) byType.set(t.type, [...(byType.get(t.type) ?? []), t]);
	return (
		<Card className="overflow-hidden">
			<div className="flex items-start gap-3 border-border border-b p-5">
				<div className="min-w-0 flex-1">
					<InlineEdit
						label="tag name"
						value={tag.name}
						startEditing={editing}
						disabled={!manage}
						onSave={(name) => rename.mutateAsync({ id: tag.id, name }).then(() => setEditing(false))}
						textClassName="font-semibold text-lg"
					/>
					<p className="mt-0.5 text-fg-subtle text-xs">
						Created {timeAgo(tag.created)} · used on{' '}
						{formatNumber(targets.data?.length ?? tag.usage_count ?? 0)} items
					</p>
				</div>
				{manage && (
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="ghost" size="icon-sm" aria-label="Tag actions">
								<MoreHorizontal />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end">
							<DropdownMenuItem onSelect={() => setEditing(true)}>
								<Pencil /> Rename
							</DropdownMenuItem>
							<DropdownMenuItem destructive onSelect={() => setConfirm(true)}>
								<Trash2 /> Delete tag
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				)}
			</div>
			<div className="p-5">
				{targets.isLoading ? (
					<div className="space-y-2">
						{[0, 1, 2].map((i) => (
							<Skeleton key={i} className="h-9" />
						))}
					</div>
				) : !targets.data?.length ? (
					<EmptyState
						compact
						icon={<Tags />}
						title="Not used yet"
						description="Add it from any item's Tags field, or create a rule to apply it automatically."
					/>
				) : (
					<div className="space-y-5">
						{[...byType].map(([type, items]) => (
							<section key={type}>
								<h3 className="mb-1.5 flex items-center gap-2 font-medium text-fg-muted text-xs uppercase tracking-wide">
									<EntityIcon type={typeOf[type] ?? 'Table'} />
									{type.replace('_', ' ')}s <span className="text-fg-subtle">{items.length}</span>
								</h3>
								<ul className="divide-y divide-border rounded-lg border border-border">
									{items.map((it) => (
										<li key={it.id} className="group flex items-center gap-3 px-3 py-2">
											<button
												type="button"
												onClick={() =>
													open({
														id: it.id,
														type: typeOf[it.type] ?? 'Table',
														name: it.name,
														parent_id: it.table_id ?? it.term_id ?? it.schema_id ?? null,
														breadcrumbs: [],
													})
												}
												className="min-w-0 flex-1 text-left"
											>
												<div
													className={cn(
														'truncate text-sm hover:text-accent',
														(it.type === 'column' || it.type === 'table') && 'font-mono text-[0.8125rem]',
													)}
												>
													{it.name}
												</div>
												{it.path && <div className="truncate text-fg-subtle text-xs">{it.path}</div>}
											</button>
											{it.rule ? (
												<Link
													to="/governance/rules"
													className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-fg-muted text-xs hover:text-fg"
												>
													<Wand2 className="size-3" /> {(it.rule as { name?: string }).name ?? 'Rule'}
												</Link>
											) : (
												<span className="text-fg-subtle text-xs">{timeAgo(it.tagged)}</span>
											)}
											{manage && !it.rule && (
												<Button
													variant="ghost"
													size="icon-xs"
													aria-label={`Remove tag from ${it.name}`}
													className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
													onClick={() =>
														untag.mutate(
															{ tagId: tag.id, type: it.type, id: it.id, remove: true },
															{ onSuccess: () => toast(`Removed from ${it.name}`) },
														)
													}
												>
													<X />
												</Button>
											)}
										</li>
									))}
								</ul>
							</section>
						))}
					</div>
				)}
			</div>
			<ConfirmDialog
				open={confirm}
				onOpenChange={setConfirm}
				title={`Delete tag “${tag.name}”?`}
				description="It is removed from every item and from any rule that applies it."
				confirmLabel="Delete tag"
				destructive
				loading={del.isPending}
				onConfirm={() =>
					del.mutateAsync(tag.id).then(() => (setConfirm(false), onDeleted(), toast('Tag deleted')))
				}
			/>
		</Card>
	);
}
