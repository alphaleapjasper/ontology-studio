import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';

function report(error: unknown, fallback: string) {
	if (error instanceof ApiError && error.status === 401) return;
	toast.error(error instanceof Error ? error.message : fallback);
}

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 20_000,
			gcTime: 10 * 60_000,
			refetchOnWindowFocus: false,
			retry: (count, error) => {
				if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
				return count < 2;
			},
		},
	},
	queryCache: new QueryCache({
		onError: (error, query) => {
			// Background refetch failures surface as a toast; first loads render inline error states.
			if (query.state.data !== undefined) report(error, 'Could not refresh data');
		},
	}),
	mutationCache: new MutationCache({
		onError: (error, _v, _c, mutation) => {
			if (mutation.options.onError) return;
			report(error, 'Something went wrong');
		},
	}),
});
