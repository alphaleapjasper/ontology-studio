import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/ask')({
	staticData: { crumb: 'Ask' },
	component: () => (
		<Page>
			<PageHeader title="Ask" />
		</Page>
	),
});
