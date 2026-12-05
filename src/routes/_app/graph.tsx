import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/graph')({
	staticData: { crumb: 'Graph' },
	component: () => (
		<Page>
			<PageHeader title="Graph" />
		</Page>
	),
});
