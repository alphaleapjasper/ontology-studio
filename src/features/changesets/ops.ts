import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface Base {
	opId: string;
	at: string;
	/** Database ids this operation touches; publishing exports exactly these. */
	dbIds: string[];
}

export type ChangeOp = Base &
	(
		| {
				kind: 'addTerm';
				termId: string;
				name: string;
				description: string;
				tableIds: string[];
				tableNames: string[];
		  }
		| { kind: 'deleteTerm'; termId: string; name: string }
		| { kind: 'renameTerm'; termId: string; from: string; to: string }
		| { kind: 'linkTable'; termId: string; termName: string; tableId: string; tableName: string }
		| { kind: 'unlinkTable'; termId: string; termName: string; tableId: string; tableName: string }
		| {
				kind: 'addAttribute';
				termId: string;
				termName: string;
				attrId: string;
				columnId: string;
				columnName: string;
				name: string;
				description: string;
		  }
		| { kind: 'removeAttribute'; termId: string; termName: string; attrId: string; name: string }
	);

type Draft<T> = T extends unknown ? Omit<T, 'opId' | 'at'> : never;
export type ChangeOpDraft = Draft<ChangeOp>;

export const uuid = () =>
	typeof crypto !== 'undefined' && 'randomUUID' in crypto
		? crypto.randomUUID()
		: 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
				const r = (Math.random() * 16) | 0;
				return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
			});

interface ChangeSetState {
	ops: ChangeOp[];
	add: (op: ChangeOpDraft) => void;
	remove: (opId: string) => void;
	clear: () => void;
}

/** Pending structural edits, persisted so a reload never loses work. */
export const useChangeSet = create<ChangeSetState>()(
	persist(
		(set) => ({
			ops: [],
			add: (op) =>
				set((s) => {
					// Collapse no-ops: linking then unlinking the same pair cancels out, etc.
					if (op.kind === 'unlinkTable') {
						const prior = s.ops.find(
							(o) => o.kind === 'linkTable' && o.termId === op.termId && o.tableId === op.tableId,
						);
						if (prior) return { ops: s.ops.filter((o) => o !== prior) };
					}
					if (op.kind === 'deleteTerm') {
						const added = s.ops.find((o) => o.kind === 'addTerm' && o.termId === op.termId);
						if (added) return { ops: s.ops.filter((o) => !('termId' in o) || o.termId !== op.termId) };
						return {
							ops: [
								...s.ops.filter((o) => !('termId' in o) || o.termId !== op.termId),
								{ ...op, opId: uuid(), at: new Date().toISOString() } as ChangeOp,
							],
						};
					}
					if (op.kind === 'renameTerm') {
						const added = s.ops.find((o) => o.kind === 'addTerm' && o.termId === op.termId);
						if (added) return { ops: s.ops.map((o) => (o === added ? { ...o, name: op.to } : o)) };
						const prev = s.ops.find((o) => o.kind === 'renameTerm' && o.termId === op.termId);
						if (prev) return { ops: s.ops.map((o) => (o === prev ? { ...o, to: op.to } : o)) };
					}
					return { ops: [...s.ops, { ...op, opId: uuid(), at: new Date().toISOString() } as ChangeOp] };
				}),
			remove: (opId) => set((s) => ({ ops: s.ops.filter((o) => o.opId !== opId) })),
			clear: () => set({ ops: [] }),
		}),
		{ name: 'studio-changeset' },
	),
);

export function describeOp(op: ChangeOp): { verb: string; text: string; tone: 'add' | 'remove' | 'change' } {
	switch (op.kind) {
		case 'addTerm':
			return { verb: 'Add term', text: `${op.name} → ${op.tableNames.join(', ')}`, tone: 'add' };
		case 'deleteTerm':
			return { verb: 'Delete term', text: op.name, tone: 'remove' };
		case 'renameTerm':
			return { verb: 'Rename term', text: `${op.from} → ${op.to}`, tone: 'change' };
		case 'linkTable':
			return { verb: 'Link', text: `${op.termName} represents ${op.tableName}`, tone: 'add' };
		case 'unlinkTable':
			return { verb: 'Unlink', text: `${op.termName} from ${op.tableName}`, tone: 'remove' };
		case 'addAttribute':
			return { verb: 'Add attribute', text: `${op.termName}.${op.name} (${op.columnName})`, tone: 'add' };
		case 'removeAttribute':
			return { verb: 'Remove attribute', text: `${op.termName}.${op.name}`, tone: 'remove' };
	}
}
