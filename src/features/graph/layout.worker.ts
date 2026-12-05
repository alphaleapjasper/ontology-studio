/// <reference lib="webworker" />
import {
	forceCenter,
	forceCollide,
	forceLink,
	forceManyBody,
	forceSimulation,
	forceX,
	forceY,
	type SimulationNodeDatum,
} from 'd3-force';
import ELK from 'elkjs/lib/elk.bundled.js';
import type { LayoutRequest, LayoutResult } from './layout';

const elk = new ELK();

type SimNode = SimulationNodeDatum & { id: string; w: number; h: number };

function force(req: LayoutRequest): LayoutResult {
	const prev = req.previous ?? {};
	const nodes: SimNode[] = req.nodes.map((n, i) => {
		const p = prev[n.id];
		const angle = (i / Math.max(req.nodes.length, 1)) * Math.PI * 2;
		return {
			id: n.id,
			w: n.w,
			h: n.h,
			x: p ? p.x + n.w / 2 : Math.cos(angle) * 300,
			y: p ? p.y + n.h / 2 : Math.sin(angle) * 300,
		};
	});
	const links = req.edges.map((e) => ({ source: e.source, target: e.target, kind: e.kind }));
	const sim = forceSimulation(nodes)
		.force(
			'link',
			forceLink<SimNode, (typeof links)[number]>(links)
				.id((d) => d.id)
				.distance((l) => (l.kind === 'represents' ? 140 : 210))
				.strength(0.5),
		)
		.force('charge', forceManyBody().strength(-1100).distanceMax(900))
		.force(
			'collide',
			forceCollide<SimNode>()
				.radius((d) => Math.max(d.w, d.h) / 2 + 22)
				.strength(0.9),
		)
		.force('x', forceX(0).strength(0.045))
		.force('y', forceY(0).strength(0.06))
		.force('center', forceCenter(0, 0))
		.stop();
	const ticks = Object.keys(prev).length ? 180 : 320;
	for (let i = 0; i < ticks; i++) sim.tick();
	return Object.fromEntries(nodes.map((n) => [n.id, { x: (n.x ?? 0) - n.w / 2, y: (n.y ?? 0) - n.h / 2 }]));
}

async function layered(req: LayoutRequest): Promise<LayoutResult> {
	const graph = await elk.layout({
		id: 'root',
		layoutOptions: {
			'elk.algorithm': 'layered',
			'elk.direction': 'RIGHT',
			'elk.layered.spacing.nodeNodeBetweenLayers': '120',
			'elk.spacing.nodeNode': '36',
			'elk.spacing.componentComponent': '80',
			'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
			'elk.edgeRouting': 'SPLINES',
			'elk.separateConnectedComponents': 'true',
		},
		children: req.nodes.map((n) => ({ id: n.id, width: n.w, height: n.h })),
		edges: req.edges.map((e, i) => ({ id: `e${i}`, sources: [e.source], targets: [e.target] })),
	});
	return Object.fromEntries((graph.children ?? []).map((c) => [c.id, { x: c.x ?? 0, y: c.y ?? 0 }]));
}

/** Concentric rings by BFS distance from the focus (or the best-connected node). */
function radial(req: LayoutRequest): LayoutResult {
	const adj = new Map<string, string[]>();
	for (const n of req.nodes) adj.set(n.id, []);
	for (const e of req.edges) {
		adj.get(e.source)?.push(e.target);
		adj.get(e.target)?.push(e.source);
	}
	const byDegree = [...req.nodes].sort((a, b) => (adj.get(b.id)?.length ?? 0) - (adj.get(a.id)?.length ?? 0));
	const root = req.focus && adj.has(req.focus) ? req.focus : byDegree[0]?.id;
	const ring = new Map<string, number>();
	if (root) {
		ring.set(root, 0);
		const q = [root];
		while (q.length) {
			const c = q.shift()!;
			for (const n of adj.get(c) ?? [])
				if (!ring.has(n)) {
					ring.set(n, ring.get(c)! + 1);
					q.push(n);
				}
		}
	}
	const maxRing = Math.max(0, ...ring.values());
	for (const n of req.nodes) if (!ring.has(n.id)) ring.set(n.id, maxRing + 1);
	const rings = new Map<number, string[]>();
	for (const [id, r] of ring) rings.set(r, [...(rings.get(r) ?? []), id]);
	const size = new Map(req.nodes.map((n) => [n.id, n]));
	const out: LayoutResult = {};
	let radius = 0;
	for (const r of [...rings.keys()].sort((a, b) => a - b)) {
		const ids = rings.get(r)!;
		// Keep neighbours of the same parent adjacent on the ring.
		if (r === 0) {
			const n = size.get(ids[0]!)!;
			out[ids[0]!] = { x: -n.w / 2, y: -n.h / 2 };
			radius = 0;
			continue;
		}
		const circumference = ids.reduce((s, id) => s + (size.get(id)?.w ?? 180) + 40, 0);
		radius = Math.max(radius + 230, circumference / (2 * Math.PI));
		ids.forEach((id, i) => {
			const a = (i / ids.length) * Math.PI * 2 - Math.PI / 2 + r * 0.35;
			const n = size.get(id)!;
			out[id] = { x: Math.cos(a) * radius - n.w / 2, y: Math.sin(a) * radius - n.h / 2 };
		});
	}
	return out;
}

function grid(req: LayoutRequest): LayoutResult {
	const sorted = [...req.nodes].sort(
		(a, b) => (a.group ?? '').localeCompare(b.group ?? '') || a.label.localeCompare(b.label),
	);
	const cols = Math.max(1, Math.ceil(Math.sqrt(sorted.length * 1.6)));
	const cw = Math.max(...sorted.map((n) => n.w), 160) + 48;
	const ch = Math.max(...sorted.map((n) => n.h), 40) + 48;
	return Object.fromEntries(
		sorted.map((n, i) => [
			n.id,
			{
				x: (i % cols) * cw - (cols * cw) / 2,
				y: Math.floor(i / cols) * ch - (Math.ceil(sorted.length / cols) * ch) / 2,
			},
		]),
	);
}

self.onmessage = async (e: MessageEvent<LayoutRequest & { reqId: number }>) => {
	const req = e.data;
	try {
		const positions =
			req.kind === 'layered'
				? await layered(req)
				: req.kind === 'radial'
					? radial(req)
					: req.kind === 'grid'
						? grid(req)
						: force(req);
		self.postMessage({ reqId: req.reqId, positions });
	} catch (err) {
		self.postMessage({ reqId: req.reqId, error: (err as Error).message, positions: grid(req) });
	}
};
