import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import { qk } from '../keys';
import type { DatabaseSummary, SchemaSummary, TableColumns, TableSummary } from '../types';

export function useDatabases() {
	return useQuery({
		queryKey: qk.catalog.databases,
		queryFn: async () => (await unwrap(api.GET('/api/datasources/dbs'))).data as DatabaseSummary[],
		staleTime: 60_000,
	});
}

export const fetchSchemas = async (dbId: string) =>
	((await unwrap(api.GET('/api/schemas/{db_id}', { params: { path: { db_id: dbId } } })))?.schemas ??
		[]) as (SchemaSummary & {
		description_certified?: boolean;
	})[];

export function useSchemas(dbId: string | null | undefined) {
	return useQuery({
		queryKey: qk.catalog.schemas(dbId ?? ''),
		queryFn: () => fetchSchemas(dbId!),
		enabled: !!dbId,
		staleTime: 60_000,
	});
}

export const fetchTables = async (schemaId: string) =>
	(await unwrap(api.GET('/api/tables/{schema_id}', { params: { path: { schema_id: schemaId } } })))
		.data as TableSummary[];

export function useTables(schemaId: string | null | undefined) {
	return useQuery({
		queryKey: qk.catalog.tables(schemaId ?? ''),
		queryFn: () => fetchTables(schemaId!),
		enabled: !!schemaId,
		staleTime: 60_000,
	});
}

export function useColumns(tableId: string | null | undefined) {
	return useQuery({
		queryKey: qk.catalog.columns(tableId ?? ''),
		queryFn: async () =>
			(await unwrap(api.GET('/api/columns/{table_id}', { params: { path: { table_id: tableId! } } })))
				.data as TableColumns,
		enabled: !!tableId,
	});
}

export function usePatchNode() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			patch,
		}: {
			id: string;
			patch: {
				description?: string;
				sample_values?: string[];
				description_certified?: boolean;
				owner_id?: string | null;
			};
		}) => unwrap(api.PATCH('/api/nodes/{node_id}', { params: { path: { node_id: id } }, body: patch })),
		onSettled: () => {
			qc.invalidateQueries({ queryKey: qk.catalog.all });
			qc.invalidateQueries({ queryKey: qk.graph.all });
		},
	});
}
