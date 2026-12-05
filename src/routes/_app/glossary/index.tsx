import { createFileRoute } from '@tanstack/react-router';
import { Page, PageHeader } from '@/components/PageHeader';

export const Route = createFileRoute('/_app/glossary/')({
	component: () => (
		<Page>
			<PageHeader title="Glossary" />
		</Page>
	),
});
