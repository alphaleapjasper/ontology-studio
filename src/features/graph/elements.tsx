import {
	BaseEdge,
	type EdgeProps,
	Handle,
	type Node,
	type NodeProps,
	Position,
	useInternalNode,
	useViewportStore,
} from '@xyflow/react';
import { BadgeCheck, CircleDashed, CircleDot, Eye, Plus, Table2 } from 'lucide-react';
import { memo } from 'react';
import { cn } from '@/lib/cn';
import type { GEdge, GNode } from './build';

export type FlowNodeData = GNode & {
	dim?: boolean;
	hl?: boolean;
	editMode?: boolean;
	onExpand?: (id: string) => void;
	[k: string]: unknown;
};
export type FlowNode = Node<FlowNodeData>;
export type FlowEdgeData = GEdge & { dim?: boolean; hl?: boolean; [k: string]: unknown };

export const NODE_SIZE = {
	term: { w: 212, h: 58 },
	table: { w: 196, h: 50 },
	view: { w: 196, h: 50 },
} as const;

const certIcon = { certified: BadgeCheck, partial: CircleDot, pending: CircleDashed };
const certColor = { certified: 'text-success', partial: 'text-warning', pending: 'text-fg-subtle' };

/** Zoomed out, nodes switch to a simplified label so large graphs stay legible and fast. */
const useCompact = () => useViewportStore((s) => s.transform[2] < 0.5);

function ExpandChip({ n }: { n: FlowNodeData }) {
	if (!n.hiddenNeighbors || !n.onExpand) return null;
	return (
		<button
			type="button"
			aria-label={`Show ${n.hiddenNeighbors} more connected`}
			title={`Show ${n.hiddenNeighbors} hidden connections`}
			onClick={(e) => {
				e.stopPropagation();
				n.onExpand?.(n.id);
			}}
			className="nodrag absolute -top-2.5 -right-2.5 z-10 flex h-5 min-w-5 items-center gap-0.5 rounded-full border border-accent/40 bg-surface px-1.5 font-semibold text-[0.625rem] text-accent shadow-sm transition-transform hover:scale-110 hover:bg-accent hover:text-accent-fg"
		>
			<Plus className="size-2.5" strokeWidth={3} />
			{n.hiddenNeighbors}
		</button>
	);
}

const handleCls = (edit?: boolean) =>
	cn(
		'!size-2.5 !rounded-full !border-2 !border-surface !bg-accent transition-opacity',
		edit ? 'opacity-100' : '!pointer-events-none opacity-0',
	);

export const TermNode = memo(function TermNode({ data: n, selected }: NodeProps<FlowNode>) {
	const compact = useCompact();
	const Cert = certIcon[n.cert ?? 'pending'];
	return (
		<div
			style={{ width: NODE_SIZE.term.w, height: NODE_SIZE.term.h }}
			className={cn(
				'group relative flex items-center gap-2.5 rounded-xl border bg-surface pr-3 pl-2 shadow-sm transition-[opacity,box-shadow,border-color,transform] duration-200',
				selected
					? 'border-accent shadow-md ring-4 ring-accent/15'
					: 'border-border hover:border-border-strong hover:shadow-md',
				n.hl && 'border-accent ring-4 ring-accent/25',
				n.dim && 'opacity-25',
				n.pending === 'added' && 'border-success border-dashed bg-success-soft/40',
				n.pending === 'deleted' && 'border-danger border-dashed opacity-60',
				n.pending === 'renamed' && 'border-warning',
			)}
		>
			<Handle type="target" position={Position.Left} className={handleCls(false)} isConnectable={false} />
			<span className="h-8 w-1 shrink-0 rounded-full bg-e-term" />
			<div className="min-w-0 flex-1">
				<div
					className={cn(
						'truncate font-semibold text-fg leading-tight',
						compact ? 'text-lg' : 'text-[0.8125rem]',
						n.pending === 'deleted' && 'line-through',
					)}
				>
					{n.label}
				</div>
				{!compact && (
					<div className="truncate text-[0.6875rem] text-fg-muted">
						{n.pending === 'added'
							? 'New · not published'
							: n.pending === 'deleted'
								? 'Will be deleted'
								: `${n.attrs ?? 0} attributes · ${n.metrics ?? 0} metrics`}
					</div>
				)}
			</div>
			{!compact && (
				<Cert className={cn('size-4 shrink-0', certColor[n.cert ?? 'pending'])} aria-label={n.cert} />
			)}
			<Handle
				type="source"
				position={Position.Right}
				className={handleCls(n.editMode)}
				isConnectable={!!n.editMode}
			/>
			<ExpandChip n={n} />
		</div>
	);
});

export const TableNode = memo(function TableNode({ data: n, selected }: NodeProps<FlowNode>) {
	const compact = useCompact();
	const Icon = n.kind === 'view' ? Eye : Table2;
	return (
		<div
			style={{ width: NODE_SIZE.table.w, height: NODE_SIZE.table.h }}
			className={cn(
				'group relative flex items-center gap-2 rounded-lg border bg-surface-raised px-2.5 shadow-xs transition-[opacity,box-shadow,border-color] duration-200',
				selected
					? 'border-e-table shadow-md ring-4 ring-e-table/15'
					: 'border-border hover:border-border-strong hover:shadow-md',
				n.junction && 'border-dashed',
				n.hl && 'border-accent ring-4 ring-accent/25',
				n.dim && 'opacity-25',
			)}
		>
			<Handle
				type="target"
				position={Position.Left}
				className={handleCls(n.editMode)}
				isConnectable={!!n.editMode}
			/>
			<span
				className={cn(
					'grid size-7 shrink-0 place-items-center rounded-md',
					n.kind === 'view' ? 'bg-e-view/12 text-e-view' : 'bg-e-table/12 text-e-table',
				)}
			>
				<Icon className="size-3.5" />
			</span>
			<div className="min-w-0 flex-1">
				<div
					className={cn(
						'truncate font-medium font-mono text-fg leading-tight',
						compact ? 'text-base' : 'text-xs',
					)}
				>
					{n.label}
				</div>
				{!compact && (
					<div className="truncate text-[0.625rem] text-fg-subtle">
						{n.junction ? 'Junction table' : `${n.columns ?? 0} columns · ${n.sub}`}
					</div>
				)}
			</div>
			{n.cert === 'certified' && !compact && <BadgeCheck className="size-3.5 shrink-0 text-success" />}
			<Handle type="source" position={Position.Right} className={handleCls(false)} isConnectable={false} />
			<ExpandChip n={n} />
		</div>
	);
});

export const nodeTypes = { term: TermNode, table: TableNode, view: TableNode };

/** Point where the segment from the rect centre towards (tx,ty) leaves the rect. */
function clip(cx: number, cy: number, w: number, h: number, tx: number, ty: number) {
	const dx = tx - cx;
	const dy = ty - cy;
	if (!dx && !dy) return { x: cx, y: cy };
	const sx = w / 2 / Math.abs(dx || 1e-9);
	const sy = h / 2 / Math.abs(dy || 1e-9);
	const s = Math.min(sx, sy);
	return { x: cx + dx * s, y: cy + dy * s };
}

const edgeStyle: Record<GEdge['kind'], { stroke: string; dash?: string; width: number }> = {
	semantic: { stroke: 'var(--e-term)', width: 1.6 },
	fk: { stroke: 'var(--e-table)', width: 1.4 },
	sql: { stroke: 'var(--fg-subtle)', dash: '2 4', width: 1.2 },
	represents: { stroke: 'var(--e-attribute)', dash: '5 4', width: 1.2 },
};

/** Straight "floating" edge between node borders: reads cleanly in force and radial layouts. */
export const FloatingEdge = memo(function FloatingEdge({
	id,
	source,
	target,
	data,
	selected,
	markerEnd,
}: EdgeProps & { data?: FlowEdgeData }) {
	const s = useInternalNode(source);
	const t = useInternalNode(target);
	if (!s || !t) return null;
	const sw = s.measured.width ?? 0;
	const sh = s.measured.height ?? 0;
	const tw = t.measured.width ?? 0;
	const th = t.measured.height ?? 0;
	const scx = s.internals.positionAbsolute.x + sw / 2;
	const scy = s.internals.positionAbsolute.y + sh / 2;
	const tcx = t.internals.positionAbsolute.x + tw / 2;
	const tcy = t.internals.positionAbsolute.y + th / 2;
	const a = clip(scx, scy, sw + 6, sh + 6, tcx, tcy);
	const b = clip(tcx, tcy, tw + 6, th + 6, scx, scy);
	const st = edgeStyle[data?.kind ?? 'semantic'];
	const pending = data?.pending;
	const stroke =
		pending === 'added'
			? 'var(--success)'
			: pending === 'removed'
				? 'var(--danger)'
				: data?.hl
					? 'var(--accent)'
					: st.stroke;
	return (
		<BaseEdge
			id={id}
			path={`M ${a.x},${a.y} L ${b.x},${b.y}`}
			markerEnd={markerEnd}
			interactionWidth={14}
			style={{
				stroke,
				strokeWidth: (data?.hl || selected ? 2.6 : st.width) + (pending ? 0.6 : 0),
				strokeDasharray: pending ? '6 4' : st.dash,
				opacity: data?.dim ? 0.12 : data?.kind === 'sql' ? 0.55 : 0.75,
				transition: 'opacity 200ms, stroke 200ms',
			}}
		/>
	);
});

export const edgeTypes = { floating: FloatingEdge };
