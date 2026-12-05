import { HttpResponse, http } from 'msw';
import { commit, db } from '../db';
import { randomId } from '../ids';
import { body, currentUser, guard, isResponse, nextFail, ok, stamp, wait } from './util';

const sessionPayload = () => {
	const u = currentUser();
	if (!u) return null;
	return {
		session: {
			id: 'demo-session',
			userId: u.id,
			expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
			token: 'demo',
		},
		user: {
			id: u.id,
			name: u.name,
			email: u.email,
			role: u.role,
			emailVerified: true,
			image: null,
			createdAt: u.createdAt,
			updatedAt: u.createdAt,
		},
	};
};

const adminUser = (u: ReturnType<typeof db>['users'][number]) => ({
	id: u.id,
	name: u.name,
	email: u.email,
	role: u.role,
	banned: u.banned,
	createdAt: u.createdAt,
	updatedAt: u.createdAt,
	emailVerified: true,
	image: null,
});

export const authHandlers = [
	http.get('/api/auth/get-session', async () => {
		await wait();
		return HttpResponse.json(sessionPayload());
	}),
	http.post('/api/auth/sign-in/email', async ({ request }) => {
		await wait();
		const { email, password } = await body<{ email: string; password: string }>(request);
		const u = db().users.find((x) => x.email.toLowerCase() === String(email).toLowerCase());
		if (!u || !password)
			return HttpResponse.json(
				{ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' },
				{ status: 401 },
			);
		db().sessionUserId = u.id;
		commit();
		return HttpResponse.json({ redirect: false, token: 'demo', user: sessionPayload()!.user });
	}),
	http.post('/api/auth/sign-out', async () => {
		db().sessionUserId = null;
		commit();
		return HttpResponse.json({ success: true });
	}),
	http.post('/api/auth/sign-in/sso', async () =>
		HttpResponse.json({ message: 'SSO is not available in demo mode' }, { status: 400 }),
	),

	/* Better Auth admin plugin */
	http.get('/api/auth/admin/list-users', async () => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		return HttpResponse.json({ users: db().users.map(adminUser), total: db().users.length });
	}),
	http.post('/api/auth/admin/set-role', async ({ request }) => {
		await wait();
		const me = guard('group', 'manage');
		if (isResponse(me)) return me;
		const { userId, role } = await body<{ userId: string; role: 'admin' | 'viewer' }>(request);
		if (userId === me.id)
			return HttpResponse.json({ message: "You can't change your own role." }, { status: 400 });
		const u = db().users.find((x) => x.id === userId);
		if (!u) return HttpResponse.json({ message: 'User not found' }, { status: 404 });
		if (u.role === 'admin' && role !== 'admin' && db().users.filter((x) => x.role === 'admin').length === 1)
			return HttpResponse.json({ message: 'At least one admin is required.' }, { status: 400 });
		u.role = role;
		commit();
		return HttpResponse.json({ user: adminUser(u) });
	}),
	http.post('/api/auth/admin/update-user', async ({ request }) => {
		await wait();
		const me = guard('group', 'manage');
		if (isResponse(me)) return me;
		const { userId, data } = await body<{
			userId: string;
			data: { name?: string; role?: 'admin' | 'viewer' };
		}>(request);
		const u = db().users.find((x) => x.id === userId);
		if (!u) return HttpResponse.json({ message: 'User not found' }, { status: 404 });
		if (data.name) u.name = data.name;
		if (data.role) u.role = data.role;
		commit();
		return HttpResponse.json(adminUser(u));
	}),
	http.post('/api/auth/admin/remove-user', async ({ request }) => {
		await wait();
		const me = guard('group', 'manage');
		if (isResponse(me)) return me;
		const { userId } = await body<{ userId: string }>(request);
		if (userId === me.id)
			return HttpResponse.json({ message: "You can't remove yourself." }, { status: 400 });
		db().users = db().users.filter((u) => u.id !== userId);
		for (const g of db().groups) g.user_ids = g.user_ids.filter((id) => id !== userId);
		commit();
		return HttpResponse.json({ success: true });
	}),

	/* SSO */
	http.get('/api/sso-providers', async () =>
		ok({
			providers: db().ssoProviders.map(({ provider_id, issuer, domain }) => ({
				provider_id,
				issuer,
				domain,
			})),
		}),
	),
	http.get('/api/sso-discovery', async ({ request }) => {
		await wait();
		const issuer = new URL(request.url).searchParams.get('issuer') ?? '';
		if (!/^https:\/\//.test(issuer)) return nextFail(400, 'The issuer must be an https:// URL.');
		const base = issuer.replace(/\/$/, '');
		return ok({
			issuer: base,
			authorization_endpoint: `${base}/oauth2/v1/authorize`,
			token_endpoint: `${base}/oauth2/v1/token`,
			userinfo_endpoint: `${base}/oauth2/v1/userinfo`,
			jwks_uri: `${base}/oauth2/v1/keys`,
			discovery_endpoint: `${base}/.well-known/openid-configuration`,
		});
	}),
	http.post('/api/auth/sso/register', async ({ request }) => {
		await wait();
		const g = guard('sso', 'manage');
		if (isResponse(g)) return g;
		const b = await body<{ providerId: string; issuer: string; oidcConfig?: { clientId?: string } }>(request);
		db().ssoProviders = [
			{ provider_id: b.providerId, issuer: b.issuer, domain: '', client_id: b.oidcConfig?.clientId ?? '' },
		];
		commit();
		return HttpResponse.json({ providerId: b.providerId, issuer: b.issuer });
	}),
	http.post('/api/auth/sso/delete-provider', async ({ request }) => {
		await wait();
		const g = guard('sso', 'manage');
		if (isResponse(g)) return g;
		const b = await body<{ providerId: string }>(request);
		db().ssoProviders = db().ssoProviders.filter((p) => p.provider_id !== b.providerId);
		commit();
		return HttpResponse.json({ success: true });
	}),

	/* Invitations */
	http.get('/api/invitations', async () => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		return ok({ invitations: db().invitations.map(({ token, ...i }) => ({ ...i, token })) });
	}),
	http.post('/api/invitations', async ({ request }) => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		const b = await body<{ email: string; name?: string; role: 'admin' | 'viewer' }>(request);
		if (!b.email?.includes('@')) return nextFail(400, 'Enter a valid email address.');
		if (db().users.some((u) => u.email.toLowerCase() === b.email.toLowerCase()))
			return nextFail(409, 'A user with this email already exists.');
		const token = randomId();
		const expires_at = new Date(Date.now() + 48 * 3_600_000).toISOString();
		db().invitations.push({
			id: randomId(),
			token,
			email: b.email,
			name: b.name ?? '',
			role: b.role,
			kind: 'invite',
			expires_at,
			created_at: stamp(),
		});
		commit();
		return ok({ url: `${location.origin}/invite/${token}`, email: b.email, expires_at }, 201);
	}),
	http.post('/api/invitations/reset', async ({ request }) => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		const { userId } = await body<{ userId: string }>(request);
		const u = db().users.find((x) => x.id === userId);
		if (!u) return nextFail(404, 'User not found');
		const token = randomId();
		const expires_at = new Date(Date.now() + 48 * 3_600_000).toISOString();
		db().invitations.push({
			id: randomId(),
			token,
			email: u.email,
			name: u.name,
			role: u.role,
			kind: 'reset',
			expires_at,
			created_at: stamp(),
			user_id: u.id,
		});
		commit();
		return ok({ url: `${location.origin}/invite/${token}`, email: u.email, expires_at });
	}),
	http.delete('/api/invitations/:token', async ({ params }) => {
		await wait();
		const g = guard('group', 'manage');
		if (isResponse(g)) return g;
		db().invitations = db().invitations.filter((i) => i.token !== params.token && i.id !== params.token);
		commit();
		return ok({ success: true });
	}),
	http.post('/api/invitations/:token/accept', async ({ params, request }) => {
		await wait();
		const inv = db().invitations.find((i) => i.token === params.token);
		if (!inv || new Date(inv.expires_at).getTime() < Date.now())
			return nextFail(410, 'This link is invalid or has expired.');
		const { password } = await body<{ password: string }>(request);
		if (!password || password.length < 8) return nextFail(400, 'Use at least 8 characters.');
		let user = db().users.find((u) => u.email === inv.email);
		if (!user) {
			user = {
				id: randomId(),
				name: inv.name || inv.email.split('@')[0]!,
				email: inv.email,
				role: inv.role,
				banned: false,
				createdAt: stamp(),
				password,
			};
			db().users.push(user);
		} else user.password = password;
		db().invitations = db().invitations.filter((i) => i !== inv);
		commit();
		return ok({ success: true, email: user.email });
	}),

	/* API tokens */
	http.get('/api/api-tokens', async () => {
		await wait();
		const g = guard('apiToken', 'manage');
		if (isResponse(g)) return g;
		return ok(
			db()
				.apiTokens.filter((t) => t.user_id === g.id)
				.map(({ user_id: _u, ...t }) => t),
		);
	}),
	http.post('/api/api-tokens', async ({ request }) => {
		await wait();
		const g = guard('apiToken', 'manage');
		if (isResponse(g)) return g;
		const b = await body<{ name: string; expires_in_days?: number }>(request);
		if (!b.name?.trim()) return nextFail(400, 'Give the token a name.');
		const secret = `auto_ontology_${randomId().replaceAll('-', '')}`;
		const t = {
			id: randomId(),
			name: b.name.trim(),
			start: secret.slice(0, 18),
			enabled: true,
			created_at: stamp(),
			expires_at: b.expires_in_days
				? new Date(Date.now() + b.expires_in_days * 86_400_000).toISOString()
				: null,
			last_used_at: null,
			user_id: g.id,
		};
		db().apiTokens.push(t);
		commit();
		const { user_id: _u, ...pub } = t;
		return ok({ ...pub, key: secret }, 201);
	}),
	http.delete('/api/api-tokens/:id', async ({ params }) => {
		await wait();
		const g = guard('apiToken', 'manage');
		if (isResponse(g)) return g;
		db().apiTokens = db().apiTokens.filter((t) => !(t.id === params.id && t.user_id === g.id));
		commit();
		return ok({ success: true });
	}),
];
