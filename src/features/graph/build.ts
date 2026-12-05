import type { DataNode, SemanticNode } from '@/api/hooks/graph';
import type { ExplorationEdge, GraphLink } from '@/api/types';
import type { ChangeOp } from '../changesets/ops';
import type { GraphFilters, Layer } from './store';

export type NodeKind = 'term' | 'table' | 'view';
export type EdgeKind = 'semantic' | 'fk' | 'sql' | 'represents';

export interface GNode {
	id: string;
	kind: NodeKind;
	label: string;
	sub?: string;
	description?: string | null;
	cert?: 'pending' | 'partial' | 'certified';
	attrs?: number;
	metrics?: number;
	columns?: number;
	ownerId?: string | null;
	tagIds: string[];
	zoneIds: string[];
	dbIds: string[];
	schemaId?: string;
	junction?: boolean;
	pending?: 'added' | 'deleted' | 'renamed';
	/** Neighbours that exist in the full graph but are not shown. */
	hiddenNeighbors: number;
	degree: number;
}

export interface GEdge {
	id: string;
	source: string;
	target: string;
	kind: EdgeKind;
	pending?: 'added' | 'removed';
	fk?: boolean;
	sql?: boolean;
}

export interface BuildInput {
	layer: Layer;
	semantic?: { nodes: SemanticNode[]; links: GraphLink[] };
	data?: { nodes: DataNode[]; links: ExplorationEdge[] };
	filters: GraphFilters;
	focus: string | null;
	depth: number;
	expanded: string[];
	hidden: string[];
	ops: ChangeOp[];
}

const eid = (kind: string, a: string, b: string) => (a < b ? `${kind}:${a}:${b}` : `${kind}:${b}:${a}`);

export function buildGraph(input: BuildInput): { nodes: GNode[]; edges: GEdge[]; total: number } {
	const { layer, semantic, data, filters, ops } = input;
	const nodes = new Map<string, GNode>();
	const edges = new Map<string, GEdge>();
	const showTerms = layer !== 'data';
	const showTables = layer !== 'semantic';

	if (showTerms)
		for (const n of semantic?.nodes ?? [])
			nodes.set(n.id, {
				id: n.id,
				kind: 'term',
				label: n.name ?? 'Untitled',
				description: n.description,
				cert: n.certification,
				attrs: n.column_attributes_count ?? undefined,
				metrics: n.sql_attributes_count ?? undefined,
				ownerId: n.owner_id,
				tagIds: (n.tags ?? []).map((t) => t.id),
				zoneIds: (n.zones ?? []).map((z) => z.id),
				dbIds: n.database_ids ?? [],
				hiddenNeighbors: 0,
				degree: 0,
			});
	if (showTables)
		for (const n of data?.nodes ?? [])
			nodes.set(n.id, {
				id: n.id,
				kind: n.table_type === 'view' ? 'view' : 'table',
				label: n.name ?? 'table',
				sub: [n.database_name, n.schema_name].filter(Boolean).join(' / '),
				description: n.description,
				cert: n.description_certified ? 'certified' : undefined,
				columns: n.columns_count ?? undefined,
				tagIds: [],
				zoneIds: (n.zones ?? []).map((z) => z.id),
				dbIds: n.database_id ? [n.database_id] : [],
				schemaId: n.schema_id ?? undefined,
				junction: n.is_junction_table,
				hiddenNeighbors: 0,
				degree: 0,
			});

	if (layer === 'semantic' || layer === 'hybrid')
		for (const l of semantic?.links ?? [])
			edges.set(eid('semantic', l.source, l.target), {
				id: eid('semantic', l.source, l.target),
				source: l.source,
				target: l.target,
				kind: 'semantic',
			});
	if (layer === 'data' || layer === 'hybrid')
		for (const l of data?.links ?? []) {
			const fk = !!l.via_foreign_key;
			edges.set(eid('data', l.source, l.target), {
				id: eid('data', l.source, l.target),
				source: l.source,
				target: l.target,
				kind: fk ? 'fk' : 'sql',
				fk,
				sql: !!l.queries?.length,
			});
		}
	if (layer === 'hybrid')
		for (const n of semantic?.nodes ?? [])
			for (const t of n.table_ids ?? [])
				edges.set(`rep:${n.id}:${t}`, {
					id: `rep:${n.id}:${t}`,
					source: n.id,
					target: t,
					kind: 'represents',
				});

	/* Overlay staged change-set operations so edits are visible before publishing. */
	const tableName = new Map((data?.nodes ?? []).map((n) => [n.id, n]));
	for (const op of ops) {
		if (op.kind === 'addTerm' && showTerms) {
			nodes.set(op.termId, {
				id: op.termId,
				kind: 'term',
				label: op.name,
				description: op.description,
				cert: 'pending',
				tagIds: [],
				zoneIds: [],
				dbIds: op.dbIds,
				pending: 'added',
				hiddenNeighbors: 0,
				degree: 0,
				attrs: 0,
				metrics: 0,
			});
			if (layer === 'hybrid')
				for (const t of op.tableIds)
					edges.set(`rep:${op.termId}:${t}`, {
						id: `rep:${op.termId}:${t}`,
						source: op.termId,
						target: t,
						kind: 'represents',
						pending: 'added',
					});
		}
		if (op.kind === 'deleteTerm') {
			const n = nodes.get(op.termId);
			if (n) n.pending = 'deleted';
		}
		if (op.kind === 'renameTerm') {
			const n = nodes.get(op.termId);
			if (n) {
				n.label = op.to;
				n.pending ??= 'renamed';
			}
		}
		if (op.kind === 'linkTable' && layer === 'hybrid' && tableName.has(op.tableId))
			edges.set(`rep:${op.termId}:${op.tableId}`, {
				id: `rep:${op.termId}:${op.tableId}`,
				source: op.termId,
				target: op.tableId,
				kind: 'represents',
				pending: 'added',
			});
		if (op.kind === 'unlinkTable') {
			const e = edges.get(`rep:${op.termId}:${op.tableId}`);
			if (e) e.pending = 'removed';
		}
	}

	/* Degree over the full graph (for sizing and "+N" chips). */
	const adj = new Map<string, Set<string>>();
	for (const e of edges.values()) {
		if (!nodes.has(e.source) || !nodes.has(e.target)) continue;
		if (!adj.has(e.source)) adj.set(e.source, new Set());
		if (!adj.has(e.target)) adj.set(e.target, new Set());
		adj.get(e.source)!.add(e.target);
		adj.get(e.target)!.add(e.source);
	}
	for (const n of nodes.values()) n.degree = adj.get(n.id)?.size ?? 0;
	const total = nodes.size;

	/* Filters apply to terms; in hybrid, tables follow the terms that survive. */
	const f = filters;
	const termPasses = (n: GNode) =>
		(!f.cert.length || (n.cert && f.cert.includes(n.cert))) &&
		(!f.owner.length || (n.ownerId && f.owner.includes(n.ownerId))) &&
		(!f.tag.length || n.tagIds.some((t) => f.tag.includes(t))) &&
		(!f.zone.length || n.zoneIds.some((z) => f.zone.includes(z)));
	let visible = new Set<string>();
	for (const n of nodes.values()) {
		if (n.pending === 'added') {
			visible.add(n.id);
			continue;
		}
		if (
			n.kind === 'term'
				? termPasses(n)
				: layer === 'data'
					? !f.zone.length || n.zoneIds.some((z) => f.zone.includes(z))
					: true
		)
			visible.add(n.id);
	}
	if (layer === 'hybrid') {
		const anyTermFilter = f.cert.length + f.owner.length + f.tag.length + f.zone.length > 0;
		if (anyTermFilter)
			for (const n of nodes.values())
				if (
					n.kind !== 'term' &&
					![...(adj.get(n.id) ?? [])].some((x) => nodes.get(x)?.kind === 'term' && visible.has(x))
				)
					visible.delete(n.id);
	}
	for (const h of input.hidden) visible.delete(h);

	/* Focus mode: BFS within depth, plus neighbours of expanded nodes. */
	if (input.focus && nodes.has(input.focus)) {
		const keep = new Set<string>([input.focus]);
		let frontier = [input.focus];
		for (let d = 0; d < input.depth; d++) {
			const next: string[] = [];
			for (const id of frontier)
				for (const n of adj.get(id) ?? [])
					if (!keep.has(n) && visible.has(n)) {
						keep.add(n);
						next.push(n);
					}
			frontier = next;
		}
		for (const id of input.expanded) {
			keep.add(id);
			for (const n of adj.get(id) ?? []) if (visible.has(n)) keep.add(n);
		}
		visible = new Set([...keep].filter((id) => visible.has(id) || id === input.focus));
	}

	const outNodes = [...visible].map((id) => nodes.get(id)!).filter(Boolean);
	for (const n of outNodes)
		n.hiddenNeighbors = [...(adj.get(n.id) ?? [])].filter((x) => !visible.has(x)).length;
	const outEdges = [...edges.values()].filter((e) => visible.has(e.source) && visible.has(e.target));
	return { nodes: outNodes, edges: outEdges, total };
}
