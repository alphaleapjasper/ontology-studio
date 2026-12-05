import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/admin/connections')({
	staticData: { crumb: 'Connections' },
	component: () => (
		<Page>
			<PageHeader title="Connections" />
		</Page>
	),
});
