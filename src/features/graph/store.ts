import { create } from 'zustand';
import type { Certification } from '@/api/types';

export type Layer = 'semantic' | 'data' | 'hybrid';
export type LayoutKind = 'force' | 'layered' | 'radial' | 'grid';

export interface GraphFilters {
	cert: Certification[];
	owner: string[];
	tag: string[];
	zone: string[];
}

interface GraphState {
	layout: LayoutKind;
	filters: GraphFilters;
	/** Focus mode: only show nodes within `depth` hops of `focus` (plus expanded neighbours). */
	focus: string | null;
	depth: number;
	expanded: string[];
	hidden: string[];
	editMode: boolean;
	pathFinderOpen: boolean;
	path: { from: string | null; to: string | null };
	highlight: string[];
	layoutNonce: number;
	relayout: () => void;
	setLayout: (l: LayoutKind) => void;
	setFilters: (f: Partial<GraphFilters>) => void;
	resetFilters: () => void;
	setFocus: (id: string | null, depth?: number) => void;
	setDepth: (d: number) => void;
	expand: (id: string) => void;
	hide: (id: string) => void;
	showAll: () => void;
	setEditMode: (v: boolean) => void;
	setPathFinderOpen: (v: boolean) => void;
	setPath: (p: Partial<{ from: string | null; to: string | null }>) => void;
	setHighlight: (ids: string[]) => void;
}

const emptyFilters: GraphFilters = { cert: [], owner: [], tag: [], zone: [] };

export const useGraph = create<GraphState>()((set) => ({
	layout: 'force',
	filters: emptyFilters,
	focus: null,
	depth: 1,
	expanded: [],
	hidden: [],
	editMode: false,
	pathFinderOpen: false,
	path: { from: null, to: null },
	highlight: [],
	layoutNonce: 0,
	relayout: () => set((s) => ({ layoutNonce: s.layoutNonce + 1 })),
	setLayout: (layout) => set({ layout }),
	setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
	resetFilters: () => set({ filters: emptyFilters }),
	setFocus: (focus, depth) => set((s) => ({ focus, depth: depth ?? s.depth, expanded: [] })),
	setDepth: (depth) => set({ depth }),
	expand: (id) =>
		set((s) => ({
			expanded: s.expanded.includes(id) ? s.expanded : [...s.expanded, id],
			hidden: s.hidden.filter((h) => h !== id),
		})),
	hide: (id) => set((s) => ({ hidden: [...s.hidden, id] })),
	showAll: () => set({ hidden: [], focus: null, expanded: [] }),
	setEditMode: (editMode) => set({ editMode }),
	setPathFinderOpen: (pathFinderOpen) =>
		set((s) => ({
			pathFinderOpen,
			path: pathFinderOpen ? s.path : { from: null, to: null },
			highlight: pathFinderOpen ? s.highlight : [],
		})),
	setPath: (p) => set((s) => ({ path: { ...s.path, ...p } })),
	setHighlight: (highlight) => set({ highlight }),
}));

export const filtersActive = (f: GraphFilters) =>
	f.cert.length + f.owner.length + f.tag.length + f.zone.length > 0;
