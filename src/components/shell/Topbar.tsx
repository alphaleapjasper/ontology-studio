import { isMatch, Link, useMatches } from '@tanstack/react-router';
import { ChevronRight, Menu, Moon, Search, Sun } from 'lucide-react';
import { Fragment } from 'react';
import { Kbd } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { modKey } from '@/lib/hotkeys';
import { usePreferences } from '@/lib/preferences';
import { config } from '@/lib/runtime-config';
import { useUi } from '@/lib/ui-store';
import { CompilationPill } from './CompilationPill';
import { UserMenu } from './UserMenu';

function Breadcrumbs() {
	const matches = useMatches();
	const crumbs = matches
		.filter((m) => isMatch(m, 'staticData.crumb'))
		.map((m) => ({
			id: m.id,
			label: m.staticData.crumb as string,
			to: m.pathname,
			loader: m.loaderData as { crumb?: string } | undefined,
		}));
	return (
		<nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm">
			{crumbs.map((c, i) => {
				const last = i === crumbs.length - 1;
				const label = c.loader?.crumb ?? c.label;
				return (
					<Fragment key={c.id}>
						{i > 0 && <ChevronRight className="size-3.5 shrink-0 text-fg-subtle" />}
						{last ? (
							<span aria-current="page" className="truncate font-medium text-fg">
								{label}
							</span>
						) : (
							<Link to={c.to} className="truncate text-fg-muted hover:text-fg">
								{label}
							</Link>
						)}
					</Fragment>
				);
			})}
		</nav>
	);
}

function ThemeToggle() {
	const theme = usePreferences((s) => s.theme);
	const setTheme = usePreferences((s) => s.setTheme);
	const dark =
		theme === 'dark' || (theme === 'system' && document.documentElement.classList.contains('dark'));
	return (
		<Tooltip content={dark ? 'Light theme' : 'Dark theme'} side="bottom">
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label="Toggle theme"
				onClick={() => setTheme(dark ? 'light' : 'dark')}
			>
				{dark ? <Sun /> : <Moon />}
			</Button>
		</Tooltip>
	);
}

export function Topbar() {
	const setCommandOpen = useUi((s) => s.setCommandOpen);
	const setMobileNavOpen = useUi((s) => s.setMobileNavOpen);
	return (
		<header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-border border-b bg-bg/80 px-4 backdrop-blur-md lg:px-6">
			<Button
				variant="ghost"
				size="icon-sm"
				className="md:hidden"
				aria-label="Open navigation"
				onClick={() => setMobileNavOpen(true)}
			>
				<Menu />
			</Button>
			<div className="min-w-0 flex-1">
				<Breadcrumbs />
			</div>
			<button
				type="button"
				onClick={() => setCommandOpen(true)}
				className="hidden h-8 w-64 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-fg-subtle text-sm shadow-xs outline-none transition-colors hover:border-border-strong hover:text-fg-muted focus-visible:ring-2 focus-visible:ring-ring sm:flex lg:w-80"
			>
				<Search className="size-4" />
				<span className="flex-1 text-left">Search or jump to…</span>
				<span className="flex gap-0.5">
					<Kbd>{modKey}</Kbd>
					<Kbd>K</Kbd>
				</span>
			</button>
			<Button
				variant="ghost"
				size="icon-sm"
				className="sm:hidden"
				aria-label="Search"
				onClick={() => setCommandOpen(true)}
			>
				<Search />
			</Button>
			{config.environmentLabel && (
				<span className="hidden rounded-md border border-border px-2 py-0.5 font-medium text-fg-muted text-xs xl:inline">
					{config.environmentLabel}
				</span>
			)}
			<CompilationPill />
			<ThemeToggle />
			<UserMenu />
		</header>
	);
}
