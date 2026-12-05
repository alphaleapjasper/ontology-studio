import { http } from 'msw';
import access from '../../../openapi/access.json';
import { commit, type DbGroup, type DbTerm, db } from '../db';
import { randomId, uid } from '../ids';
import {
	relatedTermIds,
	termAttributes,
	termCertification,
	termMetrics,
	toColumnAttribute,
	toSqlAttribute,
	toTermDetail,
	toTermListItem,
	zonesForTerm,
} from '../views';
import { body, canEdit, csv, fail, guard, isResponse, ok, page, stamp, wait } from './util';

const ROLE_PERMS = (role: string) =>
	Object.entries((access as Record<string, Record<string, string[]>>)[role] ?? {}).flatMap(([r, acts]) =>
		acts.map((a) => `${r}:${a}`),
	);

export const toGroup = (g: DbGroup) => ({
	id: g.id,
	name: g.name,
	description: g.description,
	color: g.color,
	role: g.role,
	roles: [{ id: g.role, name: g.role }],
	users: g.user_ids
		.map((id) => db().users.find((u) => u.id === id))
		.filter(Boolean)
		.map((u) => ({ id: u!.id, name: u!.name, email: u!.email, role: u!.role })),
	permissions: ROLE_PERMS(g.role),
	created: g.created,
});

const matches = (t: DbTerm, q: string) => {
	if (!q) return true;
	const s = q.toLowerCase();
	return (
		t.name.toLowerCase().includes(s) ||
		t.description.toLowerCase().includes(s) ||
		t.synonyms.some((x) => x.toLowerCase().includes(s))
	);
};

const TABLE_RE = /\b(?:from|join)\s+([a-z_][\w]*\.[a-z_][\w]*)/gi;
function validateSql(expression: string): string | null {
	const sql = expression.trim();
	if (!/^select\b/i.test(sql) && !/^with\b/i.test(sql))
		return 'The expression must be a complete SELECT statement.';
	if ((sql.match(/\(/g) ?? []).length !== (sql.match(/\)/g) ?? []).length) return 'Unbalanced parentheses.';
	for (const m of sql.matchAll(TABLE_RE)) {
		const [schema, table] = m[1]!.toLowerCase().split('.');
		const ok = db().tables.some(
			(t) => t.name === table && db().schemas.find((s) => s.id === t.schema_id)?.name === schema,
		);
		if (!ok) return `Unknown table ${m[1]}. Check the schema and table name against the catalog.`;
	}
	if (!TABLE_RE.test(sql)) return 'The query does not read from any table.';
	TABLE_RE.lastIndex = 0;
	return null;
}

function suggestDescription(name: string, expression: string): string {
	const agg = /\b(sum|avg|count|min|max)\s*\(/i.exec(expression)?.[1]?.toLowerCase();
	const verb =
		{ sum: 'Total', avg: 'Average', count: 'Number of', min: 'Minimum', max: 'Maximum' }[agg ?? ''] ??
		'Value of';
	const from = /from\s+([\w.]+)/i.exec(expression)?.[1] ?? 'the source table';
	const where = /where\s+([\s\S]+?)(?:group|order|limit|$)/i.exec(expression)?.[1]?.trim();
	const label = name.replaceAll('_', ' ');
	return `${verb} ${label} computed from ${from}${where ? `, counting only rows where ${where.replace(/\s+/g, ' ')}` : ''}.`;
}

export const semanticHandlers = [
	/* Terms */
	http.get('/api/terms', async ({ request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const url = new URL(request.url);
		const q = url.searchParams.get('query') ?? '';
		const certs = csv(url, 'filter_certifications');
		const owners = csv(url, 'filter_owner_ids');
		const tags = csv(url, 'filter_tag_ids');
		const zones = csv(url, 'filter_zone_ids');
		const sortBy = url.searchParams.get('sort_by') ?? 'name';
		const desc = url.searchParams.get('descending') === 'true';
		let items = db().terms.filter((t) => matches(t, q));
		if (certs.length) items = items.filter((t) => certs.includes(termCertification(t)));
		if (owners.length) items = items.filter((t) => t.owner_id && owners.includes(t.owner_id));
		if (tags.length)
			items = items.filter((t) =>
				db().tagTargets.some((x) => x.type === 'term' && x.item_id === t.id && tags.includes(x.tag_id)),
			);
		if (zones.length) items = items.filter((t) => zonesForTerm(t.id).some((z) => zones.includes(z.id)));
		const certRank = { pending: 0, partial: 1, certified: 2 };
		const key = (t: DbTerm): string | number => {
			switch (sortBy) {
				case 'certification':
					return certRank[termCertification(t)];
				case 'column_attributes':
				case 'attributes':
					return termAttributes(t.id).length;
				case 'sql_attributes':
					return termMetrics(t.id).length;
				case 'related_terms':
					return relatedTermIds(t.id).length;
				default:
					return t.name.toLowerCase();
			}
		};
		items = [...items].sort((a, b) => {
			const ka = key(a);
			const kb = key(b);
			const c = typeof ka === 'number' ? ka - (kb as number) : String(ka).localeCompare(String(kb));
			return (desc ? -c : c) || a.name.localeCompare(b.name);
		});
		const { slice, total } = page(items, url);
		return ok({
			terms: slice.map(toTermListItem),
			total,
			column_attribute_counts: slice.map((t) => ({ term_id: t.id, count: termAttributes(t.id).length })),
			sql_attribute_counts: slice.map((t) => ({ term_id: t.id, count: termMetrics(t.id).length })),
			related_counts: slice.map((t) => ({ term_id: t.id, count: relatedTermIds(t.id).length })),
		});
	}),
	http.get('/api/terms/:id', async ({ params }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const t = db().terms.find((x) => x.id === params.id);
		if (!t) return fail(404, 'Term not found');
		return ok({ data: toTermDetail(t) });
	}),
	http.patch('/api/terms/:id', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const t = db().terms.find((x) => x.id === params.id);
		if (!t) return fail(404, 'Term not found');
		if (!canEdit(g, t.owner_id)) return fail(403, 'You do not have permission to edit this term.');
		const p = await body<Partial<DbTerm>>(request);
		if (p.name !== undefined) {
			const name = p.name.trim();
			if (!name)
				return fail(422, [{ loc: ['body', 'name'], msg: 'Name cannot be empty', type: 'value_error' }]);
			if (db().terms.some((x) => x.id !== t.id && x.name.toLowerCase() === name.toLowerCase()))
				return fail(409, `A term named "${name}" already exists.`);
			t.name = name;
		}
		if (p.description !== undefined) t.description = p.description;
		if (p.name_certified !== undefined) t.name_certified = p.name_certified;
		if (p.description_certified !== undefined) t.description_certified = p.description_certified;
		if (p.owner_id !== undefined) t.owner_id = p.owner_id;
		t.modified = stamp();
		t.modified_by = g.id;
		commit();
		return ok({
			data: {
				id: t.id,
				name: t.name,
				description: t.description,
				name_certified: t.name_certified,
				description_certified: t.description_certified,
				owner_id: t.owner_id,
				certification: termCertification(t),
			},
		});
	}),
	http.get('/api/terms/:id/column-attributes', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const items = termAttributes(String(params.id)).map(toColumnAttribute);
		const { slice, total } = page(items, new URL(request.url));
		return ok({ data: slice, count: slice.length, total });
	}),
	http.patch('/api/terms/:id/column-attributes/:attrId', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'edit');
		if (isResponse(g)) return g;
		const a = db().columnAttributes.find((x) => x.id === params.attrId && x.term_id === params.id);
		if (!a) return fail(404, 'Attribute not found');
		const p = await body<{
			name?: string;
			description?: string;
			sample_values?: string[];
			certified?: boolean;
		}>(request);
		if (p.name !== undefined) a.name = p.name;
		if (p.description !== undefined) a.description = p.description;
		if (p.sample_values !== undefined) a.sample_values = p.sample_values;
		if (p.certified !== undefined) a.certified = p.certified;
		a.modified = stamp();
		a.modified_by = g.id;
		commit();
		const term = db().terms.find((t) => t.id === a.term_id)!;
		return ok({
			data: {
				id: a.id,
				name: a.name,
				description: a.description,
				sample_values: a.sample_values,
				certified: a.certified,
			},
			term_certification: termCertification(term),
		});
	}),
	http.get('/api/terms/:id/sql-attributes', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const items = termMetrics(String(params.id)).map(toSqlAttribute);
		const { slice, total } = page(items, new URL(request.url));
		return ok({ data: slice, count: slice.length, total });
	}),

	/* SQL attributes */
	http.post('/api/sql-attributes/validate', async ({ request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const { expression } = await body<{ expression: string }>(request);
		const err = validateSql(expression ?? '');
		if (err) return fail(422, err);
		return ok({ data: { valid: true, expression } });
	}),
	http.post('/api/sql-attributes', async ({ request }) => {
		await wait();
		const g = guard('catalog', 'edit');
		if (isResponse(g)) return g;
		const b = await body<{
			name: string;
			description: string;
			expression: string;
			term_id: string;
			source?: string;
			owner_id?: string;
		}>(request);
		const name = b.name?.trim();
		if (!name) return fail(422, [{ loc: ['body', 'name'], msg: 'Name is required', type: 'missing' }]);
		if (db().sqlAttributes.some((m) => m.name.toLowerCase() === name.toLowerCase()))
			return fail(409, `A SQL attribute named "${name}" already exists.`);
		if (!db().terms.some((t) => t.id === b.term_id)) return fail(422, 'Unknown term.');
		const err = validateSql(b.expression ?? '');
		if (err) return fail(422, err);
		const sqlId = uid('sql', b.expression);
		if (!db().queries.some((q) => q.id === sqlId))
			db().queries.push({ id: sqlId, sql: b.expression, table_ids: [], column_ids: [], query_count: 0 });
		const m = {
			id: randomId(),
			term_id: b.term_id,
			name,
			description: b.description ?? '',
			description_suggestion: null,
			expression: b.expression,
			source: b.source ?? 'manual',
			certified: false,
			owner_id: b.owner_id ?? null,
			sql_id: sqlId,
			created: stamp(),
			modified: null,
			created_by: g.id,
			modified_by: null,
		};
		db().sqlAttributes.push(m);
		commit();
		return ok({ data: toSqlAttribute(m) }, 201);
	}),
	http.get('/api/sql-attributes/:id', async ({ params }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const m = db().sqlAttributes.find((x) => x.id === params.id);
		return m ? ok({ data: toSqlAttribute(m) }) : fail(404, 'SQL attribute not found');
	}),
	http.put('/api/sql-attributes/:id', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'edit');
		if (isResponse(g)) return g;
		const m = db().sqlAttributes.find((x) => x.id === params.id);
		if (!m) return fail(404, 'SQL attribute not found');
		const b = await body<{ name: string; description: string; expression: string; term_id?: string }>(
			request,
		);
		const err = validateSql(b.expression ?? '');
		if (err) return fail(422, err);
		if (
			b.name &&
			db().sqlAttributes.some((x) => x.id !== m.id && x.name.toLowerCase() === b.name.toLowerCase())
		)
			return fail(409, `A SQL attribute named "${b.name}" already exists.`);
		Object.assign(m, {
			name: b.name ?? m.name,
			description: b.description ?? m.description,
			expression: b.expression,
			modified: stamp(),
			modified_by: g.id,
			term_id: b.term_id ?? m.term_id,
		});
		commit();
		return ok({ data: toSqlAttribute(m) });
	}),
	http.patch('/api/sql-attributes/:id', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'edit');
		if (isResponse(g)) return g;
		const m = db().sqlAttributes.find((x) => x.id === params.id);
		if (!m) return fail(404, 'SQL attribute not found');
		const p = await body<{
			name?: string;
			description?: string;
			certified?: boolean;
			owner_id?: string | null;
		}>(request);
		if (
			p.name &&
			db().sqlAttributes.some((x) => x.id !== m.id && x.name.toLowerCase() === p.name!.toLowerCase())
		)
			return fail(409, `A SQL attribute named "${p.name}" already exists.`);
		if (p.name !== undefined) m.name = p.name;
		if (p.description !== undefined) m.description = p.description;
		if (p.certified !== undefined) m.certified = p.certified;
		if (p.owner_id !== undefined) m.owner_id = p.owner_id;
		m.modified = stamp();
		m.modified_by = g.id;
		commit();
		const term = db().terms.find((t) => t.id === m.term_id);
		return ok({ data: toSqlAttribute(m), term_certification: term ? termCertification(term) : null });
	}),
	http.delete('/api/sql-attributes/:id', async ({ params }) => {
		await wait();
		const g = guard('catalog', 'edit');
		if (isResponse(g)) return g;
		db().sqlAttributes = db().sqlAttributes.filter((m) => m.id !== params.id);
		db().tagTargets = db().tagTargets.filter((x) => !(x.type === 'sql_attribute' && x.item_id === params.id));
		commit();
		return ok({ data: { id: params.id } });
	}),
	http.get('/api/sql-attributes/:id/description-suggestion', async ({ params }) => {
		await wait();
		await new Promise((r) => setTimeout(r, 900));
		const m = db().sqlAttributes.find((x) => x.id === params.id);
		if (!m) return fail(404, 'SQL attribute not found');
		m.description_suggestion = suggestDescription(m.name, m.expression);
		commit();
		return ok({ data: m.description_suggestion });
	}),

	/* Owners & groups */
	http.get('/api/owners', async () => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const data = [
			...db().users.map((u) => ({
				id: u.id,
				name: u.name,
				kind: 'user',
				color: null,
				permissions: ROLE_PERMS(u.role),
				member_ids: [],
			})),
			...db().groups.map((gr) => ({
				id: gr.id,
				name: gr.name,
				kind: 'group',
				color: gr.color,
				permissions: ROLE_PERMS(gr.role),
				member_ids: gr.user_ids,
			})),
		];
		return ok({ data, count: data.length });
	}),
	http.get('/api/groups', async () => {
		await wait();
		const g = guard('group', 'read');
		if (isResponse(g)) return g;
		const data = db().groups.map(toGroup);
		return ok({ data, count: data.length });
	}),
	http.get('/api/groups/:id', async ({ params }) => {
		await wait();
		const gr = db().groups.find((x) => x.id === params.id);
		return gr ? ok({ data: toGroup(gr) }) : fail(404, 'Group not found');
	}),
	http.post('/api/groups', async ({ request }) => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		const b = await body<{
			name: string;
			description?: string;
			color: string;
			role: 'admin' | 'viewer';
			user_ids?: string[];
		}>(request);
		if (!b.name?.trim()) return fail(422, 'Name is required.');
		if (db().groups.some((x) => x.name.toLowerCase() === b.name.trim().toLowerCase()))
			return fail(409, 'A group with that name already exists.');
		const gr: DbGroup = {
			id: randomId(),
			name: b.name.trim(),
			description: b.description ?? '',
			color: b.color,
			role: b.role,
			user_ids: b.user_ids ?? [],
			created: stamp(),
		};
		db().groups.push(gr);
		commit();
		return ok({ data: toGroup(gr) }, 201);
	}),
	http.patch('/api/groups/:id', async ({ params, request }) => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		const gr = db().groups.find((x) => x.id === params.id);
		if (!gr) return fail(404, 'Group not found');
		const b = await body<Partial<DbGroup> & { user_ids?: string[] }>(request);
		Object.assign(
			gr,
			Object.fromEntries(
				Object.entries(b).filter(
					([k, v]) => v !== undefined && ['name', 'description', 'color', 'role', 'user_ids'].includes(k),
				),
			),
		);
		commit();
		return ok({ data: toGroup(gr) });
	}),
	http.delete('/api/groups/:id', async ({ params }) => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		db().groups = db().groups.filter((x) => x.id !== params.id);
		for (const t of db().terms) if (t.owner_id === params.id) t.owner_id = null;
		commit();
		return ok({ data: { id: params.id } });
	}),
];
