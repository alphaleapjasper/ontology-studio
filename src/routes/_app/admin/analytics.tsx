import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/admin/analytics')({
	staticData: { crumb: 'Usage analytics' },
	component: () => (
		<Page>
			<PageHeader title="Usage analytics" />
		</Page>
	),
});
