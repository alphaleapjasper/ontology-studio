import { http } from 'msw';
import { commit, type DbRule, db, type TagTargetType } from '../db';
import { randomId } from '../ids';
import { applyRule, globalSearch, type SearchFilters } from '../search';
import { columnById, databaseOfTable, schemaOf, tableById, tagsFor, userRef } from '../views';
import { body, canEdit, fail, guard, isResponse, nextFail, ok, page, stamp, wait } from './util';

const PROTECTED = 'PII';

function tagItemFor(type: TagTargetType, id: string) {
	const s = db();
	switch (type) {
		case 'term': {
			const t = s.terms.find((x) => x.id === id);
			return t ? { name: t.name, path: 'Glossary', term_id: t.id } : null;
		}
		case 'table': {
			const t = tableById(id);
			if (!t) return null;
			const sc = schemaOf(t);
			return {
				name: t.name,
				path: `${databaseOfTable(t).name} / ${sc.name}`,
				database_id: sc.database_id,
				schema_id: sc.id,
				table_id: t.id,
			};
		}
		case 'column': {
			const c = columnById(id);
			const t = c && tableById(c.table_id);
			if (!c || !t) return null;
			const sc = schemaOf(t);
			return {
				name: c.name,
				path: `${databaseOfTable(t).name} / ${sc.name} / ${t.name}`,
				database_id: sc.database_id,
				schema_id: sc.id,
				table_id: t.id,
			};
		}
		case 'column_attribute': {
			const a = s.columnAttributes.find((x) => x.id === id);
			const term = a && s.terms.find((t) => t.id === a.term_id);
			return a ? { name: a.name, path: term?.name ?? '', term_id: a.term_id } : null;
		}
		case 'sql_attribute': {
			const m = s.sqlAttributes.find((x) => x.id === id);
			const term = m && s.terms.find((t) => t.id === m.term_id);
			return m ? { name: m.name, path: term?.name ?? '', term_id: m.term_id } : null;
		}
	}
}

const toRule = (r: DbRule) => ({
	id: r.id,
	name: r.name,
	search_term: r.search_term,
	text_match_option: r.text_match_option,
	filters: r.filters,
	tags: r.tag_ids.map((id, position) => ({
		id,
		name: db().tags.find((t) => t.id === id)?.name ?? '',
		position,
	})),
	tagged_count: db().tagTargets.filter((x) => x.rule_id === r.id).length,
	created: r.created,
	modified: r.modified,
	created_by: r.created_by,
	modified_by: r.modified_by,
	created_by_user: userRef(r.created_by),
});

function ownerOf(type: TagTargetType, id: string): string | null {
	if (type === 'term') return db().terms.find((t) => t.id === id)?.owner_id ?? null;
	if (type === 'table') return tableById(id)?.owner_id ?? null;
	return null;
}

export const governanceHandlers = [
	/* Tags */
	http.get('/api/tags', async ({ request }) => {
		await wait();
		const g = guard('tag', 'read');
		if (isResponse(g)) return g;
		const url = new URL(request.url);
		const q = (url.searchParams.get('query') ?? '').toLowerCase();
		const authors = url.searchParams.get('authors') === '1' && g.role === 'admin';
		const items = db()
			.tags.filter((t) => t.name.toLowerCase().includes(q))
			.sort((a, b) => (a.name === PROTECTED ? -1 : b.name === PROTECTED ? 1 : a.name.localeCompare(b.name)))
			.map((t) => ({
				...t,
				usage_count: db().tagTargets.filter((x) => x.tag_id === t.id).length,
				...(authors
					? { created_by_user: userRef(t.created_by), modified_by_user: userRef(t.modified_by) }
					: {}),
			}));
		const { slice, total } = page(items, url);
		return ok({ data: slice, count: slice.length, total });
	}),
	http.post('/api/tags', async ({ request }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const { name } = await body<{ name: string }>(request);
		const n = name?.trim() ?? '';
		if (!n) return fail(400, 'Tag name cannot be empty.');
		if (n.length > 25) return fail(400, 'Tag names can be at most 25 characters.');
		if (db().tags.some((t) => t.name.toLowerCase() === n.toLowerCase()))
			return fail(409, `A tag named "${n}" already exists.`);
		const t = {
			id: randomId(),
			name: n,
			created: stamp(),
			modified: stamp(),
			created_by: g.id,
			modified_by: g.id,
		};
		db().tags.push(t);
		commit();
		return ok({ data: t }, 201);
	}),
	http.get('/api/tags/:id', async ({ params }) => {
		await wait();
		const t = db().tags.find((x) => x.id === params.id);
		return t
			? ok({
					data: { ...t, created_by_user: userRef(t.created_by), modified_by_user: userRef(t.modified_by) },
				})
			: fail(404, 'Tag not found');
	}),
	http.patch('/api/tags/:id', async ({ params, request }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const t = db().tags.find((x) => x.id === params.id);
		if (!t) return fail(404, 'Tag not found');
		if (t.name === PROTECTED) return fail(403, 'The PII tag is managed by the system and cannot be renamed.');
		const { name } = await body<{ name: string }>(request);
		const n = name?.trim() ?? '';
		if (!n || n.length > 25) return fail(400, 'Tag names must be 1–25 characters.');
		if (db().tags.some((x) => x.id !== t.id && x.name.toLowerCase() === n.toLowerCase()))
			return fail(409, `A tag named "${n}" already exists.`);
		Object.assign(t, { name: n, modified: stamp(), modified_by: g.id });
		commit();
		return ok({ data: t });
	}),
	http.delete('/api/tags/:id', async ({ params }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const t = db().tags.find((x) => x.id === params.id);
		if (t?.name === PROTECTED)
			return fail(403, 'The PII tag is managed by the system and cannot be deleted.');
		db().tags = db().tags.filter((x) => x.id !== params.id);
		db().tagTargets = db().tagTargets.filter((x) => x.tag_id !== params.id);
		for (const r of db().rules) r.tag_ids = r.tag_ids.filter((x) => x !== params.id);
		commit();
		return ok({ data: { id: params.id } });
	}),
	http.get('/api/tags/:id/targets', async ({ params, request }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const items = db()
			.tagTargets.filter((x) => x.tag_id === params.id)
			.map((x) => {
				const info = tagItemFor(x.type, x.item_id);
				if (!info) return null;
				const rule = x.rule_id ? db().rules.find((r) => r.id === x.rule_id) : null;
				return {
					id: x.item_id,
					type: x.type,
					tagged: x.tagged,
					tagged_by: x.tagged_by ? (userRef(x.tagged_by)?.name ?? x.tagged_by) : null,
					rule: rule ? { id: rule.id, name: rule.name } : null,
					...info,
				};
			})
			.filter(Boolean);
		const { slice, total } = page(items, new URL(request.url));
		return ok({ data: slice, count: slice.length, total });
	}),
	http.post('/api/tags/:id/targets', async ({ params, request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const { type, id } = await body<{ type: TagTargetType; id: string }>(request);
		if (!canEdit(g, ownerOf(type, id))) return fail(403, 'You do not have permission to tag this object.');
		if (!db().tags.some((t) => t.id === params.id)) return fail(404, 'Tag not found');
		if (!db().tagTargets.some((x) => x.tag_id === params.id && x.type === type && x.item_id === id))
			db().tagTargets.push({
				tag_id: String(params.id),
				type,
				item_id: id,
				tagged: stamp(),
				tagged_by: g.id,
				rule_id: null,
			});
		commit();
		const data = tagsFor(type, id);
		return ok({ data, count: data.length });
	}),
	http.delete('/api/tags/:tagId/targets/:type/:itemId', async ({ params }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const type = params.type as TagTargetType;
		if (!canEdit(g, ownerOf(type, String(params.itemId))))
			return fail(403, 'You do not have permission to untag this object.');
		db().tagTargets = db().tagTargets.filter(
			(x) => !(x.tag_id === params.tagId && x.type === type && x.item_id === params.itemId),
		);
		commit();
		const data = tagsFor(type, String(params.itemId));
		return ok({ data, count: data.length });
	}),

	/* Rules */
	http.get('/api/rules', async ({ request }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const url = new URL(request.url);
		const q = (url.searchParams.get('query') ?? '').toLowerCase();
		const items = db()
			.rules.filter((r) => r.name.toLowerCase().includes(q) || r.search_term.toLowerCase().includes(q))
			.map(toRule);
		const { slice, total } = page(items, url);
		return ok({ data: slice, count: slice.length, total });
	}),
	http.post('/api/rules', async ({ request }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const b = await body<{
			name: string;
			search_term: string;
			filters: SearchFilters;
			tags: { id: string }[];
		}>(request);
		if (!b.name?.trim()) return fail(422, 'Name the rule.');
		if ((b.search_term ?? '').trim().length < 2)
			return fail(422, 'The search term must be at least 2 characters.');
		if (db().rules.some((r) => r.name.toLowerCase() === b.name.trim().toLowerCase()))
			return fail(409, `A rule named "${b.name}" already exists.`);
		if (!b.tags?.length) return fail(422, 'Pick at least one tag to apply.');
		if (b.filters?.tags?.includes('(blanks)')) return fail(422, 'Rules cannot filter on untagged objects.');
		const r: DbRule = {
			id: randomId(),
			name: b.name.trim(),
			search_term: b.search_term.trim(),
			text_match_option: 'contains',
			filters: b.filters ?? {},
			tag_ids: b.tags.map((t) => t.id),
			created: stamp(),
			modified: null,
			created_by: g.id,
			modified_by: null,
		};
		db().rules.push(r);
		applyRule(r);
		commit();
		return ok({ data: { id: r.id } }, 201);
	}),
	http.patch('/api/rules/:id', async ({ params, request }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const r = db().rules.find((x) => x.id === params.id);
		if (!r) return fail(404, 'Rule not found');
		const { name } = await body<{ name: string }>(request);
		if (!name?.trim()) return fail(422, 'Name the rule.');
		Object.assign(r, { name: name.trim(), modified: stamp(), modified_by: g.id });
		commit();
		return ok({ data: toRule(r) });
	}),
	http.delete('/api/rules/:id', async ({ params, request }) => {
		await wait();
		const g = guard('tag', 'manage');
		if (isResponse(g)) return g;
		const keep = new URL(request.url).searchParams.get('keep_tags') === 'true';
		db().rules = db().rules.filter((r) => r.id !== params.id);
		if (keep)
			for (const x of db().tagTargets)
				if (x.rule_id === params.id) x.rule_id = null;
				else db().tagTargets = db().tagTargets.filter((x) => x.rule_id !== params.id);
		commit();
		return ok({ data: { id: params.id } });
	}),

	/* Search */
	http.post('/api/search/global-search', async ({ request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const b = await body<{ search_term: string; filters?: SearchFilters }>(request);
		if ((b.search_term ?? '').trim().length < 2) return fail(422, 'Search for at least 2 characters.');
		const all = globalSearch(b.search_term, b.filters);
		return ok({ data: all.slice(0, 200), count: Math.min(all.length, 200) });
	}),
	http.post('/api/search/global-search/count', async ({ request }) => {
		await wait();
		const g = guard('catalog', 'read');
		if (isResponse(g)) return g;
		const b = await body<{ search_term: string; filters?: SearchFilters }>(request);
		if ((b.search_term ?? '').trim().length < 2) return fail(422, 'Search for at least 2 characters.');
		const counts: Record<string, number> = {};
		for (const i of globalSearch(b.search_term, { ...b.filters, objects: null }))
			counts[i.type] = (counts[i.type] ?? 0) + 1;
		return ok({ data: counts });
	}),

	/* Zones */
	http.get('/api/zones', async () => {
		await wait();
		const g = guard('zone', 'read');
		if (isResponse(g)) return g;
		const data = db().zones.map(toZone);
		return ok({ data, count: data.length });
	}),
	http.get('/api/zones/:id', async ({ params }) => {
		await wait();
		const z = db().zones.find((x) => x.id === params.id);
		return z ? ok({ data: toZone(z) }) : fail(404, 'Zone not found');
	}),
	http.post('/api/zones', async ({ request }) => {
		await wait();
		const g = guard('zone', 'manage');
		if (isResponse(g)) return g;
		const b = await body<{ name: string; description?: string; color: string; items: string[] }>(request);
		if (!b.name?.trim()) return nextFail(400, 'Name the zone.');
		if (db().zones.some((z) => z.name.toLowerCase() === b.name.trim().toLowerCase()))
			return fail(409, 'A zone with that name already exists.');
		const z = {
			id: randomId(),
			name: b.name.trim(),
			description: b.description ?? '',
			color: b.color,
			enabled: true,
			items: b.items ?? [],
			created_by: g.id,
		};
		db().zones.push(z);
		commit();
		return ok({ data: toZone(z) }, 201);
	}),
	http.patch('/api/zones/:id/status', async ({ params, request }) => {
		await wait();
		const g = guard('zone', 'manage');
		if (isResponse(g)) return g;
		const z = db().zones.find((x) => x.id === params.id);
		if (!z) return fail(404, 'Zone not found');
		const { enabled } = await body<{ enabled: boolean }>(request);
		z.enabled = enabled;
		commit();
		return ok({ data: toZone(z) });
	}),
	http.patch('/api/zones/:id', async ({ params, request }) => {
		await wait();
		const g = guard('zone', 'manage');
		if (isResponse(g)) return g;
		const z = db().zones.find((x) => x.id === params.id);
		if (!z) return fail(404, 'Zone not found');
		const b = await body<{ name?: string; description?: string; color?: string; items?: string[] }>(request);
		Object.assign(z, Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined)));
		commit();
		return ok({ data: toZone(z) });
	}),
	http.delete('/api/zones/:id', async ({ params }) => {
		await wait();
		const g = guard('zone', 'manage');
		if (isResponse(g)) return g;
		db().zones = db().zones.filter((z) => z.id !== params.id);
		commit();
		return ok({ data: { id: params.id } });
	}),
];

function toZone(z: ReturnType<typeof db>['zones'][number]) {
	const s = db();
	return {
		id: z.id,
		name: z.name,
		description: z.description,
		color: z.color,
		enabled: z.enabled,
		label: z.name,
		items: z.items.map((id) => {
			const d = s.databases.find((x) => x.id === id);
			if (d) return { id, name: d.name, label: 'Database' };
			const sc = s.schemas.find((x) => x.id === id);
			if (sc)
				return {
					id,
					name: `${s.databases.find((x) => x.id === sc.database_id)?.name}.${sc.name}`,
					label: 'Schema',
				};
			const t = s.tables.find((x) => x.id === id);
			if (t) return { id, name: `${schemaOf(t).name}.${t.name}`, label: 'Table' };
			return { id, name: id, label: 'Unknown' };
		}),
	};
}
