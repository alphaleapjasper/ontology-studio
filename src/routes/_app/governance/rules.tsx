import { createFileRoute, Link } from '@tanstack/react-router';
import { MoreHorizontal, Pencil, Plus, Search, Trash2, Wand2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { type RuleRow, useDeleteRule, useRenameRule, useRules } from '@/api/hooks/governance';
import { usePermission } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/FacetFilter';
import { Page, PageHeader } from '@/components/PageHeader';
import { InlineEdit } from '@/components/semantic/InlineEdit';
import { TagChip } from '@/components/semantic/TagPicker';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/controls';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { RuleDialog } from '@/features/governance/RuleDialog';
import { metaFor } from '@/lib/entities';
import { formatNumber, timeAgo } from '@/lib/format';
import { fadeUp, stagger } from '@/lib/motion';

export const Route = createFileRoute('/_app/governance/rules')({
	staticData: { crumb: 'Rules' },
	component: RulesPage,
});

function RulesPage() {
	const can = usePermission();
	const manage = can('tag', 'manage');
	const rules = useRules(manage);
	const [q, setQ] = useState('');
	const [creating, setCreating] = useState(false);
	const list = (rules.data ?? []).filter(
		(r) => !q || `${r.name} ${r.search_term}`.toLowerCase().includes(q.toLowerCase()),
	);

	if (!manage)
		return (
			<Page>
				<EmptyState
					icon={<Wand2 />}
					title="Rules are managed by admins"
					description="Ask an admin to create a rule, or browse tags to see what's labelled."
					action={
						<Button variant="secondary" asChild>
							<Link to="/governance/tags">Browse tags</Link>
						</Button>
					}
				/>
			</Page>
		);

	return (
		<Page>
			<PageHeader
				icon={<Wand2 />}
				title="Rules"
				description="Rules are saved searches that keep tags applied. Everything a rule matches is tagged now and again after each regeneration — so new PII columns, for example, are never missed."
				actions={
					<Button onClick={() => setCreating(true)}>
						<Plus /> New rule
					</Button>
				}
			/>
			{(rules.data?.length ?? 0) > 5 && (
				<SearchInput value={q} onChange={setQ} placeholder="Filter rules…" className="mb-3 h-8 w-64" />
			)}
			{rules.isLoading ? (
				<div className="space-y-2">
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} className="h-20 rounded-xl" />
					))}
				</div>
			) : !list.length ? (
				<Card className="p-2">
					<EmptyState
						icon={<Wand2 />}
						title={q ? 'No matching rules' : 'No rules yet'}
						description="Create a rule here, or run a search and choose “Save as rule”."
						action={
							<div className="flex gap-2">
								<Button onClick={() => setCreating(true)}>
									<Plus /> New rule
								</Button>
								<Button variant="secondary" asChild>
									<Link to="/search">
										<Search /> Go to search
									</Link>
								</Button>
							</div>
						}
					/>
				</Card>
			) : (
				<motion.ul variants={stagger()} initial="hidden" animate="show" className="space-y-2">
					{list.map((r) => (
						<motion.li key={r.id} variants={fadeUp}>
							<RuleCard rule={r} />
						</motion.li>
					))}
				</motion.ul>
			)}
			<RuleDialog open={creating} onOpenChange={setCreating} />
		</Page>
	);
}

function RuleCard({ rule }: { rule: RuleRow }) {
	const rename = useRenameRule();
	const del = useDeleteRule();
	const [editing, setEditing] = useState(false);
	const [confirm, setConfirm] = useState(false);
	const [keepTags, setKeepTags] = useState(false);
	const f = rule.filters;
	return (
		<Card className="group flex items-start gap-4 p-4 transition-colors hover:border-border-strong">
			<div className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-soft-fg">
				<Wand2 className="size-4" />
			</div>
			<div className="min-w-0 flex-1">
				<InlineEdit
					label="rule name"
					value={rule.name}
					startEditing={editing}
					onSave={(name) => rename.mutateAsync({ id: rule.id, name }).then(() => setEditing(false))}
					textClassName="font-medium"
				/>
				<div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-fg-muted text-sm">
					<span>
						Matches{' '}
						<Link
							to="/search"
							search={{ q: rule.search_term, type: f.objects?.[0], desc: f.description || undefined }}
							className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8125rem] text-fg hover:text-accent"
						>
							“{rule.search_term}”
						</Link>
					</span>
					{!!f.objects?.length && (
						<span>in {f.objects.map((o) => metaFor(o).plural.toLowerCase()).join(', ')}</span>
					)}
					{f.description && <span>· including descriptions</span>}
					<span className="text-fg-subtle">→</span>
					<span className="inline-flex flex-wrap gap-1">
						{rule.tags?.map((t) => (
							<TagChip key={t.id} name={t.name} />
						))}
					</span>
				</div>
				<div className="mt-2 text-fg-subtle text-xs">
					{rule.created_by_user?.name ? `${rule.created_by_user.name} · ` : ''}created {timeAgo(rule.created)}
				</div>
			</div>
			<div className="text-right">
				<div className="font-semibold text-lg tabular-nums">{formatNumber(rule.tagged_count ?? 0)}</div>
				<div className="text-fg-subtle text-xs">tagged</div>
			</div>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${rule.name}`}>
						<MoreHorizontal />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					<DropdownMenuItem onSelect={() => setEditing(true)}>
						<Pencil /> Rename
					</DropdownMenuItem>
					<DropdownMenuItem destructive onSelect={() => setConfirm(true)}>
						<Trash2 /> Delete rule
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<ConfirmDialog
				open={confirm}
				onOpenChange={setConfirm}
				title={`Delete rule “${rule.name}”?`}
				description="The rule stops applying tags after future regenerations."
				confirmLabel="Delete rule"
				destructive
				loading={del.isPending}
				onConfirm={() =>
					del.mutateAsync({ id: rule.id, keepTags }).then(() => {
						setConfirm(false);
						toast(keepTags ? 'Rule deleted; its tags were kept' : 'Rule and its tags removed');
					})
				}
			>
				<label className="flex items-start gap-2 rounded-lg bg-bg-subtle p-3 text-sm">
					<Checkbox checked={keepTags} onCheckedChange={(v) => setKeepTags(v === true)} className="mt-0.5" />
					<span>
						Keep the {formatNumber(rule.tagged_count ?? 0)} tags it already applied
						<span className="block text-fg-muted text-xs">
							They become manual tags you can remove individually.
						</span>
					</span>
				</label>
			</ConfirmDialog>
		</Card>
	);
}
