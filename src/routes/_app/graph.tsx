import { createFileRoute } from '@tanstack/react-router';
import { ReactFlowProvider } from '@xyflow/react';
import { AnimatePresence } from 'motion/react';
import { z } from 'zod';
import { GraphToolbar } from '@/features/graph/GraphToolbar';
import { GraphView } from '@/features/graph/GraphView';
import { PathFinder } from '@/features/graph/PathFinder';
import { type Layer, useGraph } from '@/features/graph/store';

const search = z.object({
	layer: z.enum(['semantic', 'hybrid', 'data']).optional().catch(undefined),
	db: z.string().optional().catch(undefined),
	focus: z.string().optional().catch(undefined),
});

export const Route = createFileRoute('/_app/graph')({
	staticData: { crumb: 'Graph' },
	validateSearch: search,
	component: GraphPage,
});

function GraphPage() {
	const s = Route.useSearch();
	const navigate = Route.useNavigate();
	const pathFinderOpen = useGraph((g) => g.pathFinderOpen);
	const layer: Layer = s.layer ?? 'semantic';
	const dbId = s.db ?? null;
	const focus = s.focus ?? null;
	const set = (patch: Partial<z.infer<typeof search>>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

	return (
		<ReactFlowProvider>
			<div className="relative h-full min-h-[480px] w-full overflow-hidden">
				<GraphView
					layer={layer}
					dbId={dbId}
					focus={focus}
					onFocus={(id) => set({ focus: id ?? undefined })}
				/>
				<GraphToolbar
					layer={layer}
					dbId={dbId}
					focus={focus}
					onLayer={(l) => set({ layer: l === 'semantic' ? undefined : l })}
					onDb={(id) => set({ db: id ?? undefined, focus: undefined })}
					onFocus={(id) => set({ focus: id ?? undefined })}
				/>
				<div className="pointer-events-none absolute top-[4.25rem] right-3 z-20">
					<AnimatePresence>
						{pathFinderOpen && (
							<PathFinder key="pf" dbId={dbId} layer={layer} onLayer={(l) => set({ layer: l })} />
						)}
					</AnimatePresence>
				</div>
			</div>
		</ReactFlowProvider>
	);
}
