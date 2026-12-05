import { createFileRoute, redirect } from '@tanstack/react-router';
import { sessionQuery } from '@/api/hooks/session';
import { AppShell } from '@/components/shell/AppShell';

export const Route = createFileRoute('/_app')({
	beforeLoad: async ({ context, location }) => {
		const session = await context.queryClient.ensureQueryData(sessionQuery).catch(() => null);
		if (!session?.user) {
			throw redirect({ to: '/login', search: { next: location.href === '/' ? undefined : location.href } });
		}
		return { user: session.user };
	},
	component: AppShell,
});
