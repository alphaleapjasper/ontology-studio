import { createRouter } from '@tanstack/react-router';
import { setUnauthorizedHandler } from '@/api/client';
import { qk } from '@/api/keys';
import { NotFound } from '@/components/NotFound';
import { RouteError } from '@/components/RouteError';
import { routeTree } from '@/routeTree.gen';
import { queryClient } from './query-client';

export const router = createRouter({
	routeTree,
	context: { queryClient },
	defaultPreload: 'intent',
	defaultPreloadStaleTime: 0,
	scrollRestoration: true,
	defaultErrorComponent: RouteError,
	defaultNotFoundComponent: NotFound,
	defaultPendingMinMs: 0,
});

setUnauthorizedHandler(() => {
	queryClient.setQueryData(qk.session, null);
	const { pathname, searchStr } = router.state.location;
	if (pathname.startsWith('/login') || pathname.startsWith('/invite')) return;
	router.navigate({ to: '/login', search: { next: pathname + searchStr } });
});

declare module '@tanstack/react-router' {
	interface Register {
		router: typeof router;
	}
	interface StaticDataRouteOption {
		/** Breadcrumb label for this route. */
		crumb?: string;
	}
}
