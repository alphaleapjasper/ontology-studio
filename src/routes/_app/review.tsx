import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/review')({
	staticData: { crumb: 'Review' },
	component: () => (
		<Page>
			<PageHeader title="Review" />
		</Page>
	),
});
