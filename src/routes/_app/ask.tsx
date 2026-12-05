import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import {
	AlertTriangle,
	ArrowUp,
	MessageSquarePlus,
	MessagesSquare,
	MoreHorizontal,
	PanelLeft,
	Pencil,
	Sparkles,
	Square,
	Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import {
	createConversation,
	useConversation,
	useConversations,
	useDeleteConversation,
	useRenameConversation,
} from '@/api/hooks/chat';
import { usePermission, useUser } from '@/api/hooks/session';
import { qk } from '@/api/keys';
import { EmptyState } from '@/components/EmptyState';
import { HelpLink } from '@/components/HelpLink';
import { LogoMark } from '@/components/Logo';
import { InlineEdit } from '@/components/semantic/InlineEdit';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/card';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { Tooltip } from '@/components/ui/tooltip';
import { ChartView, Markdown, ResultTabs, StepTimeline } from '@/features/ask/parts';
import { chartCache, type Turn, turnsFromMessages, useChatStream } from '@/features/ask/useChat';
import { cn } from '@/lib/cn';
import { initials, timeAgo } from '@/lib/format';
import { modKey } from '@/lib/hotkeys';
import { spring } from '@/lib/motion';

const search = z.object({
	c: z.string().optional().catch(undefined),
	q: z.string().optional().catch(undefined),
	new: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute('/_app/ask')({
	staticData: { crumb: 'Ask' },
	validateSearch: search,
	component: AskPage,
});

const STARTERS = [
	{ q: 'Which products bring in the most revenue?', hint: 'Ranks stock items by invoiced revenue' },
	{ q: 'Which stock items need reordering?', hint: 'Compares on-hand stock to reorder levels' },
	{ q: 'How many customers are on credit hold?', hint: 'A single certified number' },
	{ q: 'What is the return on ad spend by product?', hint: 'Joins marketing and sales data' },
];

function AskPage() {
	const s = Route.useSearch();
	const navigate = Route.useNavigate();
	const can = usePermission();
	const convs = useConversations();
	const conv = useConversation(s.c);
	const chat = useChatStream();
	const qc = useQueryClient();
	const [sidebar, setSidebar] = useState(true);
	const [draft, setDraft] = useState('');
	const scroller = useRef<HTMLDivElement>(null);
	const autoSent = useRef<string | null>(null);

	const stored = useMemo(() => turnsFromMessages(conv.data?.messages), [conv.data]);
	const live = chat.live && chat.live.conversationId === (s.c ?? null) ? chat.live : null;
	// Hide the stored, still-unanswered question that the live turn is answering.
	const turns: Turn[] = useMemo(() => {
		const base = live && stored.length && !stored[stored.length - 1]!.answer ? stored.slice(0, -1) : stored;
		return live ? [...base, live] : base;
	}, [stored, live]);

	const ask = async (question: string) => {
		const q = question.trim();
		if (!q || chat.streaming) return;
		setDraft('');
		let id = s.c ?? null;
		if (!id) {
			try {
				const c = await createConversation(q.length > 60 ? `${q.slice(0, 57)}…` : q);
				id = c.id;
				qc.invalidateQueries({ queryKey: qk.conversations });
				navigate({ search: { c: id }, replace: !!s.q });
			} catch (e) {
				toast.error('Could not start a conversation', { description: (e as Error).message });
				return;
			}
		}
		chat.send(q, id);
	};

	// Deep links: /ask?new=true&q=… starts a fresh conversation with that question.
	useEffect(() => {
		if (s.q && autoSent.current !== s.q) {
			autoSent.current = s.q;
			if (s.new || !s.c) {
				navigate({ search: {}, replace: true });
				setTimeout(() => ask(s.q!), 0);
			} else setDraft(s.q);
		} else if (s.new && !s.q && s.c) navigate({ search: {}, replace: true });
	}, [s.q, s.new]);

	// Re-attach to an answer still being generated (e.g. after a reload).
	useEffect(() => {
		if (conv.data?.running && s.c && !chat.live) {
			const last = conv.data.messages?.filter((m) => m.role === 'user').at(-1);
			chat.attach(s.c, last?.content ?? '');
		}
	}, [conv.data?.running, s.c]);

	useEffect(() => {
		scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
	}, [turns.length, live?.steps.length, live?.answer, live?.chart]);

	if (!can('chat', 'use'))
		return (
			<div className="grid h-full place-items-center">
				<EmptyState icon={<MessagesSquare />} title="Ask isn't available for your role" />
			</div>
		);

	return (
		<div className="flex h-full min-h-0">
			<AnimatePresence initial={false}>
				{sidebar && (
					<motion.aside
						initial={{ width: 0, opacity: 0 }}
						animate={{ width: 264, opacity: 1 }}
						exit={{ width: 0, opacity: 0 }}
						transition={spring.snappy}
						className="flex shrink-0 flex-col overflow-hidden border-border border-r bg-bg-subtle max-md:hidden"
					>
						<div className="p-3">
							<Button
								variant="secondary"
								className="w-full justify-start"
								onClick={() => navigate({ search: {} })}
							>
								<MessageSquarePlus /> New question
							</Button>
						</div>
						<nav aria-label="Conversations" className="flex-1 overflow-y-auto px-2 pb-3">
							{convs.isLoading &&
								[0, 1, 2].map((i) => (
									<div key={i} className="p-2">
										<Skeleton className="h-4" />
									</div>
								))}
							{convs.data?.map((c) => (
								<ConversationRow
									key={c.id}
									id={c.id}
									title={c.title}
									at={c.updated_at}
									active={c.id === s.c}
									streaming={chat.streaming && chat.live?.conversationId === c.id}
								/>
							))}
							{convs.data && !convs.data.length && (
								<p className="px-2 py-4 text-center text-fg-subtle text-xs">
									Your conversations appear here.
								</p>
							)}
						</nav>
					</motion.aside>
				)}
			</AnimatePresence>

			<div className="relative flex min-w-0 flex-1 flex-col">
				<div className="absolute top-3 left-3 z-10 max-md:hidden">
					<Tooltip content={sidebar ? 'Hide conversations' : 'Show conversations'}>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Toggle conversations"
							onClick={() => setSidebar(!sidebar)}
						>
							<PanelLeft />
						</Button>
					</Tooltip>
				</div>
				<div ref={scroller} className="flex-1 overflow-y-auto">
					<div className="@container mx-auto w-full max-w-3xl px-6 pt-10 pb-6">
						{s.c && conv.isLoading ? (
							<div className="space-y-4">
								<Skeleton className="ml-auto h-10 w-2/3 rounded-2xl" />
								<Skeleton className="h-24 rounded-xl" />
							</div>
						) : !turns.length ? (
							<Welcome onAsk={ask} />
						) : (
							<div className="space-y-10">
								{turns.map((t, i) => (
									// Keyed by position: when a finished live answer is swapped for its saved copy,
									// the view stays mounted, so an open SQL or data panel stays open.
									<TurnView key={`${s.c ?? 'new'}-${i}`} turn={t} onRetry={() => ask(t.question)} />
								))}
							</div>
						)}
					</div>
				</div>
				<Composer
					value={draft}
					onChange={setDraft}
					onSubmit={() => ask(draft)}
					streaming={chat.streaming && !!live}
					onStop={chat.stop}
				/>
			</div>
		</div>
	);
}

function ConversationRow({
	id,
	title,
	at,
	active,
	streaming,
}: {
	id: string;
	title: string;
	at: string;
	active: boolean;
	streaming: boolean;
}) {
	const rename = useRenameConversation();
	const del = useDeleteConversation();
	const navigate = Route.useNavigate();
	const [editing, setEditing] = useState(false);
	return (
		<div
			className={cn(
				'group relative flex items-center rounded-lg',
				active ? 'bg-surface shadow-sm ring-1 ring-border' : 'hover:bg-muted',
			)}
		>
			{editing ? (
				<div className="flex-1 px-2 py-1.5">
					<InlineEdit
						label="title"
						value={title}
						startEditing
						onSave={(t) => rename.mutateAsync({ id, title: t }).then(() => setEditing(false))}
						textClassName="text-sm"
					/>
				</div>
			) : (
				<Link to="/ask" search={{ c: id }} className="min-w-0 flex-1 px-2.5 py-2">
					<div className={cn('truncate text-sm', active ? 'font-medium text-fg' : 'text-fg-muted')}>
						{title}
					</div>
					<div className="flex items-center gap-1.5 text-fg-subtle text-xs">
						{streaming && <span className="size-1.5 animate-pulse rounded-full bg-accent" />}
						{streaming ? 'Answering…' : timeAgo(at)}
					</div>
				</Link>
			)}
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={`Actions for ${title}`}
						className="mr-1 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
					>
						<MoreHorizontal />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					<DropdownMenuItem onSelect={() => setEditing(true)}>
						<Pencil /> Rename
					</DropdownMenuItem>
					<DropdownMenuItem
						destructive
						onSelect={() =>
							del.mutate(id, {
								onSuccess: () => {
									if (active) navigate({ search: {} });
									toast('Conversation deleted');
								},
							})
						}
					>
						<Trash2 /> Delete
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}

function Welcome({ onAsk }: { onAsk: (q: string) => void }) {
	const user = useUser();
	return (
		<div className="pt-8 text-center">
			<motion.div
				initial={{ scale: 0.8, opacity: 0 }}
				animate={{ scale: 1, opacity: 1 }}
				transition={spring.smooth}
				className="inline-block"
			>
				<LogoMark className="size-12" />
			</motion.div>
			<h1 className="mt-4 font-semibold text-2xl tracking-tight">
				{user?.name ? `What do you want to know, ${user.name.split(' ')[0]}?` : 'What do you want to know?'}
			</h1>
			<p className="mx-auto mt-2 max-w-md text-fg-muted text-sm">
				Ask in plain language. Answers use your certified terms and metrics, and always show the SQL behind
				them.
			</p>
			<HelpLink page="Asking-Questions" className="mt-2">
				Tips for good questions
			</HelpLink>
			<div className="mt-8 grid gap-2 text-left @xl:grid-cols-2">
				{STARTERS.map((st, i) => (
					<motion.button
						key={st.q}
						type="button"
						initial={{ opacity: 0, y: 8 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ ...spring.snappy, delay: 0.05 + i * 0.04 }}
						onClick={() => onAsk(st.q)}
						className="group rounded-xl border border-border bg-surface p-3.5 text-left shadow-sm transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-md"
					>
						<div className="flex items-start gap-2 font-medium text-sm">
							<Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" />
							{st.q}
						</div>
						<div className="mt-1 pl-5.5 text-fg-subtle text-xs">{st.hint}</div>
					</motion.button>
				))}
			</div>
		</div>
	);
}

function TurnView({ turn, onRetry }: { turn: Turn; onRetry: () => void }) {
	const user = useUser();
	const chart = turn.chart ?? (turn.answer ? chartCache.get(turn.answer) : undefined);
	const streaming = turn.status === 'streaming';
	return (
		<motion.article
			initial={{ opacity: 0, y: 8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring.snappy}
			className="space-y-4"
		>
			{turn.question && (
				<div className="flex items-start justify-end gap-2.5">
					<div className="max-w-[85%] rounded-2xl rounded-tr-md bg-accent px-4 py-2.5 text-accent-fg text-sm shadow-sm">
						{turn.question}
					</div>
					<span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted font-semibold text-[0.625rem] text-fg-muted">
						{initials(user?.name)}
					</span>
				</div>
			)}
			<div className="flex items-start gap-2.5">
				<span className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-surface">
					<LogoMark className="size-4" />
				</span>
				<div className="min-w-0 flex-1 space-y-3">
					{(streaming || turn.steps.length > 0) && <StepTimeline steps={turn.steps} streaming={streaming} />}
					{turn.answer && <Markdown text={turn.answer} />}
					{chart && <ChartView spec={chart} />}
					{!streaming && <ResultTabs sql={turn.sql} rows={turn.rows} />}
					{turn.status === 'error' && (
						<div className="flex items-start gap-2 rounded-lg bg-danger-soft p-3 text-sm">
							<AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
							<div className="flex-1">
								<div className="font-medium">Couldn't answer that</div>
								<div className="text-fg-muted">{turn.error}</div>
							</div>
							<Button variant="secondary" size="xs" onClick={onRetry}>
								Retry
							</Button>
						</div>
					)}
					{turn.status === 'cancelled' && <p className="text-fg-subtle text-sm italic">Stopped.</p>}
				</div>
			</div>
		</motion.article>
	);
}

function Composer({
	value,
	onChange,
	onSubmit,
	streaming,
	onStop,
}: {
	value: string;
	onChange: (v: string) => void;
	onSubmit: () => void;
	streaming: boolean;
	onStop: () => void;
}) {
	const ref = useRef<HTMLTextAreaElement>(null);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		el.style.height = 'auto';
		el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
	}, [value]);
	useEffect(() => ref.current?.focus(), []);
	return (
		<div className="border-border border-t bg-bg/80 px-6 py-4 backdrop-blur">
			<form
				className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-border bg-surface p-2 shadow-sm transition-shadow focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15"
				onSubmit={(e) => {
					e.preventDefault();
					onSubmit();
				}}
			>
				<textarea
					ref={ref}
					rows={1}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
							e.preventDefault();
							onSubmit();
						}
					}}
					placeholder="Ask a question about your data…"
					aria-label="Your question"
					className="max-h-[200px] min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-[0.9375rem] outline-none placeholder:text-fg-subtle"
				/>
				{streaming ? (
					<Tooltip content="Stop">
						<Button
							type="button"
							size="icon"
							variant="secondary"
							aria-label="Stop answering"
							onClick={onStop}
							className="rounded-xl"
						>
							<Square className="fill-current" />
						</Button>
					</Tooltip>
				) : (
					<Tooltip content="Send" shortcut={['↵']}>
						<Button
							type="submit"
							size="icon"
							aria-label="Send"
							disabled={!value.trim()}
							className="rounded-xl"
						>
							<ArrowUp />
						</Button>
					</Tooltip>
				)}
			</form>
			<p className="mx-auto mt-2 max-w-3xl text-center text-fg-subtle text-xs">
				Shift+↵ for a new line · {modKey} K to search the model · Answers can be wrong; check the SQL.
			</p>
		</div>
	);
}
