import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/admin/sso')({
	staticData: { crumb: 'Single sign-on' },
	component: () => (
		<Page>
			<PageHeader title="Single sign-on" />
		</Page>
	),
});
