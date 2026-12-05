import { create } from 'zustand';

export type InspectorKind = 'term' | 'table' | 'column' | 'column-attribute' | 'sql-attribute' | 'view';

export interface InspectorTarget {
	kind: InspectorKind;
	id: string;
	/** Optional parent ids the caller already knows (schemaId for tables, tableId for columns, termId for attributes). */
	hint?: { schemaId?: string; tableId?: string; termId?: string };
}

interface UiState {
	commandOpen: boolean;
	setCommandOpen: (open: boolean) => void;
	shortcutsOpen: boolean;
	setShortcutsOpen: (open: boolean) => void;
	inspector: InspectorTarget | null;
	/** Stack of previous targets so the inspector can navigate back. */
	inspectorHistory: InspectorTarget[];
	inspect: (t: InspectorTarget | null, opts?: { push?: boolean }) => void;
	inspectBack: () => void;
	mobileNavOpen: boolean;
	setMobileNavOpen: (open: boolean) => void;
}

export const useUi = create<UiState>()((set) => ({
	commandOpen: false,
	setCommandOpen: (commandOpen) => set({ commandOpen }),
	shortcutsOpen: false,
	setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
	inspector: null,
	inspectorHistory: [],
	inspect: (t, opts) =>
		set((s) => ({
			inspector: t,
			inspectorHistory:
				t && opts?.push && s.inspector
					? [...s.inspectorHistory, s.inspector].slice(-20)
					: t
						? s.inspectorHistory
						: [],
		})),
	inspectBack: () =>
		set((s) => {
			const prev = s.inspectorHistory.at(-1);
			return prev ? { inspector: prev, inspectorHistory: s.inspectorHistory.slice(0, -1) } : s;
		}),
	mobileNavOpen: false,
	setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
}));
