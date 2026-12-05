import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import {
	ArrowRight,
	BadgeCheck,
	BookOpenText,
	Bot,
	Check,
	CheckCheck,
	Database,
	FileStack,
	MessagesSquare,
	Network,
	Play,
	PlugZap,
	Sigma,
	Sparkles,
	UserPlus,
	Waypoints,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useConnections, useTokens } from '@/api/hooks/admin';
import { useDatabases } from '@/api/hooks/catalog';
import { useConversations } from '@/api/hooks/chat';
import { useCompilationStatus, useRunCompilation } from '@/api/hooks/compilation';
import { useSemanticGraph } from '@/api/hooks/graph';
import { usePermission, useUser } from '@/api/hooks/session';
import { fetchTerms, useTermStats } from '@/api/hooks/terms';
import type { TermListItem } from '@/api/types';
import { HelpLink } from '@/components/HelpLink';
import { Page } from '@/components/PageHeader';
import { CertBadge } from '@/components/semantic/CertBadge';
import { OwnerChip } from '@/components/semantic/OwnerPicker';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, Skeleton } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { formatNumber, pct, timeAgo } from '@/lib/format';
import { fadeUp, stagger } from '@/lib/motion';
import { config } from '@/lib/runtime-config';
import { useUi } from '@/lib/ui-store';

export const Route = createFileRoute('/_app/')({
	staticData: { crumb: 'Overview' },
	component: Overview,
});

function greeting() {
	const h = new Date().getHours();
	return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function useModelCounts() {
	return useQuery({
		queryKey: ['terms', 'model-counts'],
		queryFn: async () => {
			const res = (await fetchTerms({ limit: 100 })) as { total: number } & Record<
				string,
				{ count: number }[] | undefined
			>;
			const sum = (k: string) => (res[k] ?? []).reduce((n, c) => n + c.count, 0);
			return { attributes: sum('column_attribute_counts'), metrics: sum('sql_attribute_counts') };
		},
	});
}

function Overview() {
	const user = useUser();
	const can = usePermission();
	const stats = useTermStats();
	const counts = useModelCounts();
	const graph = useSemanticGraph();

	return (
		<Page wide className="max-w-[1400px]">
			<motion.div
				variants={stagger(0.05)}
				initial="hidden"
				animate="show"
				className="@container grid grid-cols-1 gap-5"
			>
				<motion.div variants={fadeUp} className="flex flex-wrap items-end gap-3 pb-1">
					<div className="flex-1">
						<h1 className="font-semibold text-2xl tracking-tight">
							{greeting()}, {user?.name?.split(' ')[0]}
						</h1>
						<p className="mt-1 text-fg-muted">
							Here's how your ontology is doing
							{config.environmentLabel ? ` in ${config.environmentLabel}` : ''}.
						</p>
						<p className="mt-1 text-fg-muted text-sm">
							New here? <HelpLink>Read the beginner's guide</HelpLink>
						</p>
					</div>
					<Button variant="secondary" asChild>
						<Link to="/graph">
							<Network /> Explore graph
						</Link>
					</Button>
					{can('chat', 'use') && (
						<Button asChild>
							<Link to="/ask" search={{ new: true } as never}>
								<MessagesSquare /> Ask a question
							</Link>
						</Button>
					)}
				</motion.div>

				<GettingStarted />

				<motion.div variants={fadeUp} className="grid grid-cols-1 gap-4 @md:grid-cols-2 @4xl:grid-cols-4">
					<Kpi
						icon={<BookOpenText />}
						tone="e-term"
						label="Business terms"
						value={stats.data?.total}
						to="/glossary"
					/>
					<Kpi
						icon={<Waypoints />}
						tone="e-attribute"
						label="Attributes"
						value={counts.data?.attributes}
						to="/glossary"
					/>
					<Kpi icon={<Sigma />} tone="e-metric" label="Metrics" value={counts.data?.metrics} to="/glossary" />
					<Kpi
						icon={<Network />}
						tone="e-table"
						label="Relationships"
						value={graph.data?.links.length}
						to="/graph"
					/>
				</motion.div>

				<div className="grid grid-cols-1 gap-5 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
					<motion.div variants={fadeUp} className="grid min-w-0 grid-cols-1 content-start gap-5">
						<CertificationCard />
						<ReviewQueue />
					</motion.div>
					<motion.div variants={fadeUp} className="grid min-w-0 grid-cols-1 content-start gap-5">
						<GenerationCard />
						<SourcesCard />
					</motion.div>
				</div>
			</motion.div>
		</Page>
	);
}

function Kpi({
	icon,
	label,
	value,
	to,
	tone,
}: {
	icon: React.ReactNode;
	label: string;
	value?: number;
	to: string;
	tone: string;
}) {
	return (
		<Link to={to} className="group rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
			<Card className="flex items-center gap-4 p-4 transition-all group-hover:-translate-y-0.5 group-hover:border-border-strong group-hover:shadow-md">
				<span
					className="grid size-10 place-items-center rounded-lg [&_svg]:size-5"
					style={{
						background: `color-mix(in oklch, var(--${tone}) 13%, transparent)`,
						color: `var(--${tone})`,
					}}
				>
					{icon}
				</span>
				<div>
					{value == null ? (
						<Skeleton className="h-7 w-14" />
					) : (
						<div className="font-semibold text-2xl tabular-nums tracking-tight">{formatNumber(value)}</div>
					)}
					<div className="text-fg-muted text-sm">{label}</div>
				</div>
				<ArrowRight className="ml-auto size-4 text-fg-subtle opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
			</Card>
		</Link>
	);
}

function GettingStarted() {
	const can = usePermission();
	const conns = useConnections(can('connection', 'read'));
	const status = useCompilationStatus();
	const stats = useTermStats();
	const convs = useConversations();
	const tokens = useTokens();
	const steps = [
		{
			title: 'Connect a data source',
			body: 'Point Studio at the databases your business runs on.',
			done: (conns.data?.length ?? 0) > 0,
			to: '/admin/connections',
			cta: 'Add connection',
			icon: PlugZap,
		},
		{
			title: 'Generate the ontology',
			body: 'Draft terms, attributes and metrics from metadata and query history.',
			done: !!status.data?.calculated,
			to: '/admin/generation',
			cta: 'Run generation',
			icon: Sparkles,
		},
		{
			title: 'Review and certify',
			body: 'Have experts confirm definitions so they are trusted and protected.',
			done: !!stats.data && stats.data.certified >= Math.max(1, stats.data.total * 0.5),
			to: '/review',
			cta: 'Start reviewing',
			icon: CheckCheck,
		},
		{
			title: 'Ask a question',
			body: 'Check that answers come back right using the business language.',
			done: (convs.data?.length ?? 0) > 0,
			to: '/ask',
			cta: 'Ask now',
			icon: MessagesSquare,
		},
		{
			title: 'Connect your agents',
			body: 'Create an API token for MCP clients and other agents.',
			done: (tokens.data?.length ?? 0) > 0,
			to: '/account/tokens',
			cta: 'Create token',
			icon: Bot,
		},
	];
	const loading = conns.isLoading || status.isLoading || stats.isLoading;
	const doneCount = steps.filter((s) => s.done).length;
	if (loading || doneCount === steps.length) return null;
	const nextIdx = steps.findIndex((s) => !s.done);

	return (
		<motion.div variants={fadeUp}>
			<Card className="overflow-hidden">
				<CardHeader
					title="Get your ontology production-ready"
					description={`${doneCount} of ${steps.length} steps complete`}
					actions={
						<div className="flex gap-1" aria-hidden="true">
							{steps.map((s, i) => (
								<span
									key={s.title}
									className={cn(
										'h-1.5 w-6 rounded-full',
										s.done ? 'bg-success' : i === nextIdx ? 'bg-accent' : 'bg-muted',
									)}
								/>
							))}
						</div>
					}
				/>
				<ol className="grid grid-cols-1 gap-px border-border border-t bg-border @3xl:grid-cols-5">
					{steps.map((s, i) => (
						<li
							key={s.title}
							className={cn(
								'flex flex-col gap-2 bg-surface p-4',
								s.done && '@max-3xl:flex-row @max-3xl:items-center @max-3xl:py-2.5',
								i === nextIdx && 'bg-accent-soft/30',
							)}
						>
							<div className="flex items-center gap-2">
								<span
									className={cn(
										'grid size-6 place-items-center rounded-full font-semibold text-xs',
										s.done
											? 'bg-success text-white'
											: i === nextIdx
												? 'bg-accent text-accent-fg'
												: 'bg-muted text-fg-muted',
									)}
								>
									{s.done ? <Check className="size-3.5" /> : i + 1}
								</span>
								<s.icon className="size-4 text-fg-subtle" />
							</div>
							<div
								className={cn(
									'font-medium text-sm',
									s.done && 'text-fg-muted line-through decoration-fg-subtle',
								)}
							>
								{s.title}
							</div>
							<p className={cn('flex-1 text-fg-muted text-xs leading-relaxed', s.done && '@max-3xl:hidden')}>
								{s.body}
							</p>
							{!s.done && (
								<Button size="sm" variant={i === nextIdx ? 'primary' : 'secondary'} asChild className="w-fit">
									<Link to={s.to}>
										{s.cta} <ArrowRight />
									</Link>
								</Button>
							)}
						</li>
					))}
				</ol>
			</Card>
		</motion.div>
	);
}

function CertificationCard() {
	const stats = useTermStats();
	const s = stats.data;
	const segs = s
		? [
				{ key: 'certified', label: 'Certified', value: s.certified, cls: 'bg-success' },
				{ key: 'partial', label: 'Partly certified', value: s.partial, cls: 'bg-warning' },
				{ key: 'pending', label: 'Needs review', value: s.pending, cls: 'bg-border-strong' },
			]
		: [];
	return (
		<Card>
			<CardHeader
				icon={<BadgeCheck className="size-4" />}
				title="Certification"
				description="How much of the model has been confirmed by an expert."
				actions={
					s && (
						<span className="font-semibold text-2xl tabular-nums tracking-tight">
							{pct(s.certified, s.total)}
							<span className="text-base text-fg-muted">%</span>
						</span>
					)
				}
			/>
			<div className="px-5 pb-5">
				{!s ? (
					<Skeleton className="h-3 w-full" />
				) : (
					<>
						<div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
							{segs.map((g, i) => (
								<motion.div
									key={g.key}
									className={g.cls}
									initial={{ width: 0 }}
									animate={{ width: `${(g.value / Math.max(s.total, 1)) * 100}%` }}
									transition={{ duration: 0.8, delay: 0.15 + i * 0.1, ease: [0.16, 1, 0.3, 1] }}
								/>
							))}
						</div>
						<div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
							{segs.map((g) => (
								<Link
									key={g.key}
									to="/glossary"
									search={{ cert: [g.key] } as never}
									className="flex items-center gap-2 text-fg-muted hover:text-fg"
								>
									<span className={cn('size-2.5 rounded-full', g.cls)} />
									{g.label} <span className="font-medium text-fg tabular-nums">{g.value}</span>
								</Link>
							))}
						</div>
					</>
				)}
			</div>
		</Card>
	);
}

function ReviewQueue() {
	const q = useQuery({
		queryKey: ['terms', 'review-preview'],
		queryFn: () =>
			fetchTerms({
				filter_certifications: ['pending'],
				limit: 6,
				sort_by: 'column_attributes',
				descending: true,
			}),
	});
	const inspect = useUi((s) => s.inspect);
	const items = (q.data?.terms ?? []) as TermListItem[];
	return (
		<Card>
			<CardHeader
				icon={<CheckCheck className="size-4" />}
				title="Waiting for review"
				description="The most connected uncertified terms. Certifying these has the biggest impact."
				actions={
					<Button size="sm" variant="secondary" asChild>
						<Link to="/review">
							Open inbox <ArrowRight />
						</Link>
					</Button>
				}
			/>
			<div className="px-3 pb-3">
				{q.isLoading && <Skeleton className="m-2 h-40" />}
				{!q.isLoading && !items.length && (
					<p className="px-2 pb-3 text-fg-muted text-sm">Nothing waiting. Nice work.</p>
				)}
				{items.map((t) => (
					<button
						key={t.id}
						type="button"
						onClick={() => inspect({ kind: 'term', id: t.id })}
						className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
					>
						<CertBadge value={t.certification as never} compact />
						<span className="min-w-0 flex-1">
							<span className="block truncate font-medium text-sm">{t.name}</span>
							<span className="block truncate text-fg-muted text-xs">{t.description}</span>
						</span>
						<OwnerChip ownerId={t.owner_id} className="hidden text-fg-muted text-xs sm:inline-flex" />
					</button>
				))}
			</div>
		</Card>
	);
}

function GenerationCard() {
	const can = usePermission();
	const status = useCompilationStatus();
	const run = useRunCompilation();
	const s = status.data;
	return (
		<Card className="relative overflow-hidden">
			{s?.running && (
				<div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-accent/20">
					<div className="h-full w-1/3 animate-[shimmer-bar_1.4s_ease-in-out_infinite] bg-accent" />
				</div>
			)}
			<CardHeader
				icon={<Sparkles className="size-4" />}
				title="Ontology generation"
				description={
					s?.running
						? 'Running now. New terms appear as they are created.'
						: s?.last_success_at
							? `Last completed ${timeAgo(s.last_success_at)}.`
							: 'Not generated yet.'
				}
			/>
			<div className="flex items-center gap-2 px-5 pb-5">
				{can('semanticCompilation', 'manage') ? (
					<>
						<Button
							loading={run.isPending}
							disabled={s?.running}
							onClick={() =>
								run.mutate(true, {
									onSuccess: () =>
										toast.success('Generation started', {
											description: 'You can keep working while it runs.',
										}),
								})
							}
						>
							<Play /> {s?.running ? 'Running…' : 'Run now'}
						</Button>
						<Button variant="ghost" asChild>
							<Link to="/admin/generation">Settings</Link>
						</Button>
					</>
				) : (
					<p className="text-fg-muted text-sm">Ask an administrator to run generation.</p>
				)}
			</div>
		</Card>
	);
}

function SourcesCard() {
	const dbs = useDatabases();
	const can = usePermission();
	return (
		<Card>
			<CardHeader
				icon={<Database className="size-4" />}
				title="Data sources"
				actions={
					can('connection', 'manage') && (
						<Button size="sm" variant="ghost" asChild>
							<Link to="/admin/connections">Manage</Link>
						</Button>
					)
				}
			/>
			<div className="grid gap-1 px-3 pb-3">
				{dbs.isLoading && <Skeleton className="m-2 h-16" />}
				{dbs.data?.map((d) => (
					<Link
						key={d.id}
						to="/catalog"
						search={{ node: d.id } as never}
						className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted/60"
					>
						<span className="grid size-8 place-items-center rounded-lg bg-e-database/12 text-e-database">
							<Database className="size-4" />
						</span>
						<span className="min-w-0 flex-1">
							<span className="block truncate font-medium text-sm">{d.name}</span>
							<span className="block text-fg-muted text-xs">
								{(d as { dialect?: string }).dialect ?? 'database'} · {d.num_of_schemas} schemas
							</span>
						</span>
					</Link>
				))}
				{can('modelInterchange', 'import') && (
					<Link
						to="/admin/interchange"
						className="flex items-center gap-3 rounded-lg px-2 py-2 text-fg-muted text-sm hover:bg-muted/60 hover:text-fg"
					>
						<span className="grid size-8 place-items-center rounded-lg border border-border border-dashed">
							<FileStack className="size-4" />
						</span>
						Import a model from another environment
					</Link>
				)}
				{can('group', 'manage') && (
					<Link
						to="/admin/users"
						className="flex items-center gap-3 rounded-lg px-2 py-2 text-fg-muted text-sm hover:bg-muted/60 hover:text-fg"
					>
						<span className="grid size-8 place-items-center rounded-lg border border-border border-dashed">
							<UserPlus className="size-4" />
						</span>
						Invite a teammate to review
					</Link>
				)}
			</div>
		</Card>
	);
}
