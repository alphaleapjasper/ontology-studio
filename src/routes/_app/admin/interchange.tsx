import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/admin/interchange')({
	staticData: { crumb: 'Import & export' },
	component: () => (
		<Page>
			<PageHeader title="Import & export" />
		</Page>
	),
});
