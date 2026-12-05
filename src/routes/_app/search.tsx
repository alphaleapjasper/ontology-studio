import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/search')({
	staticData: { crumb: 'Search' },
	component: () => (
		<Page>
			<PageHeader title="Search" />
		</Page>
	),
});
