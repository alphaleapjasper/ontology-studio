import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/governance/rules')({
	staticData: { crumb: 'Rules' },
	component: () => (
		<Page>
			<PageHeader title="Rules" />
		</Page>
	),
});
