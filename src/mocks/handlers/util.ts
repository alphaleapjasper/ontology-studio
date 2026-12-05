import { delay, HttpResponse } from 'msw';
import { roleCan } from '@/lib/permissions';
import { type DbUser, db } from '../db';

export const latency = { min: 90, max: 320 };
export const wait = () =>
	delay(latency.max === 0 ? 0 : latency.min + Math.random() * (latency.max - latency.min));

export const ok = <T>(body: T, status = 200) => HttpResponse.json(body as never, { status });
export const fail = (status: number, detail: unknown) => HttpResponse.json({ detail } as never, { status });
export const nextFail = (status: number, error: string) => HttpResponse.json({ error } as never, { status });

export const currentUser = (): DbUser | null => {
	const id = db().sessionUserId;
	return id ? (db().users.find((u) => u.id === id) ?? null) : null;
};

/** Gateway-style permission gate (withPermission). Returns a Response to short-circuit, or the user. */
export function guard(resource: string, action: string): DbUser | Response {
	const u = currentUser();
	if (!u) return nextFail(401, 'Unauthorized');
	if (!roleCan(u.role, resource, action)) return nextFail(403, 'Forbidden');
	return u;
}

/** Backend owner check: role grants catalog:edit, or the owner is a group the user is in whose role grants it. */
export function canEdit(user: DbUser, ownerId: string | null | undefined): boolean {
	if (roleCan(user.role, 'catalog', 'edit')) return true;
	if (!ownerId) return false;
	const g = db().groups.find((x) => x.id === ownerId);
	return !!g && g.user_ids.includes(user.id) && roleCan(g.role, 'catalog', 'edit');
}

export const isResponse = (x: unknown): x is Response => x instanceof Response;

export function page<T>(items: T[], url: URL) {
	const skip = Number(url.searchParams.get('skip') ?? 0);
	const limitRaw = url.searchParams.get('limit');
	const limit = limitRaw == null ? items.length : Math.min(Number(limitRaw), 100);
	return { slice: items.slice(skip, skip + limit), total: items.length };
}

export const csv = (url: URL, key: string) =>
	(url.searchParams.get(key) ?? '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
	try {
		return (await req.json()) as T;
	} catch {
		return {} as T;
	}
}

export const stamp = () => new Date().toISOString();
