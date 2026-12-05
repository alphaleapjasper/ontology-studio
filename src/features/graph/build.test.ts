import { describe, expect, it } from 'vitest';
import { buildGraph } from './build';

const semantic = {
	nodes: [
		{ id: 'a', name: 'A', certification: 'certified', table_ids: ['t1'], tags: [], zones: [] },
		{ id: 'b', name: 'B', certification: 'pending', table_ids: ['t2'], tags: [], zones: [] },
		{ id: 'c', name: 'C', certification: 'pending', table_ids: [], tags: [], zones: [] },
	],
	links: [
		{ source: 'a', target: 'b' },
		{ source: 'b', target: 'c' },
	],
} as never;
const data = {
	nodes: [
		{ id: 't1', name: 't1', table_type: 'base table' },
		{ id: 't2', name: 't2', table_type: 'base table' },
	],
	links: [{ source: 't1', target: 't2', via_foreign_key: true }],
} as never;
const base = {
	filters: { cert: [], owner: [], tag: [], zone: [] },
	focus: null,
	depth: 1,
	expanded: [],
	hidden: [],
	ops: [],
};

describe('buildGraph', () => {
	it('builds each layer', () => {
		expect(
			buildGraph({ ...base, layer: 'semantic', semantic, data })
				.nodes.map((n) => n.id)
				.sort(),
		).toEqual(['a', 'b', 'c']);
		expect(buildGraph({ ...base, layer: 'data', semantic, data }).edges[0]?.kind).toBe('fk');
		const h = buildGraph({ ...base, layer: 'hybrid', semantic, data });
		expect(h.nodes).toHaveLength(5);
		expect(h.edges.filter((e) => e.kind === 'represents')).toHaveLength(2);
	});
	it('filters by certification and reports hidden neighbours', () => {
		const g = buildGraph({
			...base,
			layer: 'semantic',
			semantic,
			data,
			filters: { ...base.filters, cert: ['pending'] },
		});
		expect(g.nodes.map((n) => n.id).sort()).toEqual(['b', 'c']);
		expect(g.nodes.find((n) => n.id === 'b')?.hiddenNeighbors).toBe(1);
	});
	it('limits to the focus neighbourhood and grows with expansion', () => {
		const g = buildGraph({ ...base, layer: 'semantic', semantic, data, focus: 'a' });
		expect(g.nodes.map((n) => n.id).sort()).toEqual(['a', 'b']);
		const g2 = buildGraph({ ...base, layer: 'semantic', semantic, data, focus: 'a', expanded: ['b'] });
		expect(g2.nodes).toHaveLength(3);
	});
	it('overlays staged operations', () => {
		const ops = [
			{
				opId: '1',
				at: '',
				dbIds: [],
				kind: 'addTerm',
				termId: 'n',
				name: 'New',
				description: '',
				tableIds: ['t1'],
				tableNames: ['t1'],
			},
			{ opId: '2', at: '', dbIds: [], kind: 'deleteTerm', termId: 'c', name: 'C' },
			{
				opId: '3',
				at: '',
				dbIds: [],
				kind: 'unlinkTable',
				termId: 'a',
				termName: 'A',
				tableId: 't1',
				tableName: 't1',
			},
		] as never;
		const g = buildGraph({ ...base, layer: 'hybrid', semantic, data, ops });
		expect(g.nodes.find((n) => n.id === 'n')?.pending).toBe('added');
		expect(g.nodes.find((n) => n.id === 'c')?.pending).toBe('deleted');
		expect(g.edges.find((e) => e.id === 'rep:a:t1')?.pending).toBe('removed');
		expect(g.edges.find((e) => e.id === 'rep:n:t1')?.pending).toBe('added');
	});
});
