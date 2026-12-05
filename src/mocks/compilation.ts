import { commit, compileTable, db } from './db';
import { randomId, uid } from './ids';
import { applyRule } from './search';
import { metrics } from './seed/blueprint';
import { databaseOfTable } from './views';

let timer: ReturnType<typeof setTimeout> | undefined;
/** Per-table pacing so the graph visibly fills in while a run is in progress. */
export const pacing = { msPerTable: 380 };

/** Remove the semantic layer for one database (or all), like ingestion's reset. */
function clearSemantics(databaseName?: string | null) {
	const s = db();
	const inScope = new Set(
		s.tables.filter((t) => !databaseName || databaseOfTable(t).name === databaseName).map((t) => t.id),
	);
	const terms = new Set(s.tableTerms.filter((x) => inScope.has(x.table_id)).map((x) => x.term_id));
	s.tableTerms = s.tableTerms.filter((x) => !inScope.has(x.table_id));
	s.terms = s.terms.filter((t) => !terms.has(t.id));
	s.columnAttributes = s.columnAttributes.filter((a) => !terms.has(a.term_id));
	s.sqlAttributes = s.sqlAttributes.filter((m) => !terms.has(m.term_id));
	s.tagTargets = s.tagTargets.filter((x) => {
		if (x.type === 'term') return !terms.has(x.item_id);
		if (x.type === 'column_attribute') return s.columnAttributes.some((a) => a.id === x.item_id);
		if (x.type === 'sql_attribute') return s.sqlAttributes.some((m) => m.id === x.item_id);
		return true;
	});
}

function addMissingMetrics() {
	const s = db();
	for (const m of metrics) {
		const term = s.terms.find((t) => t.name === m.term);
		if (!term || s.sqlAttributes.some((x) => x.name === m.name)) continue;
		const sqlId = uid('sql', m.expression);
		if (!s.queries.some((q) => q.id === sqlId))
			s.queries.push({ id: sqlId, sql: m.expression, table_ids: [], column_ids: [], query_count: 1 });
		s.sqlAttributes.push({
			id: randomId(),
			term_id: term.id,
			name: m.name,
			description: m.description,
			description_suggestion: null,
			expression: m.expression,
			source: m.source === 'manual' ? 'sql' : m.source,
			certified: false,
			owner_id: null,
			sql_id: sqlId,
			created: new Date().toISOString(),
			modified: null,
			created_by: null,
			modified_by: null,
		});
	}
}

export function startCompilation(opts: { reset?: boolean; databaseName?: string | null } = {}) {
	const s = db();
	if (s.compilation.running && !opts.reset) return;
	clearTimeout(timer);
	if (opts.reset) clearSemantics(opts.databaseName);
	s.compilation.running = true;
	s.compilation.started_at = new Date().toISOString();
	commit();

	const queue = s.tables
		.filter((t) => !opts.databaseName || databaseOfTable(t).name === opts.databaseName)
		.map((t) => t.id);
	const step = () => {
		const st = db();
		const tableId = queue.shift();
		if (tableId) {
			const already = st.tableTerms.some((x) => x.table_id === tableId);
			if (!already) {
				const sem = compileTable(st, tableId, { fresh: true });
				if (sem && !st.terms.some((t) => t.id === sem.term.id)) {
					st.terms.push(sem.term);
					st.columnAttributes.push(...sem.attributes);
				}
				if (sem) st.tableTerms.push({ table_id: tableId, term_id: sem.term.id });
				commit();
				timer = setTimeout(step, pacing.msPerTable);
			} else {
				timer = setTimeout(step, 20);
			}
			return;
		}
		addMissingMetrics();
		for (const r of st.rules) applyRule(r);
		st.compilation.running = false;
		st.compilation.history.push({
			started_at: st.compilation.started_at!,
			finished_at: new Date().toISOString(),
			status: 'succeeded',
		});
		st.compilation.started_at = null;
		commit();
	};
	timer = setTimeout(step, 600);
}

/** Resume a run interrupted by a page reload. */
export function resumeCompilationIfNeeded() {
	if (db().compilation.running) {
		db().compilation.running = false;
		startCompilation();
	}
}
