import { createFileRoute } from '@tanstack/react-router';
import { Check, ChevronRight, Map as MapIcon, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDatabases, useSchemas, useTables } from '@/api/hooks/catalog';
import { useDeleteZone, useSaveZone, useToggleZone, useZones } from '@/api/hooks/governance';
import { usePermission, useUser } from '@/api/hooks/session';
import type { Zone } from '@/api/types';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Page, PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Switch } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { cn } from '@/lib/cn';
import { EntityIcon } from '@/lib/entities';
import { fadeUp, spring, stagger } from '@/lib/motion';

export const Route = createFileRoute('/_app/governance/zones')({
	staticData: { crumb: 'Zones' },
	component: ZonesPage,
});

const COLORS = [
	'#6366f1',
	'#0ea5e9',
	'#14b8a6',
	'#22c55e',
	'#eab308',
	'#f97316',
	'#ef4444',
	'#ec4899',
	'#8b5cf6',
	'#64748b',
];

type ZoneItemRef = { id: string; name?: string | null; label?: string | null };
const itemsOf = (z: Zone) =>
	(z.items ?? []).map((i) => (typeof i === 'string' ? { id: i, name: i, label: null } : i)) as ZoneItemRef[];

function ZonesPage() {
	const can = usePermission();
	const manage = can('zone', 'manage');
	const zones = useZones();
	const toggle = useToggleZone();
	const [editing, setEditing] = useState<Zone | 'new' | null>(null);
	const [deleting, setDeleting] = useState<Zone | null>(null);
	const del = useDeleteZone();
	return (
		<Page>
			<PageHeader
				icon={<MapIcon />}
				title="Zones"
				description="Zones group parts of your data — a domain, a team's tables, a sensitive area. Terms inherit the zones of the tables they represent, so you can filter and govern by area."
				actions={
					manage && (
						<Button onClick={() => setEditing('new')}>
							<Plus /> New zone
						</Button>
					)
				}
			/>
			{zones.isLoading ? (
				<div className="grid gap-3 @3xl:grid-cols-2">
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} className="h-40 rounded-xl" />
					))}
				</div>
			) : !zones.data?.length ? (
				<Card className="p-2">
					<EmptyState
						icon={<MapIcon />}
						title="No zones yet"
						description="Create a zone and pick the databases, schemas or tables it covers."
						action={manage && <Button onClick={() => setEditing('new')}>Create a zone</Button>}
					/>
				</Card>
			) : (
				<motion.div
					variants={stagger()}
					initial="hidden"
					animate="show"
					className="grid gap-3 @3xl:grid-cols-2"
				>
					{zones.data.map((z) => {
						const items = itemsOf(z);
						return (
							<motion.div key={z.id} variants={fadeUp}>
								<Card
									className={cn(
										'relative h-full overflow-hidden p-4 pl-5 transition-colors',
										z.enabled === false && 'bg-bg-subtle shadow-none',
									)}
								>
									<span
										className={cn('absolute inset-y-0 left-0 w-1', z.enabled === false && 'opacity-40')}
										style={{ background: z.color ?? 'var(--accent)' }}
									/>
									<div className="flex items-start gap-3">
										<div className="min-w-0 flex-1">
											<h2 className="flex items-center gap-2 font-semibold">
												{z.name}
												{z.enabled === false && <Badge>Off</Badge>}
											</h2>
											<p className="mt-0.5 line-clamp-2 text-fg-muted text-sm">
												{z.description || 'No description.'}
											</p>
										</div>
										{manage && (
											<>
												<Switch
													aria-label={z.enabled === false ? `Enable ${z.name}` : `Disable ${z.name}`}
													checked={z.enabled !== false}
													onCheckedChange={(enabled) =>
														toggle.mutate(
															{ id: z.id, enabled },
															{
																onSuccess: () => toast(enabled ? `${z.name} enabled` : `${z.name} disabled`),
															},
														)
													}
												/>
												<DropdownMenu>
													<DropdownMenuTrigger asChild>
														<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${z.name}`}>
															<MoreHorizontal />
														</Button>
													</DropdownMenuTrigger>
													<DropdownMenuContent align="end">
														<DropdownMenuItem onSelect={() => setEditing(z)}>
															<Pencil /> Edit
														</DropdownMenuItem>
														<DropdownMenuItem destructive onSelect={() => setDeleting(z)}>
															<Trash2 /> Delete
														</DropdownMenuItem>
													</DropdownMenuContent>
												</DropdownMenu>
											</>
										)}
									</div>
									<div className="mt-3 flex flex-wrap gap-1.5">
										{items.slice(0, 8).map((i) => (
											<span
												key={i.id}
												className="inline-flex h-6 items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-2 font-mono text-xs"
											>
												<EntityIcon type={i.label ?? 'Table'} className="size-3.5" />
												{i.name}
											</span>
										))}
										{items.length > 8 && (
											<span className="inline-flex h-6 items-center px-1 text-fg-subtle text-xs">
												+{items.length - 8} more
											</span>
										)}
										{!items.length && <span className="text-fg-subtle text-sm">Covers nothing yet.</span>}
									</div>
								</Card>
							</motion.div>
						);
					})}
				</motion.div>
			)}
			<ZoneBuilder zone={editing} onClose={() => setEditing(null)} />
			<ConfirmDialog
				open={!!deleting}
				onOpenChange={(o) => !o && setDeleting(null)}
				title={`Delete zone “${deleting?.name}”?`}
				description="Items in it are not changed; they just stop belonging to this zone."
				confirmLabel="Delete zone"
				destructive
				loading={del.isPending}
				onConfirm={() => {
					if (!deleting) return;
					return del.mutateAsync(deleting.id).then(() => {
						setDeleting(null);
						toast('Zone deleted');
					});
				}}
			/>
		</Page>
	);
}

function ZoneBuilder({ zone, onClose }: { zone: Zone | 'new' | null; onClose: () => void }) {
	const user = useUser();
	const save = useSaveZone();
	const [step, setStep] = useState(0);
	const [name, setName] = useState('');
	const [description, setDescription] = useState('');
	const [color, setColor] = useState(COLORS[0]!);
	const [items, setItems] = useState<ZoneItemRef[]>([]);
	const existing = zone && zone !== 'new' ? zone : null;
	useEffect(() => {
		if (!zone) return;
		setStep(0);
		setName(existing?.name ?? '');
		setDescription(existing?.description ?? '');
		setColor(existing?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)]!);
		setItems(existing ? itemsOf(existing) : []);
	}, [zone]);
	const toggleItem = (i: ZoneItemRef) =>
		setItems((xs) => (xs.some((x) => x.id === i.id) ? xs.filter((x) => x.id !== i.id) : [...xs, i]));
	const picked = new Set(items.map((i) => i.id));
	const submit = () =>
		save.mutate(
			{
				id: existing?.id,
				name: name.trim(),
				description: description.trim(),
				color,
				items: items.map((i) => i.id),
				created_by: user?.id ?? '',
			},
			{
				onSuccess: () => {
					toast.success(existing ? 'Zone updated' : `Zone “${name.trim()}” created`);
					onClose();
				},
				onError: (e) => toast.error((e as Error).message),
			},
		);
	return (
		<Dialog open={!!zone} onOpenChange={(o) => !o && onClose()}>
			<DialogContent
				size="lg"
				title={existing ? 'Edit zone' : 'New zone'}
				description={
					step === 0
						? 'Step 1 of 2 · Name it'
						: 'Step 2 of 2 · Choose what it covers. Picking a database or schema includes everything inside it.'
				}
				footer={
					step === 0 ? (
						<>
							<Button variant="ghost" onClick={onClose}>
								Cancel
							</Button>
							<Button disabled={!name.trim()} onClick={() => setStep(1)}>
								Next <ChevronRight />
							</Button>
						</>
					) : (
						<>
							<Button variant="ghost" onClick={() => setStep(0)} className="mr-auto">
								Back
							</Button>
							<span className="self-center text-fg-muted text-sm">{items.length} selected</span>
							<Button loading={save.isPending} onClick={submit}>
								{existing ? 'Save zone' : 'Create zone'}
							</Button>
						</>
					)
				}
			>
				<AnimatePresence mode="wait" initial={false}>
					{step === 0 ? (
						<motion.form
							key="s0"
							initial={{ opacity: 0, x: -12 }}
							animate={{ opacity: 1, x: 0 }}
							exit={{ opacity: 0, x: -12 }}
							transition={spring.snappy}
							className="space-y-4"
							onSubmit={(e) => {
								e.preventDefault();
								if (name.trim()) setStep(1);
							}}
						>
							<label className="block space-y-1.5">
								<span className="font-medium text-sm">Name</span>
								<Input
									autoFocus
									value={name}
									onChange={(e) => setName(e.target.value)}
									placeholder="e.g. Finance"
								/>
							</label>
							<label className="block space-y-1.5">
								<span className="font-medium text-sm">Description</span>
								<Textarea
									value={description}
									onChange={(e) => setDescription(e.target.value)}
									rows={2}
									placeholder="What belongs here, and who looks after it"
								/>
							</label>
							<fieldset className="space-y-1.5">
								<legend className="font-medium text-sm">Colour</legend>
								<div className="flex flex-wrap gap-2 pt-1.5">
									{COLORS.map((c) => (
										<button
											key={c}
											type="button"
											aria-label={`Colour ${c}`}
											aria-pressed={color === c}
											onClick={() => setColor(c)}
											className="grid size-7 place-items-center rounded-full outline-none ring-offset-2 ring-offset-surface transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring"
											style={{ background: c }}
										>
											{color === c && <Check className="size-4 text-white" />}
										</button>
									))}
								</div>
							</fieldset>
						</motion.form>
					) : (
						<motion.div
							key="s1"
							initial={{ opacity: 0, x: 12 }}
							animate={{ opacity: 1, x: 0 }}
							exit={{ opacity: 0, x: 12 }}
							transition={spring.snappy}
							className="grid gap-3 md:grid-cols-[1fr_14rem]"
						>
							<div className="max-h-80 overflow-y-auto rounded-lg border border-border p-1.5 text-sm">
								<PickerTree picked={picked} onToggle={toggleItem} />
							</div>
							<div className="max-h-80 overflow-y-auto rounded-lg bg-bg-subtle p-2">
								<div className="mb-1.5 px-1 font-medium text-fg-muted text-xs">Selected</div>
								{!items.length && <p className="px-1 text-fg-subtle text-sm">Nothing yet.</p>}
								<ul className="space-y-1">
									<AnimatePresence initial={false}>
										{items.map((i) => (
											<motion.li
												key={i.id}
												layout
												initial={{ opacity: 0, x: 8 }}
												animate={{ opacity: 1, x: 0 }}
												exit={{ opacity: 0, x: 8 }}
												className="flex items-center gap-1.5 rounded-md bg-surface px-2 py-1 font-mono text-xs shadow-sm"
											>
												<EntityIcon type={i.label ?? 'Table'} className="size-3.5" />
												<span className="min-w-0 flex-1 truncate">{i.name}</span>
												<button
													type="button"
													aria-label={`Remove ${i.name}`}
													onClick={() => toggleItem(i)}
													className="rounded p-0.5 text-fg-subtle hover:bg-muted hover:text-fg"
												>
													<X className="size-3" />
												</button>
											</motion.li>
										))}
									</AnimatePresence>
								</ul>
							</div>
						</motion.div>
					)}
				</AnimatePresence>
			</DialogContent>
		</Dialog>
	);
}

function PickerTree({ picked, onToggle }: { picked: Set<string>; onToggle: (i: ZoneItemRef) => void }) {
	const dbs = useDatabases();
	return (
		<>
			{dbs.data?.map((d) => (
				<PickerNode
					key={d.id}
					id={d.id}
					name={d.name ?? d.id}
					label="Database"
					depth={0}
					picked={picked}
					onToggle={onToggle}
				>
					{(open) =>
						open && <SchemaNodes dbId={d.id} dbName={d.name ?? ''} picked={picked} onToggle={onToggle} />
					}
				</PickerNode>
			))}
		</>
	);
}

function SchemaNodes({
	dbId,
	dbName,
	picked,
	onToggle,
}: {
	dbId: string;
	dbName: string;
	picked: Set<string>;
	onToggle: (i: ZoneItemRef) => void;
}) {
	const schemas = useSchemas(dbId);
	if (schemas.isLoading) return <Skeleton className="mx-8 my-1 h-4" />;
	return (
		<>
			{schemas.data?.map((s) => (
				<PickerNode
					key={s.id}
					id={s.id}
					name={`${dbName}.${s.schema_name}`}
					display={s.schema_name ?? ''}
					label="Schema"
					depth={1}
					picked={picked}
					onToggle={onToggle}
				>
					{(open) =>
						open && (
							<TableNodes
								schemaId={s.id}
								schemaName={s.schema_name ?? ''}
								picked={picked}
								onToggle={onToggle}
							/>
						)
					}
				</PickerNode>
			))}
		</>
	);
}

function TableNodes({
	schemaId,
	schemaName,
	picked,
	onToggle,
}: {
	schemaId: string;
	schemaName: string;
	picked: Set<string>;
	onToggle: (i: ZoneItemRef) => void;
}) {
	const tables = useTables(schemaId);
	if (tables.isLoading) return <Skeleton className="mx-12 my-1 h-4" />;
	return (
		<>
			{tables.data?.map((t) => (
				<PickerNode
					key={t.id}
					id={t.id}
					name={`${schemaName}.${t.name}`}
					display={t.name ?? ''}
					label="Table"
					depth={2}
					picked={picked}
					onToggle={onToggle}
				/>
			))}
		</>
	);
}

function PickerNode({
	id,
	name,
	display,
	label,
	depth,
	picked,
	onToggle,
	children,
}: {
	id: string;
	name: string;
	display?: string;
	label: string;
	depth: number;
	picked: Set<string>;
	onToggle: (i: ZoneItemRef) => void;
	children?: (open: boolean) => React.ReactNode;
}) {
	const [open, setOpen] = useState(false);
	const on = picked.has(id);
	return (
		<>
			<div
				className="flex h-8 items-center gap-1 rounded-md pr-2 hover:bg-muted"
				style={{ paddingLeft: depth * 16 + 2 }}
			>
				{children ? (
					<button
						type="button"
						aria-label={open ? 'Collapse' : 'Expand'}
						aria-expanded={open}
						onClick={() => setOpen(!open)}
						className="grid size-6 place-items-center rounded text-fg-muted hover:bg-border/60"
					>
						<ChevronRight className={cn('size-3.5 transition-transform', open && 'rotate-90')} />
					</button>
				) : (
					<span className="w-5" />
				)}
				<button
					type="button"
					role="checkbox"
					aria-checked={on}
					onClick={() => onToggle({ id, name, label })}
					className="flex min-w-0 flex-1 items-center gap-2 text-left"
				>
					<span
						className={cn(
							'grid size-4 shrink-0 place-items-center rounded border transition-colors',
							on ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong',
						)}
					>
						{on && <Check className="size-3" />}
					</span>
					<EntityIcon type={label} />
					<span className={cn('truncate', label !== 'Database' && 'font-mono text-[0.8125rem]')}>
						{display ?? name}
					</span>
				</button>
			</div>
			{children?.(open)}
		</>
	);
}
