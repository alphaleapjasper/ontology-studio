import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { server } from '@/test/server';
import { createSeed, db, replaceDb } from './db';
import { termCertification } from './views';

const base = 'http://localhost';
const get = (p: string) => fetch(base + p).then((r) => r.json());

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());
beforeEach(() => replaceDb(createSeed()));

describe('demo seed', () => {
	it('builds a realistic ontology', () => {
		const s = db();
		expect(s.databases).toHaveLength(2);
		expect(s.tables.length).toBeGreaterThan(30);
		expect(s.terms.length).toBeGreaterThanOrEqual(34);
		expect(s.columnAttributes.length).toBeGreaterThan(200);
		const certs = s.terms.map(termCertification);
		expect(certs).toContain('certified');
		expect(certs).toContain('partial');
		expect(certs).toContain('pending');
	});

	it('every attribute references an existing column and term', () => {
		const s = db();
		const cols = new Set(s.columns.map((c) => c.id));
		const terms = new Set(s.terms.map((t) => t.id));
		for (const a of s.columnAttributes) {
			expect(cols.has(a.column_id)).toBe(true);
			expect(terms.has(a.term_id)).toBe(true);
			for (const r of a.referenced_column_ids) expect(cols.has(r)).toBe(true);
		}
	});
});

describe('mock gateway', () => {
	it('lists and filters terms like upstream', async () => {
		const all = await get('/api/terms?limit=5');
		expect(all.terms).toHaveLength(5);
		expect(all.total).toBe(db().terms.length);
		const pending = await get('/api/terms?filter_certifications=pending&limit=100');
		expect(pending.terms.every((t: { certification: string }) => t.certification === 'pending')).toBe(true);
	});

	it('returns a semantic graph with links', async () => {
		const { data } = await get('/api/exploration/semantic-graph');
		expect(data.nodes.length).toBe(db().terms.length);
		expect(data.links.length).toBeGreaterThan(20);
	});

	it('finds a path between two terms', async () => {
		const invoice = db().terms.find((t) => t.name === 'Invoice Line')!;
		const state = db().terms.find((t) => t.name === 'State Province')!;
		const { data } = await get(`/api/exploration/terms/${invoice.id}/path/${state.id}`);
		expect(data.hops.length).toBeGreaterThan(3);
	});

	it('enforces permissions for viewers', async () => {
		db().sessionUserId = db().users.find((u) => u.role === 'viewer')!.id;
		const res = await fetch(`${base}/api/tags`, {
			method: 'POST',
			body: JSON.stringify({ name: 'x' }),
			headers: { 'content-type': 'application/json' },
		});
		expect(res.status).toBe(403);
	});

	it('round-trips the model through export and import', async () => {
		const dbId = db().databases[0]!.id;
		const yaml = await fetch(`${base}/api/model/export`, {
			method: 'POST',
			body: JSON.stringify({ databases: [dbId] }),
			headers: { 'content-type': 'application/json' },
		}).then((r) => r.text());
		const before = db().terms.length;
		const res = await fetch(`${base}/api/model/import?replace=true`, {
			method: 'POST',
			body: yaml,
			headers: { 'content-type': 'application/x-yaml' },
		});
		expect(res.status).toBe(200);
		expect(db().terms.length).toBe(before);
	});
});
