import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, request, unwrap } from '../client';
import { qk } from '../keys';
import type {
	GlobalSearchFilters,
	Group,
	Owner,
	Rule,
	Tag,
	TagChip,
	TagItem,
	TagTargetType,
	Zone,
} from '../types';

/* Tags */
export type TagWithUsage = Tag & { usage_count?: number };

export function useTags(query = '') {
	return useQuery({
		queryKey: qk.tags.list(query),
		queryFn: async () => {
			const res = await unwrap(
				api.GET('/api/tags', { params: { query: { query: query || undefined, authors: 1 } as never } }),
			);
			return {
				items: res.data as TagWithUsage[],
				total: (res as { total?: number }).total ?? res.data.length,
			};
		},
		staleTime: 60_000,
	});
}

export function useTagTargets(tagId: string | null) {
	return useQuery({
		queryKey: qk.tags.targets(tagId ?? ''),
		queryFn: async () =>
			(
				await unwrap(
					api.GET('/api/tags/{tag_id}/targets', {
						params: { path: { tag_id: tagId! }, query: { limit: 100 } as never },
					}),
				)
			).data as TagItem[],
		enabled: !!tagId,
	});
}

function useInvalidateTagged() {
	const qc = useQueryClient();
	return () =>
		Promise.all([
			qc.invalidateQueries({ queryKey: qk.tags.all }),
			qc.invalidateQueries({ queryKey: qk.terms.all }),
			qc.invalidateQueries({ queryKey: qk.catalog.all }),
			qc.invalidateQueries({ queryKey: qk.graph.all }),
		]);
}

export function useCreateTag() {
	const inv = useInvalidateTagged();
	return useMutation({
		mutationFn: async (name: string) => (await unwrap(api.POST('/api/tags', { body: { name } }))).data as Tag,
		onSuccess: () => inv(),
	});
}
export function useRenameTag() {
	const inv = useInvalidateTagged();
	return useMutation({
		mutationFn: ({ id, name }: { id: string; name: string }) =>
			unwrap(api.PATCH('/api/tags/{tag_id}', { params: { path: { tag_id: id } }, body: { name } })),
		onSuccess: () => inv(),
	});
}
export function useDeleteTag() {
	const inv = useInvalidateTagged();
	return useMutation({
		mutationFn: (id: string) =>
			unwrap(api.DELETE('/api/tags/{tag_id}', { params: { path: { tag_id: id } } })),
		onSuccess: () => inv(),
	});
}

export function useTagObject() {
	const inv = useInvalidateTagged();
	return useMutation({
		mutationFn: async ({
			tagId,
			type,
			id,
			remove,
		}: {
			tagId: string;
			type: TagTargetType;
			id: string;
			remove?: boolean;
		}) => {
			const res = remove
				? await unwrap(
						api.DELETE('/api/tags/{tag_id}/targets/{target_type}/{item_id}', {
							params: { path: { tag_id: tagId, target_type: type, item_id: id } },
						}),
					)
				: await unwrap(
						api.POST('/api/tags/{tag_id}/targets', {
							params: { path: { tag_id: tagId } },
							body: { type, id },
						}),
					);
			return (res as { data: TagChip[] }).data;
		},
		onSuccess: () => inv(),
	});
}

/* Rules */
export type RuleRow = Rule & { tagged_count?: number; created_by_user?: { name: string } | null };

export function useRules(enabled = true) {
	return useQuery({
		queryKey: qk.rules,
		queryFn: async () =>
			(await unwrap(api.GET('/api/rules', { params: { query: { limit: 100 } as never } }))).data as RuleRow[],
		enabled,
	});
}
export function useCreateRule() {
	const qc = useQueryClient();
	const inv = useInvalidateTagged();
	return useMutation({
		mutationFn: (body: {
			name: string;
			search_term: string;
			filters: GlobalSearchFilters;
			tags: { id: string }[];
		}) => unwrap(api.POST('/api/rules', { body: { ...body, text_match_option: 'contains' } as never })),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.rules });
			inv();
		},
	});
}
export function useRenameRule() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, name }: { id: string; name: string }) =>
			unwrap(api.PATCH('/api/rules/{rule_id}', { params: { path: { rule_id: id } }, body: { name } })),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.rules }),
	});
}
export function useDeleteRule() {
	const qc = useQueryClient();
	const inv = useInvalidateTagged();
	return useMutation({
		mutationFn: ({ id, keepTags }: { id: string; keepTags: boolean }) =>
			unwrap(
				api.DELETE('/api/rules/{rule_id}', {
					params: { path: { rule_id: id }, query: { keep_tags: keepTags } },
				}),
			),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.rules });
			inv();
		},
	});
}

/* Zones */
export function useZones() {
	return useQuery({
		queryKey: qk.zones,
		queryFn: async () => ((await unwrap(api.GET('/api/zones', {} as never))) as { data: Zone[] }).data,
		staleTime: 60_000,
	});
}
export function useSaveZone() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			...body
		}: {
			id?: string;
			name: string;
			description?: string;
			color: string;
			items: string[];
			created_by: string;
		}) =>
			id
				? unwrap(api.PATCH('/api/zones/{zone_id}', { params: { path: { zone_id: id } }, body }))
				: unwrap(api.POST('/api/zones', { body })),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.zones });
			qc.invalidateQueries({ queryKey: qk.terms.all });
			qc.invalidateQueries({ queryKey: qk.graph.all });
		},
	});
}
export function useToggleZone() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
			unwrap(
				api.PATCH('/api/zones/{zone_id}/status', {
					params: { path: { zone_id: id } },
					body: { enabled },
				} as never),
			),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.zones }),
	});
}
export function useDeleteZone() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (id: string) =>
			unwrap(api.DELETE('/api/zones/{zone_id}', { params: { path: { zone_id: id } } })),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.zones }),
	});
}

/* Owners & groups */
export function useOwners() {
	return useQuery({
		queryKey: qk.owners,
		queryFn: async () => (await unwrap(api.GET('/api/owners'))).data as Owner[],
		staleTime: 5 * 60_000,
	});
}
export function useGroups(enabled = true) {
	return useQuery({
		queryKey: qk.groups,
		queryFn: async () => (await unwrap(api.GET('/api/groups'))).data as Group[],
		enabled,
	});
}
export function useSaveGroup() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			...body
		}: {
			id?: string;
			name: string;
			description?: string;
			color: string;
			role: 'admin' | 'viewer';
			user_ids: string[];
		}) =>
			id
				? request(`/api/groups/${id}`, { method: 'PATCH', json: body })
				: request('/api/groups', { method: 'POST', json: body }),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.groups });
			qc.invalidateQueries({ queryKey: qk.owners });
		},
	});
}
export function useDeleteGroup() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => request(`/api/groups/${id}`, { method: 'DELETE' }),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.groups });
			qc.invalidateQueries({ queryKey: qk.owners });
		},
	});
}
