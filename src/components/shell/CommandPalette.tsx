import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Command } from 'cmdk';
import {
	ArrowRight,
	CornerDownLeft,
	Keyboard,
	LogOut,
	MessageSquarePlus,
	Monitor,
	Moon,
	Play,
	Search,
	Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Dialog as D } from 'radix-ui';
import { useDeferredValue, useState } from 'react';
import { toast } from 'sonner';
import { useRunCompilation } from '@/api/hooks/compilation';
import { useGlobalSearch } from '@/api/hooks/search';
import { authApi, usePermission } from '@/api/hooks/session';
import { Kbd } from '@/components/ui/badge';
import { EntityIcon, inspectorKindFor, metaFor } from '@/lib/entities';
import { modKey, useHotkey } from '@/lib/hotkeys';
import { ease } from '@/lib/motion';
import { usePreferences } from '@/lib/preferences';
import { useUi } from '@/lib/ui-store';
import { accountNav } from './nav';
import { useVisibleNav } from './Sidebar';

const itemClass =
	'group flex h-9 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 text-sm text-fg-muted outline-none data-[selected=true]:bg-muted data-[selected=true]:text-fg [&_svg]:size-4 [&_svg]:shrink-0';
const groupClass =
	'[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-[0.6875rem] [&_[cmdk-group-heading]]:text-fg-subtle [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider';

export function CommandPalette() {
	const open = useUi((s) => s.commandOpen);
	const setOpen = useUi((s) => s.setCommandOpen);
	const setShortcutsOpen = useUi((s) => s.setShortcutsOpen);
	const inspect = useUi((s) => s.inspect);
	const navigate = useNavigate();
	const qc = useQueryClient();
	const can = usePermission();
	const groups = useVisibleNav();
	const setTheme = usePreferences((s) => s.setTheme);
	const run = useRunCompilation();
	const [query, setQuery] = useState('');
	const deferred = useDeferredValue(query);
	const results = useGlobalSearch(deferred, { description: false, synonyms: true }, open);

	useHotkey('mod+k', () => setOpen(!useUi.getState().commandOpen), { allowInInputs: true });
	useHotkey('/', () => setOpen(true));

	const close = () => {
		setOpen(false);
		setQuery('');
	};
	const go = (to: string, search?: Record<string, unknown>) => {
		close();
		navigate({ to, search: search as never });
	};

	const hits = (results.data ?? []).slice(0, 12);

	return (
		<D.Root open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
			<AnimatePresence>
				{open && (
					<D.Portal forceMount>
						<D.Overlay asChild forceMount>
							<motion.div
								className="fixed inset-0 z-50 bg-[oklch(0.15_0.02_275/0.32)] backdrop-blur-[2px]"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
								transition={{ duration: 0.15 }}
							/>
						</D.Overlay>
						<D.Content asChild forceMount aria-describedby={undefined}>
							<motion.div
								initial={{ opacity: 0, scale: 0.97, x: '-50%', y: -6 }}
								animate={{ opacity: 1, scale: 1, x: '-50%', y: 0 }}
								exit={{ opacity: 0, scale: 0.98, x: '-50%', transition: { duration: 0.1 } }}
								transition={{ duration: 0.22, ease: ease.out }}
								className="fixed top-[14vh] left-1/2 z-50 w-[calc(100vw-2rem)] max-w-xl overflow-hidden rounded-xl border border-border bg-surface-raised shadow-xl"
							>
								<D.Title className="sr-only">Command palette</D.Title>
								<Command label="Command palette" shouldFilter={true} loop className="flex flex-col">
									<div className="flex items-center gap-2.5 border-border border-b px-4">
										<Search className="size-4 text-fg-subtle" />
										<Command.Input
											value={query}
											onValueChange={setQuery}
											placeholder="Search terms, tables, columns… or type a command"
											className="h-12 flex-1 bg-transparent text-[0.9375rem] text-fg outline-none placeholder:text-fg-subtle"
										/>
										<Kbd>Esc</Kbd>
									</div>
									<Command.List className="max-h-[min(60vh,440px)] overflow-y-auto overscroll-contain p-1.5 [&_[cmdk-list-sizer]]:flex [&_[cmdk-list-sizer]]:flex-col [&_[cmdk-list-sizer]]:gap-1">
										<Command.Empty className="px-3 py-8 text-center text-fg-muted text-sm">
											{results.isFetching ? 'Searching…' : 'No results. Try a different word.'}
										</Command.Empty>

										{hits.length > 0 && (
											<Command.Group heading="Model" className={groupClass}>
												{hits.map((h) => {
													const crumbs = (h.breadcrumbs ?? []).map((b) => b.name).join(' / ');
													return (
														<Command.Item
															key={`${h.type}-${h.id}`}
															value={`${h.name} ${h.type} ${h.id} ${h.synonyms?.join(' ') ?? ''}`}
															className={itemClass}
															onSelect={() => {
																const kind = inspectorKindFor(h.type);
																close();
																if (h.type === 'Term')
																	navigate({ to: '/glossary/$termId', params: { termId: h.id } });
																else if (kind)
																	inspect({
																		kind,
																		id: h.id,
																		hint: {
																			schemaId:
																				kind === 'table' || kind === 'view'
																					? (h.parent_id ?? undefined)
																					: undefined,
																			tableId: kind === 'column' ? (h.parent_id ?? undefined) : undefined,
																			termId:
																				kind === 'column-attribute' || kind === 'sql-attribute'
																					? (h.parent_id ?? undefined)
																					: undefined,
																		},
																	});
																else navigate({ to: '/catalog', search: { node: h.id } as never });
															}}
														>
															<EntityIcon type={h.type} boxed />
															<span className="truncate text-fg">{h.name}</span>
															<span className="truncate text-fg-subtle text-xs">{crumbs}</span>
															<span className="ml-auto shrink-0 text-fg-subtle text-xs">
																{metaFor(h.type).label}
															</span>
														</Command.Item>
													);
												})}
												{deferred.trim().length >= 2 && (
													<Command.Item
														value={`search everything ${deferred}`}
														className={itemClass}
														onSelect={() => go('/search', { q: deferred })}
													>
														<Search /> <span>Search everything for “{deferred}”</span>
														<ArrowRight className="ml-auto" />
													</Command.Item>
												)}
											</Command.Group>
										)}

										<Command.Group heading="Actions" className={groupClass}>
											{can('chat', 'use') && (
												<Command.Item
													value="ask a question new chat"
													className={itemClass}
													onSelect={() => go('/ask', { new: true, q: query || undefined })}
												>
													<MessageSquarePlus /> Ask a question{query ? ` “${query}”` : ''}
												</Command.Item>
											)}
											{can('semanticCompilation', 'manage') && (
												<Command.Item
													value="run ontology generation compile"
													className={itemClass}
													onSelect={() => {
														close();
														run.mutate(true, { onSuccess: () => toast.success('Generation started') });
													}}
												>
													<Play /> Run ontology generation
												</Command.Item>
											)}
											<Command.Item
												value="theme light"
												className={itemClass}
												onSelect={() => (setTheme('light'), close())}
											>
												<Sun /> Switch to light theme
											</Command.Item>
											<Command.Item
												value="theme dark"
												className={itemClass}
												onSelect={() => (setTheme('dark'), close())}
											>
												<Moon /> Switch to dark theme
											</Command.Item>
											<Command.Item
												value="theme system"
												className={itemClass}
												onSelect={() => (setTheme('system'), close())}
											>
												<Monitor /> Use system theme
											</Command.Item>
											<Command.Item
												value="keyboard shortcuts help"
												className={itemClass}
												onSelect={() => (close(), setShortcutsOpen(true))}
											>
												<Keyboard /> Keyboard shortcuts
											</Command.Item>
											<Command.Item
												value="sign out log out"
												className={itemClass}
												onSelect={async () => {
													close();
													await authApi.signOut().catch(() => {});
													qc.clear();
													navigate({ to: '/login' });
												}}
											>
												<LogOut /> Sign out
											</Command.Item>
										</Command.Group>

										{groups.map((g) => (
											<Command.Group key={g.label} heading={`Go to · ${g.label}`} className={groupClass}>
												{g.items.map((i) => (
													<Command.Item
														key={i.to}
														value={`go ${i.label} ${i.description ?? ''}`}
														className={itemClass}
														onSelect={() => go(i.to)}
													>
														<i.icon />
														<span className="text-fg">{i.label}</span>
														<span className="truncate text-fg-subtle text-xs">{i.description}</span>
														{i.keys && (
															<span className="ml-auto flex gap-0.5">
																{i.keys.split(' ').map((k, n) => (
																	<Kbd key={`${k}${n}`}>{k.toUpperCase()}</Kbd>
																))}
															</span>
														)}
													</Command.Item>
												))}
											</Command.Group>
										))}
										<Command.Group heading="Go to · Account" className={groupClass}>
											{accountNav.map((i) => (
												<Command.Item
													key={i.to}
													value={`go ${i.label}`}
													className={itemClass}
													onSelect={() => go(i.to)}
												>
													<i.icon /> <span className="text-fg">{i.label}</span>
												</Command.Item>
											))}
										</Command.Group>
									</Command.List>
									<div className="flex items-center gap-3 border-border border-t bg-bg-subtle/60 px-4 py-2 text-fg-subtle text-xs">
										<span className="flex items-center gap-1">
											<Kbd>↑</Kbd>
											<Kbd>↓</Kbd> to move
										</span>
										<span className="flex items-center gap-1">
											<Kbd>
												<CornerDownLeft className="size-3" />
											</Kbd>{' '}
											to select
										</span>
										<span className="ml-auto flex items-center gap-1">
											<Kbd>{modKey}</Kbd>
											<Kbd>K</Kbd> to toggle
										</span>
									</div>
								</Command>
							</motion.div>
						</D.Content>
					</D.Portal>
				)}
			</AnimatePresence>
		</D.Root>
	);
}
