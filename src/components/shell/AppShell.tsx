import { Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Dialog as D } from 'radix-ui';
import { lazy, Suspense } from 'react';
import { Logo } from '@/components/Logo';
import { useHotkey } from '@/lib/hotkeys';
import { ease, spring } from '@/lib/motion';
import { usePreferences } from '@/lib/preferences';
import { useUi } from '@/lib/ui-store';
import { CommandPalette } from './CommandPalette';
import { DemoBanner } from './DemoBanner';
import { nav } from './nav';
import { ShortcutsDialog } from './ShortcutsDialog';
import { Sidebar, SidebarNav } from './Sidebar';
import { Topbar } from './Topbar';

const Inspector = lazy(() =>
	import('@/features/inspector/Inspector').then((m) => ({ default: m.Inspector })),
);

const goKeys = nav.flatMap((g) => g.items).filter((i) => i.keys);

function GoHotkey({ combo, to }: { combo: string; to: string }) {
	const navigate = useNavigate();
	useHotkey(combo, () => navigate({ to }));
	return null;
}

function MobileNav() {
	const open = useUi((s) => s.mobileNavOpen);
	const setOpen = useUi((s) => s.setMobileNavOpen);
	return (
		<D.Root open={open} onOpenChange={setOpen}>
			<AnimatePresence>
				{open && (
					<D.Portal forceMount>
						<D.Overlay asChild forceMount>
							<motion.div
								className="fixed inset-0 z-50 bg-black/30"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
							/>
						</D.Overlay>
						<D.Content asChild forceMount aria-describedby={undefined}>
							<motion.div
								className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-bg-subtle shadow-xl"
								initial={{ x: '-100%' }}
								animate={{ x: 0 }}
								exit={{ x: '-100%' }}
								transition={spring.smooth}
							>
								<D.Title className="sr-only">Navigation</D.Title>
								<div className="flex h-14 items-center justify-between px-4">
									<Logo />
									<D.Close
										className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-muted"
										aria-label="Close navigation"
									>
										<X className="size-4" />
									</D.Close>
								</div>
								<div className="flex-1 overflow-y-auto px-2.5 pb-4">
									<SidebarNav collapsed={false} onNavigate={() => setOpen(false)} />
								</div>
							</motion.div>
						</D.Content>
					</D.Portal>
				)}
			</AnimatePresence>
		</D.Root>
	);
}

export function AppShell() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const toggleSidebar = usePreferences((s) => s.toggleSidebar);
	const inspector = useUi((s) => s.inspector);
	useHotkey('[', toggleSidebar);
	// Full-bleed routes manage their own layout/scrolling.
	const fullBleed = pathname.startsWith('/graph') || pathname.startsWith('/ask');
	const section = pathname.split('/')[1] ?? '';

	return (
		<div className="flex h-dvh flex-col bg-bg text-fg">
			<a
				href="#main"
				className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-lg"
			>
				Skip to content
			</a>
			<DemoBanner />
			<div className="flex min-h-0 flex-1">
				<Sidebar />
				<div className="flex min-w-0 flex-1 flex-col">
					<Topbar />
					<div className="flex min-h-0 flex-1">
						<main
							id="main"
							className={
								fullBleed
									? 'relative min-w-0 flex-1 overflow-hidden'
									: 'relative min-w-0 flex-1 overflow-y-auto'
							}
						>
							<motion.div
								key={section}
								initial={{ opacity: 0, y: 6 }}
								animate={{ opacity: 1, y: 0 }}
								transition={{ duration: 0.28, ease: ease.out }}
								className={fullBleed ? 'h-full' : 'min-h-full'}
							>
								<Outlet />
							</motion.div>
						</main>
						<AnimatePresence>
							{inspector && (
								<Suspense fallback={null}>
									<Inspector key="inspector" />
								</Suspense>
							)}
						</AnimatePresence>
					</div>
				</div>
			</div>
			<MobileNav />
			<CommandPalette />
			<ShortcutsDialog />
			{goKeys.map((i) => (
				<GoHotkey key={i.to} combo={i.keys!} to={i.to} />
			))}
		</div>
	);
}
