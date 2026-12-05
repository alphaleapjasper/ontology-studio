import type { ModelDocument, ModelTerm } from './model';
import type { ChangeOp } from './ops';

export class ApplyError extends Error {}

/** Apply staged operations to an exported native model document. Pure: returns a new document. */
export function applyOps(source: ModelDocument, ops: ChangeOp[]): ModelDocument {
	const doc: ModelDocument = structuredClone(source);
	const sl = doc.semantic_layer;
	const tableIds = new Set(
		doc.data_layer.databases.flatMap((d) => d.schemas.flatMap((s) => s.tables.map((t) => t.id))),
	);
	const columnIds = new Set(
		doc.data_layer.databases.flatMap((d) =>
			d.schemas.flatMap((s) => s.tables.flatMap((t) => t.columns.map((c) => c.id))),
		),
	);
	const term = (id: string, label: string): ModelTerm => {
		const t = sl.terms.find((x) => x.id === id);
		if (!t)
			throw new ApplyError(
				`“${label}” is not in the exported scope. It may span a database outside this change, or it was removed by a regeneration.`,
			);
		return t;
	};
	const requireTable = (id: string, name: string) => {
		if (!tableIds.has(id)) throw new ApplyError(`Table ${name} is not in the exported scope.`);
	};

	for (const op of ops) {
		switch (op.kind) {
			case 'addTerm': {
				if (sl.terms.some((t) => t.name.toLowerCase() === op.name.toLowerCase()))
					throw new ApplyError(`A term named “${op.name}” already exists.`);
				op.tableIds.forEach((id, i) => requireTable(id, op.tableNames[i] ?? id));
				sl.terms.push({
					id: op.termId,
					name: op.name,
					description: op.description,
					represents: [...op.tableIds],
					columns_attributes: [],
				});
				break;
			}
			case 'deleteTerm': {
				const t = term(op.termId, op.name);
				const attrIds = new Set(t.columns_attributes.map((a) => a.id));
				sl.terms = sl.terms.filter((x) => x !== t);
				sl.semantic_fks = sl.semantic_fks.filter((f) => !attrIds.has(f.column_attribute_id));
				for (const k of Object.keys(sl.sql_attributes) as (keyof typeof sl.sql_attributes)[])
					sl.sql_attributes[k] = sl.sql_attributes[k].filter((m) => m.term_id !== op.termId);
				break;
			}
			case 'renameTerm':
				term(op.termId, op.from).name = op.to;
				break;
			case 'linkTable': {
				requireTable(op.tableId, op.tableName);
				const t = term(op.termId, op.termName);
				if (!t.represents.includes(op.tableId)) t.represents.push(op.tableId);
				break;
			}
			case 'unlinkTable': {
				const t = term(op.termId, op.termName);
				t.represents = t.represents.filter((id) => id !== op.tableId);
				if (!t.represents.length)
					throw new ApplyError(`${op.termName} must represent at least one table. Delete the term instead.`);
				break;
			}
			case 'addAttribute': {
				if (!columnIds.has(op.columnId))
					throw new ApplyError(`Column ${op.columnName} is not in the exported scope.`);
				const t = term(op.termId, op.termName);
				if (t.columns_attributes.some((a) => a.column_id === op.columnId))
					throw new ApplyError(`${op.termName} already has an attribute on ${op.columnName}.`);
				t.columns_attributes.push({
					id: op.attrId,
					name: op.name,
					description: op.description,
					column_id: op.columnId,
				});
				break;
			}
			case 'removeAttribute': {
				const t = term(op.termId, op.termName);
				t.columns_attributes = t.columns_attributes.filter((a) => a.id !== op.attrId);
				sl.semantic_fks = sl.semantic_fks.filter((f) => f.column_attribute_id !== op.attrId);
				break;
			}
		}
	}
	return doc;
}

export interface DocDiff {
	termsAdded: string[];
	termsRemoved: string[];
	termsRenamed: { from: string; to: string }[];
	linksAdded: number;
	linksRemoved: number;
	attributesAdded: number;
	attributesRemoved: number;
	metricsRemoved: number;
}

export function diffDocs(a: ModelDocument, b: ModelDocument): DocDiff {
	const before = new Map(a.semantic_layer.terms.map((t) => [t.id, t]));
	const after = new Map(b.semantic_layer.terms.map((t) => [t.id, t]));
	const d: DocDiff = {
		termsAdded: [],
		termsRemoved: [],
		termsRenamed: [],
		linksAdded: 0,
		linksRemoved: 0,
		attributesAdded: 0,
		attributesRemoved: 0,
		metricsRemoved: 0,
	};
	for (const [id, t] of after) {
		const p = before.get(id);
		if (!p) {
			d.termsAdded.push(t.name);
			d.linksAdded += t.represents.length;
			d.attributesAdded += t.columns_attributes.length;
			continue;
		}
		if (p.name !== t.name) d.termsRenamed.push({ from: p.name, to: t.name });
		d.linksAdded += t.represents.filter((x) => !p.represents.includes(x)).length;
		d.linksRemoved += p.represents.filter((x) => !t.represents.includes(x)).length;
		const pa = new Set(p.columns_attributes.map((x) => x.id));
		const ta = new Set(t.columns_attributes.map((x) => x.id));
		d.attributesAdded += [...ta].filter((x) => !pa.has(x)).length;
		d.attributesRemoved += [...pa].filter((x) => !ta.has(x)).length;
	}
	for (const [id, t] of before)
		if (!after.has(id)) {
			d.termsRemoved.push(t.name);
			d.linksRemoved += t.represents.length;
			d.attributesRemoved += t.columns_attributes.length;
		}
	const metrics = (doc: ModelDocument) => Object.values(doc.semantic_layer.sql_attributes).flat().length;
	d.metricsRemoved = Math.max(0, metrics(a) - metrics(b));
	return d;
}
