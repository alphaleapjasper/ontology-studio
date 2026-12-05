import {
	type DbColumn,
	type DbColumnAttribute,
	type DbSqlAttribute,
	type DbTable,
	type DbTerm,
	db,
	type TagTargetType,
} from './db';

/* Lookups ---------------------------------------------------------------- */

export const tableById = (id: string) => db().tables.find((t) => t.id === id);
export const columnById = (id: string) => db().columns.find((c) => c.id === id);
export const schemaOf = (t: DbTable) => db().schemas.find((s) => s.id === t.schema_id)!;
export const databaseOfSchema = (schemaId: string) => {
	const s = db().schemas.find((x) => x.id === schemaId)!;
	return db().databases.find((d) => d.id === s.database_id)!;
};
export const databaseOfTable = (t: DbTable) => databaseOfSchema(t.schema_id);
export const termTables = (termId: string) =>
	db()
		.tableTerms.filter((x) => x.term_id === termId)
		.map((x) => tableById(x.table_id))
		.filter(Boolean) as DbTable[];
export const tableTerms = (tableId: string) =>
	db()
		.tableTerms.filter((x) => x.table_id === tableId)
		.map((x) => db().terms.find((t) => t.id === x.term_id))
		.filter(Boolean) as DbTerm[];
export const termAttributes = (termId: string) => db().columnAttributes.filter((a) => a.term_id === termId);
export const termMetrics = (termId: string) => db().sqlAttributes.filter((a) => a.term_id === termId);

/** Terms whose tables hold a column one of this term's attributes references (and the reverse). */
export function relatedTermIds(termId: string): string[] {
	const out = new Set<string>();
	const termOfColumn = (columnId: string) => {
		const col = columnById(columnId);
		return col ? tableTerms(col.table_id).map((t) => t.id) : [];
	};
	for (const a of termAttributes(termId))
		for (const ref of a.referenced_column_ids) for (const t of termOfColumn(ref)) out.add(t);
	const myColumns = new Set(
		termTables(termId).flatMap((t) =>
			db()
				.columns.filter((c) => c.table_id === t.id)
				.map((c) => c.id),
		),
	);
	for (const a of db().columnAttributes) {
		if (a.term_id === termId) continue;
		if (a.referenced_column_ids.some((r) => myColumns.has(r))) out.add(a.term_id);
	}
	out.delete(termId);
	return [...out];
}

/* Zones / tags / owners --------------------------------------------------- */

export function zonesForTable(tableId: string) {
	const t = tableById(tableId);
	if (!t) return [];
	const s = schemaOf(t);
	const keys = new Set([t.id, s.id, s.database_id]);
	return db()
		.zones.filter((z) => z.items.some((i) => keys.has(i)))
		.map((z) => ({ id: z.id, name: z.name, color: z.color, enabled: z.enabled }));
}
export function zonesForTerm(termId: string) {
	const seen = new Map<string, ReturnType<typeof zonesForTable>[number]>();
	for (const t of termTables(termId)) for (const z of zonesForTable(t.id)) seen.set(z.id, z);
	return [...seen.values()];
}
export const tagsFor = (type: TagTargetType, id: string) =>
	db()
		.tagTargets.filter((x) => x.type === type && x.item_id === id)
		.map((x) => db().tags.find((t) => t.id === x.tag_id))
		.filter(Boolean)
		.map((t) => ({ id: t!.id, name: t!.name }));

export function ownerName(id: string | null | undefined) {
	if (!id) return null;
	return db().users.find((u) => u.id === id)?.name ?? db().groups.find((g) => g.id === id)?.name ?? null;
}

/* Certification rollup (mirrors dal/terms.py _certification) -------------- */

export function termCertification(term: DbTerm): 'pending' | 'partial' | 'certified' {
	const flags = [
		term.name_certified,
		term.description_certified,
		...termAttributes(term.id).map((a) => a.certified),
		...termMetrics(term.id).map((m) => m.certified),
	];
	const on = flags.filter(Boolean).length;
	if (on === 0) return 'pending';
	if (on === flags.length) return 'certified';
	return 'partial';
}

/* Serialisers ------------------------------------------------------------- */

export const userRef = (id: string | null) => {
	const u = id ? db().users.find((x) => x.id === id) : null;
	return u ? { id: u.id, name: u.name, email: u.email } : null;
};

export function toTermListItem(t: DbTerm) {
	return {
		id: t.id,
		name: t.name,
		description: t.description,
		synonyms: t.synonyms,
		name_certified: t.name_certified,
		description_certified: t.description_certified,
		certification: termCertification(t),
		owner_id: t.owner_id,
		zones: zonesForTerm(t.id),
		schema_names: [...new Set(termTables(t.id).map((tb) => schemaOf(tb).name))],
		tags: tagsFor('term', t.id),
	};
}

export function toTermDetail(t: DbTerm) {
	const tables = termTables(t.id);
	return {
		...toTermListItem(t),
		table_count: tables.length,
		tables: tables.map((tb) => ({
			id: tb.id,
			name: tb.name,
			schema_id: tb.schema_id,
			db_id: databaseOfTable(tb).id,
		})),
		related_terms: relatedTermIds(t.id)
			.map((id) => db().terms.find((x) => x.id === id)!)
			.map((r) => ({ id: r.id, name: r.name, description: r.description })),
		created: t.created,
		modified: t.modified,
		created_by: t.created_by,
		modified_by: t.modified_by,
		created_by_user: userRef(t.created_by),
		modified_by_user: userRef(t.modified_by),
	};
}

export function columnRef(c: DbColumn) {
	const t = tableById(c.table_id)!;
	return {
		id: c.id,
		column_name: c.name,
		table_id: t.id,
		table_name: t.name,
		schema_id: t.schema_id,
		db_id: databaseOfTable(t).id,
	};
}

export function toColumnAttribute(a: DbColumnAttribute) {
	const col = columnById(a.column_id);
	const term = db().terms.find((t) => t.id === a.term_id);
	return {
		id: a.id,
		name: a.name,
		description: a.description,
		term_id: a.term_id,
		term_name: term?.name ?? null,
		source_column: col?.name ?? null,
		datatype: a.datatype,
		table_id: col?.table_id ?? null,
		sample_values: a.sample_values ?? col?.sample_values ?? [],
		certified: a.certified,
		zones: col ? zonesForTable(col.table_id) : [],
		tags: tagsFor('column_attribute', a.id),
		primary_column: col ? columnRef(col) : null,
		referenced_columns: a.referenced_column_ids
			.map(columnById)
			.filter(Boolean)
			.map((c) => columnRef(c!)),
		created: a.created,
		modified: a.modified,
		created_by: a.created_by,
		modified_by: a.modified_by,
	};
}

export function toSqlAttribute(m: DbSqlAttribute) {
	const term = db().terms.find((t) => t.id === m.term_id);
	const tables = term ? termTables(term.id) : [];
	return {
		id: m.id,
		name: m.name,
		description: m.description,
		description_suggestion: m.description_suggestion,
		expression: m.expression,
		source: m.source,
		sql: m.expression,
		sql_id: m.sql_id,
		certified: m.certified,
		term_id: m.term_id,
		term_name: term?.name ?? null,
		database_name: tables[0] ? databaseOfTable(tables[0]).name : null,
		owner_id: m.owner_id,
		zones: term ? zonesForTerm(term.id) : [],
		tags: tagsFor('sql_attribute', m.id),
		created: m.created,
		modified: m.modified,
		created_by: m.created_by,
		modified_by: m.modified_by,
	};
}

export function toTableSummary(t: DbTable) {
	const s = schemaOf(t);
	const d = databaseOfTable(t);
	return {
		id: t.id,
		name: t.name,
		table_type: t.table_type,
		database_name: d.name,
		schema_name: s.name,
		description: t.description,
		description_certified: t.description_certified,
		columns_count: db().columns.filter((c) => c.table_id === t.id).length,
		sql_count: db().queries.filter((q) => q.table_ids.includes(t.id)).length,
		terms_count: tableTerms(t.id).length,
		owner_id: t.owner_id,
		tags: tagsFor('table', t.id),
	};
}

export function toColumnSummary(c: DbColumn) {
	return {
		id: c.id,
		ordinal_position: c.ordinal_position,
		column_name: c.name,
		data_type: c.data_type,
		description: c.description,
		description_certified: c.description_certified,
		sample_values: c.sample_values,
		tags: tagsFor('column', c.id),
		is_nullable: c.is_nullable,
		is_unique: c.is_unique,
	};
}
