import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { usePreferences } from '@/lib/preferences';

export interface RouterContext {
	queryClient: QueryClient;
}

function Root() {
	const theme = usePreferences((s) => s.theme);
	const reduceMotion = usePreferences((s) => s.reduceMotion);
	return (
		<TooltipProvider delayDuration={300} skipDelayDuration={150}>
			<MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
				<div data-reduce-motion={reduceMotion || undefined} className="contents">
					<Outlet />
				</div>
			</MotionConfig>
			<Toaster
				theme={theme}
				position="bottom-right"
				closeButton
				toastOptions={{
					classNames: {
						toast: '!rounded-xl !border-border !bg-surface-raised !text-fg !shadow-lg',
						description: '!text-fg-muted',
						actionButton: '!bg-accent !text-accent-fg',
					},
				}}
			/>
		</TooltipProvider>
	);
}

export const Route = createRootRouteWithContext<RouterContext>()({ component: Root });
