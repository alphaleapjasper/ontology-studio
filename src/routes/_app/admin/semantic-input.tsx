import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/admin/semantic-input')({
	staticData: { crumb: 'Semantic input' },
	component: () => (
		<Page>
			<PageHeader title="Semantic input" />
		</Page>
	),
});
