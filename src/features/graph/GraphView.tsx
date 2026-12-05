import {
	Background,
	BackgroundVariant,
	type Connection,
	type Edge,
	MiniMap,
	type OnSelectionChangeParams,
	ReactFlow,
	useNodesState,
	useReactFlow,
} from '@xyflow/react';
import { Network } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useDataGraph, useSemanticGraph } from '@/api/hooks/graph';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { useHotkey } from '@/lib/hotkeys';
import { usePreferences } from '@/lib/preferences';
import { useUi } from '@/lib/ui-store';
import { useChangeSet } from '../changesets/ops';
import { TermBulkBar } from '../semantic/BulkBar';
import { buildGraph, type GNode } from './build';
import { edgeTypes, type FlowEdgeData, type FlowNode, NODE_SIZE, nodeTypes } from './elements';
import { runLayout } from './layout';
import { NodeMenu, type NodeMenuState } from './NodeMenu';
import { type Layer, useGraph } from './store';

const ease = (t: number) => 1 - (1 - t) ** 3;

export interface GraphViewProps {
	layer: Layer;
	dbId: string | null;
	focus: string | null;
	onFocus: (id: string | null) => void;
}

export function GraphView({ layer, dbId, focus, onFocus }: GraphViewProps) {
	const semantic = useSemanticGraph(dbId);
	const data = useDataGraph(dbId, layer !== 'semantic' || useGraph.getState().editMode);
	const {
		layout,
		filters,
		depth,
		expanded,
		hidden,
		editMode,
		highlight,
		expand,
		setFocus,
		layoutNonce: layoutTick,
		relayout,
	} = useGraph();
	const ops = useChangeSet((s) => s.ops);
	const addOp = useChangeSet((s) => s.add);
	const inspect = useUi((s) => s.inspect);
	const reduceMotion = usePreferences((s) => s.reduceMotion);
	const rf = useReactFlow<FlowNode, Edge<FlowEdgeData>>();
	const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>([]);
	const positions = useRef<Record<string, { x: number; y: number }>>({});
	const anim = useRef<number | null>(null);
	const firstFit = useRef(true);
	const [hover, setHover] = useState<string | null>(null);
	const [menu, setMenu] = useState<NodeMenuState | null>(null);
	const [selectedTerms, setSelectedTerms] = useState<string[]>([]);

	// Keep the store's focus in sync with the URL.
	useEffect(() => {
		if (useGraph.getState().focus !== focus) setFocus(focus);
	}, [focus]);

	const graph = useMemo(
		() =>
			buildGraph({
				layer,
				semantic: semantic.data,
				data: data.data,
				filters,
				focus,
				depth,
				expanded,
				hidden,
				ops,
			}),
		[layer, semantic.data, data.data, filters, focus, depth, expanded, hidden, ops],
	);

	const structureKey = useMemo(
		() =>
			`${layout}|${graph.nodes
				.map((n) => n.id)
				.sort()
				.join(',')}|${graph.edges.length}|${layoutTick}`,
		[graph, layout, layoutTick],
	);

	const neighbors = useMemo(() => {
		const m = new Map<string, Set<string>>();
		for (const e of graph.edges) {
			if (!m.has(e.source)) m.set(e.source, new Set());
			if (!m.has(e.target)) m.set(e.target, new Set());
			m.get(e.source)!.add(e.target);
			m.get(e.target)!.add(e.source);
		}
		return m;
	}, [graph]);

	const onExpand = useCallback(
		(id: string) => {
			if (!useGraph.getState().focus) onFocus(id);
			else expand(id);
		},
		[onFocus, expand],
	);

	const toFlowNode = useCallback(
		(n: GNode, pos: { x: number; y: number }): FlowNode => ({
			id: n.id,
			type: n.kind,
			position: pos,
			data: { ...n, editMode, onExpand: focus || n.hiddenNeighbors ? onExpand : undefined },
			draggable: true,
		}),
		[editMode, focus, onExpand],
	);

	/* Layout: runs in a worker whenever the visible structure or algorithm changes, then animates. */
	useEffect(() => {
		if (!graph.nodes.length) {
			setNodes([]);
			return;
		}
		let cancelled = false;
		const prev = positions.current;
		const center = (() => {
			const xs = Object.values(prev);
			if (!xs.length) return { x: 0, y: 0 };
			return {
				x: xs.reduce((s, p) => s + p.x, 0) / xs.length,
				y: xs.reduce((s, p) => s + p.y, 0) / xs.length,
			};
		})();
		// New nodes start next to an already-placed neighbour so expansion looks like it grows outwards.
		const start: Record<string, { x: number; y: number }> = {};
		for (const n of graph.nodes) {
			if (prev[n.id]) start[n.id] = prev[n.id]!;
			else {
				const nb = [...(neighbors.get(n.id) ?? [])].find((x) => prev[x]);
				start[n.id] = nb ? { ...prev[nb]! } : center;
			}
		}
		setNodes(graph.nodes.map((n) => toFlowNode(n, start[n.id]!)));

		runLayout({
			kind: layout,
			nodes: graph.nodes.map((n) => ({
				id: n.id,
				w: NODE_SIZE[n.kind].w,
				h: NODE_SIZE[n.kind].h,
				label: n.label,
				group: n.kind === 'term' ? `0${n.dbIds[0] ?? ''}` : `1${n.sub ?? ''}`,
			})),
			edges: graph.edges
				.filter((e) => e.pending !== 'removed')
				.map((e) => ({ source: e.source, target: e.target, kind: e.kind })),
			focus,
			previous:
				layout === 'force'
					? Object.fromEntries(graph.nodes.filter((n) => prev[n.id]).map((n) => [n.id, prev[n.id]!]))
					: undefined,
		}).then((target) => {
			if (cancelled) return;
			if (anim.current) cancelAnimationFrame(anim.current);
			const t0 = performance.now();
			const dur = reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
			const step = (now: number) => {
				const k = dur ? Math.min(1, (now - t0) / dur) : 1;
				const e = ease(k);
				setNodes((ns) =>
					ns.map((nd) => {
						const a = start[nd.id] ?? nd.position;
						const b = target[nd.id] ?? nd.position;
						return { ...nd, position: { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e } };
					}),
				);
				if (k < 1) anim.current = requestAnimationFrame(step);
				else {
					anim.current = null;
					positions.current = { ...prev, ...target };
					if (firstFit.current) {
						firstFit.current = false;
						rf.fitView({ padding: 0.15, duration: dur ? 500 : 0 });
					}
				}
			};
			anim.current = requestAnimationFrame(step);
			if (!firstFit.current && dur)
				setTimeout(() => !cancelled && focus && rf.fitView({ padding: 0.2, duration: 500 }), dur + 30);
		});
		return () => {
			cancelled = true;
		};
	}, [structureKey]);

	/* Data-only changes (labels, certification, dimming) update in place without relayout. */
	useEffect(() => {
		const byId = new Map(graph.nodes.map((n) => [n.id, n]));
		const hl = new Set(highlight);
		const active = hover ?? null;
		setNodes((ns) =>
			ns.map((nd) => {
				const g = byId.get(nd.id);
				if (!g) return nd;
				const dim = hl.size
					? !hl.has(nd.id)
					: active
						? nd.id !== active && !neighbors.get(active)?.has(nd.id)
						: false;
				return {
					...nd,
					data: {
						...g,
						editMode,
						dim,
						hl: hl.has(nd.id),
						onExpand: focus || g.hiddenNeighbors ? onExpand : undefined,
					},
				};
			}),
		);
	}, [graph, hover, highlight, editMode, neighbors]);

	const edges = useMemo<Edge<FlowEdgeData>[]>(() => {
		const hl = new Set(highlight);
		return graph.edges.map((e) => ({
			id: e.id,
			source: e.source,
			target: e.target,
			type: 'floating',
			selectable: editMode && e.kind === 'represents',
			data: {
				...e,
				hl: hl.size > 0 && hl.has(e.source) && hl.has(e.target),
				dim: hl.size
					? !(hl.has(e.source) && hl.has(e.target))
					: hover
						? e.source !== hover && e.target !== hover
						: false,
			},
		}));
	}, [graph, hover, highlight, editMode]);

	// Track positions after manual drags so relayouts continue from there.
	const onNodeDragStop = useCallback((_: unknown, n: FlowNode) => {
		positions.current[n.id] = n.position;
	}, []);

	const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);

	const isValidConnection = useCallback(
		(c: Connection | Edge) => {
			const s = nodeById.get(c.source);
			const t = nodeById.get(c.target);
			return (
				!!s &&
				!!t &&
				s.kind === 'term' &&
				t.kind !== 'term' &&
				!graph.edges.some((e) => e.source === s.id && e.target === t.id && e.pending !== 'removed')
			);
		},
		[nodeById, graph],
	);

	const onConnect = useCallback(
		(c: Connection) => {
			const s = nodeById.get(c.source);
			const t = nodeById.get(c.target);
			if (!s || !t) return;
			addOp({
				kind: 'linkTable',
				termId: s.id,
				termName: s.label,
				tableId: t.id,
				tableName: t.label,
				dbIds: [...new Set([...s.dbIds, ...t.dbIds])],
			});
			toast.success(`Staged: ${s.label} represents ${t.label}`, {
				description: 'Publish your changes to apply them.',
			});
		},
		[nodeById, addOp],
	);

	const deleteSelection = () => {
		if (!editMode) return;
		const selNodes = rf.getNodes().filter((n) => n.selected && n.type === 'term');
		const selEdges = rf.getEdges().filter((e) => e.selected && e.data?.kind === 'represents');
		for (const n of selNodes)
			addOp({ kind: 'deleteTerm', termId: n.id, name: n.data.label, dbIds: n.data.dbIds });
		for (const e of selEdges) {
			const s = nodeById.get(e.source)!;
			const t = nodeById.get(e.target)!;
			addOp({
				kind: 'unlinkTable',
				termId: s.id,
				termName: s.label,
				tableId: t.id,
				tableName: t.label,
				dbIds: [...new Set([...s.dbIds, ...t.dbIds])],
			});
		}
		if (selNodes.length + selEdges.length) toast(`Staged ${selNodes.length + selEdges.length} removal(s)`);
	};

	useHotkey('f', () => rf.fitView({ padding: 0.15, duration: 400 }));
	useHotkey('l', relayout);
	useHotkey('m', () => useGraph.getState().setEditMode(!useGraph.getState().editMode));
	useHotkey('backspace', deleteSelection, { enabled: editMode });
	useHotkey('delete', deleteSelection, { enabled: editMode });

	const onSelectionChange = useCallback(({ nodes: sel }: OnSelectionChangeParams) => {
		setSelectedTerms(
			sel.filter((n) => n.type === 'term' && !(n.data as FlowNode['data']).pending).map((n) => n.id),
		);
	}, []);

	const loading = semantic.isLoading || (layer !== 'semantic' && data.isLoading);
	if (!loading && !graph.nodes.length)
		return (
			<div className="grid h-full place-items-center">
				<EmptyState
					icon={<Network />}
					title={graph.total ? 'Nothing matches these filters' : 'The graph is empty'}
					description={
						graph.total
							? 'Clear filters or leave focus mode to see more.'
							: 'Run ontology generation to populate the model.'
					}
					action={
						graph.total ? (
							<Button
								variant="secondary"
								onClick={() => {
									useGraph.getState().resetFilters();
									useGraph.getState().showAll();
									onFocus(null);
								}}
							>
								Show everything
							</Button>
						) : undefined
					}
				/>
			</div>
		);

	return (
		<>
			<ReactFlow<FlowNode, Edge<FlowEdgeData>>
				nodes={nodes}
				edges={edges}
				nodeTypes={nodeTypes}
				edgeTypes={edgeTypes}
				onNodesChange={onNodesChange}
				onNodeDragStop={onNodeDragStop}
				onNodeClick={(_, n) => {
					setMenu(null);
					if (n.data.pending === 'added') return;
					inspect(
						n.type === 'term'
							? { kind: 'term', id: n.id }
							: { kind: n.type === 'view' ? 'view' : 'table', id: n.id, hint: { schemaId: n.data.schemaId } },
					);
				}}
				onNodeDoubleClick={(_, n) => onFocus(n.id)}
				onNodeContextMenu={(e, n) => {
					e.preventDefault();
					setMenu({ x: e.clientX, y: e.clientY, node: n.data });
				}}
				onEdgeContextMenu={(e, edge) => {
					if (!editMode || edge.data?.kind !== 'represents') return;
					e.preventDefault();
					const s = nodeById.get(edge.source);
					const t = nodeById.get(edge.target);
					if (s && t) setMenu({ x: e.clientX, y: e.clientY, edge: { term: s, table: t } });
				}}
				onPaneClick={() => setMenu(null)}
				onNodeMouseEnter={(_, n) => setHover(n.id)}
				onNodeMouseLeave={() => setHover(null)}
				onConnect={onConnect}
				isValidConnection={isValidConnection}
				onSelectionChange={onSelectionChange}
				deleteKeyCode={null}
				attributionPosition="bottom-center"
				minZoom={0.08}
				maxZoom={2.2}
				connectionLineStyle={{ stroke: 'var(--success)', strokeWidth: 2, strokeDasharray: '6 4' }}
				nodesConnectable={editMode}
				elevateNodesOnSelect
				onlyRenderVisibleElements={graph.nodes.length > 400}
				className="bg-bg"
			>
				<Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="var(--canvas-dot)" />
				<MiniMap
					pannable
					zoomable
					position="bottom-right"
					className="!rounded-lg !border !border-border !bg-surface !shadow-md"
					maskColor="color-mix(in oklch, var(--bg) 70%, transparent)"
					nodeColor={(n) =>
						n.type === 'term' ? 'var(--e-term)' : n.type === 'view' ? 'var(--e-view)' : 'var(--e-table)'
					}
					nodeBorderRadius={6}
					ariaLabel="Graph overview"
				/>
			</ReactFlow>
			{loading && (
				<div className="pointer-events-none absolute inset-0 grid place-items-center">
					<div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-fg-muted text-sm shadow-md">
						<span className="size-2 animate-pulse rounded-full bg-accent" /> Loading graph…
					</div>
				</div>
			)}
			<NodeMenu state={menu} onClose={() => setMenu(null)} onFocus={onFocus} />
			{!editMode && (
				<TermBulkBar
					ids={selectedTerms}
					onClear={() => rf.setNodes((ns) => ns.map((n) => ({ ...n, selected: false })))}
				/>
			)}
		</>
	);
}
