import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/analyses')({
	staticData: { crumb: 'Analyses' },
	component: () => (
		<Page>
			<PageHeader title="Analyses" />
		</Page>
	),
});
