import { createFileRoute } from '@tanstack/react-router';
import { Check, Keyboard, Monitor, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import { useUser } from '@/api/hooks/session';
import { Page, PageHeader } from '@/components/PageHeader';
import { OwnerAvatar } from '@/components/semantic/OwnerPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Segmented, Switch } from '@/components/ui/controls';
import { cn } from '@/lib/cn';
import { modKey } from '@/lib/hotkeys';
import { type Theme, usePreferences } from '@/lib/preferences';
import { useUi } from '@/lib/ui-store';

export const Route = createFileRoute('/_app/account/preferences')({
	staticData: { crumb: 'Preferences' },
	component: PreferencesPage,
});

const themes: { value: Theme; label: string; icon: React.ReactNode }[] = [
	{ value: 'light', label: 'Light', icon: <Sun /> },
	{ value: 'dark', label: 'Dark', icon: <Moon /> },
	{ value: 'system', label: 'System', icon: <Monitor /> },
];

function Preview({ dark }: { dark: boolean }) {
	const bg = dark ? '#0b0d12' : '#fafafa';
	const surface = dark ? '#151821' : '#ffffff';
	const line = dark ? '#262b38' : '#e5e7eb';
	return (
		<svg viewBox="0 0 120 72" className="h-full w-full" aria-hidden="true">
			<rect width="120" height="72" fill={bg} />
			<rect x="0" y="0" width="28" height="72" fill={surface} />
			<rect x="6" y="8" width="16" height="3" rx="1.5" fill="#6366f1" />
			{[18, 25, 32, 39].map((y) => (
				<rect key={y} x="6" y={y} width="14" height="2.5" rx="1.25" fill={line} />
			))}
			<rect x="36" y="10" width="76" height="24" rx="3" fill={surface} stroke={line} />
			<rect x="36" y="40" width="36" height="24" rx="3" fill={surface} stroke={line} />
			<rect x="76" y="40" width="36" height="24" rx="3" fill={surface} stroke={line} />
			<rect x="42" y="16" width="30" height="3" rx="1.5" fill={dark ? '#e5e7eb' : '#111827'} />
			<rect x="42" y="23" width="44" height="2.5" rx="1.25" fill={line} />
		</svg>
	);
}

function PreferencesPage() {
	const user = useUser();
	const { theme, setTheme, density, setDensity, reduceMotion, setReduceMotion } = usePreferences();
	const setShortcutsOpen = useUi((s) => s.setShortcutsOpen);
	return (
		<Page className="max-w-3xl">
			<PageHeader
				icon={<SlidersHorizontal />}
				title="Preferences"
				description="Personal settings for this browser."
			/>
			<div className="space-y-6">
				<Card className="flex items-center gap-4 p-5">
					<OwnerAvatar name={user?.name} kind="user" size="md" />
					<div className="min-w-0 flex-1">
						<div className="font-semibold">{user?.name}</div>
						<div className="text-fg-muted text-sm">{user?.email}</div>
					</div>
					<Badge variant={user?.role === 'admin' ? 'accent' : 'neutral'}>
						{user?.role === 'admin' ? 'Admin' : 'Viewer'}
					</Badge>
				</Card>

				<Card className="p-5">
					<h2 className="font-medium">Appearance</h2>
					<div role="radiogroup" aria-label="Theme" className="mt-4 grid grid-cols-3 gap-3">
						{themes.map((t) => {
							const active = theme === t.value;
							return (
								<button
									key={t.value}
									type="button"
									role="radio"
									aria-checked={active}
									onClick={() => setTheme(t.value)}
									className="group text-left outline-none"
								>
									<div
										className={cn(
											'relative aspect-[5/3] overflow-hidden rounded-lg border-2 transition-[border-color,box-shadow]',
											active
												? 'border-accent shadow-md'
												: 'border-border group-hover:border-border-strong group-focus-visible:border-ring',
										)}
									>
										{t.value === 'system' ? (
											<div className="flex h-full">
												<div className="h-full w-1/2 overflow-hidden">
													<div className="h-full w-[200%]">
														<Preview dark={false} />
													</div>
												</div>
												<div className="h-full w-1/2 overflow-hidden">
													<div className="-ml-[100%] h-full w-[200%]">
														<Preview dark />
													</div>
												</div>
											</div>
										) : (
											<Preview dark={t.value === 'dark'} />
										)}
										{active && (
											<span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-accent text-accent-fg">
												<Check className="size-3" />
											</span>
										)}
									</div>
									<div className="mt-2 flex items-center gap-1.5 text-sm [&_svg]:size-4 [&_svg]:text-fg-muted">
										{t.icon}
										{t.label}
									</div>
								</button>
							);
						})}
					</div>
					<div className="mt-6 divide-y divide-border border-border border-t">
						<Row label="Density" hint="Compact fits more rows on screen.">
							<Segmented
								value={density}
								onChange={setDensity}
								options={[
									{ value: 'comfortable', label: 'Comfortable' },
									{ value: 'compact', label: 'Compact' },
								]}
							/>
						</Row>
						<Row
							label="Reduce motion"
							hint="Turns off layout and page animations. Your system setting is always respected."
						>
							<Switch checked={reduceMotion} onCheckedChange={setReduceMotion} aria-label="Reduce motion" />
						</Row>
					</div>
				</Card>

				<Card className="p-5">
					<Row
						label="Keyboard shortcuts"
						hint={`Press ? anywhere to see them. ${modKey} K opens the command palette.`}
					>
						<Button variant="secondary" onClick={() => setShortcutsOpen(true)}>
							<Keyboard /> View shortcuts
						</Button>
					</Row>
				</Card>
			</div>
		</Page>
	);
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
	return (
		<div className="flex items-center gap-4 py-4 first:pt-4 last:pb-0">
			<div className="min-w-0 flex-1">
				<div className="font-medium text-sm">{label}</div>
				{hint && <div className="text-fg-muted text-sm">{hint}</div>}
			</div>
			{children}
		</div>
	);
}
