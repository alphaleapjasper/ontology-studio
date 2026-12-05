import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import { qk } from '../keys';
import type {
	DataGraphNode,
	ExplorationEdge,
	GraphLink,
	PathHop,
	SemanticGraphNode,
	TagChip,
} from '../types';

/** Studio reads a few optional fields when the backend provides them. */
export type SemanticNode = SemanticGraphNode & {
	certification?: 'pending' | 'partial' | 'certified';
	owner_id?: string | null;
	tags?: TagChip[];
	database_ids?: string[];
	table_ids?: string[];
};
export type DataNode = DataGraphNode & {
	description_certified?: boolean;
	is_junction_table?: boolean;
	term_ids?: string[];
};

export function useSemanticGraph(
	databaseId?: string | null,
	opts: { refetchInterval?: number | false } = {},
) {
	return useQuery({
		queryKey: qk.graph.semantic(databaseId),
		queryFn: async () => {
			const res = await unwrap(
				api.GET('/api/exploration/semantic-graph', {
					params: { query: databaseId ? { database_id: databaseId } : { limit: 500 } } as never,
				}),
			);
			const data = (res as { data?: { nodes?: SemanticNode[]; links?: GraphLink[] } }).data ?? {};
			return { nodes: data.nodes ?? [], links: data.links ?? [] };
		},
		refetchInterval: opts.refetchInterval,
	});
}

export function useDataGraph(databaseId?: string | null, enabled = true) {
	return useQuery({
		queryKey: qk.graph.data(databaseId),
		queryFn: async () => {
			const res = await unwrap(
				api.GET('/api/exploration/graph', {
					params: { query: databaseId ? { database_id: databaseId } : { limit: 500 } } as never,
				}),
			);
			const data = (res as { data?: { nodes?: DataNode[]; links?: ExplorationEdge[] } }).data ?? {};
			return { nodes: data.nodes ?? [], links: data.links ?? [] };
		},
		enabled,
	});
}

type DetailKind = 'tables' | 'terms' | 'columns' | 'column-attributes' | 'sql-attributes' | 'sql';

export async function fetchDetails<T = Record<string, unknown>>(kind: DetailKind, id: string): Promise<T> {
	const path = {
		tables: '/api/exploration/tables/{table_id}/details',
		terms: '/api/exploration/terms/{term_id}/details',
		columns: '/api/exploration/columns/{column_id}/details',
		'column-attributes': '/api/exploration/column-attributes/{attr_id}/details',
		'sql-attributes': '/api/exploration/sql-attributes/{attr_id}/details',
		sql: '/api/exploration/sql/{sql_id}/details',
	}[kind];
	const param = path.match(/\{(\w+)\}/)![1]!;
	const res = await unwrap(api.GET(path as never, { params: { path: { [param]: id } } } as never));
	return (res as { data: T }).data;
}

export function useDetails<T = Record<string, unknown>>(kind: DetailKind, id: string | null | undefined) {
	return useQuery({
		queryKey: qk.graph.details(kind, id ?? ''),
		queryFn: () => fetchDetails<T>(kind, id!),
		enabled: !!id,
	});
}

export function useTermPath(a: string | null, b: string | null) {
	return useQuery({
		queryKey: qk.graph.path(a ?? '', b ?? ''),
		queryFn: async () => {
			const res = await unwrap(
				api.GET('/api/exploration/terms/{term_id}/path/{other_term_id}', {
					params: { path: { term_id: a!, other_term_id: b! } },
				}),
			);
			return ((res as { data?: { hops?: PathHop[] } }).data?.hops ?? []) as PathHop[];
		},
		enabled: !!a && !!b && a !== b,
		retry: false,
	});
}
