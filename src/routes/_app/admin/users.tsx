import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/admin/users')({
	staticData: { crumb: 'Users & invites' },
	component: () => (
		<Page>
			<PageHeader title="Users & invites" />
		</Page>
	),
});
