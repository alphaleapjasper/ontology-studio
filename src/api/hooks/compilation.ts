import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, request, unwrap } from '../client';
import { qk } from '../keys';
import type { SemanticStatus } from '../types';

export type CompilationStatus = SemanticStatus & {
	started_at?: string | null;
	history?: { started_at: string; finished_at: string; status: 'succeeded' | 'failed' }[];
};

export function useCompilationStatus(enabled = true) {
	return useQuery({
		queryKey: qk.compilation,
		queryFn: async () => (await unwrap(api.GET('/api/semantic-compilation/status'))) as CompilationStatus,
		refetchInterval: (q) => (q.state.data?.running ? 3_000 : 30_000),
		refetchIntervalInBackground: false,
		enabled,
	});
}

export function useCompilationEnabled(enabled = true) {
	return useQuery({
		queryKey: qk.config('semantic-compilation'),
		queryFn: () => request<{ enabled: boolean }>('/api/configurations/semantic-compilation'),
		enabled,
	});
}

/** Enabling compilation starts a run immediately (and on every call). */
export function useRunCompilation() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (enabled: boolean = true) =>
			request<{ enabled: boolean }>('/api/configurations/semantic-compilation', {
				method: 'PUT',
				json: { enabled },
			}),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.config('semantic-compilation') });
			qc.invalidateQueries({ queryKey: qk.flags });
			setTimeout(() => qc.invalidateQueries({ queryKey: qk.compilation }), 400);
		},
	});
}

export function useResetCompilation() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (databaseName?: string | null) =>
			unwrap(
				api.POST('/api/semantic-compilation/reset', {
					params: { query: databaseName ? { database_name: databaseName } : {} } as never,
				}),
			),
		onSuccess: () => {
			setTimeout(() => {
				qc.invalidateQueries({ queryKey: qk.compilation });
				qc.invalidateQueries({ queryKey: qk.terms.all });
				qc.invalidateQueries({ queryKey: qk.graph.all });
			}, 400);
		},
	});
}
