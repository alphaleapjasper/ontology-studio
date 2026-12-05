import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import {
	BookOpen,
	Check,
	Keyboard,
	KeyRound,
	LogOut,
	Monitor,
	Moon,
	SlidersHorizontal,
	Sun,
} from 'lucide-react';
import { authApi, useUser } from '@/api/hooks/session';
import { Badge } from '@/components/ui/badge';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { initials } from '@/lib/format';
import { type Theme, usePreferences } from '@/lib/preferences';
import { guideUrl } from '@/lib/runtime-config';
import { useUi } from '@/lib/ui-store';

export function Avatar({
	name,
	className = 'size-7 text-[0.6875rem]',
}: {
	name?: string | null;
	className?: string;
}) {
	return (
		<span
			aria-hidden="true"
			// Initials are decorative: drawn with CSS so they never compete with the button's accessible name.
			data-initials={initials(name)}
			className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-[oklch(0.68_0.17_220)] font-semibold text-white after:content-[attr(data-initials)] ${className}`}
		/>
	);
}

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
	{ value: 'light', label: 'Light', icon: Sun },
	{ value: 'dark', label: 'Dark', icon: Moon },
	{ value: 'system', label: 'System', icon: Monitor },
];

export function UserMenu() {
	const user = useUser();
	const theme = usePreferences((s) => s.theme);
	const setTheme = usePreferences((s) => s.setTheme);
	const setShortcutsOpen = useUi((s) => s.setShortcutsOpen);
	const qc = useQueryClient();
	const navigate = useNavigate();
	if (!user) return null;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					type="button"
					aria-label={`Account menu for ${user.name}`}
					className="rounded-full outline-none ring-offset-2 ring-offset-bg focus-visible:ring-2 focus-visible:ring-ring"
				>
					<Avatar name={user.name} />
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-64">
				<div className="flex items-center gap-3 px-2 py-2">
					<Avatar name={user.name} className="size-9 text-xs" />
					<div className="min-w-0 flex-1">
						<div className="truncate font-medium text-fg text-sm">{user.name}</div>
						<div className="truncate text-fg-muted text-xs">{user.email}</div>
					</div>
					<Badge variant={user.role === 'admin' ? 'accent' : 'neutral'} className="capitalize">
						{user.role}
					</Badge>
				</div>
				<DropdownMenuSeparator />
				<DropdownMenuLabel>Theme</DropdownMenuLabel>
				{themes.map((t) => (
					<DropdownMenuItem key={t.value} onSelect={(e) => (e.preventDefault(), setTheme(t.value))}>
						<t.icon /> {t.label}
						{theme === t.value && <Check className="ml-auto text-accent" />}
					</DropdownMenuItem>
				))}
				<DropdownMenuSeparator />
				<DropdownMenuItem asChild>
					<Link to="/account/tokens">
						<KeyRound /> API tokens
					</Link>
				</DropdownMenuItem>
				<DropdownMenuItem asChild>
					<Link to="/account/preferences">
						<SlidersHorizontal /> Preferences
					</Link>
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => setShortcutsOpen(true)} shortcut="?">
					<Keyboard /> Keyboard shortcuts
				</DropdownMenuItem>
				<DropdownMenuItem asChild>
					<a href={guideUrl()} target="_blank" rel="noreferrer">
						<BookOpen /> Beginner's guide
					</a>
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					onSelect={async () => {
						await authApi.signOut().catch(() => {});
						qc.clear();
						navigate({ to: '/login' });
					}}
				>
					<LogOut /> Sign out
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
