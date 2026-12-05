import { createFileRoute } from '@tanstack/react-router';
import {
	CircleAlert,
	CircleCheck,
	Clock,
	Flag,
	LoaderCircle,
	Play,
	RotateCcw,
	Settings2,
	Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useFeatureFlags, useSetFlag, useSetSqlTimeout, useSqlTimeout } from '@/api/hooks/admin';
import { useDatabases } from '@/api/hooks/catalog';
import { useCompilationStatus, useResetCompilation, useRunCompilation } from '@/api/hooks/compilation';
import { usePermission } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Page, PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, Skeleton } from '@/components/ui/card';
import { Select, Switch } from '@/components/ui/controls';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { formatDate, timeAgo } from '@/lib/format';

export const Route = createFileRoute('/_app/admin/generation')({
	staticData: { crumb: 'Generation' },
	component: Generation,
});

function elapsed(from?: string | null) {
	if (!from) return '';
	const s = Math.max(0, Math.round((Date.now() - new Date(from).getTime()) / 1000));
	return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

function useTicker(on: boolean) {
	const [, set] = useState(0);
	useEffect(() => {
		if (!on) return;
		const t = setInterval(() => set((n) => n + 1), 1000);
		return () => clearInterval(t);
	}, [on]);
}

function Generation() {
	const can = usePermission();
	const status = useCompilationStatus();
	const run = useRunCompilation();
	const reset = useResetCompilation();
	const dbs = useDatabases();
	const [resetOpen, setResetOpen] = useState(false);
	const [resetDb, setResetDb] = useState('__all');
	const s = status.data;
	useTicker(!!s?.running);
	const manage = can('semanticCompilation', 'manage');

	return (
		<Page>
			<PageHeader
				icon={<Sparkles />}
				title="Generation"
				description="Generation reads your schemas, sample values and query history to draft terms, attributes, relationships and metrics. Certified items are never overwritten."
				actions={
					manage && (
						<>
							<Button variant="secondary" onClick={() => setResetOpen(true)} disabled={s?.running}>
								<RotateCcw /> Reset & regenerate
							</Button>
							<Button
								loading={run.isPending}
								disabled={s?.running}
								onClick={() => run.mutate(true, { onSuccess: () => toast.success('Generation started') })}
							>
								<Play /> Run now
							</Button>
						</>
					)
				}
			/>

			<div className="grid grid-cols-1 gap-5">
				<Card className="overflow-hidden">
					{!s ? (
						<Skeleton className="m-5 h-20" />
					) : (
						<div className="flex flex-wrap items-center gap-5 p-5">
							<StatusOrb running={s.running} failed={!s.running && !!s.last_failure_at} done={s.calculated} />
							<div className="min-w-0 flex-1">
								<AnimatePresence mode="wait" initial={false}>
									<motion.div
										key={String(s.running)}
										initial={{ opacity: 0, y: 4 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: -4 }}
									>
										<div className="font-semibold text-lg tracking-tight">
											{s.running
												? 'Generating ontology…'
												: s.last_failure_at
													? 'Last run failed'
													: s.calculated
														? 'Ontology is up to date'
														: 'No ontology yet'}
										</div>
										<div className="text-fg-muted text-sm">
											{s.running
												? `Running for ${elapsed(s.started_at)}. Terms appear in the glossary and graph as they are created.`
												: s.last_failure_at
													? `Failed ${timeAgo(s.last_failure_at)}. Check the backend logs, then run again.`
													: s.last_success_at
														? `Last completed ${timeAgo(s.last_success_at)} (${formatDate(s.last_success_at, true)}).`
														: 'Run generation to draft your first ontology.'}
										</div>
									</motion.div>
								</AnimatePresence>
							</div>
						</div>
					)}
					{s?.running && (
						<div className="h-1 overflow-hidden bg-accent/15">
							<div className="h-full w-1/3 animate-[shimmer-bar_1.4s_ease-in-out_infinite] bg-accent" />
						</div>
					)}
				</Card>

				<div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
					<History items={s?.history} />
					<Toggles manage={manage} />
				</div>
				<Flags />
			</div>

			<ConfirmDialog
				open={resetOpen}
				onOpenChange={setResetOpen}
				title="Reset and regenerate?"
				description="Generated semantics that are not certified are deleted, then generation runs again from scratch. Certified items and manual metrics are kept."
				confirmLabel="Reset and regenerate"
				destructive
				typeToConfirm="reset"
				loading={reset.isPending}
				onConfirm={async () => {
					await reset.mutateAsync(resetDb === '__all' ? null : resetDb);
					toast.success('Regeneration started');
					setResetOpen(false);
				}}
			>
				<div className="mb-3 grid gap-1.5">
					<span className="font-medium text-sm">Scope</span>
					<Select
						value={resetDb}
						onValueChange={setResetDb}
						aria-label="Database to reset"
						options={[
							{ value: '__all', label: 'All databases' },
							...(dbs.data ?? []).map((d) => ({ value: d.name ?? '', label: d.name })),
						]}
					/>
				</div>
			</ConfirmDialog>
		</Page>
	);
}

function StatusOrb({ running, failed, done }: { running: boolean; failed: boolean; done: boolean }) {
	return (
		<div
			className={cn(
				'relative grid size-14 place-items-center rounded-2xl',
				running
					? 'bg-accent-soft text-accent'
					: failed
						? 'bg-danger-soft text-danger'
						: done
							? 'bg-success-soft text-success'
							: 'bg-muted text-fg-muted',
			)}
		>
			{running && <span className="absolute inset-0 animate-ping rounded-2xl bg-accent/20" />}
			{running ? (
				<LoaderCircle className="size-6 animate-spin" />
			) : failed ? (
				<CircleAlert className="size-6" />
			) : done ? (
				<CircleCheck className="size-6" />
			) : (
				<Sparkles className="size-6" />
			)}
		</div>
	);
}

function History({
	items,
}: {
	items?: { started_at: string; finished_at: string; status: 'succeeded' | 'failed' }[];
}) {
	return (
		<Card>
			<CardHeader icon={<Clock className="size-4" />} title="Recent runs" />
			<div className="px-5 pb-5">
				{!items?.length ? (
					<p className="text-fg-muted text-sm">No run history is available from this backend yet.</p>
				) : (
					<ol className="relative grid gap-3 border-border border-l pl-5">
						{[...items].reverse().map((h) => {
							const secs = Math.round(
								(new Date(h.finished_at).getTime() - new Date(h.started_at).getTime()) / 1000,
							);
							return (
								<li key={h.started_at} className="relative">
									<span
										className={cn(
											'absolute top-1 -left-[1.6rem] size-2.5 rounded-full ring-4 ring-surface',
											h.status === 'succeeded' ? 'bg-success' : 'bg-danger',
										)}
									/>
									<div className="flex items-baseline justify-between gap-3 text-sm">
										<span className="font-medium">{h.status === 'succeeded' ? 'Completed' : 'Failed'}</span>
										<span className="text-fg-subtle text-xs">{timeAgo(h.finished_at)}</span>
									</div>
									<div className="text-fg-muted text-xs">
										{formatDate(h.started_at, true)} · took{' '}
										{secs < 60 ? `${secs}s` : `${Math.round(secs / 60)} min`}
									</div>
								</li>
							);
						})}
					</ol>
				)}
			</div>
		</Card>
	);
}

function Toggles({ manage }: { manage: boolean }) {
	const timeout = useSqlTimeout();
	const setTimeoutM = useSetSqlTimeout();
	const [secs, setSecs] = useState<string>('');
	useEffect(() => {
		if (timeout.data) setSecs(String(timeout.data.seconds));
	}, [timeout.data]);
	return (
		<Card>
			<CardHeader icon={<Settings2 className="size-4" />} title="Answer settings" />
			<div className="divide-y divide-border px-5 pb-2">
				<form
					className="flex items-start gap-3 py-3"
					onSubmit={(e) => {
						e.preventDefault();
						setTimeoutM.mutate(Number(secs), { onSuccess: () => toast.success('SQL timeout saved') });
					}}
				>
					<div className="flex-1">
						<div className="font-medium text-sm">SQL query timeout</div>
						<div className="text-fg-muted text-xs">Maximum seconds an answer's query may run.</div>
					</div>
					<Input
						type="number"
						min={1}
						max={3600}
						value={secs}
						onChange={(e) => setSecs(e.target.value)}
						className="w-24"
						aria-label="SQL timeout in seconds"
						disabled={!manage}
					/>
					{timeout.data && secs !== String(timeout.data.seconds) && (
						<Button size="sm" type="submit" loading={setTimeoutM.isPending}>
							Save
						</Button>
					)}
				</form>
			</div>
		</Card>
	);
}

const flagInfo: Record<string, { title: string; body: string; group: string }> = {
	semantic_compilation_enabled: {
		title: 'Semantic compilation',
		body: 'Generate and refresh the ontology automatically.',
		group: 'Generation',
	},
	custom_analysis_enabled: {
		title: 'Saved SQL analyses',
		body: 'Let admins publish curated SQL analyses for agents.',
		group: 'Analysis',
	},
	kumo_prediction_enabled: {
		title: 'Predictive analyses',
		body: 'Enable PQL predictive queries.',
		group: 'Analysis',
	},
	pii_detection_enabled: {
		title: 'PII detection',
		body: 'Classify personal data while generating.',
		group: 'Generation',
	},
	distinct_value_probing_enabled: {
		title: 'Distinct value probing',
		body: 'Sample distinct values from low-cardinality columns.',
		group: 'Generation',
	},
	query_history_ingest_enabled: {
		title: 'Query history ingestion',
		body: 'Learn joins and metrics from executed SQL.',
		group: 'Generation',
	},
	fk_inference_enabled: {
		title: 'Foreign key inference',
		body: 'Infer relationships that are not declared in the schema.',
		group: 'Generation',
	},
	bridge_table_detection_enabled: {
		title: 'Bridge table detection',
		body: 'Recognise many-to-many junction tables.',
		group: 'Generation',
	},
	sql_attribute_suggestions_enabled: {
		title: 'Metric suggestions',
		body: 'Propose metrics from aggregate queries.',
		group: 'Generation',
	},
	term_families_enabled: {
		title: 'Term families',
		body: 'Group closely related terms together.',
		group: 'Generation',
	},
	attribute_descriptions_enabled: {
		title: 'Attribute descriptions',
		body: 'Write descriptions for generated attributes.',
		group: 'Generation',
	},
	visualization_enabled: {
		title: 'Charts in answers',
		body: 'Allow Ask to return charts.',
		group: 'Answers',
	},
	interactive_clarification_enabled: {
		title: 'Clarifying questions',
		body: 'Let Ask ask a follow-up when a question is ambiguous.',
		group: 'Answers',
	},
	entity_coverage_check_enabled: {
		title: 'Coverage check',
		body: 'Warn when a question uses words the ontology does not cover.',
		group: 'Answers',
	},
	conversation_memory_enabled: {
		title: 'Conversation memory',
		body: 'Use earlier turns of a conversation as context.',
		group: 'Answers',
	},
};

function Flags() {
	const can = usePermission();
	const flags = useFeatureFlags(can('featureFlag', 'read'));
	const setFlag = useSetFlag();
	if (!can('featureFlag', 'read')) return null;
	const groups = new Map<string, NonNullable<typeof flags.data>>();
	for (const f of flags.data ?? []) {
		const g = flagInfo[f.key]?.group ?? 'Other';
		groups.set(g, [...(groups.get(g) ?? []), f]);
	}
	return (
		<Card>
			<CardHeader
				icon={<Flag className="size-4" />}
				title="Feature flags"
				description="Turn optional capabilities on or off for everyone."
			/>
			<div className="grid gap-5 px-5 pb-5 @2xl:grid-cols-2">
				{flags.isLoading && <Skeleton className="h-24" />}
				{[...groups].map(([g, list]) => (
					<div key={g}>
						<h3 className="mb-1 font-medium text-fg-subtle text-xs uppercase tracking-wider">{g}</h3>
						<div className="divide-y divide-border">
							{list.map((f) => (
								<label key={f.key} className="flex items-start gap-3 py-2.5">
									<div className="flex-1">
										<div className="font-medium text-sm">
											{flagInfo[f.key]?.title ?? f.key.replace(/_/g, ' ')}
										</div>
										<div className="text-fg-muted text-xs">
											{flagInfo[f.key]?.body ?? <code className="font-mono">{f.key}</code>}
										</div>
									</div>
									<Switch
										checked={f.enabled}
										disabled={!can('featureFlag', 'manage')}
										aria-label={flagInfo[f.key]?.title ?? f.key}
										onCheckedChange={(enabled) =>
											setFlag.mutate(
												{ key: f.key, enabled },
												{
													onSuccess: () =>
														toast.success(
															`${flagInfo[f.key]?.title ?? f.key} ${enabled ? 'enabled' : 'disabled'}`,
														),
												},
											)
										}
									/>
								</label>
							))}
						</div>
					</div>
				))}
			</div>
		</Card>
	);
}
