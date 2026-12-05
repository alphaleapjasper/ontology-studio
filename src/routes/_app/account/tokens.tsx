import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/account/tokens')({
	staticData: { crumb: 'API tokens' },
	component: () => (
		<Page>
			<PageHeader title="API tokens" />
		</Page>
	),
});
