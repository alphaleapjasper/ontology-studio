import { stringify } from 'yaml';
import { type ModelDocument, normalizeDocument } from '@/features/changesets/model';
import { commit, type DbColumnAttribute, type DbTerm, db } from './db';
import { randomId, uid } from './ids';
import { databaseOfTable } from './views';

export function exportModel(databaseIds: string[]): ModelDocument {
	const s = db();
	const dbs = s.databases.filter(
		(d) => !databaseIds.length || databaseIds.includes(d.id) || databaseIds.includes(d.name),
	);
	const dbSet = new Set(dbs.map((d) => d.id));
	const tables = s.tables.filter((t) => dbSet.has(databaseOfTable(t).id));
	const tableSet = new Set(tables.map((t) => t.id));
	const columnSet = new Set(s.columns.filter((c) => tableSet.has(c.table_id)).map((c) => c.id));
	const terms = s.terms.filter((t) => {
		const reps = s.tableTerms.filter((x) => x.term_id === t.id);
		return reps.length > 0 && reps.every((x) => tableSet.has(x.table_id));
	});
	const termSet = new Set(terms.map((t) => t.id));
	const attrs = s.columnAttributes.filter((a) => termSet.has(a.term_id));
	const bySource = {
		manual: [],
		table: [],
		sql: [],
		bridge_table: [],
	} as ModelDocument['semantic_layer']['sql_attributes'];
	for (const m of s.sqlAttributes.filter((x) => termSet.has(x.term_id))) {
		const key = m.source === 'bridgeTable' ? 'bridge_table' : (m.source as 'manual' | 'table' | 'sql');
		(bySource[key] ?? bySource.sql).push({
			id: m.id,
			name: m.name,
			description: m.description,
			sql: m.expression,
			sql_column_is: [],
			term_id: m.term_id,
		});
	}
	return {
		data_layer: {
			databases: dbs.map((d) => ({
				id: d.id,
				dialect: d.dialect,
				schemas: s.schemas
					.filter((sc) => sc.database_id === d.id)
					.map((sc) => ({
						id: sc.id,
						name: sc.name,
						database_name: d.name,
						tables: s.tables
							.filter((t) => t.schema_id === sc.id)
							.map((t) => ({
								id: t.id,
								name: t.name,
								description: t.description,
								pk: t.pk,
								type: t.table_type,
								columns: s.columns
									.filter((c) => c.table_id === t.id)
									.map((c) => ({
										id: c.id,
										name: c.name,
										description: c.description,
										type: c.data_type,
										sample_values: c.sample_values,
										is_nullable: c.is_nullable,
										is_unique: c.is_unique,
									})),
							})),
					})),
			})),
			foreign_keys: s.fks
				.filter((f) => columnSet.has(f.source))
				.map((f) => ({ source_column_id: f.source, target_column_id: f.target })),
			joins: [],
		},
		semantic_layer: {
			terms: terms.map((t) => ({
				id: t.id,
				name: t.name,
				description: t.description,
				generation_status: t.generation_status,
				generation_note: null,
				represents: s.tableTerms.filter((x) => x.term_id === t.id).map((x) => x.table_id),
				columns_attributes: attrs
					.filter((a) => a.term_id === t.id)
					.map((a) => ({ id: a.id, name: a.name, description: a.description, column_id: a.column_id })),
			})),
			semantic_fks: attrs.flatMap((a) =>
				a.referenced_column_ids.map((column_id) => ({
					column_attribute_id: a.id,
					column_id,
					use_in_join_paths: true,
				})),
			),
			sql_attributes: bySource,
			custom_analyses: [],
		},
		zones: [],
	};
}

export const exportYaml = (ids: string[]) => stringify(exportModel(ids), { lineWidth: 0 });

type Counts = Record<
	| 'databases'
	| 'schemas'
	| 'tables'
	| 'columns'
	| 'terms'
	| 'column_attributes'
	| 'sql_attributes'
	| 'custom_analyses',
	number
>;
const zero = (): Counts => ({
	databases: 0,
	schemas: 0,
	tables: 0,
	columns: 0,
	terms: 0,
	column_attributes: 0,
	sql_attributes: 0,
	custom_analyses: 0,
});

export class ImportConflict extends Error {
	constructor(
		readonly conflicts: {
			kind: string;
			existing_ids: string[];
			entity_type?: string;
			proposed_id?: string;
			path: string[];
		}[],
	) {
		super('model_import_conflict');
	}
}

/**
 * Apply a native document. Catalog entities must already exist (the demo
 * cannot ingest new databases from YAML); semantics are created, updated and,
 * with `replace`, pruned within the imported databases — matching upstream.
 */
export function importModel(raw: unknown, replace: boolean) {
	const doc = normalizeDocument(raw);
	const s = db();
	const created = zero();
	const updated = zero();
	const skipped = zero();
	const fieldConflicts: {
		entity: string;
		id: string;
		yaml_id: string;
		field: string;
		kept: string;
		document: string;
		reason: string;
	}[] = [];

	const tableIds = new Set(s.tables.map((t) => t.id));
	const columnIds = new Set(s.columns.map((c) => c.id));
	const scopeDbIds = doc.data_layer.databases
		.map((d) => d.id)
		.filter((id) => s.databases.some((x) => x.id === id));
	for (const d of doc.data_layer.databases)
		(s.databases.some((x) => x.id === d.id) ? skipped : created).databases++;

	// Preflight: natural-name conflicts (a new id whose name belongs to another term).
	const conflicts: ConstructorParameters<typeof ImportConflict>[0] = [];
	const seenIds = new Set<string>();
	for (const t of doc.semantic_layer.terms) {
		if (seenIds.has(t.id))
			conflicts.push({
				kind: 'duplicate_payload_id',
				existing_ids: [],
				entity_type: 'term',
				proposed_id: t.id,
				path: ['semantic_layer', 'terms', t.name],
			});
		seenIds.add(t.id);
		const byName = s.terms.find((x) => x.name.toLowerCase() === t.name.toLowerCase());
		if (byName && byName.id !== t.id && !doc.semantic_layer.terms.some((o) => o.id === byName.id)) {
			if (!replace)
				conflicts.push({
					kind: 'natural_name_conflict',
					existing_ids: [byName.id],
					entity_type: 'term',
					proposed_id: t.id,
					path: ['semantic_layer', 'terms', t.name],
				});
		}
		for (const tid of t.represents)
			if (!tableIds.has(tid))
				conflicts.push({
					kind: 'integrity_conflict',
					existing_ids: [],
					entity_type: 'table',
					proposed_id: tid,
					path: ['semantic_layer', 'terms', t.name, 'represents'],
				});
		for (const a of t.columns_attributes)
			if (!columnIds.has(a.column_id))
				conflicts.push({
					kind: 'integrity_conflict',
					existing_ids: [],
					entity_type: 'column',
					proposed_id: a.column_id,
					path: ['semantic_layer', 'terms', t.name, 'columns_attributes', a.name],
				});
	}
	if (conflicts.length) throw new ImportConflict(conflicts);

	// Scope for replacement: terms all of whose tables are inside the imported databases.
	const scopeTables = new Set(
		s.tables.filter((t) => scopeDbIds.includes(databaseOfTable(t).id)).map((t) => t.id),
	);
	const inScope = (termId: string) => {
		const reps = s.tableTerms.filter((x) => x.term_id === termId);
		return reps.length > 0 && reps.every((x) => scopeTables.has(x.table_id));
	};

	const keepTerms = new Set(doc.semantic_layer.terms.map((t) => t.id));
	const keepAttrs = new Set(doc.semantic_layer.terms.flatMap((t) => t.columns_attributes.map((a) => a.id)));
	const allSql = Object.values(doc.semantic_layer.sql_attributes).flat();
	const keepSql = new Set(allSql.map((m) => m.id));
	let deletedTerms = 0;
	if (replace) {
		const drop = s.terms.filter((t) => inScope(t.id) && !keepTerms.has(t.id)).map((t) => t.id);
		deletedTerms = drop.length;
		const dropSet = new Set(drop);
		s.terms = s.terms.filter((t) => !dropSet.has(t.id));
		s.tableTerms = s.tableTerms.filter((x) => !dropSet.has(x.term_id));
		s.columnAttributes = s.columnAttributes.filter(
			(a) => !dropSet.has(a.term_id) && !(keepTerms.has(a.term_id) && !keepAttrs.has(a.id)),
		);
		s.sqlAttributes = s.sqlAttributes.filter(
			(m) => !dropSet.has(m.term_id) && !(keepTerms.has(m.term_id) && !keepSql.has(m.id)),
		);
		s.tagTargets = s.tagTargets.filter((x) => !(x.type === 'term' && dropSet.has(x.item_id)));
	}

	const now = new Date().toISOString();
	const me = s.sessionUserId;
	for (const t of doc.semantic_layer.terms) {
		let term = s.terms.find((x) => x.id === t.id);
		if (!term) {
			term = {
				id: t.id,
				name: t.name,
				description: t.description ?? '',
				synonyms: [],
				name_certified: false,
				description_certified: false,
				owner_id: null,
				generation_status: t.generation_status ?? 'generated',
				created: now,
				modified: now,
				created_by: me,
				modified_by: me,
			} satisfies DbTerm;
			s.terms.push(term);
			created.terms++;
		} else if (replace) {
			let changed = false;
			if (term.name !== t.name) {
				if (term.name_certified)
					fieldConflicts.push({
						entity: 'term',
						id: term.id,
						yaml_id: t.id,
						field: 'name',
						kept: term.name,
						document: t.name,
						reason: 'certified',
					});
				else (term.name = t.name), (changed = true);
			}
			if ((t.description ?? '') !== term.description) {
				if (term.description_certified)
					fieldConflicts.push({
						entity: 'term',
						id: term.id,
						yaml_id: t.id,
						field: 'description',
						kept: term.description,
						document: t.description ?? '',
						reason: 'certified',
					});
				else (term.description = t.description ?? ''), (changed = true);
			}
			if (changed) (term.modified = now), (term.modified_by = me), updated.terms++;
			else skipped.terms++;
		} else skipped.terms++;
		// representation links
		const before = new Set(s.tableTerms.filter((x) => x.term_id === t.id).map((x) => x.table_id));
		const after = new Set(t.represents);
		if (replace) s.tableTerms = s.tableTerms.filter((x) => x.term_id !== t.id || after.has(x.table_id));
		for (const tid of after) if (!before.has(tid)) s.tableTerms.push({ table_id: tid, term_id: t.id });
		// attributes
		for (const a of t.columns_attributes) {
			const existing = s.columnAttributes.find((x) => x.id === a.id);
			const col = s.columns.find((c) => c.id === a.column_id)!;
			if (!existing) {
				s.columnAttributes.push({
					id: a.id,
					term_id: t.id,
					column_id: a.column_id,
					name: a.name,
					description: a.description ?? '',
					datatype: col.data_type,
					certified: false,
					referenced_column_ids: [],
					sample_values: null,
					created: now,
					modified: now,
					created_by: me,
					modified_by: me,
				} satisfies DbColumnAttribute);
				created.column_attributes++;
			} else if (
				replace &&
				(existing.name !== a.name ||
					existing.description !== (a.description ?? '') ||
					existing.term_id !== t.id ||
					existing.column_id !== a.column_id)
			) {
				if (
					existing.certified &&
					(existing.name !== a.name || existing.description !== (a.description ?? ''))
				) {
					fieldConflicts.push({
						entity: 'column_attribute',
						id: existing.id,
						yaml_id: a.id,
						field: 'name',
						kept: existing.name,
						document: a.name,
						reason: 'certified',
					});
				} else Object.assign(existing, { name: a.name, description: a.description ?? '' });
				Object.assign(existing, { term_id: t.id, column_id: a.column_id, modified: now, modified_by: me });
				updated.column_attributes++;
			} else skipped.column_attributes++;
		}
	}
	// semantic FKs (authoritative for attributes in the document under replace)
	for (const a of s.columnAttributes) {
		if (!keepAttrs.has(a.id)) continue;
		const refs = doc.semantic_layer.semantic_fks
			.filter((f) => f.column_attribute_id === a.id)
			.map((f) => f.column_id);
		if (replace || refs.length)
			a.referenced_column_ids = [...new Set(replace ? refs : [...a.referenced_column_ids, ...refs])];
	}
	for (const [source, list] of Object.entries(doc.semantic_layer.sql_attributes)) {
		for (const m of list) {
			const existing = s.sqlAttributes.find((x) => x.id === m.id);
			if (!existing) {
				if (!s.terms.some((t) => t.id === m.term_id)) continue;
				const sqlId = uid('sql', m.sql);
				if (!s.queries.some((q) => q.id === sqlId))
					s.queries.push({ id: sqlId, sql: m.sql, table_ids: [], column_ids: [], query_count: 0 });
				s.sqlAttributes.push({
					id: m.id || randomId(),
					term_id: m.term_id,
					name: m.name,
					description: m.description ?? '',
					description_suggestion: null,
					expression: m.sql,
					source: source === 'bridge_table' ? 'bridgeTable' : source,
					certified: false,
					owner_id: null,
					sql_id: sqlId,
					created: now,
					modified: now,
					created_by: me,
					modified_by: me,
				});
				created.sql_attributes++;
			} else if (
				replace &&
				(existing.expression !== m.sql || existing.description !== (m.description ?? ''))
			) {
				Object.assign(existing, {
					expression: m.sql,
					description: m.description ?? '',
					modified: now,
					modified_by: me,
				});
				updated.sql_attributes++;
			} else skipped.sql_attributes++;
		}
	}
	commit();
	return {
		success: true,
		summary: {
			database_ids: scopeDbIds,
			created,
			updated,
			skipped,
			deleted: { terms: deletedTerms },
			conflicts: fieldConflicts,
			replace,
			terms: doc.semantic_layer.terms.length,
			column_attributes: keepAttrs.size,
			semantic_fks: doc.semantic_layer.semantic_fks.length,
			sql_attributes: allSql.length,
			custom_analyses: 0,
			pending_embed: { data_rows: 0, semantic_rows: created.terms + updated.terms },
			format: 'auto_ontology',
			embeddings: { skipped: false, data_rows: 0, semantic_rows: created.terms + updated.terms },
		},
	};
}
