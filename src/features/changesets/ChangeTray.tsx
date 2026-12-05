import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
	AlertTriangle,
	ArrowRight,
	GitCommitHorizontal,
	History,
	Layers,
	Minus,
	Plus,
	RotateCcw,
	Trash2,
	Upload,
	X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import { useInvalidateSemantics } from '@/api/hooks/terms';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { timeAgo as formatRelative } from '@/lib/format';
import { spring } from '@/lib/motion';
import { describeOp, useChangeSet } from './ops';
import { deleteSnapshot, listSnapshots, preview, publish, restoreSnapshot, type Snapshot } from './publish';

const toneClass = {
	add: 'bg-success-soft text-success',
	remove: 'bg-danger-soft text-danger',
	change: 'bg-warning-soft text-warning',
} as const;
const ToneIcon = { add: Plus, remove: Minus, change: ArrowRight } as const;

/** Floating button showing how many structural edits are staged. Opens the tray. */
export function ChangeTrayButton({ className }: { className?: string }) {
	const count = useChangeSet((s) => s.ops.length);
	const [open, setOpen] = useState(false);
	return (
		<>
			<Tooltip
				content={count ? `${count} staged change${count === 1 ? '' : 's'}` : 'Change history and snapshots'}
			>
				<Button
					variant={count ? 'primary' : 'secondary'}
					size="sm"
					onClick={() => setOpen(true)}
					className={className}
				>
					<GitCommitHorizontal />
					Changes
					<AnimatePresence mode="popLayout" initial={false}>
						{count > 0 && (
							<motion.span
								key={count}
								initial={{ scale: 0.4, opacity: 0 }}
								animate={{ scale: 1, opacity: 1 }}
								exit={{ scale: 0.4, opacity: 0 }}
								transition={spring.snappy}
								className="grid h-4.5 min-w-4.5 place-items-center rounded-full bg-accent-fg/20 px-1 font-semibold text-[0.6875rem] tabular-nums"
							>
								{count}
							</motion.span>
						)}
					</AnimatePresence>
				</Button>
			</Tooltip>
			<ChangeTray open={open} onOpenChange={setOpen} />
		</>
	);
}

export function ChangeTray({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
	const { ops, remove, clear } = useChangeSet();
	const [tab, setTab] = useState('pending');
	const [publishing, setPublishing] = useState(false);
	const [confirmClear, setConfirmClear] = useState(false);
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			title="Changes"
			description="Structural edits are staged here, then published together as one import. Every publish saves a snapshot you can restore."
			footer={
				tab === 'pending' && ops.length ? (
					<>
						<Button variant="ghost" onClick={() => setConfirmClear(true)}>
							Discard all
						</Button>
						<Button onClick={() => setPublishing(true)}>
							<Upload /> Review & publish
						</Button>
					</>
				) : undefined
			}
		>
			<Tabs value={tab} onValueChange={setTab}>
				<TabsList>
					<TabsTrigger value="pending">
						Pending {ops.length > 0 && <Badge variant="accent">{ops.length}</Badge>}
					</TabsTrigger>
					<TabsTrigger value="snapshots">Snapshots</TabsTrigger>
				</TabsList>
				<TabsContent value="pending" className="pt-4">
					{ops.length === 0 ? (
						<EmptyState
							icon={<Layers />}
							title="No staged changes"
							description="Switch the graph to edit mode (M) to add terms, link terms to tables by dragging, rename or delete."
						/>
					) : (
						<ul className="space-y-1.5">
							<AnimatePresence initial={false}>
								{ops.map((op) => {
									const d = describeOp(op);
									const Icon = ToneIcon[d.tone];
									return (
										<motion.li
											key={op.opId}
											layout
											initial={{ opacity: 0, y: -6 }}
											animate={{ opacity: 1, y: 0 }}
											exit={{ opacity: 0, x: 24 }}
											transition={spring.snappy}
											className="group flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
										>
											<span
												className={cn(
													'grid size-6 shrink-0 place-items-center rounded-md [&_svg]:size-3.5',
													toneClass[d.tone],
												)}
											>
												<Icon />
											</span>
											<div className="min-w-0 flex-1">
												<div className="text-fg-muted text-xs">{d.verb}</div>
												<div className="truncate font-medium text-sm">{d.text}</div>
											</div>
											<span className="text-fg-subtle text-xs">{formatRelative(op.at)}</span>
											<Button
												variant="ghost"
												size="icon-xs"
												aria-label="Remove from change set"
												onClick={() => remove(op.opId)}
												className="opacity-60 group-hover:opacity-100"
											>
												<X />
											</Button>
										</motion.li>
									);
								})}
							</AnimatePresence>
						</ul>
					)}
				</TabsContent>
				<TabsContent value="snapshots" className="pt-4">
					<Snapshots active={open && tab === 'snapshots'} />
				</TabsContent>
			</Tabs>
			<PublishDialog
				open={publishing}
				onOpenChange={setPublishing}
				onDone={() => {
					setPublishing(false);
					onOpenChange(false);
				}}
			/>
			<ConfirmDialog
				open={confirmClear}
				onOpenChange={setConfirmClear}
				title="Discard all staged changes?"
				description={`${ops.length} change${ops.length === 1 ? '' : 's'} will be removed. Nothing has been written to the model yet.`}
				confirmLabel="Discard"
				destructive
				onConfirm={() => {
					clear();
					setConfirmClear(false);
				}}
			/>
		</Sheet>
	);
}

function PublishDialog({
	open,
	onOpenChange,
	onDone,
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	onDone: () => void;
}) {
	const ops = useChangeSet((s) => s.ops);
	const clear = useChangeSet((s) => s.clear);
	const invalidate = useInvalidateSemantics();
	const qc = useQueryClient();
	const [label, setLabel] = useState('');
	const pv = useQuery({
		queryKey: ['changeset-preview', ops.map((o) => o.opId).join()],
		queryFn: () => preview(ops),
		enabled: open && ops.length > 0,
		retry: false,
		gcTime: 0,
		staleTime: Number.POSITIVE_INFINITY,
	});
	const run = useMutation({
		// Re-export and re-apply right before importing, so edits made by others since the preview are not lost.
		mutationFn: async () =>
			publish(await preview(ops), ops, label.trim() || `${ops.length} change${ops.length === 1 ? '' : 's'}`),
		onSuccess: async () => {
			const n = ops.length;
			clear();
			await invalidate();
			qc.invalidateQueries({ queryKey: ['snapshots'] });
			onDone();
			setLabel('');
			const snaps = await listSnapshots();
			toast.success(`Published ${n} change${n === 1 ? '' : 's'}`, {
				description: 'A snapshot of the previous model was saved.',
				action: snaps[0]
					? {
							label: 'Undo',
							onClick: () =>
								restoreSnapshot(snaps[0]!)
									.then(() => invalidate())
									.then(() => toast('Restored the previous model')),
						}
					: undefined,
			});
		},
	});

	const d = pv.data?.diff;
	const conflict = run.error instanceof ApiError && run.error.status === 409 ? run.error : null;
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				size="md"
				title="Publish changes"
				description="Studio exports the affected databases, applies your changes, and imports the result. Anything the change removes is deleted."
				footer={
					<>
						<Button variant="ghost" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button disabled={!pv.data || run.isPending} loading={run.isPending} onClick={() => run.mutate()}>
							<Upload /> Publish
						</Button>
					</>
				}
			>
				{pv.isLoading ? (
					<div className="space-y-2 py-2">
						<div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
						<div className="h-16 animate-pulse rounded-lg bg-muted" />
						<p className="text-fg-muted text-sm">
							Exporting {pv.isLoading ? 'the affected databases' : ''} and preparing the diff…
						</p>
					</div>
				) : pv.error ? (
					<Callout tone="danger" title="These changes can't be applied">
						{(pv.error as Error).message}
					</Callout>
				) : d ? (
					<div className="space-y-4">
						<div className="grid grid-cols-3 gap-2">
							<Stat
								label="Terms"
								add={d.termsAdded.length}
								remove={d.termsRemoved.length}
								change={d.termsRenamed.length}
							/>
							<Stat label="Table links" add={d.linksAdded} remove={d.linksRemoved} />
							<Stat label="Attributes" add={d.attributesAdded} remove={d.attributesRemoved} />
						</div>
						{(d.termsAdded.length > 0 || d.termsRemoved.length > 0 || d.termsRenamed.length > 0) && (
							<ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border p-2 text-sm">
								{d.termsAdded.map((t) => (
									<li key={`a${t}`} className="flex items-center gap-2">
										<Plus className="size-3.5 text-success" /> {t}
									</li>
								))}
								{d.termsRenamed.map((t) => (
									<li key={`r${t.from}`} className="flex items-center gap-2">
										<ArrowRight className="size-3.5 text-warning" /> {t.from} → {t.to}
									</li>
								))}
								{d.termsRemoved.map((t) => (
									<li key={`d${t}`} className="flex items-center gap-2 text-fg-muted line-through">
										<Minus className="size-3.5 text-danger" /> {t}
									</li>
								))}
							</ul>
						)}
						{d.metricsRemoved > 0 && (
							<Callout
								tone="warning"
								title={`${d.metricsRemoved} metric${d.metricsRemoved === 1 ? '' : 's'} will also be deleted`}
							>
								They belong to terms this change removes.
							</Callout>
						)}
						<label className="block space-y-1.5">
							<span className="font-medium text-sm">Snapshot label</span>
							<Input
								value={label}
								onChange={(e) => setLabel(e.target.value)}
								placeholder={`${ops.length} change${ops.length === 1 ? '' : 's'}`}
							/>
							<span className="text-fg-subtle text-xs">
								Scope: {pv.data?.dbIds.length} database{pv.data?.dbIds.length === 1 ? '' : 's'}. Embeddings
								are refreshed after import.
							</span>
						</label>
						{conflict ? (
							<Callout tone="danger" title="The import was rejected because of conflicts">
								<pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap font-mono text-xs">
									{JSON.stringify((conflict.body as { detail?: unknown })?.detail ?? conflict.body, null, 2)}
								</pre>
							</Callout>
						) : run.error ? (
							<Callout tone="danger" title="Publishing failed">
								{(run.error as Error).message}
							</Callout>
						) : null}
					</div>
				) : null}
			</DialogContent>
		</Dialog>
	);
}

function Stat({
	label,
	add,
	remove,
	change = 0,
}: {
	label: string;
	add: number;
	remove: number;
	change?: number;
}) {
	return (
		<div className="rounded-lg border border-border bg-bg-subtle px-3 py-2">
			<div className="text-fg-muted text-xs">{label}</div>
			<div className="mt-1 flex items-baseline gap-2 font-semibold text-sm tabular-nums">
				<span className={add ? 'text-success' : 'text-fg-subtle'}>+{add}</span>
				<span className={remove ? 'text-danger' : 'text-fg-subtle'}>−{remove}</span>
				{change > 0 && <span className="text-warning">~{change}</span>}
			</div>
		</div>
	);
}

function Callout({
	tone,
	title,
	children,
}: {
	tone: 'danger' | 'warning';
	title: string;
	children?: React.ReactNode;
}) {
	return (
		<div
			className={cn(
				'flex gap-2.5 rounded-lg p-3 text-sm',
				tone === 'danger' ? 'bg-danger-soft' : 'bg-warning-soft',
			)}
		>
			<AlertTriangle
				className={cn('mt-0.5 size-4 shrink-0', tone === 'danger' ? 'text-danger' : 'text-warning')}
			/>
			<div className="min-w-0">
				<div className="font-medium">{title}</div>
				{children && <div className="mt-0.5 text-fg-muted">{children}</div>}
			</div>
		</div>
	);
}

function Snapshots({ active }: { active: boolean }) {
	const qc = useQueryClient();
	const invalidate = useInvalidateSemantics();
	const snaps = useQuery({ queryKey: ['snapshots'], queryFn: listSnapshots, enabled: active });
	const [restore, setRestore] = useState<Snapshot | null>(null);
	const doRestore = useMutation({
		mutationFn: (s: Snapshot) => restoreSnapshot(s),
		onSuccess: async () => {
			await invalidate();
			setRestore(null);
			toast.success('Model restored from snapshot');
		},
		onError: (e) => toast.error('Restore failed', { description: (e as Error).message }),
	});
	if (!snaps.data?.length)
		return (
			<EmptyState
				icon={<History />}
				title="No snapshots yet"
				description="Each publish saves the previous state of the affected databases here, in this browser."
			/>
		);
	return (
		<>
			<ul className="space-y-1.5">
				{snaps.data.map((s) => (
					<li
						key={s.id}
						className="group flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
					>
						<History className="size-4 shrink-0 text-fg-muted" />
						<div className="min-w-0 flex-1">
							<div className="truncate font-medium text-sm">Before “{s.label}”</div>
							<div className="text-fg-muted text-xs">
								{formatRelative(s.at)} · {s.opCount} change{s.opCount === 1 ? '' : 's'} · {s.dbIds.length}{' '}
								database{s.dbIds.length === 1 ? '' : 's'}
							</div>
						</div>
						<Button variant="secondary" size="xs" onClick={() => setRestore(s)}>
							<RotateCcw /> Restore
						</Button>
						<Button
							variant="ghost"
							size="icon-xs"
							aria-label="Delete snapshot"
							onClick={async () => {
								await deleteSnapshot(s.id);
								qc.invalidateQueries({ queryKey: ['snapshots'] });
							}}
						>
							<Trash2 />
						</Button>
					</li>
				))}
			</ul>
			<ConfirmDialog
				open={!!restore}
				onOpenChange={(o) => !o && setRestore(null)}
				title="Restore this snapshot?"
				description="The affected databases are re-imported exactly as they were before that publish. Later edits to them are replaced."
				confirmLabel="Restore"
				destructive
				loading={doRestore.isPending}
				onConfirm={() => {
					if (restore) doRestore.mutate(restore);
				}}
			/>
		</>
	);
}
