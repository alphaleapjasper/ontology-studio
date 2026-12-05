import { useReactFlow } from '@xyflow/react';
import { Command } from 'cmdk';
import { ArrowDownUp, ChevronDown, Route as RouteIcon, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useSemanticGraph, useTermPath } from '@/api/hooks/graph';
import type { PathNode } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';
import { EntityIcon } from '@/lib/entities';
import { spring } from '@/lib/motion';
import { type Layer, useGraph } from './store';

const relLabel: Record<string, string> = {
	REPRESENTS: 'represented by',
	CONTAINS: 'contains',
	HAS_ATTRIBUTE: 'has attribute',
	SEMANTIC_FK: 'joins',
	PROPERTY_OF: 'property of',
	FOREIGN_KEY: 'references',
};

const pathType: Record<string, string> = {
	term: 'Term',
	table: 'Table',
	column: 'Column',
	columnAttribute: 'ColumnAttribute',
};

/** The id a path node is drawn as on the canvas: columns and attributes collapse onto their table. */
const canvasId = (n: PathNode) =>
	n.type === 'column' || n.type === 'columnAttribute' ? ((n.table_id as string | undefined) ?? n.id) : n.id;

export function PathFinder({
	dbId,
	layer,
	onLayer,
}: {
	dbId: string | null;
	layer: Layer;
	onLayer: (l: Layer) => void;
}) {
	const { path, setPath, setPathFinderOpen, setHighlight } = useGraph();
	const terms = useSemanticGraph(dbId);
	const q = useTermPath(path.from, path.to);
	const rf = useReactFlow();
	const hops = q.data ?? [];

	const chain = useMemo(() => {
		if (!hops.length) return [] as { node: PathNode; rel?: string }[];
		const out: { node: PathNode; rel?: string }[] = [{ node: hops[0]!.source }];
		for (const h of hops) out.push({ node: h.target, rel: h.relationship });
		return out;
	}, [hops]);

	useEffect(() => {
		const ids = [...new Set(chain.map((c) => canvasId(c.node)))];
		setHighlight(ids);
		if (ids.length) {
			const t = setTimeout(
				() => rf.fitView({ nodes: ids.map((id) => ({ id })), padding: 0.3, duration: 600, maxZoom: 1 }),
				80,
			);
			return () => clearTimeout(t);
		}
	}, [chain]);
	useEffect(() => () => setHighlight([]), []);

	const needsTables = layer === 'semantic' && chain.some((c) => c.node.type !== 'term');
	const options = terms.data?.nodes ?? [];

	return (
		<motion.div
			initial={{ opacity: 0, y: 12, scale: 0.98 }}
			animate={{ opacity: 1, y: 0, scale: 1 }}
			exit={{ opacity: 0, y: 12, scale: 0.98 }}
			transition={spring.snappy}
			className="pointer-events-auto w-80 overflow-hidden rounded-xl border border-border bg-surface/95 shadow-xl backdrop-blur"
		>
			<div className="flex items-center gap-2 border-border border-b px-3 py-2">
				<RouteIcon className="size-4 text-accent" />
				<span className="font-medium text-sm">Find a path</span>
				<Button
					variant="ghost"
					size="icon-xs"
					className="ml-auto"
					aria-label="Close path finder"
					onClick={() => setPathFinderOpen(false)}
				>
					<X />
				</Button>
			</div>
			<div className="relative space-y-1.5 p-3">
				<TermSelect
					label="From"
					value={path.from}
					options={options}
					onChange={(id) => setPath({ from: id })}
				/>
				<TermSelect label="To" value={path.to} options={options} onChange={(id) => setPath({ to: id })} />
				<Button
					variant="secondary"
					size="icon-xs"
					aria-label="Swap"
					className="-translate-y-1/2 absolute top-1/2 right-5 rounded-full"
					onClick={() => setPath({ from: path.to, to: path.from })}
					disabled={!path.from && !path.to}
				>
					<ArrowDownUp />
				</Button>
			</div>
			<div className="max-h-[min(18rem,calc(100vh-22rem))] overflow-y-auto border-border border-t px-3 py-2.5">
				{!path.from || !path.to ? (
					<p className="text-fg-muted text-sm">
						Pick two terms, or right-click a node and choose “Find path”.
					</p>
				) : path.from === path.to ? (
					<p className="text-fg-muted text-sm">Choose two different terms.</p>
				) : q.isLoading ? (
					<div className="space-y-2">
						{[0, 1, 2].map((i) => (
							<div key={i} className="h-6 animate-pulse rounded bg-muted" />
						))}
					</div>
				) : !chain.length ? (
					<p className="text-fg-muted text-sm">These terms aren't connected through the model.</p>
				) : (
					<ol className="relative space-y-0">
						{chain.map((c, i) => (
							<motion.li
								key={`${c.node.id}-${i}`}
								initial={{ opacity: 0, x: -6 }}
								animate={{ opacity: 1, x: 0 }}
								transition={{ ...spring.snappy, delay: i * 0.04 }}
							>
								{c.rel && (
									<div className="ml-[0.6875rem] border-border border-l-2 border-dashed py-1 pl-4 text-[0.6875rem] text-fg-subtle uppercase tracking-wide">
										{relLabel[c.rel] ?? c.rel.toLowerCase()}
									</div>
								)}
								<button
									type="button"
									onClick={() =>
										rf.fitView({
											nodes: [{ id: canvasId(c.node) }],
											padding: 1.2,
											duration: 500,
											maxZoom: 1.2,
										})
									}
									className="flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left text-sm hover:bg-muted"
								>
									<EntityIcon type={pathType[c.node.type] ?? 'Term'} boxed />
									<span className={cn('truncate', c.node.type !== 'term' && 'font-mono text-[0.8125rem]')}>
										{c.node.name}
									</span>
									{c.node.type === 'column' && (
										<span className="truncate text-fg-subtle text-xs">in {c.node.table_name as string}</span>
									)}
								</button>
							</motion.li>
						))}
					</ol>
				)}
				{needsTables && (
					<div className="mt-3 flex items-center gap-2 rounded-lg bg-accent-soft p-2 text-accent-soft-fg text-xs">
						The path goes through tables.
						<Button size="xs" variant="soft" className="ml-auto" onClick={() => onLayer('hybrid')}>
							Show tables
						</Button>
					</div>
				)}
			</div>
		</motion.div>
	);
}

function TermSelect({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: string | null;
	options: { id: string; name?: string | null }[];
	onChange: (id: string) => void;
}) {
	const [open, setOpen] = useState(false);
	const current = options.find((o) => o.id === value);
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					type="button"
					className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-bg px-2.5 pr-12 text-left text-sm outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
				>
					<span className="w-9 text-fg-subtle text-xs">{label}</span>
					<span className={cn('flex-1 truncate', !current && 'text-fg-subtle')}>
						{current?.name ?? 'Choose a term'}
					</span>
					<ChevronDown className="size-3.5 text-fg-subtle" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-72 p-0">
				<Command loop>
					<Command.Input
						autoFocus
						placeholder="Search terms…"
						className="h-9 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
					/>
					<Command.List className="max-h-64 overflow-y-auto p-1">
						<Command.Empty className="p-3 text-center text-fg-muted text-sm">No terms</Command.Empty>
						{options.map((o) => (
							<Command.Item
								key={o.id}
								value={`${o.name} ${o.id}`}
								onSelect={() => {
									onChange(o.id);
									setOpen(false);
								}}
								className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted"
							>
								<EntityIcon type="Term" boxed />
								{o.name}
							</Command.Item>
						))}
					</Command.List>
				</Command>
			</PopoverContent>
		</Popover>
	);
}
