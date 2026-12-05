import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './schema';

/** A normalised API failure: upstream sends `{detail}` (FastAPI) or `{error}` (Next). */
export class ApiError extends Error {
	readonly status: number;
	readonly body: unknown;
	readonly code?: string;

	constructor(status: number, message: string, body?: unknown) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.body = body;
		const detail = (body as { detail?: { code?: string } } | undefined)?.detail;
		if (detail && typeof detail === 'object' && 'code' in detail) this.code = detail.code;
	}

	/** Field errors from a FastAPI 422 validation list, keyed by the last `loc` segment. */
	get fieldErrors(): Record<string, string> {
		const detail = (this.body as { detail?: unknown })?.detail;
		if (!Array.isArray(detail)) return {};
		return Object.fromEntries(
			detail
				.filter((d): d is { loc: (string | number)[]; msg: string } => !!d && Array.isArray(d.loc))
				.map((d) => [String(d.loc[d.loc.length - 1]), d.msg]),
		);
	}
}

export function errorMessage(body: unknown, fallback: string): string {
	if (!body) return fallback;
	if (typeof body === 'string') return body || fallback;
	const b = body as Record<string, unknown>;
	if (typeof b.error === 'string') return b.error;
	if (typeof b.message === 'string') return b.message;
	const detail = b.detail;
	if (typeof detail === 'string') return detail;
	if (Array.isArray(detail)) {
		return detail
			.map((d) =>
				d && typeof d === 'object' && 'msg' in d ? String((d as { msg: unknown }).msg) : String(d),
			)
			.join('; ');
	}
	if (detail && typeof detail === 'object') {
		const d = detail as Record<string, unknown>;
		if (typeof d.message === 'string') return d.message;
		if (typeof d.resolution === 'string') return d.resolution;
		if (typeof d.code === 'string') return d.code.replaceAll('_', ' ');
	}
	return fallback;
}

const statusText: Record<number, string> = {
	400: 'The request was invalid.',
	401: 'Your session has expired. Please sign in again.',
	403: "You don't have permission to do that.",
	404: 'Not found.',
	409: 'That conflicts with existing data.',
	422: 'Some values are invalid.',
	500: 'The server ran into a problem.',
	502: 'The Auto Ontology service is unreachable.',
	503: 'The service is busy. Try again in a moment.',
};

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;
export const setUnauthorizedHandler = (fn: UnauthorizedHandler) => {
	onUnauthorized = fn;
};

const authMiddleware: Middleware = {
	onResponse({ response, request }) {
		if (response.status === 401 && !new URL(request.url).pathname.startsWith('/api/auth')) onUnauthorized?.();
		return undefined;
	},
};

export const api = createClient<paths>({
	baseUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost',
	credentials: 'include',
	// Resolve fetch lazily so mocks installed after import (tests, MSW) still intercept.
	fetch: (req) => globalThis.fetch(req),
});
api.use(authMiddleware);

/** Unwrap an openapi-fetch result, throwing an ApiError on failure. */
export async function unwrap<T>(
	promise: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<NonNullable<T>> {
	const { data, error, response } = await promise;
	if (!response.ok || error !== undefined) {
		throw new ApiError(
			response.status,
			errorMessage(error, statusText[response.status] ?? `Request failed (${response.status})`),
			error,
		);
	}
	return data as NonNullable<T>;
}

/** Plain JSON request for endpoints outside the typed contract (Better Auth plugins). */
export async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
	const { json, headers, ...rest } = init;
	const res = await fetch(path, {
		credentials: 'include',
		...rest,
		headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
		body: json !== undefined ? JSON.stringify(json) : rest.body,
	});
	const text = await res.text();
	let body: unknown = text;
	try {
		body = text ? JSON.parse(text) : null;
	} catch {}
	if (!res.ok) {
		if (res.status === 401 && !path.startsWith('/api/auth')) onUnauthorized?.();
		throw new ApiError(
			res.status,
			errorMessage(body, statusText[res.status] ?? `Request failed (${res.status})`),
			body,
		);
	}
	return body as T;
}
