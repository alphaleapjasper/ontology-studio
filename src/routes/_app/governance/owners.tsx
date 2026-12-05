import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/governance/owners')({
	staticData: { crumb: 'Owners & groups' },
	component: () => (
		<Page>
			<PageHeader title="Owners & groups" />
		</Page>
	),
});
