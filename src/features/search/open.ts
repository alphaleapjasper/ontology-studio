import { useNavigate } from '@tanstack/react-router';
import type { GlobalSearchItem } from '@/api/types';
import { inspectorKindFor } from '@/lib/entities';
import { useUi } from '@/lib/ui-store';

/** Catalog URL state for a database or schema search hit. */
export function catalogSearchFor(item: Pick<GlobalSearchItem, 'id' | 'type' | 'breadcrumbs'>) {
	const crumb = (type: string) => item.breadcrumbs?.find((b) => b.type === type)?.id ?? undefined;
	if (item.type === 'Database') return { db: item.id };
	if (item.type === 'Schema') return { db: crumb('Database'), schema: item.id };
	return { db: crumb('Database'), schema: crumb('Schema'), table: crumb('Table') ?? crumb('View') };
}

/** One place that decides where a search result opens: term page, inspector, or the catalog. */
export function useOpenSearchItem() {
	const navigate = useNavigate();
	const inspect = useUi((s) => s.inspect);
	return (h: GlobalSearchItem, opts: { termPage?: boolean } = {}) => {
		const kind = inspectorKindFor(h.type);
		if (h.type === 'Term' && opts.termPage)
			return navigate({ to: '/glossary/$termId', params: { termId: h.id } });
		if (kind)
			return inspect({
				kind,
				id: h.id,
				hint: {
					schemaId: kind === 'table' || kind === 'view' ? (h.parent_id ?? undefined) : undefined,
					tableId: kind === 'column' ? (h.parent_id ?? undefined) : undefined,
					termId:
						kind === 'column-attribute' || kind === 'sql-attribute' ? (h.parent_id ?? undefined) : undefined,
				},
			});
		return navigate({ to: '/catalog', search: catalogSearchFor(h) });
	};
}
