import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/governance/tags')({
	staticData: { crumb: 'Tags' },
	component: () => (
		<Page>
			<PageHeader title="Tags" />
		</Page>
	),
});
