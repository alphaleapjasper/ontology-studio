import { zodResolver } from '@hookform/resolvers/zod';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { request } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { AuthLayout } from '@/features/auth/AuthLayout';

const schema = z
	.object({
		password: z.string().min(8, 'Use at least 8 characters'),
		confirm: z.string(),
	})
	.refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ['confirm'] });

export const Route = createFileRoute('/invite/$token')({ component: Invite });

function Invite() {
	const { token } = Route.useParams();
	const [done, setDone] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const form = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } });

	const onSubmit = form.handleSubmit(async ({ password }) => {
		setError(null);
		try {
			const res = await request<{ email: string }>(`/api/invitations/${encodeURIComponent(token)}/accept`, {
				method: 'POST',
				json: { password },
			});
			setDone(res.email);
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Could not accept the invitation');
		}
	});

	return (
		<AuthLayout>
			{done ? (
				<div className="grid gap-4">
					<CircleCheck className="size-10 text-success" />
					<h1 className="font-semibold text-2xl tracking-tight">You're all set</h1>
					<p className="text-fg-muted text-sm">
						Your password for <strong className="text-fg">{done}</strong> is saved. Sign in to continue.
					</p>
					<Button asChild size="lg">
						<Link to="/login">
							Go to sign in <ArrowRight />
						</Link>
					</Button>
				</div>
			) : (
				<>
					<h1 className="font-semibold text-2xl tracking-tight">Set your password</h1>
					<p className="mt-1 text-fg-muted text-sm">Choose a password to finish setting up your account.</p>
					<form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
						<Field
							label="New password"
							htmlFor="password"
							error={form.formState.errors.password?.message}
							hint="At least 8 characters."
						>
							<Input
								id="password"
								type="password"
								autoComplete="new-password"
								autoFocus
								{...form.register('password')}
							/>
						</Field>
						<Field label="Confirm password" htmlFor="confirm" error={form.formState.errors.confirm?.message}>
							<Input id="confirm" type="password" autoComplete="new-password" {...form.register('confirm')} />
						</Field>
						{error && (
							<p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-danger text-sm">
								{error}
							</p>
						)}
						<Button type="submit" size="lg" loading={form.formState.isSubmitting}>
							Save password
						</Button>
					</form>
				</>
			)}
		</AuthLayout>
	);
}
