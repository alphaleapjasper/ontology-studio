import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/account/preferences')({
	staticData: { crumb: 'Preferences' },
	component: () => (
		<Page>
			<PageHeader title="Preferences" />
		</Page>
	),
});
