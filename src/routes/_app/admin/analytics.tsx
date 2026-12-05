import { createFileRoute } from '@tanstack/react-router';
import { Activity, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Fragment, useState } from 'react';
import { z } from 'zod';
import { useAnalytics } from '@/api/hooks/admin';
import { usePermission } from '@/api/hooks/session';
import type { AnalyticsRow } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { Page, PageHeader } from '@/components/PageHeader';
import { SqlBlock } from '@/components/SqlEditor';
import { OwnerAvatar } from '@/components/semantic/OwnerPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { downloadBlob, formatDate, formatNumber, toCsv } from '@/lib/format';
import { spring } from '@/lib/motion';

const PAGE = 25;

export const Route = createFileRoute('/_app/admin/analytics')({
	staticData: { crumb: 'Usage analytics' },
	validateSearch: z.object({ page: z.number().int().min(0).optional().catch(undefined) }),
	component: AnalyticsPage,
});

const latency = (r: AnalyticsRow) =>
	r.response_timestamp
		? (new Date(r.response_timestamp).getTime() - new Date(r.question_timestamp).getTime()) / 1000
		: null;

function AnalyticsPage() {
	const can = usePermission();
	const { page = 0 } = Route.useSearch();
	const navigate = Route.useNavigate();
	const q = useAnalytics(page, PAGE);
	const [open, setOpen] = useState<string | null>(null);
	const rows = q.data?.data ?? [];
	const total = q.data?.total ?? 0;
	const pages = Math.max(1, Math.ceil(total / PAGE));
	const answered = rows.filter((r) => r.sql).length;
	const lat = rows.map(latency).filter((x): x is number => x != null);
	const median = lat.length ? [...lat].sort((a, b) => a - b)[Math.floor(lat.length / 2)]! : null;

	if (!can('analytics', 'read'))
		return (
			<Page>
				<EmptyState icon={<Activity />} title="Only admins can see usage analytics" />
			</Page>
		);

	return (
		<Page wide>
			<PageHeader
				icon={<Activity />}
				title="Usage analytics"
				description="Every question asked through Studio, the API and MCP — with the SQL that answered it. Use it to find gaps in the ontology."
				actions={
					<Button
						variant="secondary"
						disabled={!rows.length}
						onClick={() =>
							downloadBlob(
								new Blob(
									[
										toCsv(
											rows.map((r) => ({
												asked_at: r.question_timestamp,
												user: r.user?.email ?? r.user_id,
												source: r.source,
												question: r.question,
												answered: !!r.sql,
												seconds: latency(r),
												sql: r.sql ?? '',
												response: r.response ?? '',
											})),
										),
									],
									{ type: 'text/csv' },
								),
								`questions-page-${page + 1}.csv`,
							)
						}
					>
						<Download /> Export page as CSV
					</Button>
				}
			/>
			<div className="mb-4 grid gap-3 @xl:grid-cols-3">
				<Kpi label="Questions asked" value={formatNumber(total)} />
				<Kpi
					label="Answered with SQL (this page)"
					value={rows.length ? `${Math.round((answered / rows.length) * 100)}%` : '—'}
					tone={rows.length && answered / rows.length < 0.7 ? 'warn' : undefined}
				/>
				<Kpi
					label="Median time to answer (this page)"
					value={median != null ? `${median.toFixed(1)}s` : '—'}
				/>
			</div>
			<Card className="overflow-hidden">
				<div className="overflow-x-auto">
					<table className="w-full min-w-[52rem] text-sm">
						<thead className="border-border border-b bg-bg-subtle text-left text-fg-muted text-xs">
							<tr>
								<th className="px-4 py-2 font-medium">Question</th>
								<th className="px-4 py-2 font-medium">Asked by</th>
								<th className="px-4 py-2 font-medium">Source</th>
								<th className="px-4 py-2 font-medium">Outcome</th>
								<th className="px-4 py-2 text-right font-medium">Time</th>
								<th className="px-4 py-2 font-medium">When</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{q.isLoading
								? [0, 1, 2, 3, 4].map((i) => (
										<tr key={i}>
											<td colSpan={6} className="px-4 py-3">
												<Skeleton className="h-5" />
											</td>
										</tr>
									))
								: rows.map((r) => {
										const isOpen = open === r.id;
										const l = latency(r);
										return (
											<Fragment key={r.id}>
												<tr
													className={cn(
														'cursor-pointer transition-colors hover:bg-bg-subtle',
														isOpen && 'bg-bg-subtle',
													)}
													onClick={() => setOpen(isOpen ? null : r.id)}
													aria-expanded={isOpen}
												>
													<td className="max-w-md px-4 py-2.5">
														<div className="flex items-center gap-2">
															<ChevronRight
																className={cn(
																	'size-3.5 shrink-0 text-fg-subtle transition-transform',
																	isOpen && 'rotate-90',
																)}
															/>
															<span className="line-clamp-1">{r.question}</span>
														</div>
													</td>
													<td className="px-4 py-2.5">
														<span className="flex items-center gap-2">
															<OwnerAvatar name={r.user?.name} kind="user" />
															<span className="truncate">{r.user?.name ?? '—'}</span>
														</span>
													</td>
													<td className="px-4 py-2.5">
														<Badge className="uppercase">{r.source}</Badge>
													</td>
													<td className="px-4 py-2.5">
														{r.sql ? (
															<span className="text-success">Answered</span>
														) : (
															<span className="text-warning">No SQL</span>
														)}
													</td>
													<td className="px-4 py-2.5 text-right text-fg-muted tabular-nums">
														{l != null ? `${l.toFixed(1)}s` : '—'}
													</td>
													<td className="whitespace-nowrap px-4 py-2.5 text-fg-muted">
														{formatDate(r.question_timestamp, true)}
													</td>
												</tr>
												<AnimatePresence initial={false}>
													{isOpen && (
														<tr>
															<td colSpan={6} className="bg-bg-subtle p-0">
																<motion.div
																	initial={{ height: 0, opacity: 0 }}
																	animate={{ height: 'auto', opacity: 1 }}
																	exit={{ height: 0, opacity: 0 }}
																	transition={spring.snappy}
																	className="overflow-hidden"
																>
																	<div className="grid gap-4 px-10 py-4 @3xl:grid-cols-2">
																		<div>
																			<div className="mb-1 font-medium text-fg-muted text-xs">Answer</div>
																			<p className="whitespace-pre-wrap text-sm">{r.response || '—'}</p>
																		</div>
																		{r.sql && (
																			<div>
																				<div className="mb-1 font-medium text-fg-muted text-xs">SQL</div>
																				<SqlBlock value={r.sql} maxHeight="200px" />
																			</div>
																		)}
																	</div>
																</motion.div>
															</td>
														</tr>
													)}
												</AnimatePresence>
											</Fragment>
										);
									})}
						</tbody>
					</table>
				</div>
				{!q.isLoading && !rows.length && (
					<EmptyState
						compact
						icon={<Activity />}
						title="No questions yet"
						description="Questions appear here as people use Ask, the API or MCP."
					/>
				)}
				{total > PAGE && (
					<div className="flex items-center justify-between border-border border-t px-4 py-2 text-fg-muted text-sm">
						<span>
							{page * PAGE + 1}–{Math.min(total, (page + 1) * PAGE)} of {formatNumber(total)}
						</span>
						<div className="flex gap-1">
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Previous page"
								disabled={page === 0}
								onClick={() => navigate({ search: { page: page - 1 || undefined } })}
							>
								<ChevronLeft />
							</Button>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Next page"
								disabled={page + 1 >= pages}
								onClick={() => navigate({ search: { page: page + 1 } })}
							>
								<ChevronRight />
							</Button>
						</div>
					</div>
				)}
			</Card>
		</Page>
	);
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'warn' }) {
	return (
		<Card className="p-4">
			<div className="text-fg-muted text-xs">{label}</div>
			<div
				className={cn(
					'mt-1 font-semibold text-2xl tabular-nums tracking-tight',
					tone === 'warn' && 'text-warning',
				)}
			>
				{value}
			</div>
		</Card>
	);
}
