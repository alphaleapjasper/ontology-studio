import {
	getNodesBounds,
	getViewportForBounds,
	useInternalNode,
	useReactFlow,
	useViewportStore,
} from '@xyflow/react';
import { Command } from 'cmdk';
import {
	BadgeCheck,
	Boxes,
	Crosshair,
	Download,
	Eye,
	Filter,
	GitFork,
	Grid3x3,
	Map as MapIcon,
	Maximize,
	Minus,
	MoreHorizontal,
	Orbit,
	PencilRuler,
	Plus,
	Route as RouteIcon,
	Search,
	Shuffle,
	Tags,
	UserRound,
	X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDatabases } from '@/api/hooks/catalog';
import { useOwners, useTags, useZones } from '@/api/hooks/governance';
import { useSemanticGraph } from '@/api/hooks/graph';
import { usePermission } from '@/api/hooks/session';
import type { Certification } from '@/api/types';
import { FacetFilter } from '@/components/FacetFilter';
import { HelpLink } from '@/components/HelpLink';
import { CertBadge, certificationOptions } from '@/components/semantic/CertBadge';
import { Button } from '@/components/ui/button';
import { Segmented, Select } from '@/components/ui/controls';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { downloadBlob } from '@/lib/format';
import { useHotkey } from '@/lib/hotkeys';
import { spring } from '@/lib/motion';
import { useUi } from '@/lib/ui-store';
import { ChangeTrayButton } from '../changesets/ChangeTray';
import { AddTermDialog } from './AddTermDialog';
import type { FlowNode } from './elements';
import { filtersActive, type Layer, type LayoutKind, useGraph } from './store';

const panel =
	'pointer-events-auto flex items-center gap-1 rounded-xl border border-border bg-surface/90 p-1 shadow-lg backdrop-blur-md';

const layouts: { value: LayoutKind; label: string; icon: React.ReactNode; hint: string }[] = [
	{ value: 'force', label: 'Organic', icon: <Orbit />, hint: 'Clusters related concepts' },
	{
		value: 'layered',
		label: 'Layered',
		icon: <GitFork className="rotate-90" />,
		hint: 'Hierarchy, left to right',
	},
	{ value: 'radial', label: 'Radial', icon: <Crosshair />, hint: 'Rings around the focus' },
	{ value: 'grid', label: 'Grid', icon: <Grid3x3 />, hint: 'Tidy and compact' },
];

export interface GraphToolbarProps {
	layer: Layer;
	dbId: string | null;
	focus: string | null;
	onLayer: (l: Layer) => void;
	onDb: (id: string | null) => void;
	onFocus: (id: string | null) => void;
}

export function GraphToolbar({ layer, dbId, focus, onLayer, onDb, onFocus }: GraphToolbarProps) {
	const can = usePermission();
	const dbs = useDatabases();
	const { layout, setLayout, editMode, setEditMode, pathFinderOpen, setPathFinderOpen, hidden, showAll } =
		useGraph();
	const [adding, setAdding] = useState(false);
	const canEdit = can('catalog', 'edit');
	useHotkey('p', () => setPathFinderOpen(!useGraph.getState().pathFinderOpen));
	useHotkey('n', () => editMode && setAdding(true), { enabled: editMode });

	return (
		<>
			<div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start gap-2">
				<div className={panel}>
					<Segmented<Layer>
						aria-label="Layer"
						value={layer}
						onChange={onLayer}
						options={[
							{ value: 'semantic', label: 'Terms', title: 'Business terms and how they relate' },
							{
								value: 'hybrid',
								label: 'Terms + tables',
								title: 'Terms with the tables that represent them',
							},
							{ value: 'data', label: 'Tables', title: 'Physical tables and foreign keys' },
						]}
					/>
					{(dbs.data?.length ?? 0) > 1 && (
						<Select
							size="sm"
							aria-label="Database"
							className="w-40 border-transparent bg-transparent shadow-none"
							value={dbId ?? 'all'}
							onValueChange={(v) => onDb(v === 'all' ? null : v)}
							options={[
								{ value: 'all', label: 'All databases' },
								...(dbs.data ?? []).map((d) => ({ value: d.id, label: d.name ?? d.id })),
							]}
						/>
					)}
				</div>
				<div className={panel}>
					<FlyTo dbId={dbId} onFocus={onFocus} />
					<GraphFilters />
				</div>

				<AnimatePresence>
					{focus && <FocusChip key="focus" id={focus} dbId={dbId} onClear={() => onFocus(null)} />}
					{hidden.length > 0 && (
						<motion.div
							key="hidden"
							initial={{ opacity: 0, scale: 0.9 }}
							animate={{ opacity: 1, scale: 1 }}
							exit={{ opacity: 0, scale: 0.9 }}
							transition={spring.snappy}
							className={panel}
						>
							<Button variant="ghost" size="sm" onClick={showAll}>
								<Eye /> {hidden.length} hidden · Show
							</Button>
						</motion.div>
					)}
				</AnimatePresence>

				<div className="ml-auto flex items-start gap-2">
					<div className={panel}>
						<DropdownMenu>
							<Tooltip content="Layout" shortcut={['L']}>
								<DropdownMenuTrigger asChild>
									<Button variant="ghost" size="sm">
										{layouts.find((l) => l.value === layout)?.icon}
										<span className="max-sm:hidden">{layouts.find((l) => l.value === layout)?.label}</span>
									</Button>
								</DropdownMenuTrigger>
							</Tooltip>
							<DropdownMenuContent align="end" className="w-56">
								<DropdownMenuLabel>Layout</DropdownMenuLabel>
								{layouts.map((l) => (
									<DropdownMenuItem
										key={l.value}
										onSelect={() => setLayout(l.value)}
										className={cn('h-auto py-1.5', layout === l.value && 'bg-accent-soft')}
									>
										{l.icon}
										<div>
											<div>{l.label}</div>
											<div className="text-fg-subtle text-xs">{l.hint}</div>
										</div>
									</DropdownMenuItem>
								))}
							</DropdownMenuContent>
						</DropdownMenu>
						<Tooltip content="Find a path between terms" shortcut={['P']}>
							<Button
								variant={pathFinderOpen ? 'soft' : 'ghost'}
								size="icon-sm"
								aria-pressed={pathFinderOpen}
								aria-label="Path finder"
								onClick={() => setPathFinderOpen(!pathFinderOpen)}
							>
								<RouteIcon />
							</Button>
						</Tooltip>
						<MoreMenu />
					</div>
					{canEdit && (
						<div className={cn(panel, editMode && 'border-accent/50 ring-2 ring-accent/20')}>
							<Tooltip
								content={editMode ? 'Leave edit mode' : 'Edit the model on the canvas'}
								shortcut={['M']}
							>
								<Button
									variant={editMode ? 'soft' : 'ghost'}
									size="sm"
									aria-pressed={editMode}
									onClick={() => setEditMode(!editMode)}
								>
									<PencilRuler /> {editMode ? 'Editing' : 'Edit'}
								</Button>
							</Tooltip>
							<AnimatePresence initial={false}>
								{editMode && (
									<motion.div
										initial={{ width: 0, opacity: 0 }}
										animate={{ width: 'auto', opacity: 1 }}
										exit={{ width: 0, opacity: 0 }}
										transition={spring.snappy}
										className="overflow-hidden"
									>
										<Tooltip content="Add a term" shortcut={['N']}>
											<Button
												variant="ghost"
												size="sm"
												onClick={() => setAdding(true)}
												className="whitespace-nowrap"
											>
												<Plus /> Term
											</Button>
										</Tooltip>
									</motion.div>
								)}
							</AnimatePresence>
							<ChangeTrayButton />
						</div>
					)}
				</div>
			</div>

			<AnimatePresence>
				{editMode && (
					<motion.div
						initial={{ opacity: 0, y: -8 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0, y: -8 }}
						transition={spring.snappy}
						className="-translate-x-1/2 pointer-events-none absolute bottom-12 left-1/2 z-10 max-w-[90%] text-center rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-accent-soft-fg text-xs shadow-sm max-md:hidden"
					>
						Drag from a term's handle onto a table to link them · Right-click for more ·{' '}
						<kbd className="font-sans">Del</kbd> removes the selection
					</motion.div>
				)}
			</AnimatePresence>

			<ZoomControls />
			<Legend layer={layer} />
			<AddTermDialog open={adding} onOpenChange={setAdding} />
		</>
	);
}

function FocusChip({ id, dbId, onClear }: { id: string; dbId: string | null; onClear: () => void }) {
	const { depth, setDepth } = useGraph();
	const terms = useSemanticGraph(dbId);
	const canvasLabel = (useInternalNode(id)?.data as FlowNode['data'] | undefined)?.label;
	const name = terms.data?.nodes.find((n) => n.id === id)?.name ?? canvasLabel ?? 'node';
	return (
		<motion.div
			initial={{ opacity: 0, scale: 0.9 }}
			animate={{ opacity: 1, scale: 1 }}
			exit={{ opacity: 0, scale: 0.9 }}
			transition={spring.snappy}
			className={cn(panel, 'border-accent/40 pl-2.5')}
		>
			<Crosshair className="size-3.5 text-accent" />
			<span className="max-w-40 truncate font-medium text-sm">{name}</span>
			<Segmented
				size="sm"
				aria-label="Hops"
				value={String(depth)}
				onChange={(v) => setDepth(Number(v))}
				options={[1, 2, 3].map((d) => ({ value: String(d), label: `${d} hop${d > 1 ? 's' : ''}` }))}
			/>
			<Tooltip content="Leave focus">
				<Button variant="ghost" size="icon-xs" aria-label="Leave focus" onClick={onClear}>
					<X />
				</Button>
			</Tooltip>
		</motion.div>
	);
}

/** Search the whole model and fly to the result. Hidden results are focused instead. */
function FlyTo({ dbId, onFocus }: { dbId: string | null; onFocus: (id: string | null) => void }) {
	const [open, setOpen] = useState(false);
	const rf = useReactFlow<FlowNode>();
	const terms = useSemanticGraph(dbId);
	const inspect = useUi((s) => s.inspect);
	const visible = open ? rf.getNodes() : [];
	const visibleIds = new Set(visible.map((n) => n.id));
	const offCanvas = (terms.data?.nodes ?? []).filter((t) => !visibleIds.has(t.id));
	const go = (id: string) => {
		setOpen(false);
		const n = rf.getNode(id);
		if (n) {
			const w = n.measured?.width ?? 200;
			const h = n.measured?.height ?? 56;
			rf.setCenter(n.position.x + w / 2, n.position.y + h / 2, {
				zoom: Math.max(rf.getZoom(), 1),
				duration: 700,
			});
			rf.setNodes((ns) => ns.map((x) => ({ ...x, selected: x.id === id })));
		} else onFocus(id);
	};
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<Tooltip content="Find on canvas">
				<PopoverTrigger asChild>
					<Button variant="ghost" size="sm" className="text-fg-muted">
						<Search /> <span className="max-sm:hidden">Find…</span>
					</Button>
				</PopoverTrigger>
			</Tooltip>
			<PopoverContent align="start" className="w-80 p-0">
				<Command loop>
					<Command.Input
						autoFocus
						placeholder="Jump to a term or table…"
						className="h-10 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
					/>
					<Command.List className="max-h-80 overflow-y-auto p-1">
						<Command.Empty className="p-4 text-center text-fg-muted text-sm">Nothing found</Command.Empty>
						<Command.Group
							heading="On canvas"
							className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-fg-subtle [&_[cmdk-group-heading]]:text-xs"
						>
							{visible.slice(0, 300).map((n) => (
								<Command.Item
									key={n.id}
									value={`${n.data.label} ${n.data.sub ?? ''} ${n.id}`}
									onSelect={() => {
										go(n.id);
										if (n.data.pending !== 'added')
											inspect(
												n.type === 'term'
													? { kind: 'term', id: n.id }
													: {
															kind: n.type === 'view' ? 'view' : 'table',
															id: n.id,
															hint: { schemaId: n.data.schemaId },
														},
											);
									}}
									className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted"
								>
									<span
										className={cn('size-2 rounded-full', n.type === 'term' ? 'bg-e-term' : 'bg-e-table')}
									/>
									<span className={cn('truncate', n.type !== 'term' && 'font-mono text-[0.8125rem]')}>
										{n.data.label}
									</span>
									{n.data.sub && (
										<span className="ml-auto truncate text-fg-subtle text-xs">{n.data.sub}</span>
									)}
								</Command.Item>
							))}
						</Command.Group>
						{offCanvas.length > 0 && (
							<Command.Group
								heading="Not shown — focus on it"
								className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-fg-subtle [&_[cmdk-group-heading]]:text-xs"
							>
								{offCanvas.slice(0, 100).map((t) => (
									<Command.Item
										key={t.id}
										value={`${t.name} ${t.id}`}
										onSelect={() => go(t.id)}
										className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-fg-muted text-sm outline-none data-[selected=true]:bg-muted"
									>
										<span className="size-2 rounded-full border border-e-term" />
										{t.name}
									</Command.Item>
								))}
							</Command.Group>
						)}
					</Command.List>
				</Command>
			</PopoverContent>
		</Popover>
	);
}

function GraphFilters() {
	const { filters, setFilters, resetFilters } = useGraph();
	const owners = useOwners();
	const tags = useTags();
	const zones = useZones();
	const active = filtersActive(filters);
	const n = filters.cert.length + filters.owner.length + filters.tag.length + filters.zone.length;
	return (
		<Popover>
			<PopoverTrigger asChild>
				<Button variant={active ? 'soft' : 'ghost'} size="sm">
					<Filter /> Filters
					{active && (
						<span className="grid h-4.5 min-w-4.5 place-items-center rounded-full bg-accent px-1 text-[0.6875rem] text-accent-fg tabular-nums">
							{n}
						</span>
					)}
				</Button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-auto p-2">
				<div className="flex flex-wrap items-center gap-1.5">
					<FacetFilter
						label="Status"
						icon={<BadgeCheck />}
						options={certificationOptions.map((o) => ({
							value: o.value,
							label: o.label,
							icon: <CertBadge value={o.value} compact />,
						}))}
						value={filters.cert}
						onChange={(v) => setFilters({ cert: v as Certification[] })}
						searchable={false}
					/>
					<FacetFilter
						label="Owner"
						icon={<UserRound />}
						options={(owners.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
						value={filters.owner}
						onChange={(v) => setFilters({ owner: v })}
					/>
					<FacetFilter
						label="Tag"
						icon={<Tags />}
						options={(tags.data?.items ?? []).map((t) => ({ value: t.id, label: t.name }))}
						value={filters.tag}
						onChange={(v) => setFilters({ tag: v })}
					/>
					<FacetFilter
						label="Zone"
						icon={<MapIcon />}
						options={(zones.data ?? []).map((z) => ({ value: z.id, label: z.name ?? '' }))}
						value={filters.zone}
						onChange={(v) => setFilters({ zone: v })}
					/>
					{active && (
						<Button variant="ghost" size="sm" onClick={resetFilters}>
							Clear
						</Button>
					)}
				</div>
				<p className="mt-2 px-1 text-fg-subtle text-xs">
					Filters apply to terms; tables stay visible when a matching term represents them.
				</p>
			</PopoverContent>
		</Popover>
	);
}

function MoreMenu() {
	const rf = useReactFlow();
	const exportImage = async (format: 'png' | 'svg') => {
		const el = document.querySelector<HTMLElement>('.react-flow__viewport');
		if (!el) return;
		const { toPng, toSvg } = await import('html-to-image');
		const nodes = rf.getNodes();
		const bounds = getNodesBounds(nodes);
		const width = Math.min(4096, Math.max(800, bounds.width + 160));
		const height = Math.min(4096, Math.max(600, bounds.height + 160));
		const vp = getViewportForBounds(bounds, width, height, 0.1, 2, 0.08);
		const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg') || 'white';
		const opts = {
			backgroundColor: bg.trim() ? `${bg}` : 'white',
			width,
			height,
			pixelRatio: format === 'png' ? 2 : 1,
			style: {
				width: `${width}px`,
				height: `${height}px`,
				transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})`,
			},
		};
		const t = toast.loading('Rendering image…');
		try {
			const url = format === 'png' ? await toPng(el, opts) : await toSvg(el, opts);
			const blob = await (await fetch(url)).blob();
			downloadBlob(blob, `ontology-graph.${format}`);
			toast.success('Image exported', { id: t });
		} catch (e) {
			toast.error('Export failed', { id: t, description: (e as Error).message });
		}
	};
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="icon-sm" aria-label="More graph actions">
					<MoreHorizontal />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<DropdownMenuItem onSelect={() => exportImage('png')}>
					<Download /> Export PNG
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => exportImage('svg')}>
					<Download /> Export SVG
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem onSelect={() => useGraph.getState().relayout()} shortcut="L">
					<Shuffle /> Re-run layout
				</DropdownMenuItem>
				<DropdownMenuItem
					onSelect={() => {
						useGraph.getState().showAll();
						useGraph.getState().resetFilters();
					}}
				>
					<Boxes /> Reset view
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function ZoomControls() {
	const rf = useReactFlow();
	const zoom = useViewportStore((s) => s.transform[2]);
	return (
		<div className="absolute bottom-3 left-3 z-10 flex flex-col items-start gap-2">
			<div className={cn(panel, 'flex-col p-0.5')}>
				<Tooltip content="Zoom in" side="right">
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Zoom in"
						onClick={() => rf.zoomIn({ duration: 200 })}
					>
						<Plus />
					</Button>
				</Tooltip>
				<button
					type="button"
					onClick={() => rf.zoomTo(1, { duration: 300 })}
					className="h-6 w-8 rounded text-[0.6875rem] text-fg-muted tabular-nums hover:bg-muted"
					title="Reset to 100%"
				>
					{Math.round(zoom * 100)}%
				</button>
				<Tooltip content="Zoom out" side="right">
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Zoom out"
						onClick={() => rf.zoomOut({ duration: 200 })}
					>
						<Minus />
					</Button>
				</Tooltip>
				<div className="my-0.5 h-px w-6 bg-border" />
				<Tooltip content="Fit to screen" shortcut={['F']} side="right">
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Fit to screen"
						onClick={() => rf.fitView({ padding: 0.15, duration: 400 })}
					>
						<Maximize />
					</Button>
				</Tooltip>
			</div>
		</div>
	);
}

function Legend({ layer }: { layer: Layer }) {
	const [open, setOpen] = useState(true);
	const items = [
		layer !== 'data' && {
			swatch: <span className="h-3 w-4 rounded-sm border-2 border-e-term bg-e-term/15" />,
			label: 'Term',
		},
		layer !== 'semantic' && {
			swatch: <span className="h-3 w-4 rounded-sm border-2 border-e-table bg-e-table/15" />,
			label: 'Table',
		},
		layer !== 'data' && { swatch: <span className="h-0.5 w-5 rounded bg-e-term" />, label: 'Relates to' },
		layer === 'hybrid' && {
			swatch: <span className="h-0 w-5 border-e-attribute border-t-2 border-dashed" />,
			label: 'Represents',
		},
		layer !== 'semantic' && {
			swatch: <span className="h-0.5 w-5 rounded bg-e-table" />,
			label: 'Foreign key',
		},
		layer !== 'semantic' && {
			swatch: <span className="h-0 w-5 border-fg-subtle border-t-2 border-dotted" />,
			label: 'Joined in queries',
		},
		{
			swatch: <span className="h-3 w-4 rounded-sm border-2 border-success border-dashed" />,
			label: 'Staged',
		},
	].filter(Boolean) as { swatch: React.ReactNode; label: string }[];
	return (
		<div className="absolute bottom-3 left-16 z-10 max-md:hidden">
			<AnimatePresence mode="wait" initial={false}>
				{open ? (
					<motion.div
						key="open"
						initial={{ opacity: 0, y: 6 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0, y: 6 }}
						transition={spring.snappy}
						className={cn(panel, 'gap-3 px-3 py-1.5 text-fg-muted text-xs')}
					>
						{items.map((i) => (
							<span key={i.label} className="flex items-center gap-1.5">
								{i.swatch}
								{i.label}
							</span>
						))}
						<HelpLink page="Reading-the-Graph" className="text-xs">
							What do these mean?
						</HelpLink>
						<button
							type="button"
							aria-label="Hide legend"
							onClick={() => setOpen(false)}
							className="rounded p-0.5 hover:bg-muted"
						>
							<X className="size-3" />
						</button>
					</motion.div>
				) : (
					<motion.button
						key="closed"
						type="button"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						onClick={() => setOpen(true)}
						className={cn(panel, 'px-2.5 py-1 text-fg-muted text-xs')}
					>
						Legend
					</motion.button>
				)}
			</AnimatePresence>
		</div>
	);
}
