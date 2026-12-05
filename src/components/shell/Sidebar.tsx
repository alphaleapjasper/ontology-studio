import { Link, useRouterState } from '@tanstack/react-router';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useFeatureFlags } from '@/api/hooks/admin';
import { usePermission } from '@/api/hooks/session';
import { useTermStats } from '@/api/hooks/terms';
import { Logo } from '@/components/Logo';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { spring } from '@/lib/motion';
import { usePreferences } from '@/lib/preferences';
import { type NavItem, nav } from './nav';

function isActive(pathname: string, item: NavItem) {
	if (item.exact) return pathname === item.to;
	return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

export function useVisibleNav() {
	const can = usePermission();
	const flags = useFeatureFlags(can('featureFlag', 'read'));
	const analysesOn = !!flags.data?.some(
		(f) => (f.key === 'custom_analysis_enabled' || f.key === 'kumo_prediction_enabled') && f.enabled,
	);
	return nav
		.map((g) => ({
			...g,
			items: g.items.filter((i) => {
				if (i.perm && !can(i.perm[0], i.perm[1])) return false;
				if (i.to === '/analyses' && flags.data && !analysesOn) return false;
				return true;
			}),
		}))
		.filter((g) => g.items.length > 0);
}

export function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const groups = useVisibleNav();
	const stats = useTermStats();
	const reviewCount = stats.data ? stats.data.pending + stats.data.partial : undefined;

	return (
		<nav aria-label="Main" className="flex flex-col gap-4">
			{groups.map((g) => (
				<div key={g.label} className="flex flex-col gap-0.5">
					<AnimatePresence initial={false}>
						{!collapsed && (
							<motion.div
								initial={{ opacity: 0, height: 0 }}
								animate={{ opacity: 1, height: 'auto' }}
								exit={{ opacity: 0, height: 0 }}
								className="px-2.5 pb-1 font-medium text-[0.6875rem] text-fg-subtle uppercase tracking-wider"
							>
								{g.label}
							</motion.div>
						)}
					</AnimatePresence>
					{g.items.map((item) => {
						const active = isActive(pathname, item);
						const badge = item.badge === 'review' ? reviewCount : undefined;
						const link = (
							<Link
								to={item.to}
								onClick={onNavigate}
								aria-current={active ? 'page' : undefined}
								className={cn(
									'group relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 font-medium text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
									active ? 'text-fg' : 'text-fg-muted hover:bg-muted/70 hover:text-fg',
									collapsed && 'justify-center px-0',
								)}
							>
								{active && (
									<motion.span
										layoutId="nav-active"
										transition={spring.snappy}
										className="absolute inset-0 rounded-lg border border-border bg-surface shadow-sm"
									/>
								)}
								<item.icon
									className={cn(
										'relative size-4 shrink-0',
										active ? 'text-accent' : 'text-fg-subtle group-hover:text-fg-muted',
									)}
								/>
								{!collapsed && <span className="relative flex-1 truncate">{item.label}</span>}
								{!!badge && (
									<motion.span
										key={badge}
										initial={{ scale: 0.6, opacity: 0 }}
										animate={{ scale: 1, opacity: 1 }}
										transition={spring.snappy}
										className={cn(
											'relative rounded-full bg-accent-soft px-1.5 font-semibold text-[0.6875rem] text-accent-soft-fg tabular-nums',
											collapsed && 'absolute -top-1 -right-1 px-1 text-[0.625rem]',
										)}
									>
										{badge > 999 ? '999+' : badge}
									</motion.span>
								)}
							</Link>
						);
						return collapsed ? (
							<Tooltip
								key={item.to}
								content={item.label}
								side="right"
								shortcut={item.keys?.toUpperCase().split(' ')}
							>
								{link}
							</Tooltip>
						) : (
							<div key={item.to}>{link}</div>
						);
					})}
				</div>
			))}
		</nav>
	);
}

export function Sidebar() {
	const collapsed = usePreferences((s) => s.sidebarCollapsed);
	const toggle = usePreferences((s) => s.toggleSidebar);
	return (
		<motion.aside
			initial={false}
			animate={{ width: collapsed ? 60 : 236 }}
			transition={spring.smooth}
			className="relative hidden shrink-0 flex-col border-border border-r bg-bg-subtle md:flex"
		>
			<div className={cn('flex h-14 items-center px-4', collapsed && 'justify-center px-0')}>
				<Link
					to="/"
					aria-label="Ontology Studio home"
					className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<Logo collapsed={collapsed} />
				</Link>
			</div>
			<div
				className={cn(
					'min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 pt-2 pb-4',
					collapsed && 'px-2',
				)}
			>
				<SidebarNav collapsed={collapsed} />
			</div>
			<div className={cn('flex border-border border-t p-2.5', collapsed ? 'justify-center' : 'justify-end')}>
				<Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right" shortcut={['[']}>
					<button
						type="button"
						onClick={toggle}
						aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
						className="grid size-8 place-items-center rounded-lg text-fg-subtle outline-none transition-colors hover:bg-muted hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
					>
						{collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
					</button>
				</Tooltip>
			</div>
		</motion.aside>
	);
}
