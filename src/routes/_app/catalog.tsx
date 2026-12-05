import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/catalog')({
	staticData: { crumb: 'Catalog' },
	component: () => (
		<Page>
			<PageHeader title="Catalog" />
		</Page>
	),
});
