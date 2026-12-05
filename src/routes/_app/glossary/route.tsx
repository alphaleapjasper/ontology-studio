import { createFileRoute, Outlet } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/glossary')({
	staticData: { crumb: 'Glossary' },
	component: Outlet,
});
