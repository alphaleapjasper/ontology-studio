import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import { qk } from '../keys';
import type { Certification, ColumnAttribute, SqlAttribute, TermDetail, TermUpdate } from '../types';

export interface TermListParams {
	query?: string;
	sort_by?: 'name' | 'certification' | 'column_attributes' | 'sql_attributes' | 'related_terms';
	descending?: boolean;
	filter_owner_ids?: string[];
	filter_certifications?: Certification[];
	filter_tag_ids?: string[];
	filter_zone_ids?: string[];
	skip?: number;
	limit?: number;
}

const joinList = (v?: string[]) => (v?.length ? v.join(',') : undefined);

export function fetchTerms(p: TermListParams) {
	return unwrap(
		api.GET('/api/terms', {
			params: {
				query: {
					query: p.query || undefined,
					sort_by: p.sort_by,
					descending: p.descending,
					filter_owner_ids: joinList(p.filter_owner_ids),
					filter_certifications: joinList(p.filter_certifications),
					filter_tag_ids: joinList(p.filter_tag_ids),
					filter_zone_ids: joinList(p.filter_zone_ids),
					skip: p.skip,
					limit: p.limit,
				} as never,
			},
		}),
	);
}

export function useTerms(p: TermListParams) {
	return useQuery({
		queryKey: qk.terms.list(p),
		queryFn: () => fetchTerms(p),
		placeholderData: keepPreviousData,
	});
}

/** Totals by certification state, for KPIs and the review progress bar. */
export function useTermStats() {
	return useQuery({
		queryKey: qk.terms.stats,
		queryFn: async () => {
			const [all, certified, partial, pending] = await Promise.all([
				fetchTerms({ limit: 1 }),
				fetchTerms({ limit: 1, filter_certifications: ['certified'] }),
				fetchTerms({ limit: 1, filter_certifications: ['partial'] }),
				fetchTerms({ limit: 1, filter_certifications: ['pending'] }),
			]);
			return { total: all.total, certified: certified.total, partial: partial.total, pending: pending.total };
		},
	});
}

export const termDetailQuery = (id: string) => ({
	queryKey: qk.terms.detail(id),
	queryFn: async () =>
		(await unwrap(api.GET('/api/terms/{term_id}', { params: { path: { term_id: id } } }))).data as TermDetail,
	enabled: !!id,
});

export function useTerm(id: string | null | undefined) {
	return useQuery({ ...termDetailQuery(id ?? ''), enabled: !!id });
}

export function useTermAttributes(id: string | null | undefined) {
	return useQuery({
		queryKey: qk.terms.attributes(id ?? ''),
		queryFn: async () =>
			(
				await unwrap(
					api.GET('/api/terms/{term_id}/column-attributes', { params: { path: { term_id: id! } } }),
				)
			).data as ColumnAttribute[],
		enabled: !!id,
	});
}

export function useTermMetrics(id: string | null | undefined) {
	return useQuery({
		queryKey: qk.terms.metrics(id ?? ''),
		queryFn: async () =>
			(await unwrap(api.GET('/api/terms/{term_id}/sql-attributes', { params: { path: { term_id: id! } } })))
				.data as SqlAttribute[],
		enabled: !!id,
	});
}

/** Invalidate everything a semantic edit can affect. */
export function useInvalidateSemantics() {
	const qc = useQueryClient();
	return () =>
		Promise.all([
			qc.invalidateQueries({ queryKey: qk.terms.all }),
			qc.invalidateQueries({ queryKey: qk.graph.all }),
			qc.invalidateQueries({ queryKey: ['search'] }),
		]);
}

export function useUpdateTerm() {
	const qc = useQueryClient();
	const invalidate = useInvalidateSemantics();
	return useMutation({
		mutationFn: async ({ id, patch }: { id: string; patch: TermUpdate }) =>
			unwrap(api.PATCH('/api/terms/{term_id}', { params: { path: { term_id: id } }, body: patch })),
		onMutate: async ({ id, patch }) => {
			await qc.cancelQueries({ queryKey: qk.terms.detail(id) });
			const prev = qc.getQueryData<TermDetail>(qk.terms.detail(id));
			if (prev) qc.setQueryData(qk.terms.detail(id), { ...prev, ...patch });
			return { prev };
		},
		onError: (_e, { id }, ctx) => {
			if (ctx?.prev) qc.setQueryData(qk.terms.detail(id), ctx.prev);
		},
		onSettled: () => invalidate(),
	});
}

export function useUpdateColumnAttribute() {
	const qc = useQueryClient();
	const invalidate = useInvalidateSemantics();
	return useMutation({
		mutationFn: ({
			termId,
			attrId,
			patch,
		}: {
			termId: string;
			attrId: string;
			patch: { name?: string; description?: string; certified?: boolean; sample_values?: string[] };
		}) =>
			unwrap(
				api.PATCH('/api/terms/{term_id}/column-attributes/{attr_id}', {
					params: { path: { term_id: termId, attr_id: attrId } },
					body: patch,
				}),
			),
		onMutate: async ({ termId, attrId, patch }) => {
			const key = qk.terms.attributes(termId);
			await qc.cancelQueries({ queryKey: key });
			const prev = qc.getQueryData<ColumnAttribute[]>(key);
			if (prev)
				qc.setQueryData(
					key,
					prev.map((a) => (a.id === attrId ? { ...a, ...patch } : a)),
				);
			return { prev };
		},
		onError: (_e, { termId }, ctx) => {
			if (ctx?.prev) qc.setQueryData(qk.terms.attributes(termId), ctx.prev);
		},
		onSettled: () => invalidate(),
	});
}

/* SQL attributes (metrics) */

export function useSqlAttribute(id: string | null | undefined) {
	return useQuery({
		queryKey: qk.sqlAttribute(id ?? ''),
		queryFn: async () =>
			(await unwrap(api.GET('/api/sql-attributes/{attr_id}', { params: { path: { attr_id: id! } } })))
				.data as SqlAttribute,
		enabled: !!id,
	});
}

export const validateSql = (expression: string, term_id?: string) =>
	unwrap(api.POST('/api/sql-attributes/validate', { body: { expression, term_id } as never }));

export function useCreateSqlAttribute() {
	const invalidate = useInvalidateSemantics();
	return useMutation({
		mutationFn: (body: {
			name: string;
			description: string;
			expression: string;
			term_id: string;
			owner_id?: string | null;
		}) => unwrap(api.POST('/api/sql-attributes', { body: { ...body, source: 'manual' } as never })),
		onSuccess: () => invalidate(),
	});
}

export function useReplaceSqlAttribute() {
	const invalidate = useInvalidateSemantics();
	return useMutation({
		mutationFn: ({
			id,
			...body
		}: {
			id: string;
			name: string;
			description: string;
			expression: string;
			term_id: string;
		}) =>
			unwrap(
				api.PUT('/api/sql-attributes/{attr_id}', {
					params: { path: { attr_id: id } },
					body: { ...body, source: 'manual' } as never,
				}),
			),
		onSuccess: () => invalidate(),
	});
}

export function usePatchSqlAttribute() {
	const qc = useQueryClient();
	const invalidate = useInvalidateSemantics();
	return useMutation({
		mutationFn: ({
			id,
			patch,
		}: {
			id: string;
			termId?: string | null;
			patch: { name?: string; description?: string; certified?: boolean; owner_id?: string | null };
		}) =>
			unwrap(api.PATCH('/api/sql-attributes/{attr_id}', { params: { path: { attr_id: id } }, body: patch })),
		onMutate: async ({ id, termId, patch }) => {
			if (!termId) return {};
			const key = qk.terms.metrics(termId);
			await qc.cancelQueries({ queryKey: key });
			const prev = qc.getQueryData<SqlAttribute[]>(key);
			if (prev)
				qc.setQueryData(
					key,
					prev.map((m) => (m.id === id ? { ...m, ...patch } : m)),
				);
			return { prev, key };
		},
		onError: (_e, _v, ctx) => {
			if (ctx?.prev && ctx.key) qc.setQueryData(ctx.key, ctx.prev);
		},
		onSettled: () => invalidate(),
	});
}

export function useDeleteSqlAttribute() {
	const invalidate = useInvalidateSemantics();
	return useMutation({
		mutationFn: (id: string) =>
			unwrap(api.DELETE('/api/sql-attributes/{attr_id}', { params: { path: { attr_id: id } } })),
		onSuccess: () => invalidate(),
	});
}

export const suggestDescription = async (id: string) =>
	(
		await unwrap(
			api.GET('/api/sql-attributes/{attr_id}/description-suggestion', { params: { path: { attr_id: id } } }),
		)
	).data as string | null;
