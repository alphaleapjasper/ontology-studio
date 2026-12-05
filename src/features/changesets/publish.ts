import { get, set } from 'idb-keyval';
import { parse, stringify } from 'yaml';
import { exportModel, importModel } from '@/api/hooks/admin';
import { applyOps, type DocDiff, diffDocs } from './apply';
import { type ModelDocument, normalizeDocument } from './model';
import type { ChangeOp } from './ops';

export interface Snapshot {
	id: string;
	at: string;
	label: string;
	dbIds: string[];
	yaml: string;
	opCount: number;
}

const SNAP_KEY = 'studio-snapshots';
const MAX_SNAPSHOTS = 20;

export async function listSnapshots(): Promise<Snapshot[]> {
	return ((await get<Snapshot[]>(SNAP_KEY)) ?? []).sort((a, b) => b.at.localeCompare(a.at));
}
async function saveSnapshot(s: Snapshot) {
	const all = await listSnapshots();
	await set(SNAP_KEY, [s, ...all].slice(0, MAX_SNAPSHOTS));
}
export async function deleteSnapshot(id: string) {
	await set(
		SNAP_KEY,
		(await listSnapshots()).filter((s) => s.id !== id),
	);
}

export const scopeOf = (ops: ChangeOp[]) => [...new Set(ops.flatMap((o) => o.dbIds))];

export interface Preview {
	before: ModelDocument;
	after: ModelDocument;
	diff: DocDiff;
	beforeYaml: string;
	dbIds: string[];
}

/** Export the affected databases and apply the staged operations locally, without writing anything. */
export async function preview(ops: ChangeOp[]): Promise<Preview> {
	const dbIds = scopeOf(ops);
	if (!dbIds.length) throw new Error('Nothing to publish.');
	const { blob } = await exportModel({ databases: dbIds, format: 'auto_ontology' });
	const beforeYaml = await blob.text();
	const before = normalizeDocument(parse(beforeYaml));
	const after = applyOps(before, ops);
	return { before, after, diff: diffDocs(before, after), beforeYaml, dbIds };
}

/** Import the edited document in replace mode, after saving the original as a restorable snapshot. */
export async function publish(p: Preview, ops: ChangeOp[], label: string) {
	await saveSnapshot({
		id: crypto.randomUUID(),
		at: new Date().toISOString(),
		label,
		dbIds: p.dbIds,
		yaml: p.beforeYaml,
		opCount: ops.length,
	});
	const yaml = stringify(p.after, { lineWidth: 0 });
	return importModel(new Blob([yaml], { type: 'application/x-yaml' }), { replace: true, embed: true });
}

export async function restoreSnapshot(s: Snapshot) {
	return importModel(new Blob([s.yaml], { type: 'application/x-yaml' }), { replace: true, embed: true });
}
