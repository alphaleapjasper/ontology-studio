import { useQuery } from '@tanstack/react-query';
import { useColumns, useTables } from '@/api/hooks/catalog';
import { useDetails } from '@/api/hooks/graph';
import { globalSearch } from '@/api/hooks/search';
import { useTermAttributes } from '@/api/hooks/terms';

/** Find a catalog object's parent id when the caller didn't provide one, via global search. */
function useParentId(id: string, name: string | null | undefined, objects: string[], known?: string) {
	return (
		useQuery({
			queryKey: ['parent-of', id],
			queryFn: async () => {
				const hits = await globalSearch(name!, { objects, description: false, synonyms: false });
				return hits.find((h) => h.id === id)?.parent_id ?? null;
			},
			enabled: !known && !!name,
			staleTime: Number.POSITIVE_INFINITY,
		}).data ??
		known ??
		null
	);
}

export function useTableSummary(tableId: string, schemaHint?: string) {
	const columns = useColumns(tableId);
	const schemaId = useParentId(tableId, columns.data?.table_name, ['Table', 'View'], schemaHint);
	const tables = useTables(schemaId);
	const table = tables.data?.find((t) => t.id === tableId) ?? null;
	return { columns, table, schemaId, isLoading: columns.isLoading || (!!schemaId && tables.isLoading) };
}

export function useColumnSummary(columnId: string, tableHint?: string) {
	const details = useDetails<{
		column_attribute?: { id: string; name: string } | null;
		foreign_key_column?: Record<string, string> | null;
		referencing_columns?: Record<string, string>[];
		sql_queries?: { id: string; sql: string }[];
	}>('columns', columnId);
	const tableId = tableHint ?? null;
	const columns = useColumns(tableId);
	const column = columns.data?.columns?.find((c) => c.id === columnId) ?? null;
	return { details, column, table: columns.data, tableId, isLoading: details.isLoading || columns.isLoading };
}

export function useAttribute(attrId: string, termHint?: string) {
	const details = useDetails<{
		term?: { id: string; name: string } | null;
		columns?: {
			id: string;
			name: string;
			table_id: string;
			table_name: string;
			relationship_types?: string[];
		}[];
	}>('column-attributes', attrId);
	const termId = termHint ?? details.data?.term?.id ?? null;
	const attrs = useTermAttributes(termId);
	return {
		details,
		termId,
		attribute: attrs.data?.find((a) => a.id === attrId) ?? null,
		isLoading: details.isLoading || attrs.isLoading,
	};
}
