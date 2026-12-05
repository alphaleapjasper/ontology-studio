import '@/styles/globals.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { queryClient } from '@/app/query-client';
import { router } from '@/app/router';
import { bindPreferences } from '@/lib/preferences';
import { isDemo } from '@/lib/runtime-config';

async function boot() {
	bindPreferences();
	if (isDemo) {
		const { startDemoBackend } = await import('@/mocks/browser');
		await startDemoBackend();
	}
	createRoot(document.getElementById('root')!).render(
		<StrictMode>
			<QueryClientProvider client={queryClient}>
				<RouterProvider router={router} />
			</QueryClientProvider>
		</StrictMode>,
	);
}

boot();
