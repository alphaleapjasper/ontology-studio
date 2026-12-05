import { describe, expect, it } from 'vitest';
import { createSeed, replaceDb } from '@/mocks/db';
import { exportModel } from '@/mocks/interchange';
import { ApplyError, applyOps, diffDocs } from './apply';
import { normalizeDocument } from './model';
import type { ChangeOp } from './ops';

const base = { opId: 'x', at: '', dbIds: [] as string[] };

function fixture() {
	replaceDb(createSeed());
	return normalizeDocument(structuredClone(exportModel([])));
}

describe('applyOps', () => {
	it('adds a term that represents a table and reports it in the diff', () => {
		const doc = fixture();
		const table = doc.data_layer.databases[0]!.schemas[0]!.tables[0]!;
		const op: ChangeOp = {
			...base,
			kind: 'addTerm',
			termId: 'new-term',
			name: 'Shiny New Term',
			description: 'd',
			tableIds: [table.id],
			tableNames: [table.name],
		};
		const after = applyOps(doc, [op]);
		expect(after.semantic_layer.terms.find((t) => t.id === 'new-term')?.represents).toEqual([table.id]);
		expect(diffDocs(doc, after).termsAdded).toEqual(['Shiny New Term']);
		// Source is untouched.
		expect(doc.semantic_layer.terms.some((t) => t.id === 'new-term')).toBe(false);
	});

	it('deletes a term with its metrics and semantic foreign keys', () => {
		const doc = fixture();
		const t = doc.semantic_layer.terms.find((x) =>
			doc.semantic_layer.sql_attributes.sql
				.concat(doc.semantic_layer.sql_attributes.table)
				.some((m) => m.term_id === x.id),
		)!;
		const after = applyOps(doc, [{ ...base, kind: 'deleteTerm', termId: t.id, name: t.name }]);
		expect(after.semantic_layer.terms.some((x) => x.id === t.id)).toBe(false);
		expect(
			Object.values(after.semantic_layer.sql_attributes)
				.flat()
				.some((m) => m.term_id === t.id),
		).toBe(false);
		const d = diffDocs(doc, after);
		expect(d.termsRemoved).toEqual([t.name]);
		expect(d.metricsRemoved).toBeGreaterThan(0);
	});

	it('links and unlinks tables, and refuses to leave a term with no table', () => {
		const doc = fixture();
		const t = doc.semantic_layer.terms.find((x) => x.represents.length === 1)!;
		const other = doc.data_layer.databases[0]!.schemas.flatMap((s) => s.tables).find(
			(x) => !t.represents.includes(x.id),
		)!;
		const linked = applyOps(doc, [
			{
				...base,
				kind: 'linkTable',
				termId: t.id,
				termName: t.name,
				tableId: other.id,
				tableName: other.name,
			},
		]);
		expect(linked.semantic_layer.terms.find((x) => x.id === t.id)!.represents).toContain(other.id);
		expect(() =>
			applyOps(doc, [
				{
					...base,
					kind: 'unlinkTable',
					termId: t.id,
					termName: t.name,
					tableId: t.represents[0]!,
					tableName: 'x',
				},
			]),
		).toThrow(ApplyError);
	});

	it('rejects duplicate names and out-of-scope terms', () => {
		const doc = fixture();
		const t = doc.semantic_layer.terms[0]!;
		expect(() =>
			applyOps(doc, [
				{
					...base,
					kind: 'addTerm',
					termId: 'n',
					name: t.name.toUpperCase(),
					description: '',
					tableIds: t.represents,
					tableNames: [],
				},
			]),
		).toThrow(/already exists/);
		expect(() =>
			applyOps(doc, [{ ...base, kind: 'renameTerm', termId: 'missing', from: 'Ghost', to: 'x' }]),
		).toThrow(/not in the exported scope/);
	});

	it('adds and removes attributes', () => {
		const doc = fixture();
		const t = doc.semantic_layer.terms.find((x) => x.columns_attributes.length > 0)!;
		const table = doc.data_layer.databases
			.flatMap((d) => d.schemas.flatMap((s) => s.tables))
			.find((x) => x.id === t.represents[0])!;
		const used = new Set(t.columns_attributes.map((a) => a.column_id));
		const col = table.columns.find((c) => !used.has(c.id));
		const attr = t.columns_attributes[0]!;
		const ops: ChangeOp[] = [
			{ ...base, kind: 'removeAttribute', termId: t.id, termName: t.name, attrId: attr.id, name: attr.name },
		];
		if (col)
			ops.push({
				...base,
				kind: 'addAttribute',
				termId: t.id,
				termName: t.name,
				attrId: 'a-new',
				columnId: col.id,
				columnName: col.name,
				name: 'New attr',
				description: '',
			});
		const after = applyOps(doc, ops);
		const d = diffDocs(doc, after);
		expect(d.attributesRemoved).toBe(1);
		expect(d.attributesAdded).toBe(col ? 1 : 0);
	});
});
