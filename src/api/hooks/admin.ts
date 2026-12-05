import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '../client';
import { qk } from '../keys';
import type {
	Acronym,
	AdminUser,
	AnalyticsRow,
	ApiToken,
	CustomAnalysis,
	CustomPrompt,
	FeatureFlag,
	Invitation,
	PqlAnalysis,
	PublicConnection,
	SsoProvider,
} from '../types';

const json = (method: string, body?: unknown): RequestInit & { json?: unknown } => ({ method, json: body });

/* Feature flags & toggles */
export function useFeatureFlags(enabled = true) {
	return useQuery({
		queryKey: qk.flags,
		queryFn: async () => (await request<{ flags: FeatureFlag[] }>('/api/configurations/feature-flags')).flags,
		enabled,
		staleTime: 60_000,
	});
}
export function useSetFlag() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (f: FeatureFlag) => request('/api/configurations/feature-flags', json('PUT', f)),
		onMutate: async (f) => {
			await qc.cancelQueries({ queryKey: qk.flags });
			const prev = qc.getQueryData<FeatureFlag[]>(qk.flags);
			if (prev)
				qc.setQueryData(
					qk.flags,
					prev.map((x) => (x.key === f.key ? f : x)),
				);
			return { prev };
		},
		onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(qk.flags, ctx.prev),
		onSettled: () => {
			qc.invalidateQueries({ queryKey: qk.flags });
			qc.invalidateQueries({ queryKey: ['analyses'] });
		},
	});
}
export function useSqlTimeout(enabled = true) {
	return useQuery({
		queryKey: qk.config('sql-timeout'),
		queryFn: () => request<{ seconds: number }>('/api/configurations/sql-query-timeout'),
		enabled,
	});
}
export function useSetSqlTimeout() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (seconds: number) =>
			request('/api/configurations/sql-query-timeout', json('PUT', { seconds })),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.config('sql-timeout') }),
	});
}

/* Connections */
export function useConnections(enabled = true) {
	return useQuery({
		queryKey: qk.connections,
		queryFn: async () =>
			(await request<{ data: (PublicConnection & { sso_federation?: boolean })[] }>('/api/connections')).data,
		enabled,
	});
}
export function useConnectionSource(enabled = true) {
	return useQuery({
		queryKey: [...qk.connections, 'source'],
		queryFn: () => request<boolean>('/api/connections/source'),
		enabled,
	});
}
export const testConnection = (connection: Record<string, unknown>, replacing?: string) =>
	request<{ success: boolean; schemas: string[]; error?: string }>(
		'/api/connections/test',
		json('POST', { connection, replacing }),
	);
export function useSaveConnection() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ name, connection }: { name?: string; connection: Record<string, unknown> }) =>
			name
				? request(`/api/connections/${encodeURIComponent(name)}`, json('PUT', { connection }))
				: request('/api/connections', json('POST', { connection })),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.connections });
			qc.invalidateQueries({ queryKey: qk.catalog.all });
			qc.invalidateQueries({ queryKey: qk.graph.all });
		},
	});
}
export function useDeleteConnection() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (name: string) =>
			request(`/api/connections/${encodeURIComponent(name)}`, { method: 'DELETE' }),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.connections });
			qc.invalidateQueries({ queryKey: qk.catalog.all });
			qc.invalidateQueries({ queryKey: qk.terms.all });
			qc.invalidateQueries({ queryKey: qk.graph.all });
		},
	});
}
export function useSsoFederation() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ name, enabled }: { name: string; enabled: boolean }) =>
			request(`/api/connections/${encodeURIComponent(name)}/sso-federation`, json('PATCH', { enabled })),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.connections }),
	});
}

/* Users & invitations (Better Auth admin plugin + Next routes) */
export function useUsers(enabled = true) {
	return useQuery({
		queryKey: qk.users,
		queryFn: async () =>
			(await request<{ users: AdminUser[] }>('/api/auth/admin/list-users?limit=200')).users,
		enabled,
	});
}
export function useUpdateUser() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: async ({
			userId,
			name,
			role,
		}: {
			userId: string;
			name?: string;
			role?: 'admin' | 'viewer';
		}) => {
			if (name !== undefined)
				await request('/api/auth/admin/update-user', json('POST', { userId, data: { name } }));
			if (role !== undefined) await request('/api/auth/admin/set-role', json('POST', { userId, role }));
		},
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.users });
			qc.invalidateQueries({ queryKey: qk.owners });
		},
	});
}
export function useRemoveUser() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (userId: string) => request('/api/auth/admin/remove-user', json('POST', { userId })),
		onSuccess: () => {
			qc.invalidateQueries({ queryKey: qk.users });
			qc.invalidateQueries({ queryKey: qk.owners });
		},
	});
}
export function useInvitations(enabled = true) {
	return useQuery({
		queryKey: qk.invitations,
		queryFn: async () => (await request<{ invitations: Invitation[] }>('/api/invitations')).invitations,
		enabled,
	});
}
export function useInvite() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (b: { email: string; name?: string; role: 'admin' | 'viewer' }) =>
			request<{ url: string; email: string; expires_at: string }>('/api/invitations', json('POST', b)),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.invitations }),
	});
}
export function useResetLink() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (userId: string) =>
			request<{ url: string; email: string; expires_at: string }>(
				'/api/invitations/reset',
				json('POST', { userId }),
			),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.invitations }),
	});
}
export function useRevokeInvitation() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (token: string) => request(`/api/invitations/${token}`, { method: 'DELETE' }),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.invitations }),
	});
}

/* SSO */
export function useSsoProviders() {
	return useQuery({
		queryKey: qk.sso,
		queryFn: async () => (await request<{ providers: SsoProvider[] }>('/api/sso-providers')).providers,
		staleTime: 5 * 60_000,
		retry: false,
	});
}
export const discoverIssuer = (issuer: string) =>
	request<{
		issuer: string;
		authorization_endpoint: string;
		token_endpoint: string;
		userinfo_endpoint: string | null;
		jwks_uri: string | null;
		discovery_endpoint: string;
	}>(`/api/sso-discovery?issuer=${encodeURIComponent(issuer)}`);
export function useRegisterSso() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: async (b: { providerId: string; issuer: string; clientId: string; clientSecret: string }) => {
			const d = await discoverIssuer(b.issuer);
			return request('/api/auth/sso/register', {
				method: 'POST',
				json: {
					providerId: b.providerId,
					issuer: d.issuer,
					domain: '',
					oidcConfig: {
						clientId: b.clientId,
						clientSecret: b.clientSecret,
						skipDiscovery: true,
						authorizationEndpoint: d.authorization_endpoint,
						tokenEndpoint: d.token_endpoint,
						userInfoEndpoint: d.userinfo_endpoint ?? undefined,
						jwksEndpoint: d.jwks_uri ?? undefined,
						discoveryEndpoint: d.discovery_endpoint,
						scopes: ['openid', 'profile', 'email'],
						pkce: true,
					},
				},
			});
		},
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.sso }),
	});
}
export function useDeleteSso() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (providerId: string) =>
			request('/api/auth/sso/delete-provider', json('POST', { providerId })),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.sso }),
	});
}

/* API tokens */
export function useTokens() {
	return useQuery({ queryKey: qk.tokens, queryFn: () => request<ApiToken[]>('/api/api-tokens') });
}
export function useCreateToken() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (b: { name: string; expires_in_days?: number }) =>
			request<ApiToken>('/api/api-tokens', json('POST', b)),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.tokens }),
	});
}
export function useRevokeToken() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => request(`/api/api-tokens/${id}`, { method: 'DELETE' }),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.tokens }),
	});
}

/* Semantic input */
export function useAcronyms() {
	return useQuery({ queryKey: qk.acronyms, queryFn: () => request<Acronym[]>('/api/acronyms') });
}
export function useSaveAcronym() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, ...b }: { id?: string; name: string; description: string }) =>
			id ? request(`/api/acronyms/${id}`, json('PATCH', b)) : request('/api/acronyms', json('POST', b)),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.acronyms }),
	});
}
export function useDeleteAcronym() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => request(`/api/acronyms/${id}`, { method: 'DELETE' }),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.acronyms }),
	});
}
export function usePrompts() {
	return useQuery({ queryKey: qk.prompts, queryFn: () => request<CustomPrompt[]>('/api/custom-prompts') });
}
export function useSavePrompt() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ id, content }: { id?: string; content: string }) =>
			id
				? request(`/api/custom-prompts/${id}`, json('PATCH', { content }))
				: request('/api/custom-prompts', json('POST', { content })),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.prompts }),
	});
}
export function useDeletePrompt() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => request(`/api/custom-prompts/${id}`, { method: 'DELETE' }),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.prompts }),
	});
}

/* Analytics */
export function useAnalytics(page: number, pageSize = 25) {
	return useQuery({
		queryKey: qk.analytics(page),
		queryFn: () =>
			request<{ data: AnalyticsRow[]; total: number }>(
				`/api/analytics?skip=${page * pageSize}&limit=${pageSize}`,
			),
	});
}

/* Analyses */
export function useAnalyses(kind: 'sql' | 'pql', enabled = true) {
	const path = kind === 'sql' ? 'custom-analyses' : 'pql-analyses';
	return useQuery({
		queryKey: qk.analyses(kind),
		queryFn: async () =>
			(await request<{ data: (CustomAnalysis | PqlAnalysis)[] }>(`/api/${path}?limit=100`)).data,
		enabled,
		retry: false,
	});
}
export function useSaveAnalysis(kind: 'sql' | 'pql') {
	const qc = useQueryClient();
	const path = kind === 'sql' ? 'custom-analyses' : 'pql-analyses';
	return useMutation({
		mutationFn: ({
			id,
			...b
		}: {
			id?: string;
			name: string;
			description: string;
			sql?: string;
			pql?: string;
		}) => (id ? request(`/api/${path}/${id}`, json('PUT', b)) : request(`/api/${path}`, json('POST', b))),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.analyses(kind) }),
	});
}
export function useDeleteAnalysis(kind: 'sql' | 'pql') {
	const qc = useQueryClient();
	const path = kind === 'sql' ? 'custom-analyses' : 'pql-analyses';
	return useMutation({
		mutationFn: (id: string) => request(`/api/${path}/${id}`, { method: 'DELETE' }),
		onSuccess: () => qc.invalidateQueries({ queryKey: qk.analyses(kind) }),
	});
}
export const validateAnalysisSql = (sql: string) =>
	request('/api/custom-analyses/validate', json('POST', { sql }));

/* Model interchange */
export async function exportModel(body: {
	databases: string[];
	format: 'auto_ontology' | 'ossie';
	include_ontology?: boolean;
}) {
	const res = await fetch('/api/model/export', {
		method: 'POST',
		credentials: 'include',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body),
	});
	if (!res.ok) {
		const err = await res.json().catch(() => null);
		const { ApiError, errorMessage } = await import('../client');
		throw new ApiError(res.status, errorMessage(err, 'Export failed'), err);
	}
	const disposition = res.headers.get('content-disposition') ?? '';
	const filename = /filename="?([^"]+)"?/.exec(disposition)?.[1] ?? `${body.format}-model.yaml`;
	return { blob: await res.blob(), filename };
}

export async function importModel(file: Blob, opts: { replace: boolean; embed: boolean }) {
	const form = new FormData();
	form.append('file', file, 'model.yaml');
	return request<{ success: boolean; summary: Record<string, unknown> }>(
		`/api/model/import?replace=${opts.replace}&embed=${opts.embed}`,
		{ method: 'POST', body: form },
	);
}
