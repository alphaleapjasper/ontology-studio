import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/admin/generation')({
	staticData: { crumb: 'Generation' },
	component: () => (
		<Page>
			<PageHeader title="Generation" />
		</Page>
	),
});
