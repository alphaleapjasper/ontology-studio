import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import { qk } from '../keys';
import type { GlobalSearchFilters, GlobalSearchItem } from '../types';

export async function globalSearch(term: string, filters: Partial<GlobalSearchFilters> = {}) {
	return (
		await unwrap(
			api.POST('/api/search/global-search', {
				body: { search_term: term, text_match_option: 'contains', filters } as never,
			}),
		)
	).data as GlobalSearchItem[];
}

export function useGlobalSearch(term: string, filters: Partial<GlobalSearchFilters> = {}, enabled = true) {
	const t = term.trim();
	return useQuery({
		queryKey: qk.search(t, filters),
		queryFn: () => globalSearch(t, filters),
		enabled: enabled && t.length >= 2,
		placeholderData: keepPreviousData,
		staleTime: 15_000,
	});
}

export function useSearchCounts(term: string, filters: Partial<GlobalSearchFilters> = {}, enabled = true) {
	const t = term.trim();
	return useQuery({
		queryKey: qk.searchCount(t, filters),
		queryFn: async () =>
			(
				await unwrap(
					api.POST('/api/search/global-search/count', {
						body: { search_term: t, text_match_option: 'contains', filters } as never,
					}),
				)
			).data as Record<string, number>,
		enabled: enabled && t.length >= 2,
		placeholderData: keepPreviousData,
	});
}
