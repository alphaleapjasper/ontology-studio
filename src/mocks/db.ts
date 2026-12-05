import { del, get, set } from 'idb-keyval';
import { humanize } from './humanize';
import { rng, uid } from './ids';
import {
	blueprints,
	type DatabaseBlueprint,
	metrics,
	sampleValues,
	type TableBlueprint,
} from './seed/blueprint';

/* ------------------------------------------------------------------------ */
/* Records (mirror upstream tables closely enough to serve the same API)    */
/* ------------------------------------------------------------------------ */

export interface Edited {
	created: string;
	modified: string | null;
	created_by: string | null;
	modified_by: string | null;
}

export interface DbDatabase {
	id: string;
	name: string;
	dialect: string;
	description: string;
	description_certified: boolean;
	owner_id: string | null;
	created: string;
	pulled: string;
	connection: Record<string, unknown>;
}
export interface DbSchema {
	id: string;
	database_id: string;
	name: string;
	description: string;
	description_certified: boolean;
	owner_id: string | null;
	created: string;
}
export interface DbTable {
	id: string;
	schema_id: string;
	name: string;
	description: string;
	description_certified: boolean;
	owner_id: string | null;
	table_type: 'base table' | 'view' | 'materialized view';
	pk: string[];
	is_junction_table: boolean;
}
export interface DbColumn {
	id: string;
	table_id: string;
	name: string;
	description: string;
	description_certified: boolean;
	data_type: string;
	sample_values: string[];
	is_nullable: boolean;
	is_unique: boolean;
	ordinal_position: number;
}
export interface DbQuery {
	id: string;
	sql: string;
	table_ids: string[];
	column_ids: string[];
	query_count: number;
}
export interface DbTerm extends Edited {
	id: string;
	name: string;
	description: string;
	synonyms: string[];
	name_certified: boolean;
	description_certified: boolean;
	owner_id: string | null;
	generation_status: 'generated' | 'fallback';
}
export interface DbColumnAttribute extends Edited {
	id: string;
	term_id: string;
	column_id: string;
	name: string;
	description: string;
	datatype: string;
	certified: boolean;
	referenced_column_ids: string[];
	sample_values: string[] | null;
}
export interface DbSqlAttribute extends Edited {
	id: string;
	term_id: string;
	name: string;
	description: string;
	description_suggestion: string | null;
	expression: string;
	source: string;
	certified: boolean;
	owner_id: string | null;
	sql_id: string;
}
export interface DbTag {
	id: string;
	name: string;
	created: string;
	modified: string;
	created_by: string | null;
	modified_by: string | null;
}
export type TagTargetType = 'term' | 'table' | 'column' | 'column_attribute' | 'sql_attribute';
export interface DbTagTarget {
	tag_id: string;
	type: TagTargetType;
	item_id: string;
	tagged: string;
	tagged_by: string | null;
	rule_id: string | null;
}
export interface DbRule {
	id: string;
	name: string;
	search_term: string;
	text_match_option: 'contains';
	filters: {
		description?: boolean;
		synonyms?: boolean;
		objects?: string[] | null;
		tags?: string[] | null;
		data?: string[] | null;
	};
	tag_ids: string[];
	created: string;
	modified: string | null;
	created_by: string;
	modified_by: string | null;
}
export interface DbZone {
	id: string;
	name: string;
	description: string;
	color: string;
	enabled: boolean;
	items: string[];
	created_by: string;
}
export interface DbUser {
	id: string;
	name: string;
	email: string;
	role: 'admin' | 'viewer';
	banned: boolean;
	createdAt: string;
	password: string;
}
export interface DbGroup {
	id: string;
	name: string;
	description: string;
	color: string;
	role: 'admin' | 'viewer';
	user_ids: string[];
	created: string;
}
export interface DbMessage {
	id: string;
	conversation_id: string;
	role: 'user' | 'assistant';
	content: string;
	sql_code: string | null;
	sql_response: unknown;
	created_at: string;
}
export interface DbConversation {
	id: string;
	user_id: string;
	title: string;
	created_at: string;
	updated_at: string;
	messages: DbMessage[];
}
export interface DbAnalysis {
	id: string;
	name: string;
	description: string;
	sql?: string;
	pql?: string;
}

export interface DbState {
	version: number;
	databases: DbDatabase[];
	schemas: DbSchema[];
	tables: DbTable[];
	columns: DbColumn[];
	fks: { source: string; target: string }[];
	queries: DbQuery[];
	terms: DbTerm[];
	tableTerms: { table_id: string; term_id: string }[];
	columnAttributes: DbColumnAttribute[];
	sqlAttributes: DbSqlAttribute[];
	tags: DbTag[];
	tagTargets: DbTagTarget[];
	rules: DbRule[];
	zones: DbZone[];
	users: DbUser[];
	groups: DbGroup[];
	sessionUserId: string | null;
	conversations: DbConversation[];
	flags: Record<string, boolean>;
	settings: {
		semantic_compilation_enabled: boolean;
		pii_detection: boolean;
		visualization: boolean;
		distinct_value_probing: boolean;
		sql_query_timeout: number;
	};
	compilation: {
		running: boolean;
		started_at: string | null;
		history: { started_at: string; finished_at: string; status: 'succeeded' | 'failed' }[];
	};
	acronyms: { id: string; name: string; description: string; created_at: string; updated_at: string }[];
	prompts: { id: string; content: string; created_at: string; updated_at: string }[];
	apiTokens: {
		id: string;
		name: string;
		start: string;
		enabled: boolean;
		created_at: string;
		expires_at: string | null;
		last_used_at: string | null;
		user_id: string;
	}[];
	invitations: {
		id: string;
		token: string;
		email: string;
		name: string;
		role: 'admin' | 'viewer';
		kind: 'invite' | 'reset';
		expires_at: string;
		created_at: string;
		user_id?: string;
	}[];
	analytics: {
		id: string;
		user_id: string;
		source: string;
		question: string;
		answer: string;
		sql: string | null;
		success: boolean;
		duration_ms: number;
		created_at: string;
	}[];
	ssoProviders: { provider_id: string; issuer: string; domain: string; client_id: string }[];
	customAnalyses: DbAnalysis[];
	pqlAnalyses: DbAnalysis[];
}

export const DB_VERSION = 7;
export const DEMO_USER_ID = uid('user', 'demo');
const now = Date.now();
export const iso = (msAgo = 0) => new Date(now - msAgo).toISOString();
const DAY = 86_400_000;

/* ------------------------------------------------------------------------ */
/* Column descriptions                                                      */
/* ------------------------------------------------------------------------ */

const COLUMN_NOTES: Record<string, string> = {
	extendedprice: 'Line total including tax (quantity × unit price + tax). Used for revenue.',
	lineprofit: 'Profit on the line: extended price excluding tax minus cost.',
	taxamount: 'Tax charged on the line or transaction.',
	taxrate: 'Tax rate applied, as a percentage.',
	unitprice: 'Selling price per unit, excluding tax.',
	outstandingbalance: 'Amount still owed on the transaction.',
	transactionamount: 'Total transaction amount including tax.',
	amountexcludingtax: 'Transaction amount before tax.',
	quantityonhand: 'Units currently held in the warehouse.',
	reorderlevel: 'Quantity at which the item should be reordered.',
	targetstocklevel: 'Desired quantity to hold after reordering.',
	creditlimit: 'Maximum credit extended to the customer; null means no limit.',
	iscreditnote: 'True when the invoice is a credit note (a refund) rather than a sale.',
	isoncredithold: 'True when the customer cannot place new orders until they pay.',
	invoicedate: 'Date the invoice was issued.',
	orderdate: 'Date the order was placed.',
	expecteddeliverydate: 'Date delivery is expected.',
	salesterritory: 'Sales territory the region reports into.',
	ischillerstock: 'True when the item must be kept refrigerated.',
	leadtimedays: 'Days between ordering from the supplier and receiving stock.',
	spend_usd: 'Media spend in US dollars.',
	clicks: 'Number of ad clicks.',
	impressions: 'Number of ad impressions.',
	lead_score: 'Qualification score from 0 to 100.',
	emailaddress: 'Email address. Personally identifiable.',
	phonenumber: 'Phone number. Personally identifiable.',
	contact_email: 'Contact email address. Personally identifiable.',
};

function describeColumn(table: TableBlueprint, col: ParsedColumn, entity: string): string {
	if (COLUMN_NOTES[col.name]) return COLUMN_NOTES[col.name]!;
	const label = humanize(col.name);
	if (col.pk && col.name.endsWith('id')) return `Unique identifier of the ${entity.toLowerCase()}.`;
	if (col.fk)
		return `The ${humanize(col.fk.table).replace(/s$/, '').toLowerCase()} this ${entity.toLowerCase()} refers to.`;
	if (col.type === 'bool')
		return `Whether the ${entity.toLowerCase()} ${label.replace(/^Is /, 'is ').toLowerCase()}.`;
	if (col.type === 'date' || col.type === 'timestamp') return `${label} of the ${entity.toLowerCase()}.`;
	return `${label} of the ${table.term?.name.toLowerCase() ?? entity.toLowerCase()}.`;
}

interface ParsedColumn {
	name: string;
	type: string;
	pk: boolean;
	uq: boolean;
	nullable: boolean;
	fk?: { schema: string; table: string; column: string };
}

export function parseColumn(spec: string): ParsedColumn {
	const [name, type, ...flags] = spec.split(' ');
	const fk = flags.find((f) => f.startsWith('fk='));
	const [schema, table, column] = fk ? fk.slice(3).split('.') : [];
	return {
		name: name!,
		type: type!,
		pk: flags.includes('pk'),
		uq: flags.includes('uq'),
		nullable: flags.includes('null'),
		fk: fk ? { schema: schema!, table: table!, column: column! } : undefined,
	};
}

const DATA_TYPES: Record<string, string> = {
	int: 'integer',
	bigint: 'bigint',
	text: 'character varying',
	numeric: 'numeric(18,2)',
	date: 'date',
	timestamp: 'timestamp without time zone',
	bool: 'boolean',
};

export const ids = {
	db: (db: string) => uid('db', db),
	schema: (db: string, s: string) => uid('schema', db, s),
	table: (db: string, s: string, t: string) => uid('table', db, s, t),
	column: (db: string, s: string, t: string, c: string) => uid('column', db, s, t, c),
	term: (name: string) => uid('term', name),
	attr: (term: string, col: string) => uid('attr', term, col),
	metric: (name: string) => uid('metric', name),
	tag: (name: string) => uid('tag', name),
	zone: (name: string) => uid('zone', name),
	user: (key: string) => uid('user', key),
	group: (key: string) => uid('group', key),
};

const OWNER_IDS: Record<string, string> = {
	'g-ref': ids.group('ref'),
	'g-sales': ids.group('sales'),
	'g-finance': ids.group('finance'),
	'g-supply': ids.group('supply'),
	'g-marketing': ids.group('marketing'),
	'u-priya': ids.user('priya'),
};

/* ------------------------------------------------------------------------ */
/* Semantic layer blueprint (what "compilation" produces for each table)    */
/* ------------------------------------------------------------------------ */

export interface TableSemantics {
	term: DbTerm;
	attributes: DbColumnAttribute[];
}

/** For tables outside the curated blueprint (e.g. a new demo connection), infer a term from the name. */
function synthesizeBlueprint(
	state: Pick<DbState, 'columns' | 'fks' | 'tables' | 'schemas'> & Partial<DbState>,
	table: DbTable,
): TableBlueprint | null {
	if (table.is_junction_table || table.table_type !== 'base table') return null;
	const words = humanize(table.name)
		.replace(/ies$/, 'y')
		.replace(/(?<!s)s$/, '');
	const cols = state.columns.filter((c) => c.table_id === table.id);
	const fks = (state as DbState).fks ?? [];
	return {
		name: table.name,
		description: table.description,
		columns: cols.map((c) => {
			const fk = fks.find((f) => f.source === c.id);
			const target = fk ? state.columns.find((x) => x.id === fk.target) : undefined;
			const tt = target ? state.tables.find((t) => t.id === target.table_id) : undefined;
			const ts = tt ? state.schemas.find((s) => s.id === tt.schema_id) : undefined;
			return `${c.name} text${table.pk.includes(c.name) ? ' pk' : ''}${target && tt && ts ? ` fk=${ts.name}.${tt.name}.${target.name}` : ''}`;
		}),
		term: {
			name: words,
			description: `${words}: ${table.description || 'inferred from the table structure.'}`,
			cert: 0,
		},
	};
}

/** Build the term + column attributes a compilation pass produces for one table. */
export function compileTable(
	state: Pick<DbState, 'tables' | 'columns' | 'schemas' | 'databases' | 'fks'>,
	tableId: string,
	opts: { fresh?: boolean } = {},
): TableSemantics | null {
	const table = state.tables.find((t) => t.id === tableId);
	if (!table) return null;
	const schema = state.schemas.find((s) => s.id === table.schema_id)!;
	const db = state.databases.find((d) => d.id === schema.database_id)!;
	const bpDb = blueprints.find((b) => b.name === db.name);
	const found = bpDb?.schemas.find((s) => s.name === schema.name)?.tables.find((t) => t.name === table.name);
	const bp = found ?? synthesizeBlueprint(state, table);
	if (!bp?.term) return null;
	const t = bp.term;
	const r = rng(t.name.length * 97 + t.name.charCodeAt(0));
	const created = iso(opts.fresh ? 0 : (12 + Math.floor(r() * 30)) * DAY);
	const certified = opts.fresh ? 0 : t.cert;
	const term: DbTerm = {
		id: ids.term(t.name),
		name: t.name,
		description: t.description,
		synonyms: t.synonyms ?? [],
		name_certified: certified >= 1,
		description_certified: certified === 2 || (certified === 1 && r() > 0.5),
		owner_id: t.owner ? (OWNER_IDS[t.owner] ?? null) : null,
		generation_status: 'generated',
		created,
		modified: certified >= 1 ? iso(Math.floor(r() * 10) * DAY + 3_600_000) : null,
		created_by: null,
		modified_by: certified >= 1 ? (r() > 0.5 ? DEMO_USER_ID : ids.user('priya')) : null,
	};
	const cols = state.columns
		.filter((c) => c.table_id === table.id)
		.sort((a, b) => a.ordinal_position - b.ordinal_position);
	const attributes = cols.map((c, i): DbColumnAttribute => {
		const parsed = bp.columns.map(parseColumn).find((p) => p.name === c.name);
		const refs: string[] = [];
		if (parsed?.fk && !parsed.pk) {
			refs.push(ids.column(db.name, parsed.fk.schema, parsed.fk.table, parsed.fk.column));
		}
		return {
			id: ids.attr(t.name, c.name),
			term_id: term.id,
			column_id: c.id,
			name: humanize(c.name),
			description: c.description,
			datatype: c.data_type,
			certified: certified === 2 || (certified === 1 && (i + t.name.length) % 3 !== 0),
			referenced_column_ids: refs,
			sample_values: null,
			created,
			modified: null,
			created_by: null,
			modified_by: null,
		};
	});
	return { term, attributes };
}

/* ------------------------------------------------------------------------ */
/* Seed                                                                     */
/* ------------------------------------------------------------------------ */

function seedCatalog(state: DbState, bp: DatabaseBlueprint, dbIndex: number) {
	const dbId = ids.db(bp.name);
	state.databases.push({
		id: dbId,
		name: bp.name,
		dialect: bp.dialect,
		description: bp.description,
		description_certified: dbIndex === 0,
		owner_id: dbIndex === 0 ? ids.group('ref') : ids.group('marketing'),
		created: iso(45 * DAY),
		pulled: iso(2 * 3_600_000),
		connection: bp.connection,
	});
	for (const s of bp.schemas) {
		const schemaId = ids.schema(bp.name, s.name);
		state.schemas.push({
			id: schemaId,
			database_id: dbId,
			name: s.name,
			description: s.description,
			description_certified: dbIndex === 0,
			owner_id: null,
			created: iso(45 * DAY),
		});
		for (const t of s.tables) {
			const tableId = ids.table(bp.name, s.name, t.name);
			const parsed = t.columns.map(parseColumn);
			state.tables.push({
				id: tableId,
				schema_id: schemaId,
				name: t.name,
				description: t.description,
				description_certified: (t.term?.cert ?? 0) === 2,
				owner_id: t.term?.owner ? (OWNER_IDS[t.term.owner] ?? null) : null,
				table_type: t.view ? 'view' : 'base table',
				pk: parsed.filter((p) => p.pk).map((p) => p.name),
				is_junction_table: !!t.junction,
			});
			parsed.forEach((p, i) => {
				const columnId = ids.column(bp.name, s.name, t.name, p.name);
				state.columns.push({
					id: columnId,
					table_id: tableId,
					name: p.name,
					description: describeColumn(t, p, t.term?.name ?? humanize(t.name)),
					description_certified: (t.term?.cert ?? 0) === 2,
					data_type: DATA_TYPES[p.type] ?? p.type,
					sample_values: sampleValues[`${t.name}.${p.name}`] ?? [],
					is_nullable: p.nullable,
					is_unique: p.pk || p.uq,
					ordinal_position: i + 1,
				});
				if (p.fk) {
					state.fks.push({
						source: columnId,
						target: ids.column(bp.name, p.fk.schema, p.fk.table, p.fk.column),
					});
				}
			});
		}
	}
}

function seedQueries(state: DbState) {
	const col = (t: string, c: string) =>
		state.columns.find((x) => x.name === c && state.tables.find((tb) => tb.id === x.table_id)?.name === t)
			?.id;
	const table = (n: string) => state.tables.find((t) => t.name === n)!.id;
	const q = (sql: string, tables: string[], cols: [string, string][], count: number) => {
		state.queries.push({
			id: uid('sql', sql),
			sql,
			table_ids: tables.map(table),
			column_ids: cols.map(([t, c]) => col(t, c)).filter(Boolean) as string[],
			query_count: count,
		});
	};
	q(
		'SELECT c.customername, SUM(il.extendedprice) AS revenue\nFROM sales.invoicelines il\nJOIN sales.invoices i ON il.invoiceid = i.invoiceid\nJOIN sales.customers c ON i.customerid = c.customerid\nGROUP BY c.customername\nORDER BY revenue DESC\nLIMIT 20',
		['invoicelines', 'invoices', 'customers'],
		[
			['invoicelines', 'extendedprice'],
			['customers', 'customername'],
		],
		412,
	);
	q(
		'SELECT sg.stockgroupname, SUM(il.quantity) AS units\nFROM sales.invoicelines il\nJOIN warehouse.stockitemstockgroups sisg ON sisg.stockitemid = il.stockitemid\nJOIN warehouse.stockgroups sg ON sg.stockgroupid = sisg.stockgroupid\nGROUP BY 1',
		['invoicelines', 'stockitemstockgroups', 'stockgroups'],
		[['invoicelines', 'quantity']],
		188,
	);
	q(
		'SELECT sp.stateprovincename, COUNT(DISTINCT o.orderid)\nFROM sales.orders o\nJOIN sales.customers c ON o.customerid = c.customerid\nJOIN application.cities ct ON c.deliverycityid = ct.cityid\nJOIN application.stateprovinces sp ON ct.stateprovinceid = sp.stateprovinceid\nGROUP BY 1',
		['orders', 'customers', 'cities', 'stateprovinces'],
		[['stateprovinces', 'stateprovincename']],
		96,
	);
	q(
		'SELECT s.suppliername, SUM(st.outstandingbalance)\nFROM purchasing.suppliertransactions st\nJOIN purchasing.suppliers s ON s.supplierid = st.supplierid\nWHERE NOT st.isfinalized\nGROUP BY 1',
		['suppliertransactions', 'suppliers'],
		[['suppliertransactions', 'outstandingbalance']],
		54,
	);
	q(
		'SELECT si.stockitemname, h.quantityonhand, h.reorderlevel\nFROM warehouse.stockitemholdings h\nJOIN warehouse.stockitems si ON si.stockitemid = h.stockitemid\nWHERE h.quantityonhand < h.reorderlevel',
		['stockitemholdings', 'stockitems'],
		[['stockitemholdings', 'quantityonhand']],
		77,
	);
	q(
		'SELECT c.campaign_name, SUM(a.spend_usd) AS spend, SUM(a.clicks) AS clicks\nFROM core.ad_spend_daily a\nJOIN core.campaigns c ON c.campaign_id = a.campaign_id\nGROUP BY 1',
		['ad_spend_daily', 'campaigns'],
		[['ad_spend_daily', 'spend_usd']],
		33,
	);
}

export function createSeed(): DbState {
	const state: DbState = {
		version: DB_VERSION,
		databases: [],
		schemas: [],
		tables: [],
		columns: [],
		fks: [],
		queries: [],
		terms: [],
		tableTerms: [],
		columnAttributes: [],
		sqlAttributes: [],
		tags: [],
		tagTargets: [],
		rules: [],
		zones: [],
		users: [],
		groups: [],
		sessionUserId: DEMO_USER_ID,
		conversations: [],
		flags: {},
		settings: {
			semantic_compilation_enabled: true,
			pii_detection: true,
			visualization: true,
			distinct_value_probing: true,
			sql_query_timeout: 60,
		},
		compilation: {
			running: false,
			started_at: null,
			history: [
				{ started_at: iso(9 * DAY + 3_000_000), finished_at: iso(9 * DAY), status: 'succeeded' },
				{ started_at: iso(5 * DAY + 2_000_000), finished_at: iso(5 * DAY + 1_100_000), status: 'failed' },
				{ started_at: iso(DAY + 2_600_000), finished_at: iso(DAY), status: 'succeeded' },
			],
		},
		acronyms: [],
		prompts: [],
		apiTokens: [],
		invitations: [],
		analytics: [],
		ssoProviders: [],
		customAnalyses: [],
		pqlAnalyses: [],
	};

	/* People */
	const people: [string, string, string, 'admin' | 'viewer'][] = [
		['demo', 'Demo Admin', 'demo@ontology.studio', 'admin'],
		['priya', 'Priya Raman', 'priya.raman@example.com', 'admin'],
		['marcus', 'Marcus Chen', 'marcus.chen@example.com', 'viewer'],
		['elena', 'Elena Rossi', 'elena.rossi@example.com', 'viewer'],
		['sam', 'Sam Okafor', 'sam.okafor@example.com', 'viewer'],
		['jules', 'Jules Martin', 'jules.martin@example.com', 'viewer'],
	];
	people.forEach(([key, name, email, role], i) =>
		state.users.push({
			id: ids.user(key),
			name,
			email,
			role,
			banned: false,
			createdAt: iso((60 - i * 7) * DAY),
			password: 'demo',
		}),
	);
	const g = (
		key: string,
		name: string,
		description: string,
		color: string,
		role: 'admin' | 'viewer',
		members: string[],
	) =>
		state.groups.push({
			id: ids.group(key),
			name,
			description,
			color,
			role,
			user_ids: members.map(ids.user),
			created: iso(40 * DAY),
		});
	g('ref', 'Reference Data Council', 'Owns geography and shared reference data.', '#14b8a6', 'admin', [
		'priya',
	]);
	g('sales', 'Sales Analytics', 'Owns customer, order and pricing concepts.', '#0ea5e9', 'admin', [
		'marcus',
		'elena',
	]);
	g('finance', 'Finance Data Stewards', 'Owns invoices, receivables and payables.', '#8b5cf6', 'admin', [
		'priya',
		'sam',
	]);
	g('supply', 'Supply Chain Ops', 'Owns stock, suppliers and purchasing.', '#f97316', 'admin', ['jules']);
	g('marketing', 'Marketing Analytics', 'Owns campaign and media concepts.', '#ec4899', 'viewer', ['elena']);

	/* Catalog */
	blueprints.forEach((bp, i) => seedCatalog(state, bp, i));
	seedQueries(state);

	/* Semantics */
	for (const table of state.tables) {
		const sem = compileTable(state, table.id);
		if (!sem) continue;
		state.terms.push(sem.term);
		state.tableTerms.push({ table_id: table.id, term_id: sem.term.id });
		state.columnAttributes.push(...sem.attributes);
	}
	for (const m of metrics) {
		const termId = ids.term(m.term);
		const sqlId = uid('sql', m.expression);
		if (!state.queries.some((q) => q.id === sqlId))
			state.queries.push({ id: sqlId, sql: m.expression, table_ids: [], column_ids: [], query_count: 1 });
		state.sqlAttributes.push({
			id: ids.metric(m.name),
			term_id: termId,
			name: m.name,
			description: m.description,
			description_suggestion: null,
			expression: m.expression,
			source: m.source,
			certified: m.certified,
			owner_id: null,
			sql_id: sqlId,
			created: iso(20 * DAY),
			modified: m.source === 'manual' ? iso(6 * DAY) : null,
			created_by: m.source === 'manual' ? ids.user('priya') : null,
			modified_by: m.source === 'manual' ? ids.user('priya') : null,
		});
	}

	/* Tags */
	const tag = (name: string, by: string | null) => {
		state.tags.push({
			id: ids.tag(name),
			name,
			created: iso(30 * DAY),
			modified: iso(30 * DAY),
			created_by: by,
			modified_by: by,
		});
		return ids.tag(name);
	};
	const pii = tag('PII', null);
	const finance = tag('Finance', DEMO_USER_ID);
	const kpi = tag('KPI', DEMO_USER_ID);
	const core = tag('Core entity', ids.user('priya'));
	const sensitive = tag('Confidential', ids.user('priya'));
	tag('Deprecated', DEMO_USER_ID);
	const tt = (tag_id: string, type: TagTargetType, item_id: string, rule_id: string | null = null) =>
		state.tagTargets.push({
			tag_id,
			type,
			item_id,
			tagged: iso(10 * DAY),
			tagged_by: rule_id ? null : DEMO_USER_ID,
			rule_id,
		});
	for (const c of state.columns) {
		if (/(emailaddress|phonenumber|contact_email|bankaccountnumber|bankaccountname)$/.test(c.name))
			tt(pii, 'column', c.id);
	}
	for (const a of state.columnAttributes) {
		const col = state.columns.find((c) => c.id === a.column_id);
		if (col && /(emailaddress|phonenumber|contact_email|bankaccountnumber)$/.test(col.name))
			tt(pii, 'column_attribute', a.id);
	}
	for (const n of ['Invoice', 'Invoice Line', 'Customer Transaction', 'Supplier Transaction'])
		tt(finance, 'term', ids.term(n));
	for (const n of ['Customer', 'Stock Item', 'Supplier', 'Order', 'Invoice']) tt(core, 'term', ids.term(n));
	for (const n of ['revenue', 'gross_profit', 'accounts_receivable', 'average_order_value', 'total_ad_spend'])
		tt(kpi, 'sql_attribute', ids.metric(n));
	tt(sensitive, 'table', state.tables.find((t) => t.name === 'suppliers')!.id);

	/* Rules */
	const ruleId = uid('rule', 'balances');
	state.rules.push({
		id: ruleId,
		name: 'Balances are finance data',
		search_term: 'balance',
		text_match_option: 'contains',
		filters: { description: false, synonyms: true, objects: ['ColumnAttribute', 'Column'] },
		tag_ids: [finance],
		created: iso(15 * DAY),
		modified: null,
		created_by: DEMO_USER_ID,
		modified_by: null,
	});
	for (const a of state.columnAttributes.filter((x) => x.name.toLowerCase().includes('balance')))
		tt(finance, 'column_attribute', a.id, ruleId);
	for (const c of state.columns.filter((x) => x.name.includes('balance')))
		tt(finance, 'column', c.id, ruleId);

	/* Zones */
	const schemaId = (db: string, s: string) => ids.schema(db, s);
	state.zones.push(
		{
			id: ids.zone('Sales'),
			name: 'Sales',
			description: 'Customers, orders, invoices and receivables.',
			color: '#0ea5e9',
			enabled: true,
			items: [schemaId('wideworldimporters', 'sales')],
			created_by: DEMO_USER_ID,
		},
		{
			id: ids.zone('Supply chain'),
			name: 'Supply chain',
			description: 'Purchasing and warehouse operations.',
			color: '#f97316',
			enabled: true,
			items: [schemaId('wideworldimporters', 'purchasing'), schemaId('wideworldimporters', 'warehouse')],
			created_by: DEMO_USER_ID,
		},
		{
			id: ids.zone('Reference data'),
			name: 'Reference data',
			description: 'Geography, people and lookup tables.',
			color: '#14b8a6',
			enabled: true,
			items: [schemaId('wideworldimporters', 'application')],
			created_by: DEMO_USER_ID,
		},
		{
			id: ids.zone('Marketing'),
			name: 'Marketing',
			description: 'Campaigns, spend and web analytics.',
			color: '#ec4899',
			enabled: false,
			items: [ids.db('marketing_analytics')],
			created_by: DEMO_USER_ID,
		},
	);

	/* Flags (keys mirror upstream feature_flags.json) */
	state.flags = {
		semantic_compilation_enabled: true,
		pii_detection_enabled: true,
		distinct_value_probing_enabled: true,
		query_history_ingest_enabled: true,
		fk_inference_enabled: true,
		bridge_table_detection_enabled: true,
		sql_attribute_suggestions_enabled: true,
		term_families_enabled: true,
		attribute_descriptions_enabled: true,
		visualization_enabled: true,
		custom_analysis_enabled: true,
		kumo_prediction_enabled: false,
		interactive_clarification_enabled: true,
		entity_coverage_check_enabled: true,
		conversation_memory_enabled: false,
	};

	/* Semantic input */
	state.acronyms.push(
		{
			id: uid('acr', 'AOV'),
			name: 'AOV',
			description: 'Average order value',
			created_at: iso(20 * DAY),
			updated_at: iso(20 * DAY),
		},
		{
			id: uid('acr', 'WWI'),
			name: 'WWI',
			description: 'Wide World Importers',
			created_at: iso(20 * DAY),
			updated_at: iso(20 * DAY),
		},
		{
			id: uid('acr', 'AR'),
			name: 'AR',
			description: 'Accounts receivable',
			created_at: iso(18 * DAY),
			updated_at: iso(18 * DAY),
		},
		{
			id: uid('acr', 'SKU'),
			name: 'SKU',
			description: 'Stock keeping unit (a stock item)',
			created_at: iso(18 * DAY),
			updated_at: iso(18 * DAY),
		},
	);
	state.prompts.push({
		id: uid('prompt', '1'),
		content: 'Revenue always means invoiced extended price excluding credit notes, never order value.',
		created_at: iso(14 * DAY),
		updated_at: iso(14 * DAY),
	});

	/* Analyses */
	state.customAnalyses.push(
		{
			id: uid('ca', 'top-customers'),
			name: 'Top customers by revenue',
			description: 'The 20 customers with the highest invoiced revenue.',
			sql: state.queries[0]!.sql,
		},
		{
			id: uid('ca', 'reorder'),
			name: 'Items below reorder level',
			description: 'Stock items to replenish now.',
			sql: state.queries[4]!.sql,
		},
	);
	state.pqlAnalyses.push({
		id: uid('pql', 'churn'),
		name: 'Customer churn next 90 days',
		description: 'Predicts which customers will not invoice in the next 90 days.',
		pql: 'PREDICT COUNT(invoices.*, 0, 90, days) = 0\nFOR EACH customers.customerid',
	});

	/* Tokens, invitations, analytics, conversations */
	state.apiTokens.push({
		id: uid('tok', 'cursor'),
		name: 'Cursor MCP',
		start: 'auto_ontology_9fa1',
		enabled: true,
		created_at: iso(12 * DAY),
		expires_at: iso(-78 * DAY),
		last_used_at: iso(3_600_000),
		user_id: DEMO_USER_ID,
	});
	state.invitations.push({
		id: uid('inv', 'noah'),
		token: uid('invtoken', 'noah'),
		email: 'noah.kim@example.com',
		name: 'Noah Kim',
		role: 'viewer',
		kind: 'invite',
		expires_at: iso(-36 * 3_600_000),
		created_at: iso(12 * 3_600_000),
	});
	const questions = [
		['What was revenue for the USB food flash drive - sushi roll in Pennsylvania in June 2015?', true],
		['Which products drive the most revenue?', true],
		['How many customers are on credit hold?', true],
		['What is our return on ad spend for USB novelties?', false],
		['List suppliers with outstanding balances over $10k', true],
		['Average order value by customer category last year', true],
		['Which stock items are below reorder level?', true],
	] as const;
	questions.forEach(([question, success], i) => {
		const user = state.users[i % state.users.length]!;
		state.analytics.push({
			id: uid('an', question),
			user_id: user.id,
			source: i % 3 === 0 ? 'api' : 'app',
			question,
			answer: success
				? 'Answered with SQL'
				: 'Could not answer: no term covers "ad spend" attribution to revenue',
			sql: success ? state.queries[i % state.queries.length]!.sql : null,
			success,
			duration_ms: 3200 + i * 870,
			created_at: iso(i * 7 * 3_600_000 + 1_800_000),
		});
	});
	const convId = uid('conv', 'welcome');
	state.conversations.push({
		id: convId,
		user_id: DEMO_USER_ID,
		title: 'Revenue by product category',
		created_at: iso(2 * DAY),
		updated_at: iso(2 * DAY),
		messages: [
			{
				id: uid('msg', '1'),
				conversation_id: convId,
				role: 'user',
				content: 'Which stock groups sold the most units?',
				sql_code: null,
				sql_response: null,
				created_at: iso(2 * DAY),
			},
			{
				id: uid('msg', '2'),
				conversation_id: convId,
				role: 'assistant',
				content:
					'**Novelty Items** sold the most units (148,250), followed by **Clothing** (121,904) and **Mugs** (64,330).',
				sql_code: state.queries[1]!.sql,
				sql_response: [
					{ stockgroupname: 'Novelty Items', units: 148250 },
					{ stockgroupname: 'Clothing', units: 121904 },
					{ stockgroupname: 'Mugs', units: 64330 },
					{ stockgroupname: 'T-Shirts', units: 58112 },
					{ stockgroupname: 'Toys', units: 21877 },
				],
				created_at: iso(2 * DAY - 9000),
			},
		],
	});
	return state;
}

/* ------------------------------------------------------------------------ */
/* Store with persistence                                                   */
/* ------------------------------------------------------------------------ */

const KEY = 'ontology-studio-demo-db';
let state: DbState = createSeed();
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
export const persistEnabled = { value: typeof indexedDB !== 'undefined' };

export const db = () => state;

export async function loadDb() {
	if (!persistEnabled.value) return;
	try {
		const saved = await get<DbState>(KEY);
		if (saved && saved.version === DB_VERSION) state = saved;
	} catch {
		// IndexedDB unavailable (private mode): stay in memory.
	}
}

/** Mark the store dirty after a mutation. */
export function commit() {
	listeners.forEach((l) => l());
	if (!persistEnabled.value) return;
	clearTimeout(saveTimer);
	saveTimer = setTimeout(() => {
		set(KEY, state).catch(() => {});
	}, 250);
}

// Flush a pending save when the tab is hidden or reloaded, so quick reloads never lose edits.
if (typeof window !== 'undefined')
	window.addEventListener('pagehide', () => {
		if (!persistEnabled.value || !saveTimer) return;
		clearTimeout(saveTimer);
		set(KEY, state).catch(() => {});
	});

export async function resetDb() {
	state = createSeed();
	if (persistEnabled.value) await del(KEY).catch(() => {});
	commit();
}

export function replaceDb(next: DbState) {
	state = next;
	commit();
}

export const onDbChange = (fn: () => void) => {
	listeners.add(fn);
	return () => listeners.delete(fn);
};
