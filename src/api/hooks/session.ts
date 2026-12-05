import { queryOptions, useQuery } from '@tanstack/react-query';
import { roleCan } from '@/lib/permissions';
import { request } from '../client';
import { qk } from '../keys';
import type { SessionUser } from '../types';

interface SessionPayload {
	session: { id: string; expiresAt: string };
	user: SessionUser;
}

export const sessionQuery = queryOptions({
	queryKey: qk.session,
	queryFn: () => request<SessionPayload | null>('/api/auth/get-session'),
	staleTime: 5 * 60_000,
	retry: false,
});

export function useSession() {
	return useQuery(sessionQuery);
}

export function useUser(): SessionUser | null {
	return useSession().data?.user ?? null;
}

/** `can('catalog', 'edit')` — role-level permission from access.json. */
export function usePermission() {
	const user = useUser();
	return (resource: string, action: string) => roleCan(user?.role, resource, action);
}

export const authApi = {
	signIn: (email: string, password: string) =>
		request<{ user: SessionUser }>('/api/auth/sign-in/email', { method: 'POST', json: { email, password } }),
	signInSso: (providerId: string, callbackURL: string) =>
		request<{ url?: string; redirect?: boolean }>('/api/auth/sign-in/sso', {
			method: 'POST',
			json: { providerId, callbackURL },
		}),
	signOut: () => request('/api/auth/sign-out', { method: 'POST', json: {} }),
};
