import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/glossary/$termId')({
	staticData: { crumb: 'Term' },
	component: () => (
		<Page>
			<PageHeader title="Term" />
		</Page>
	),
});
