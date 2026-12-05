import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { ArrowRight, FlaskConical, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useSsoProviders } from '@/api/hooks/admin';
import { authApi, sessionQuery } from '@/api/hooks/session';
import { qk } from '@/api/keys';
import { LogoMark } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { isDemo } from '@/lib/runtime-config';

const schema = z.object({
	email: z.email('Enter a valid email address'),
	password: z.string().min(1, 'Enter your password'),
});

export const Route = createFileRoute('/login')({
	validateSearch: z.object({ next: z.string().optional() }),
	beforeLoad: async ({ context, search }) => {
		const s = await context.queryClient.ensureQueryData(sessionQuery).catch(() => null);
		if (s?.user) throw redirect({ to: safeNext(search.next) });
	},
	component: Login,
});

/** Only allow same-origin relative redirects. */
function safeNext(next?: string) {
	return next?.startsWith('/') && !next.startsWith('//') ? next : '/';
}

function Login() {
	const { next } = Route.useSearch();
	const navigate = useNavigate();
	const qc = useQueryClient();
	const sso = useSsoProviders();
	const [error, setError] = useState<string | null>(null);
	const [ssoBusy, setSsoBusy] = useState<string | null>(null);
	const form = useForm({
		resolver: zodResolver(schema),
		defaultValues: isDemo ? { email: 'demo@ontology.studio', password: 'demo' } : { email: '', password: '' },
	});

	const onSubmit = form.handleSubmit(async ({ email, password }) => {
		setError(null);
		try {
			await authApi.signIn(email, password);
			await qc.invalidateQueries({ queryKey: qk.session });
			await qc.fetchQuery(sessionQuery);
			navigate({ to: safeNext(next) });
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Sign-in failed');
		}
	});

	const signInSso = async (providerId: string) => {
		setSsoBusy(providerId);
		setError(null);
		try {
			const res = await authApi.signInSso(providerId, `${window.location.origin}${safeNext(next)}`);
			if (res.url) window.location.assign(res.url);
		} catch (e) {
			setError(e instanceof Error ? e.message : 'SSO sign-in failed');
			setSsoBusy(null);
		}
	};

	return (
		<AuthLayout>
			<LogoMark className="mb-6 size-10 lg:hidden" />
			<h1 className="font-semibold text-2xl tracking-tight">Sign in</h1>
			<p className="mt-1 text-fg-muted text-sm">Welcome back. Sign in to manage your ontology.</p>

			{isDemo && (
				<div className="mt-5 flex gap-2.5 rounded-lg border border-accent/25 bg-accent-soft/60 p-3 text-accent-soft-fg text-sm">
					<FlaskConical className="mt-0.5 size-4 shrink-0" />
					<p>
						This is a demo with sample data. The credentials are filled in — just press{' '}
						<strong>Sign in</strong>.
					</p>
				</div>
			)}

			{!!sso.data?.length && (
				<div className="mt-6 grid gap-2">
					{sso.data.map((p) => (
						<Button
							key={p.provider_id}
							variant="secondary"
							size="lg"
							loading={ssoBusy === p.provider_id}
							onClick={() => signInSso(p.provider_id)}
						>
							<KeyRound /> Continue with {p.provider_id}
						</Button>
					))}
					<div className="my-2 flex items-center gap-3 text-fg-subtle text-xs">
						<span className="h-px flex-1 bg-border" />
						or with email
						<span className="h-px flex-1 bg-border" />
					</div>
				</div>
			)}

			<form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
				<Field label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
					<Input
						id="email"
						type="email"
						autoComplete="email"
						autoFocus={!isDemo}
						{...form.register('email')}
						aria-invalid={!!form.formState.errors.email}
					/>
				</Field>
				<Field label="Password" htmlFor="password" error={form.formState.errors.password?.message}>
					<Input
						id="password"
						type="password"
						autoComplete="current-password"
						{...form.register('password')}
						aria-invalid={!!form.formState.errors.password}
					/>
				</Field>
				{error && (
					<p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-danger text-sm">
						{error}
					</p>
				)}
				<Button type="submit" size="lg" loading={form.formState.isSubmitting} autoFocus={isDemo}>
					Sign in <ArrowRight />
				</Button>
			</form>
			<p className="mt-6 text-fg-subtle text-xs">
				Forgot your password? Ask an administrator for a reset link.
			</p>
		</AuthLayout>
	);
}
