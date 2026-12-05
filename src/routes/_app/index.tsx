import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/')({
	staticData: { crumb: 'Overview' },
	component: () => (
		<Page>
			<PageHeader title="Overview" />
		</Page>
	),
});
