import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import {
	BadgeCheck,
	CheckCheck,
	ChevronDown,
	ChevronUp,
	PartyPopper,
	SkipForward,
	UserRound,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { api, unwrap } from '@/api/client';
import { useOwners } from '@/api/hooks/governance';
import { useTerm, useTermAttributes, useTermMetrics, useTerms } from '@/api/hooks/terms';
import { qk } from '@/api/keys';
import type { Certification, TermListItem } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { FacetFilter } from '@/components/FacetFilter';
import { HelpLink } from '@/components/HelpLink';
import { Page, PageHeader } from '@/components/PageHeader';
import { CertBadge } from '@/components/semantic/CertBadge';
import { CertifyToggle, InlineEdit } from '@/components/semantic/InlineEdit';
import { OwnerChip } from '@/components/semantic/OwnerPicker';
import { Kbd } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Progress } from '@/components/ui/controls';
import { SampleValues } from '@/features/inspector/parts';
import { useAttributeSave, useCanEdit, useTermSave } from '@/features/semantic/edit';
import { cn } from '@/lib/cn';
import { pluralize } from '@/lib/format';
import { modKey, useHotkey } from '@/lib/hotkeys';
import { ease, spring } from '@/lib/motion';

export const Route = createFileRoute('/_app/review')({
	validateSearch: z.object({
		owner: z.array(z.string()).optional(),
		cert: z.array(z.enum(['pending', 'partial'])).optional(),
	}),
	staticData: { crumb: 'Review' },
	component: Review,
});

function Review() {
	const s = Route.useSearch();
	const navigate = Route.useNavigate();
	const owners = useOwners();
	const list = useTerms({
		filter_certifications: (s.cert?.length ? s.cert : ['pending', 'partial']) as Certification[],
		filter_owner_ids: s.owner,
		sort_by: 'name',
		limit: 100,
	});
	// Fully certified terms leave the queue at once, without waiting for the list to refetch.
	const [cleared, setCleared] = useState<Set<string>>(() => new Set());
	const items = ((list.data?.terms ?? []) as TermListItem[]).filter((t) => !cleared.has(t.id));
	// Until the list refetches, it still counts terms we've already cleared locally.
	const stale = (list.data?.terms ?? []).filter((t) => cleared.has(t.id)).length;
	const total = Math.max(0, (list.data?.total ?? 0) - stale);
	const [index, setIndex] = useState(0);
	const [done, setDone] = useState(0);
	const [editSignal, setEditSignal] = useState(0);
	const current = items[Math.min(index, Math.max(items.length - 1, 0))];
	const listRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (index > items.length - 1 && items.length) setIndex(items.length - 1);
	}, [items.length]);
	useEffect(() => {
		listRef.current?.querySelector(`[data-i="${index}"]`)?.scrollIntoView({ block: 'nearest' });
	}, [index]);

	const next = () => setIndex((i) => Math.min(i + 1, items.length - 1));
	const prev = () => setIndex((i) => Math.max(i - 1, 0));
	useHotkey('j', next);
	useHotkey('arrowdown', next);
	useHotkey('k', prev);
	useHotkey('arrowup', prev);
	useHotkey('s', () => {
		next();
		toast('Skipped', { duration: 1200 });
	});
	useHotkey('e', () => setEditSignal((n) => n + 1));

	const sessionTotal = total + done;
	return (
		<Page wide>
			<PageHeader
				icon={<CheckCheck />}
				title="Review"
				description={
					<>
						Check what generation drafted and certify it. Certified semantics are protected from being
						overwritten by the next run. <HelpLink page="Reviewing-and-Certifying">How to review</HelpLink>
					</>
				}
				actions={
					<div className="flex items-center gap-2">
						<FacetFilter
							label="Owner"
							icon={<UserRound />}
							options={(owners.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
							value={s.owner ?? []}
							onChange={(v) => navigate({ search: { ...s, owner: v.length ? v : undefined }, replace: true })}
						/>
						<FacetFilter
							label="Status"
							searchable={false}
							options={[
								{ value: 'pending', label: 'Needs review' },
								{ value: 'partial', label: 'Partly certified' },
							]}
							value={s.cert ?? []}
							onChange={(v) =>
								navigate({ search: { ...s, cert: v.length ? (v as never) : undefined }, replace: true })
							}
						/>
					</div>
				}
			>
				<div className="flex items-center gap-4">
					<Progress
						value={sessionTotal ? (done / sessionTotal) * 100 : 0}
						tone="success"
						label="Review progress"
						className="max-w-md flex-1"
					/>
					<span className="text-fg-muted text-sm tabular-nums">
						{done} certified this session · {pluralize(total, 'term')} left
					</span>
					<span className="ml-auto hidden items-center gap-3 text-fg-subtle text-xs xl:flex">
						<span className="flex items-center gap-1">
							<Kbd>J</Kbd>
							<Kbd>K</Kbd> move
						</span>
						<span className="flex items-center gap-1">
							<Kbd>A</Kbd> certify
						</span>
						<span className="flex items-center gap-1">
							<Kbd>E</Kbd> edit
						</span>
						<span className="flex items-center gap-1">
							<Kbd>S</Kbd> skip
						</span>
					</span>
				</div>
			</PageHeader>

			{list.isLoading ? (
				<div className="grid gap-4 @xl:grid-cols-[13rem_1fr] @4xl:grid-cols-[20rem_1fr]">
					<Skeleton className="h-[32rem]" />
					<Skeleton className="h-[32rem]" />
				</div>
			) : !items.length ? (
				<EmptyState
					icon={<PartyPopper />}
					title="Inbox zero"
					description={
						done
							? `You certified ${pluralize(done, 'term')}. Everything here is reviewed.`
							: 'Every term matching these filters is certified.'
					}
					action={
						<Button asChild variant="secondary">
							<Link to="/glossary">Open glossary</Link>
						</Button>
					}
				/>
			) : (
				<div className="grid items-start gap-4 @xl:grid-cols-[13rem_minmax(0,1fr)] @4xl:grid-cols-[20rem_minmax(0,1fr)]">
					<Card className="overflow-hidden">
						<div
							ref={listRef}
							role="listbox"
							aria-label="Terms to review"
							className="max-h-[calc(100dvh-16rem)] overflow-y-auto p-1.5"
						>
							{items.map((t, i) => (
								<button
									type="button"
									role="option"
									aria-selected={i === index}
									data-i={i}
									key={t.id}
									onClick={() => setIndex(i)}
									className={cn(
										'relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none transition-colors',
										i === index ? 'text-fg' : 'text-fg-muted hover:bg-muted/60',
									)}
								>
									{i === index && (
										<motion.span
											layoutId="review-active"
											transition={spring.snappy}
											className="absolute inset-0 rounded-lg bg-accent-soft"
										/>
									)}
									<span className="relative min-w-0 flex-1">
										<span className="block truncate font-medium text-sm">{t.name}</span>
										<span className="block truncate text-fg-muted text-xs">
											{(t.schema_names as string[] | undefined)?.join(', ')}
										</span>
									</span>
									<CertBadge value={t.certification as Certification} compact className="relative" />
								</button>
							))}
						</div>
					</Card>
					<AnimatePresence mode="wait">
						{current && (
							<motion.div
								key={current.id}
								initial={{ opacity: 0, x: 12 }}
								animate={{ opacity: 1, x: 0 }}
								exit={{ opacity: 0, x: -12 }}
								transition={{ duration: 0.22, ease: ease.out }}
							>
								<ReviewCard
									id={current.id}
									position={`${Math.min(index, items.length - 1) + 1} of ${items.length}`}
									editSignal={editSignal}
									onPrev={prev}
									onNext={next}
									onCertified={(full) => {
										setDone((d) => d + 1);
										// Fully certified: it leaves the list, so the next term slides into place.
										// Partly certified (no definition yet): stay in the list but move on.
										if (full) setCleared((c) => new Set(c).add(current.id));
										else next();
									}}
								/>
							</motion.div>
						)}
					</AnimatePresence>
				</div>
			)}
		</Page>
	);
}

function ReviewCard({
	id,
	position,
	editSignal,
	onPrev,
	onNext,
	onCertified,
}: {
	id: string;
	position: string;
	editSignal: number;
	onPrev: () => void;
	onNext: () => void;
	onCertified: (fullyCertified: boolean) => void;
}) {
	const term = useTerm(id);
	const attrs = useTermAttributes(id);
	const metrics = useTermMetrics(id);
	const qc = useQueryClient();
	const canEdit = useCanEdit();
	const saveTerm = useTermSave();
	const saveAttr = useAttributeSave();
	const [busy, setBusy] = useState(false);
	const [editing, setEditing] = useState(false);
	const startEdit = useMemo(() => editSignal > 0, [editSignal]);
	const t = term.data;
	const editable = !!t && canEdit(t.owner_id);

	const certifyAll = async () => {
		if (!t || !editable || busy) return;
		setBusy(true);
		try {
			const pending = (attrs.data ?? []).filter((a) => !a.certified);
			await Promise.all([
				unwrap(
					api.PATCH('/api/terms/{term_id}', {
						params: { path: { term_id: t.id } },
						body: { name_certified: true, description_certified: !!t.description },
					}),
				),
				...pending.map((a) =>
					unwrap(
						api.PATCH('/api/terms/{term_id}/column-attributes/{attr_id}', {
							params: { path: { term_id: t.id, attr_id: a.id } },
							body: { certified: true },
						}),
					),
				),
			]);
			// Metrics are SQL and are certified one by one, by someone who can check the calculation.
			const openMetrics = (metrics.data ?? []).filter((m) => !m.certified).length;
			const full = !!t.description && openMetrics === 0;
			onCertified(full);
			if (full)
				toast.success(`${t.name} certified`, {
					description: pending.length ? `Including ${pluralize(pending.length, 'attribute')}.` : undefined,
				});
			else
				toast(`${t.name} partly certified`, {
					description: !t.description
						? 'Add a definition to certify it fully. Press E to write one.'
						: `${pluralize(openMetrics, 'metric')} still to check. Open the term to certify each calculation.`,
				});
			await Promise.all([
				qc.invalidateQueries({ queryKey: qk.terms.all }),
				qc.invalidateQueries({ queryKey: qk.graph.all }),
			]);
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Could not certify');
		} finally {
			setBusy(false);
		}
	};
	useHotkey('a', certifyAll, { enabled: !editing });
	useHotkey('mod+enter', certifyAll, { allowInInputs: true });

	if (term.isLoading || !t) return <Skeleton className="h-[32rem]" />;
	const certifiedCount = attrs.data?.filter((a) => a.certified).length ?? 0;

	return (
		<Card className="overflow-hidden">
			<div className="flex items-center gap-2 border-border border-b bg-bg-subtle/60 px-5 py-2.5 text-fg-muted text-xs">
				<span className="tabular-nums">{position}</span>
				<div className="ml-auto flex items-center gap-1">
					<Button size="icon-xs" variant="ghost" aria-label="Previous" onClick={onPrev}>
						<ChevronUp />
					</Button>
					<Button size="icon-xs" variant="ghost" aria-label="Next" onClick={onNext}>
						<ChevronDown />
					</Button>
				</div>
			</div>
			<div className="grid gap-4 p-6">
				<div className="flex items-start gap-3">
					<div className="min-w-0 flex-1">
						<InlineEdit
							label="term name"
							value={t.name}
							disabled={!editable}
							onSave={(name) => saveTerm(t, { name }, 'Term renamed')}
							textClassName="font-semibold text-xl tracking-tight"
						/>
						<div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
							<CertBadge value={t.certification as never} />
							<OwnerChip ownerId={t.owner_id} className="text-fg-muted" />
							{!!t.synonyms?.length && (
								<span className="text-fg-subtle text-xs">aka {t.synonyms.join(', ')}</span>
							)}
						</div>
					</div>
					<CertifyToggle
						label="name"
						certified={t.name_certified}
						disabled={!editable}
						onToggle={(v) => saveTerm(t, { name_certified: v })}
					/>
				</div>
				<div className="flex items-start gap-3 rounded-lg border border-border bg-bg-subtle/50 p-3">
					<InlineEdit
						key={editSignal}
						label="definition"
						multiline
						value={t.description}
						disabled={!editable}
						startEditing={startEdit}
						onEditingChange={setEditing}
						onSave={(description) => saveTerm(t, { description }, 'Definition saved')}
						textClassName="text-[0.9375rem] leading-relaxed"
						placeholder="No definition yet. Press E to write one."
						className="flex-1"
					/>
					<CertifyToggle
						label="definition"
						certified={t.description_certified}
						disabled={!editable || !t.description}
						onToggle={(v) => saveTerm(t, { description_certified: v })}
					/>
				</div>

				<div>
					<div className="mb-2 flex items-center justify-between">
						<h3 className="font-medium text-sm">
							Attributes{' '}
							<span className="text-fg-muted tabular-nums">
								· {certifiedCount}/{attrs.data?.length ?? 0} certified
							</span>
						</h3>
					</div>
					<div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
						{attrs.isLoading && <Skeleton className="h-40 rounded-none" />}
						{attrs.data?.map((a) => (
							<div key={a.id} className="flex items-start gap-3 px-3 py-2.5">
								<div className="min-w-0 flex-1">
									<div className="flex items-baseline gap-2">
										<span className="font-medium text-sm">{a.name}</span>
										<span className="truncate font-mono text-[0.6875rem] text-fg-subtle">
											{a.primary_column?.table_name}.{a.source_column}
										</span>
									</div>
									<p className="text-fg-muted text-xs">{a.description || 'No description'}</p>
									<div className="mt-1">
										<SampleValues values={a.sample_values?.slice(0, 4)} />
									</div>
								</div>
								<CertifyToggle
									label={a.name ?? 'attribute'}
									certified={a.certified}
									disabled={!editable}
									onToggle={(certified) => saveAttr(a as never, { certified })}
								/>
							</div>
						))}
					</div>
				</div>
			</div>
			<div className="flex items-center gap-2 border-border border-t bg-bg-subtle/60 px-5 py-3">
				<Button variant="ghost" onClick={onNext}>
					<SkipForward /> Skip <Kbd className="ml-1">S</Kbd>
				</Button>
				<span className="ml-auto text-fg-subtle text-xs">{modKey}↵ also works while editing</span>
				<Button onClick={certifyAll} loading={busy} disabled={!editable}>
					<BadgeCheck /> Certify all{' '}
					<Kbd className="ml-1 border-accent-fg/30 bg-transparent text-accent-fg/80">A</Kbd>
				</Button>
			</div>
		</Card>
	);
}
