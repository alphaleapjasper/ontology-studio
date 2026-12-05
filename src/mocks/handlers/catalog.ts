import { http } from 'msw';
import { commit, type DbColumn, db, ids, parseColumn } from '../db';
import { humanize } from '../humanize';
import { columnById, databaseOfSchema, tableById, toColumnSummary, toTableSummary } from '../views';
import { body, canEdit, fail, guard, isResponse, ok, page, stamp, wait } from './util';

const SECRET_KEYS = [
	'credentials_json',
	'password',
	'password_env',
	'private_key',
	'private_key_passphrase',
	'truststore_password',
	'token',
];
const publicConnection = (c: Record<string, unknown>) =>
	Object.fromEntries(Object.entries(c).filter(([k]) => !SECRET_KEYS.includes(k)));

/** Tables a newly connected demo database gets, per selected schema. */
const TEMPLATE = [
	{
		name: 'employees',
		description: 'People employed by the company.',
		columns: [
			'employee_id int pk',
			'full_name text',
			'email text',
			'department_id int fk=SCHEMA.departments.department_id',
			'hire_date date',
			'salary numeric',
		],
	},
	{
		name: 'departments',
		description: 'Organisational departments.',
		columns: ['department_id int pk', 'department_name text', 'cost_center text'],
	},
	{
		name: 'job_history',
		description: 'Past roles held by employees.',
		columns: [
			'employee_id int fk=SCHEMA.employees.employee_id',
			'department_id int fk=SCHEMA.departments.department_id',
			'start_date date',
			'end_date date null',
		],
	},
];

function ingestDatabase(connection: Record<string, unknown>) {
	const name = String(connection.database ?? connection.database_name ?? 'new_database').toLowerCase();
	const schemas = (connection.schemas as string[] | undefined)?.length
		? (connection.schemas as string[])
		: ['public'];
	const dbId = ids.db(name);
	db().databases.push({
		id: dbId,
		name,
		dialect: String(connection.type ?? 'postgres'),
		description: '',
		description_certified: false,
		owner_id: null,
		created: stamp(),
		pulled: stamp(),
		connection,
	});
	for (const s of schemas) {
		const schemaId = ids.schema(name, s);
		db().schemas.push({
			id: schemaId,
			database_id: dbId,
			name: s,
			description: '',
			description_certified: false,
			owner_id: null,
			created: stamp(),
		});
		for (const t of TEMPLATE) {
			const tableId = ids.table(name, s, t.name);
			const parsed = t.columns.map((c) => parseColumn(c.replace('SCHEMA', s)));
			db().tables.push({
				id: tableId,
				schema_id: schemaId,
				name: t.name,
				description: t.description,
				description_certified: false,
				owner_id: null,
				table_type: 'base table',
				pk: parsed.filter((p) => p.pk).map((p) => p.name),
				is_junction_table: false,
			});
			parsed.forEach((p, i) => {
				const id = ids.column(name, s, t.name, p.name);
				db().columns.push({
					id,
					table_id: tableId,
					name: p.name,
					description: `${humanize(p.name)}.`,
					description_certified: false,
					data_type: p.type,
					sample_values: [],
					is_nullable: p.nullable,
					is_unique: p.pk,
					ordinal_position: i + 1,
				});
				if (p.fk)
					db().fks.push({ source: id, target: ids.column(name, p.fk.schema, p.fk.table, p.fk.column) });
			});
		}
	}
}

function deleteDatabase(name: string) {
	const d = db().databases.find((x) => x.name === name);
	if (!d) return;
	const schemaIds = new Set(
		db()
			.schemas.filter((s) => s.database_id === d.id)
			.map((s) => s.id),
	);
	const tableIds = new Set(
		db()
			.tables.filter((t) => schemaIds.has(t.schema_id))
			.map((t) => t.id),
	);
	const columnIds = new Set(
		db()
			.columns.filter((c) => tableIds.has(c.table_id))
			.map((c) => c.id),
	);
	const termIds = new Set(
		db()
			.tableTerms.filter((x) => tableIds.has(x.table_id))
			.map((x) => x.term_id),
	);
	const s = db();
	s.databases = s.databases.filter((x) => x.id !== d.id);
	s.schemas = s.schemas.filter((x) => !schemaIds.has(x.id));
	s.tables = s.tables.filter((x) => !tableIds.has(x.id));
	s.columns = s.columns.filter((x) => !columnIds.has(x.id));
	s.fks = s.fks.filter((f) => !columnIds.has(f.source));
	s.tableTerms = s.tableTerms.filter((x) => !tableIds.has(x.table_id));
	const orphan = new Set([...termIds].filter((t) => !s.tableTerms.some((x) => x.term_id === t)));
	s.terms = s.terms.filter((t) => !orphan.has(t.id));
	s.columnAttributes = s.columnAttributes.filter(
		(a) => !orphan.has(a.term_id) && !columnIds.has(a.column_id),
	);
	s.sqlAttributes = s.sqlAttributes.filter((m) => !orphan.has(m.term_id));
}

export const catalogHandlers = [
	http.get('/api/datasources/dbs', async () => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const data = db().databases.map((d) => ({
			id: d.id,
			name: d.name,
			description: d.description,
			description_certified: d.description_certified,
			num_of_schemas: db().schemas.filter((s) => s.database_id === d.id).length,
			owner_id: d.owner_id,
			dialect: d.dialect,
			created: d.created,
			pulled: d.pulled,
			schemas: [],
		}));
		return ok({ data, count: data.length });
	}),
	http.get('/api/schemas/:dbId', async ({ params }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const schemas = db()
			.schemas.filter((s) => s.database_id === params.dbId)
			.map((s) => ({
				id: s.id,
				schema_name: s.name,
				description: s.description,
				description_certified: s.description_certified,
				tables_count: db().tables.filter((t) => t.schema_id === s.id).length,
				owner_id: s.owner_id,
				created: s.created,
			}));
		return ok({ schemas_count: schemas.length, schemas });
	}),
	http.get('/api/tables/:schemaId', async ({ params }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const data = db()
			.tables.filter((t) => t.schema_id === params.schemaId)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map(toTableSummary);
		return ok({ data, count: data.length });
	}),
	http.get('/api/columns/:tableId', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const t = tableById(String(params.tableId));
		if (!t) return fail(404, 'Table not found');
		const cols = db()
			.columns.filter((c) => c.table_id === t.id)
			.sort((a, b) => a.ordinal_position - b.ordinal_position);
		const { slice, total } = page(cols, new URL(request.url));
		const s = db().schemas.find((x) => x.id === t.schema_id)!;
		return ok({
			data: {
				table_name: t.name,
				table_type: t.table_type,
				schema_name: s.name,
				database_name: databaseOfSchema(s.id).name,
				columns: slice.map(toColumnSummary),
				columns_count: total,
			},
			count: 1,
			total,
		});
	}),
	http.patch('/api/nodes/:id', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const id = String(params.id);
		const patch = await body<{
			description?: string;
			sample_values?: string[];
			description_certified?: boolean;
			owner_id?: string | null;
		}>(request);
		const s = db();
		const node =
			s.databases.find((x) => x.id === id) ??
			s.schemas.find((x) => x.id === id) ??
			s.tables.find((x) => x.id === id) ??
			s.columns.find((x) => x.id === id);
		if (!node) return fail(404, 'Node not found');
		const owner = 'owner_id' in node ? node.owner_id : tableById((node as DbColumn).table_id)?.owner_id;
		if (!canEdit(g, owner)) return fail(403, 'You do not have permission to edit this object.');
		const out: Record<string, unknown> = { id };
		if (patch.description !== undefined)
			(node.description = patch.description), (out.description = patch.description);
		if (patch.description_certified !== undefined)
			(node.description_certified = patch.description_certified),
				(out.description_certified = patch.description_certified);
		if (patch.owner_id !== undefined && 'owner_id' in node)
			(node.owner_id = patch.owner_id), (out.owner_id = patch.owner_id);
		if (patch.sample_values !== undefined) {
			const col = columnById(id);
			if (!col) return fail(422, 'Only columns have sample values.');
			if (/bool|timestamp/.test(col.data_type))
				return fail(422, `Sample values can't be set by hand on ${col.data_type} columns.`);
			col.sample_values = patch.sample_values;
			out.sample_values = patch.sample_values;
		}
		commit();
		return ok(out);
	}),

	/* Connections */
	http.get('/api/connections', async () => {
		await wait();
		const g = guard('connection', 'read');
		if (isResponse(g)) return g;
		const data = db().databases.map((d) => ({
			database_name: d.name,
			connection: publicConnection(d.connection),
			sso_federation: !!d.connection.sso_federation,
		}));
		return ok({ data, count: data.length });
	}),
	http.get('/api/connections/source', async () => ok(false)),
	http.post('/api/connections/test', async ({ request }) => {
		await wait();
		await new Promise((r) => setTimeout(r, 700));
		const g = guard('connection', 'manage');
		if (isResponse(g)) return g;
		const { connection } = await body<{ connection: Record<string, unknown> }>(request);
		if (!connection?.type) return fail(422, 'Choose a connection type.');
		const host = String(connection.host ?? connection.account ?? connection.project_id ?? '');
		if (host.includes('fail') || host.includes('invalid'))
			return ok({ success: false, schemas: [], error: `Could not reach ${host}: connection refused.` });
		return ok({ success: true, schemas: ['public', 'hr', 'finance', 'staging'] });
	}),
	http.post('/api/connections', async ({ request }) => {
		await wait();
		const g = guard('connection', 'manage');
		if (isResponse(g)) return g;
		const { connection } = await body<{ connection: Record<string, unknown> }>(request);
		const name = String(connection.database ?? '').toLowerCase();
		if (!name) return fail(422, 'A database name is required.');
		if (db().databases.some((d) => d.name === name))
			return fail(409, `A connection named "${name}" already exists.`);
		ingestDatabase(connection);
		commit();
		return ok({ data: { database_name: name, connection: publicConnection(connection) } }, 201);
	}),
	http.put('/api/connections/:name', async ({ params, request }) => {
		await wait();
		const g = guard('connection', 'manage');
		if (isResponse(g)) return g;
		const d = db().databases.find((x) => x.name === params.name);
		if (!d) return fail(404, 'Connection not found');
		const { connection } = await body<{ connection: Record<string, unknown> }>(request);
		for (const [k, v] of Object.entries(connection))
			if (!(SECRET_KEYS.includes(k) && !v)) d.connection[k] = v;
		d.pulled = stamp();
		commit();
		return ok({ data: { database_name: d.name, connection: publicConnection(d.connection) } });
	}),
	http.delete('/api/connections/:name', async ({ params }) => {
		await wait();
		const g = guard('connection', 'manage');
		if (isResponse(g)) return g;
		deleteDatabase(String(params.name));
		commit();
		return ok({ data: { database_name: params.name } });
	}),
	http.patch('/api/connections/:name/sso-federation', async ({ params, request }) => {
		await wait();
		const g = guard('connection', 'manage');
		if (isResponse(g)) return g;
		const d = db().databases.find((x) => x.name === params.name);
		if (!d) return fail(404, 'Connection not found');
		const { enabled } = await body<{ enabled: boolean }>(request);
		d.connection.sso_federation = enabled;
		commit();
		return ok({ data: { enabled } });
	}),
];
