import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/governance/zones')({
	staticData: { crumb: 'Zones' },
	component: () => (
		<Page>
			<PageHeader title="Zones" />
		</Page>
	),
});
