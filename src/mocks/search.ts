import { type DbRule, db, type TagTargetType } from './db';
import { databaseOfSchema, schemaOf, tableById, termCertification, termTables } from './views';

export interface SearchFilters {
	description?: boolean;
	synonyms?: boolean;
	objects?: string[] | null;
	tags?: string[] | null;
	data?: string[] | null;
}

export interface SearchItem {
	id: string;
	name: string;
	type: string;
	table_type: string | null;
	description: string | null;
	certified: boolean | null;
	parent_id: string | null;
	breadcrumbs: { name: string; type: string; id: string }[];
	synonyms: string[];
}

export const TAG_TYPE: Record<string, TagTargetType | undefined> = {
	Term: 'term',
	Table: 'table',
	View: 'table',
	Column: 'column',
	ColumnAttribute: 'column_attribute',
	SqlAttribute: 'sql_attribute',
};

export function globalSearch(searchTerm: string, filters: SearchFilters = {}): SearchItem[] {
	const q = searchTerm.trim().toLowerCase();
	const s = db();
	const want = (type: string) => !filters.objects?.length || filters.objects.includes(type);
	const hit = (name: string, description?: string | null, synonyms?: string[]) =>
		name.toLowerCase().includes(q) ||
		(!!filters.description && !!description?.toLowerCase().includes(q)) ||
		(filters.synonyms !== false && !!synonyms?.some((x) => x.toLowerCase().includes(q)));
	const scope = filters.data?.length ? new Set(filters.data) : null;
	const inScopeTable = (tableId: string) => {
		if (!scope) return true;
		const t = tableById(tableId);
		if (!t) return false;
		return scope.has(t.schema_id) || scope.has(databaseOfSchema(t.schema_id).id);
	};
	const tagged = (type: TagTargetType | undefined, id: string) => {
		if (!filters.tags?.length) return true;
		if (!type) return false;
		const tags = s.tagTargets.filter((x) => x.type === type && x.item_id === id).map((x) => x.tag_id);
		return filters.tags.some((t) => (t === '(blanks)' ? tags.length === 0 : tags.includes(t)));
	};
	const crumbsForTable = (tableId: string) => {
		const t = tableById(tableId)!;
		const sc = schemaOf(t);
		const d = databaseOfSchema(sc.id);
		return [
			{ name: d.name, type: 'Database', id: d.id },
			{ name: sc.name, type: 'Schema', id: sc.id },
			{ name: t.name, type: t.table_type === 'base table' ? 'Table' : 'View', id: t.id },
		];
	};
	const out: SearchItem[] = [];
	const push = (item: SearchItem) => out.push(item);

	if (want('Database') && !filters.tags?.length)
		for (const d of s.databases)
			if ((!scope || scope.has(d.id)) && hit(d.name, d.description))
				push({
					id: d.id,
					name: d.name,
					type: 'Database',
					table_type: null,
					description: d.description,
					certified: d.description_certified,
					parent_id: null,
					breadcrumbs: [],
					synonyms: [],
				});
	if (want('Schema') && !filters.tags?.length)
		for (const sc of s.schemas) {
			const d = databaseOfSchema(sc.id);
			if ((!scope || scope.has(sc.id) || scope.has(d.id)) && hit(sc.name, sc.description))
				push({
					id: sc.id,
					name: sc.name,
					type: 'Schema',
					table_type: null,
					description: sc.description,
					certified: sc.description_certified,
					parent_id: d.id,
					breadcrumbs: [{ name: d.name, type: 'Database', id: d.id }],
					synonyms: [],
				});
		}
	for (const t of s.tables) {
		const type = t.table_type === 'base table' ? 'Table' : 'View';
		if (want(type) && inScopeTable(t.id) && hit(t.name, t.description) && tagged('table', t.id))
			push({
				id: t.id,
				name: t.name,
				type,
				table_type: t.table_type,
				description: t.description,
				certified: t.description_certified,
				parent_id: t.schema_id,
				breadcrumbs: crumbsForTable(t.id).slice(0, 2),
				synonyms: [],
			});
	}
	if (want('Column'))
		for (const c of s.columns)
			if (inScopeTable(c.table_id) && hit(c.name, c.description) && tagged('column', c.id))
				push({
					id: c.id,
					name: c.name,
					type: 'Column',
					table_type: null,
					description: c.description,
					certified: c.description_certified,
					parent_id: c.table_id,
					breadcrumbs: crumbsForTable(c.table_id),
					synonyms: [],
				});
	if (want('Term'))
		for (const t of s.terms) {
			const tables = termTables(t.id);
			if (scope && !tables.some((tb) => inScopeTable(tb.id))) continue;
			if (hit(t.name, t.description, t.synonyms) && tagged('term', t.id))
				push({
					id: t.id,
					name: t.name,
					type: 'Term',
					table_type: null,
					description: t.description,
					certified: termCertification(t) === 'certified',
					parent_id: null,
					breadcrumbs: [],
					synonyms: t.synonyms,
				});
		}
	if (want('ColumnAttribute'))
		for (const a of s.columnAttributes) {
			const term = s.terms.find((t) => t.id === a.term_id);
			const col = s.columns.find((c) => c.id === a.column_id);
			if (col && !inScopeTable(col.table_id)) continue;
			if (hit(a.name, a.description) && tagged('column_attribute', a.id))
				push({
					id: a.id,
					name: a.name,
					type: 'ColumnAttribute',
					table_type: null,
					description: a.description,
					certified: a.certified,
					parent_id: a.term_id,
					breadcrumbs: term ? [{ name: term.name, type: 'Term', id: term.id }] : [],
					synonyms: [],
				});
		}
	if (want('SqlAttribute'))
		for (const m of s.sqlAttributes) {
			const term = s.terms.find((t) => t.id === m.term_id);
			if (hit(m.name, m.description) && tagged('sql_attribute', m.id))
				push({
					id: m.id,
					name: m.name,
					type: 'SqlAttribute',
					table_type: null,
					description: m.description,
					certified: m.certified,
					parent_id: m.term_id,
					breadcrumbs: term ? [{ name: term.name, type: 'Term', id: term.id }] : [],
					synonyms: [],
				});
		}
	if (want('CustomAnalysis') && !filters.tags?.length)
		for (const a of s.customAnalyses)
			if (hit(a.name, a.description))
				push({
					id: a.id,
					name: a.name,
					type: 'CustomAnalysis',
					table_type: null,
					description: a.description,
					certified: null,
					parent_id: null,
					breadcrumbs: [],
					synonyms: [],
				});
	if (want('PqlAnalysis') && !filters.tags?.length)
		for (const a of s.pqlAnalyses)
			if (hit(a.name, a.description))
				push({
					id: a.id,
					name: a.name,
					type: 'PqlAnalysis',
					table_type: null,
					description: a.description,
					certified: null,
					parent_id: null,
					breadcrumbs: [],
					synonyms: [],
				});
	if (want('Tag') && !filters.tags?.length)
		for (const t of s.tags)
			if (hit(t.name))
				push({
					id: t.id,
					name: t.name,
					type: 'Tag',
					table_type: null,
					description: null,
					certified: null,
					parent_id: null,
					breadcrumbs: [],
					synonyms: [],
				});

	// Exact and prefix matches first.
	const rank = (i: SearchItem) =>
		i.name.toLowerCase() === q ? 0 : i.name.toLowerCase().startsWith(q) ? 1 : 2;
	return out.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** Apply a rule's tags to everything its saved search matches (idempotent). */
export function applyRule(rule: DbRule) {
	const s = db();
	for (const item of globalSearch(rule.search_term, rule.filters)) {
		const type = TAG_TYPE[item.type];
		if (!type) continue;
		for (const tag_id of rule.tag_ids) {
			if (s.tagTargets.some((x) => x.tag_id === tag_id && x.type === type && x.item_id === item.id)) continue;
			s.tagTargets.push({
				tag_id,
				type,
				item_id: item.id,
				tagged: new Date().toISOString(),
				tagged_by: null,
				rule_id: rule.id,
			});
		}
	}
}
