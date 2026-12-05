import type { LayoutKind } from './store';

export interface LayoutRequest {
	kind: LayoutKind;
	nodes: { id: string; w: number; h: number; label: string; group?: string }[];
	edges: { source: string; target: string; kind: string }[];
	focus?: string | null;
	/** Current positions, so force layout continues from where nodes are instead of exploding. */
	previous?: Record<string, { x: number; y: number }>;
}
export type LayoutResult = Record<string, { x: number; y: number }>;

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, (r: LayoutResult) => void>();

function getWorker() {
	if (!worker) {
		worker = new Worker(new URL('./layout.worker.ts', import.meta.url), { type: 'module' });
		worker.onmessage = (e: MessageEvent<{ reqId: number; positions: LayoutResult }>) => {
			pending.get(e.data.reqId)?.(e.data.positions);
			pending.delete(e.data.reqId);
		};
	}
	return worker;
}

/** Run a layout off the main thread. Only the latest request per caller matters; older results still resolve. */
export function runLayout(req: LayoutRequest): Promise<LayoutResult> {
	const reqId = ++seq;
	return new Promise((resolve) => {
		pending.set(reqId, resolve);
		getWorker().postMessage({ ...req, reqId });
	});
}
