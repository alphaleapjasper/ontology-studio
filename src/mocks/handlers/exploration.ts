import { http } from 'msw';
import { type DbColumn, type DbTable, db } from '../db';
import {
	columnById,
	databaseOfTable,
	relatedTermIds,
	schemaOf,
	tableById,
	tableTerms,
	tagsFor,
	termAttributes,
	termCertification,
	termMetrics,
	termTables,
	zonesForTable,
	zonesForTerm,
} from '../views';
import { fail, guard, isResponse, ok, page, wait } from './util';

const tableNodeBase = (t: DbTable) => {
	const s = schemaOf(t);
	const d = databaseOfTable(t);
	return {
		id: t.id,
		name: t.name,
		table_type: t.table_type,
		database_id: d.id,
		database_name: d.name,
		schema_id: s.id,
		schema_name: s.name,
	};
};
const colNode = (c: DbColumn) => {
	const t = tableById(c.table_id)!;
	const base = tableNodeBase(t);
	return {
		id: c.id,
		name: c.name,
		data_type: c.data_type,
		description: c.description,
		table_id: t.id,
		table_name: t.name,
		schema_id: base.schema_id,
		schema_name: base.schema_name,
		database_id: base.database_id,
		database_name: base.database_name,
	};
};

function tablesInDb(dbId?: string | null) {
	return db().tables.filter((t) => !dbId || databaseOfTable(t).id === dbId);
}

/** Table-to-table edges via foreign keys and co-occurrence in SQL queries. */
function dataEdges(tableIds: Set<string>) {
	const edges = new Map<
		string,
		{
			source: string;
			target: string;
			queries: string[];
			via_foreign_key: boolean;
			foreign_keys: {
				source_column: string;
				target_column: string;
				source_sample_values: string[];
				target_sample_values: string[];
			}[];
			relationship_types: string[];
		}
	>();
	const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
	const get = (a: string, b: string) => {
		const k = key(a, b);
		if (!edges.has(k))
			edges.set(k, {
				source: a < b ? a : b,
				target: a < b ? b : a,
				queries: [],
				via_foreign_key: false,
				foreign_keys: [],
				relationship_types: [],
			});
		return edges.get(k)!;
	};
	for (const fk of db().fks) {
		const s = columnById(fk.source);
		const t = columnById(fk.target);
		if (!s || !t || s.table_id === t.table_id) continue;
		if (!tableIds.has(s.table_id) || !tableIds.has(t.table_id)) continue;
		const e = get(s.table_id, t.table_id);
		e.via_foreign_key = true;
		e.foreign_keys.push({
			source_column: `${tableById(s.table_id)!.name}.${s.name}`,
			target_column: `${tableById(t.table_id)!.name}.${t.name}`,
			source_sample_values: s.sample_values,
			target_sample_values: t.sample_values,
		});
		if (!e.relationship_types.includes('FOREIGN_KEY')) e.relationship_types.push('FOREIGN_KEY');
	}
	for (const q of db().queries) {
		const ts = q.table_ids.filter((id) => tableIds.has(id));
		for (let i = 0; i < ts.length; i++)
			for (let j = i + 1; j < ts.length; j++) {
				const e = get(ts[i]!, ts[j]!);
				e.queries.push(q.id);
				if (!e.relationship_types.includes('SQL')) e.relationship_types.push('SQL');
			}
	}
	return [...edges.values()];
}

function semanticLinks(termIds: Set<string>) {
	const out: { source: string; target: string; relationship_types: string[] }[] = [];
	const seen = new Set<string>();
	for (const id of termIds) {
		for (const other of relatedTermIds(id)) {
			if (!termIds.has(other)) continue;
			const k = id < other ? `${id}|${other}` : `${other}|${id}`;
			if (seen.has(k)) continue;
			seen.add(k);
			out.push({ source: id, target: other, relationship_types: ['SEMANTIC_FK'] });
		}
	}
	return out;
}

/** BFS across the term graph; each term→term step expands to the table/FK hops behind it. */
function termPath(from: string, to: string) {
	const prev = new Map<string, string | null>([[from, null]]);
	const queue = [from];
	while (queue.length) {
		const cur = queue.shift()!;
		if (cur === to) break;
		for (const n of relatedTermIds(cur)) {
			if (prev.has(n)) continue;
			prev.set(n, cur);
			queue.push(n);
		}
	}
	if (!prev.has(to)) return null;
	const chain: string[] = [];
	for (let c: string | null = to; c; c = prev.get(c) ?? null) chain.unshift(c);
	const termNode = (id: string) => ({
		id,
		name: db().terms.find((t) => t.id === id)?.name ?? id,
		type: 'term',
	});
	const tableNode = (t: DbTable) => ({
		...tableNodeBase(t),
		type: 'table',
		table_id: t.id,
		table_name: t.name,
	});
	const hops: { relationship: string; source: Record<string, unknown>; target: Record<string, unknown> }[] =
		[];
	for (let i = 0; i < chain.length - 1; i++) {
		const a = chain[i]!;
		const b = chain[i + 1]!;
		const ta = termTables(a)[0];
		const tb = termTables(b)[0];
		if (!ta || !tb) continue;
		// find a FK between their tables (either direction)
		const fk = db().fks.find((f) => {
			const s = columnById(f.source);
			const t = columnById(f.target);
			return (
				(s?.table_id === ta.id && t?.table_id === tb.id) || (s?.table_id === tb.id && t?.table_id === ta.id)
			);
		});
		hops.push({ relationship: 'REPRESENTS', source: termNode(a), target: tableNode(ta) });
		if (fk) {
			const s = columnById(fk.source)!;
			const t = columnById(fk.target)!;
			const [from, to] = s.table_id === ta.id ? [s, t] : [t, s];
			hops.push({
				relationship: 'FOREIGN_KEY',
				source: { ...colNode(from), type: 'column' },
				target: { ...colNode(to), type: 'column' },
			});
		} else {
			hops.push({ relationship: 'JOIN', source: tableNode(ta), target: tableNode(tb) });
		}
		hops.push({ relationship: 'REPRESENTS', source: tableNode(tb), target: termNode(b) });
	}
	return hops;
}

export const explorationHandlers = [
	http.get('/api/exploration/semantic-graph', async ({ request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const url = new URL(request.url);
		const dbId = url.searchParams.get('database_id');
		const limit = Number(url.searchParams.get('limit') ?? 500);
		let terms = db().terms.filter(
			(t) => !dbId || termTables(t.id).some((tb) => databaseOfTable(tb).id === dbId),
		);
		terms = [...terms].sort((a, b) => a.name.localeCompare(b.name)).slice(0, dbId ? undefined : limit);
		const ids = new Set(terms.map((t) => t.id));
		const nodes = terms.map((t) => ({
			id: t.id,
			name: t.name,
			description: t.description,
			synonyms: t.synonyms,
			zones: zonesForTerm(t.id),
			relationship_count: relatedTermIds(t.id).length,
			column_attributes_count: termAttributes(t.id).length,
			sql_attributes_count: termMetrics(t.id).length,
			certification: termCertification(t),
			owner_id: t.owner_id,
			tags: tagsFor('term', t.id),
			database_ids: [...new Set(termTables(t.id).map((tb) => databaseOfTable(tb).id))],
			table_ids: termTables(t.id).map((tb) => tb.id),
		}));
		return ok({ data: { nodes, links: semanticLinks(ids) } });
	}),
	http.get('/api/exploration/graph', async ({ request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const url = new URL(request.url);
		const dbId = url.searchParams.get('database_id');
		const limit = Number(url.searchParams.get('limit') ?? 500);
		let tables = tablesInDb(dbId).sort((a, b) => a.name.localeCompare(b.name));
		const all = new Set(tables.map((t) => t.id));
		const allEdges = dataEdges(all);
		const relCount = (id: string) => allEdges.filter((e) => e.source === id || e.target === id).length;
		if (!dbId) tables = tables.slice(0, limit);
		const ids = new Set(tables.map((t) => t.id));
		const nodes = tables.map((t) => ({
			...tableNodeBase(t),
			description: t.description,
			columns_count: db().columns.filter((c) => c.table_id === t.id).length,
			sql_count: db().queries.filter((q) => q.table_ids.includes(t.id)).length,
			terms_count: tableTerms(t.id).length,
			zones: zonesForTable(t.id),
			relationship_count: relCount(t.id),
			description_certified: t.description_certified,
			is_junction_table: t.is_junction_table,
			term_ids: tableTerms(t.id).map((x) => x.id),
		}));
		return ok({ data: { nodes, links: allEdges.filter((e) => ids.has(e.source) && ids.has(e.target)) } });
	}),
	http.get('/api/exploration/edges', async () => {
		await wait();
		const data = dataEdges(new Set(db().tables.map((t) => t.id)));
		return ok({ data, count: data.length });
	}),
	http.get('/api/exploration/tables/zones', async () => {
		await wait();
		return ok({ data: Object.fromEntries(db().tables.map((t) => [t.id, zonesForTable(t.id)])) });
	}),
	http.get('/api/exploration/nodes/:id/relationships', async ({ params, request }) => {
		await wait();
		const url = new URL(request.url);
		const layer = url.searchParams.get('layer') ?? 'data';
		const id = String(params.id);
		let nodes: Record<string, unknown>[];
		if (layer === 'semantic') {
			nodes = relatedTermIds(id).map((tid) => {
				const t = db().terms.find((x) => x.id === tid)!;
				return { id: t.id, name: t.name, relationship_count: relatedTermIds(t.id).length };
			});
		} else {
			const edges = dataEdges(new Set(db().tables.map((t) => t.id))).filter(
				(e) => e.source === id || e.target === id,
			);
			nodes = edges.map((e) => {
				const t = tableById(e.source === id ? e.target : e.source)!;
				return { ...tableNodeBase(t), relationship_count: 0 };
			});
		}
		const { slice, total } = page(nodes, url);
		return ok({ data: { nodes: slice, total } });
	}),
	http.get('/api/exploration/tables/:id/details', async ({ params }) => {
		await wait();
		const t = tableById(String(params.id));
		if (!t) return fail(404, 'Table not found');
		const terms = tableTerms(t.id).map((x) => ({
			id: x.id,
			name: x.name,
			description: x.description,
			relationship_types: ['REPRESENTS'],
		}));
		const queries = db()
			.queries.filter((q) => q.table_ids.includes(t.id))
			.map((q) => ({ id: q.id, sql: q.sql }));
		return ok({
			data: {
				queries,
				terms,
				terms_total: terms.length,
				columns: db()
					.columns.filter((c) => c.table_id === t.id)
					.map((c) => ({ id: c.id, name: c.name, data_type: c.data_type, description: c.description })),
			},
		});
	}),
	http.get('/api/exploration/terms/:id/details', async ({ params }) => {
		await wait();
		const tables = termTables(String(params.id)).map((t) => ({
			...tableNodeBase(t),
			relationship_types: ['REPRESENTS'],
		}));
		return ok({ data: { tables, tables_total: tables.length } });
	}),
	http.get('/api/exploration/columns/:id/details', async ({ params }) => {
		await wait();
		const c = columnById(String(params.id));
		if (!c) return fail(404, 'Column not found');
		const attr = db().columnAttributes.find((a) => a.column_id === c.id);
		const fk = db().fks.find((f) => f.source === c.id);
		const target = fk ? columnById(fk.target) : undefined;
		return ok({
			data: {
				column_attribute: attr
					? {
							id: attr.id,
							name: attr.name,
							description: attr.description,
							relationship_type: 'HAS_ATTRIBUTE',
						}
					: null,
				foreign_key_column: target ? colNode(target) : null,
				referencing_columns: db()
					.fks.filter((f) => f.target === c.id)
					.map((f) => columnById(f.source))
					.filter(Boolean)
					.map((x) => colNode(x!)),
				sql_queries: db()
					.queries.filter((q) => q.column_ids.includes(c.id))
					.map((q) => ({ id: q.id, sql: q.sql })),
			},
		});
	}),
	http.get('/api/exploration/column-attributes/:id/details', async ({ params }) => {
		await wait();
		const a = db().columnAttributes.find((x) => x.id === params.id);
		if (!a) return fail(404, 'Attribute not found');
		const term = db().terms.find((t) => t.id === a.term_id);
		const cols = [a.column_id, ...a.referenced_column_ids]
			.map(columnById)
			.filter(Boolean)
			.map((c, i) => ({ ...colNode(c!), relationship_types: [i === 0 ? 'HAS_ATTRIBUTE' : 'SEMANTIC_FK'] }));
		return ok({
			data: {
				term: term ? { id: term.id, name: term.name, description: term.description } : null,
				columns: cols,
				columns_total: cols.length,
			},
		});
	}),
	http.get('/api/exploration/sql-attributes/:id/details', async ({ params }) => {
		await wait();
		const m = db().sqlAttributes.find((x) => x.id === params.id);
		if (!m) return fail(404, 'SQL attribute not found');
		const term = db().terms.find((t) => t.id === m.term_id);
		return ok({
			data: {
				sql: { id: m.sql_id, sql: m.expression },
				term: term ? { id: term.id, name: term.name, description: term.description } : null,
			},
		});
	}),
	http.get('/api/exploration/sql/:id/details', async ({ params }) => {
		await wait();
		const q = db().queries.find((x) => x.id === params.id);
		if (!q) return fail(404, 'Query not found');
		return ok({
			data: {
				custom_analyses: db()
					.customAnalyses.filter((a) => a.sql === q.sql)
					.map((a) => ({ id: a.id, name: a.name, description: a.description })),
				columns: q.column_ids
					.map(columnById)
					.filter(Boolean)
					.map((c) => colNode(c!)),
				tables: q.table_ids
					.map(tableById)
					.filter(Boolean)
					.map((t) => tableNodeBase(t!)),
				sql_attributes: db()
					.sqlAttributes.filter((m) => m.sql_id === q.id)
					.map((m) => ({
						id: m.id,
						name: m.name,
						description: m.description,
						term_id: m.term_id,
						term_name: db().terms.find((t) => t.id === m.term_id)?.name,
					})),
			},
		});
	}),
	http.get('/api/exploration/terms/:a/path/:b', async ({ params }) => {
		await wait();
		const hops = termPath(String(params.a), String(params.b));
		if (!hops) return fail(404, 'No path connects these terms.');
		return ok({ data: { hops } });
	}),
];
