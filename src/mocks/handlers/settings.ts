import { http } from 'msw';
import { startCompilation } from '../compilation';
import { commit, db } from '../db';
import { randomId } from '../ids';
import { globalSearch } from '../search';
import { userRef } from '../views';
import { body, fail, guard, isResponse, nextFail, ok, page, stamp, wait } from './util';

const TOGGLES = {
	'semantic-compilation': ['semantic_compilation_enabled', 'semanticCompilation'],
	'pii-detection': ['pii_detection', 'pii'],
	visualization: ['visualization', 'visualization'],
	'distinct-value-probing': ['distinct_value_probing', 'featureFlag'],
} as const;

export const settingsHandlers = [
	http.get('/api/health', async () => ok({ status: 'ok', postgres: { status: 'ok' } })),

	http.get('/api/semantic-compilation/status', async () => {
		await wait();
		const g = guard('chat', 'use');
		if (isResponse(g)) return g;
		const h = db().compilation.history;
		const lastSuccess = [...h].reverse().find((x) => x.status === 'succeeded')?.finished_at ?? null;
		const lastFailure = [...h].reverse().find((x) => x.status === 'failed')?.finished_at ?? null;
		return ok({
			calculated: db().terms.length > 0,
			running: db().compilation.running,
			last_success_at: lastSuccess,
			last_failure_at: lastFailure && (!lastSuccess || lastFailure > lastSuccess) ? lastFailure : null,
			// Studio extras (not in the upstream contract; the UI treats them as optional)
			started_at: db().compilation.started_at,
			history: h.slice(-12),
		});
	}),
	http.post('/api/semantic-compilation/reset', async ({ request }) => {
		await wait();
		const g = guard('semanticCompilation', 'manage');
		if (isResponse(g)) return g;
		const name = new URL(request.url).searchParams.get('database_name');
		startCompilation({ reset: true, databaseName: name });
		return ok({ status: 'accepted' }, 202);
	}),

	...Object.entries(TOGGLES).flatMap(([path, [key, resource]]) => [
		http.get(`/api/configurations/${path}`, async () => {
			await wait();
			const g = guard(resource, 'read');
			if (isResponse(g)) return g;
			return ok({ enabled: db().settings[key] });
		}),
		http.put(`/api/configurations/${path}`, async ({ request }) => {
			await wait();
			const g = guard(resource, 'manage');
			if (isResponse(g)) return g;
			const { enabled } = await body<{ enabled: boolean }>(request);
			db().settings[key] = enabled === true;
			if (key === 'semantic_compilation_enabled') {
				db().flags.semantic_compilation_enabled = enabled === true;
				if (enabled) startCompilation();
			}
			commit();
			return ok({ enabled: enabled === true });
		}),
	]),
	http.get('/api/configurations/sql-query-timeout', async () =>
		ok({ seconds: db().settings.sql_query_timeout }),
	),
	http.put('/api/configurations/sql-query-timeout', async ({ request }) => {
		await wait();
		const g = guard('visualization', 'manage');
		if (isResponse(g)) return g;
		const { seconds } = await body<{ seconds: number }>(request);
		if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3600)
			return nextFail(400, 'Use a whole number of seconds between 1 and 3600.');
		db().settings.sql_query_timeout = seconds;
		commit();
		return ok({ seconds });
	}),
	http.get('/api/configurations/feature-flags', async () => {
		await wait();
		const g = guard('featureFlag', 'read');
		if (isResponse(g)) return g;
		return ok({ flags: Object.entries(db().flags).map(([key, enabled]) => ({ key, enabled })) });
	}),
	http.put('/api/configurations/feature-flags', async ({ request }) => {
		await wait();
		const g = guard('featureFlag', 'manage');
		if (isResponse(g)) return g;
		const { key, enabled } = await body<{ key: string; enabled: boolean }>(request);
		if (!(key in db().flags)) return nextFail(400, `Unknown flag ${key}`);
		db().flags[key] = enabled;
		if (key === 'semantic_compilation_enabled') {
			db().settings.semantic_compilation_enabled = enabled;
			if (enabled) startCompilation();
		}
		commit();
		return ok({ key, enabled });
	}),

	/* Acronyms */
	http.get('/api/acronyms', async ({ request }) => {
		await wait();
		const name = new URL(request.url).searchParams.get('name');
		if (name != null)
			return ok({ exists: db().acronyms.some((a) => a.name.toLowerCase() === name.toLowerCase()) });
		return ok([...db().acronyms].sort((a, b) => a.name.localeCompare(b.name)));
	}),
	http.post('/api/acronyms', async ({ request }) => {
		await wait();
		const g = guard('acronym', 'create');
		if (isResponse(g)) return g;
		const b = await body<{ name: string; description?: string }>(request);
		if (!b.name?.trim()) return nextFail(400, 'Enter the acronym.');
		if (db().acronyms.some((a) => a.name.toLowerCase() === b.name.trim().toLowerCase()))
			return nextFail(409, 'That acronym already exists.');
		const a = {
			id: randomId(),
			name: b.name.trim(),
			description: b.description ?? '',
			created_at: stamp(),
			updated_at: stamp(),
		};
		db().acronyms.push(a);
		commit();
		return ok(a, 201);
	}),
	http.patch('/api/acronyms/:id', async ({ params, request }) => {
		await wait();
		const g = guard('acronym', 'update');
		if (isResponse(g)) return g;
		const a = db().acronyms.find((x) => x.id === params.id);
		if (!a) return nextFail(404, 'Not found');
		Object.assign(a, await body(request), { updated_at: stamp() });
		commit();
		return ok(a);
	}),
	http.delete('/api/acronyms/:id', async ({ params }) => {
		await wait();
		const g = guard('acronym', 'delete');
		if (isResponse(g)) return g;
		db().acronyms = db().acronyms.filter((a) => a.id !== params.id);
		commit();
		return ok({ success: true });
	}),

	/* Custom prompts */
	http.get('/api/custom-prompts', async () => ok(db().prompts)),
	http.get('/api/custom-prompts/:id', async ({ params }) => {
		const p = db().prompts.find((x) => x.id === params.id);
		return p ? ok(p) : nextFail(404, 'Not found');
	}),
	http.post('/api/custom-prompts', async ({ request }) => {
		await wait();
		const g = guard('prompt', 'create');
		if (isResponse(g)) return g;
		const { content } = await body<{ content: string }>(request);
		if (!content?.trim()) return nextFail(400, 'Write the instruction.');
		const p = { id: randomId(), content: content.trim(), created_at: stamp(), updated_at: stamp() };
		db().prompts.push(p);
		commit();
		return ok(p, 201);
	}),
	http.patch('/api/custom-prompts/:id', async ({ params, request }) => {
		await wait();
		const g = guard('prompt', 'update');
		if (isResponse(g)) return g;
		const p = db().prompts.find((x) => x.id === params.id);
		if (!p) return nextFail(404, 'Not found');
		const { content } = await body<{ content: string }>(request);
		Object.assign(p, { content, updated_at: stamp() });
		commit();
		return ok(p);
	}),
	http.delete('/api/custom-prompts/:id', async ({ params }) => {
		await wait();
		const g = guard('prompt', 'delete');
		if (isResponse(g)) return g;
		db().prompts = db().prompts.filter((p) => p.id !== params.id);
		commit();
		return ok({ success: true });
	}),

	/* Analytics */
	http.get('/api/analytics', async ({ request }) => {
		await wait();
		const g = guard('analytics', 'read');
		if (isResponse(g)) return g;
		const rows = [...db().analytics]
			.sort((a, b) => b.created_at.localeCompare(a.created_at))
			.map((r) => {
				const u = db().users.find((x) => x.id === r.user_id);
				return {
					id: r.id,
					user_id: r.user_id,
					source: r.source,
					question: r.question,
					question_timestamp: r.created_at,
					response: r.answer,
					response_timestamp: new Date(new Date(r.created_at).getTime() + r.duration_ms).toISOString(),
					sql: r.sql,
					success: r.success,
					user: {
						id: r.user_id,
						name: u?.name ?? 'Deleted user',
						email: u?.email ?? '',
						role: u?.role ?? 'viewer',
					},
				};
			});
		const { slice, total } = page(rows, new URL(request.url));
		return ok({ data: slice, total });
	}),

	/* Analyses */
	...(['custom-analyses', 'pql-analyses'] as const).flatMap((path) => {
		const key = path === 'custom-analyses' ? 'customAnalyses' : 'pqlAnalyses';
		const code = path === 'custom-analyses' ? 'sql' : 'pql';
		const flag = path === 'custom-analyses' ? 'custom_analysis_enabled' : 'kumo_prediction_enabled';
		const off = () => (db().flags[flag] ? null : fail(404, 'Not found'));
		return [
			http.get(`/api/${path}`, async ({ request }) => {
				await wait();
				const g = guard('analysis', 'read');
				if (isResponse(g)) return g;
				const disabled = off();
				if (disabled) return disabled;
				const url = new URL(request.url);
				const q = (url.searchParams.get('query') ?? '').toLowerCase();
				const items = db()[key].filter(
					(a) => a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q),
				);
				const { slice, total } = page(items, url);
				return ok({ data: slice, count: slice.length, total });
			}),
			http.post(`/api/${path}`, async ({ request }) => {
				await wait();
				const g = guard('analysis', 'manage');
				if (isResponse(g)) return g;
				const b = await body<Record<string, string>>(request);
				if (!b.name?.trim()) return fail(422, 'Name is required.');
				if (db()[key].some((a) => a.name.toLowerCase() === b.name!.trim().toLowerCase()))
					return fail(409, 'An analysis with that name already exists.');
				const a = {
					id: randomId(),
					name: b.name.trim(),
					description: b.description ?? '',
					[code]: b[code] ?? '',
				};
				db()[key].push(a);
				commit();
				return ok({ data: a }, 201);
			}),
			http.put(`/api/${path}/:id`, async ({ params, request }) => {
				await wait();
				const g = guard('analysis', 'manage');
				if (isResponse(g)) return g;
				const a = db()[key].find((x) => x.id === params.id);
				if (!a) return fail(404, 'Not found');
				Object.assign(a, await body(request));
				commit();
				return ok({ data: a });
			}),
			http.delete(`/api/${path}/:id`, async ({ params }) => {
				await wait();
				const g = guard('analysis', 'manage');
				if (isResponse(g)) return g;
				db()[key] = db()[key].filter((x) => x.id !== params.id);
				commit();
				return ok({ data: { id: params.id } });
			}),
		];
	}),
	http.post('/api/custom-analyses/validate', async ({ request }) => {
		await wait();
		const { sql } = await body<{ sql: string }>(request);
		if (!/^\s*(select|with)\b/i.test(sql ?? ''))
			return fail(422, 'Only SELECT queries can be saved as analyses.');
		return ok({ data: { valid: true, sql } });
	}),

	/* Answerability check */
	http.post('/api/question-entity-coverage', async ({ request }) => {
		await wait();
		const { question } = await body<{ question: string }>(request);
		const words = (question ?? '').toLowerCase().match(/[a-z]{3,}/g) ?? [];
		const stop = new Set([
			'what',
			'which',
			'was',
			'were',
			'the',
			'for',
			'and',
			'how',
			'many',
			'much',
			'our',
			'with',
			'from',
			'last',
			'year',
			'month',
			'are',
			'did',
			'does',
			'top',
			'most',
			'by',
		]);
		const entities = [...new Set(words.filter((w) => !stop.has(w)))];
		const candidates: { id: string; label: string; term: string; attribute: string | null }[] = [];
		const uncovered: string[] = [];
		for (const e of entities) {
			const hit = globalSearch(e, {
				synonyms: true,
				objects: ['Term', 'ColumnAttribute', 'SqlAttribute'],
			})[0];
			if (hit)
				candidates.push({
					id: hit.id,
					label: e,
					term: hit.type === 'Term' ? hit.name : (hit.breadcrumbs[0]?.name ?? hit.name),
					attribute: hit.type === 'Term' ? null : hit.name,
				});
			else uncovered.push(e);
		}
		const coverage = entities.length ? candidates.length / entities.length : 0;
		return ok({
			data: { coverage: Math.round(coverage * 100) / 100, candidates, uncovered_entities: uncovered },
		});
	}),
	http.get('/api/_studio/whoami', async () => ok(userRef(db().sessionUserId))),
];
