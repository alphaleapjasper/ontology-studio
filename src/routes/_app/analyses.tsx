import { createFileRoute, Link } from '@tanstack/react-router';
import { CheckCircle2, FlaskConical, Plus, Save, Trash2, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAnalyses, useDeleteAnalysis, useSaveAnalysis, validateAnalysisSql } from '@/api/hooks/admin';
import { usePermission } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/FacetFilter';
import { Page, PageHeader } from '@/components/PageHeader';
import { SqlEditor } from '@/components/SqlEditor';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Segmented } from '@/components/ui/controls';
import { Input, Textarea } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { spring } from '@/lib/motion';

type Kind = 'sql' | 'pql';
type Analysis = {
	id: string;
	name?: string | null;
	description?: string | null;
	sql?: string | null;
	pql?: string | null;
};

export const Route = createFileRoute('/_app/analyses')({
	staticData: { crumb: 'Analyses' },
	validateSearch: z.object({
		kind: z.enum(['sql', 'pql']).optional().catch(undefined),
		id: z.string().optional().catch(undefined),
	}),
	component: AnalysesPage,
});

function AnalysesPage() {
	const s = Route.useSearch();
	const navigate = Route.useNavigate();
	const can = usePermission();
	const manage = can('analysis', 'manage');
	const sql = useAnalyses('sql');
	const pql = useAnalyses('pql');
	const available: Kind[] = [
		...(sql.isError ? [] : ['sql' as const]),
		...(pql.isError ? [] : ['pql' as const]),
	];
	const kind: Kind = s.kind && available.includes(s.kind) ? s.kind : (available[0] ?? 'sql');
	const list = (kind === 'sql' ? sql : pql) as { data?: Analysis[]; isLoading: boolean };
	const [q, setQ] = useState('');
	const items = (list.data ?? []).filter(
		(a) => !q || `${a.name} ${a.description}`.toLowerCase().includes(q.toLowerCase()),
	);
	const selected = s.id === 'new' ? 'new' : (list.data?.find((a) => a.id === s.id) ?? null);
	const select = (id?: string, k: Kind = kind) => navigate({ search: { kind: k, id }, replace: true });

	if (!sql.isLoading && !pql.isLoading && !available.length)
		return (
			<Page>
				<EmptyState
					icon={<FlaskConical />}
					title="Analyses are turned off"
					description="Saved SQL analyses and predictive (PQL) analyses are optional features. An admin can turn them on in Generation settings."
					action={
						can('featureFlag', 'manage') && (
							<Button asChild>
								<Link to="/admin/generation">Open settings</Link>
							</Button>
						)
					}
				/>
			</Page>
		);

	return (
		<Page wide>
			<PageHeader
				icon={<FlaskConical />}
				title="Analyses"
				description="Saved queries that agents can reuse as trusted building blocks. SQL analyses run against your warehouse; PQL analyses define predictions."
				actions={
					manage && (
						<Button onClick={() => select('new')}>
							<Plus /> New {kind === 'sql' ? 'SQL' : 'PQL'} analysis
						</Button>
					)
				}
			>
				{available.length > 1 && (
					<Segmented<Kind>
						aria-label="Analysis type"
						value={kind}
						onChange={(k) => select(undefined, k)}
						options={available.map((k) => ({ value: k, label: k === 'sql' ? 'SQL' : 'Predictive (PQL)' }))}
						className="self-start"
					/>
				)}
			</PageHeader>
			<div className="grid gap-4 @3xl:grid-cols-[22rem_1fr]">
				<Card className="flex max-h-[calc(100vh-16rem)] min-h-80 flex-col overflow-hidden">
					<div className="border-border border-b p-2">
						<SearchInput value={q} onChange={setQ} placeholder="Filter analyses…" className="h-8" />
					</div>
					<ul className="flex-1 overflow-y-auto p-1.5">
						{list.isLoading &&
							[0, 1, 2].map((i) => (
								<li key={i} className="p-2">
									<Skeleton className="h-10" />
								</li>
							))}
						{items.map((a) => (
							<li key={a.id}>
								<button
									type="button"
									onClick={() => select(a.id)}
									className={cn(
										'w-full rounded-lg px-3 py-2 text-left transition-colors',
										s.id === a.id ? 'bg-accent-soft' : 'hover:bg-muted',
									)}
								>
									<div className="truncate font-medium text-sm">{a.name}</div>
									<div className="line-clamp-1 text-fg-muted text-xs">
										{a.description || 'No description'}
									</div>
								</button>
							</li>
						))}
						{!list.isLoading && !items.length && (
							<EmptyState compact icon={<FlaskConical />} title={q ? 'No matches' : 'No analyses yet'} />
						)}
					</ul>
				</Card>
				<AnimatePresence mode="wait" initial={false}>
					<motion.div
						key={`${kind}-${s.id ?? 'none'}`}
						initial={{ opacity: 0, y: 6 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0 }}
						transition={spring.snappy}
						className="min-w-0"
					>
						{selected ? (
							<AnalysisEditor
								kind={kind}
								analysis={selected === 'new' ? null : selected}
								readOnly={!manage}
								onSaved={(id) => select(id)}
								onDeleted={() => select(undefined)}
							/>
						) : (
							<Card className="grid h-full min-h-80 place-items-center">
								<EmptyState
									icon={<FlaskConical />}
									title="Select an analysis"
									description={manage ? 'Or create a new one.' : undefined}
								/>
							</Card>
						)}
					</motion.div>
				</AnimatePresence>
			</div>
		</Page>
	);
}

function AnalysisEditor({
	kind,
	analysis,
	readOnly,
	onSaved,
	onDeleted,
}: {
	kind: Kind;
	analysis: Analysis | null;
	readOnly: boolean;
	onSaved: (id?: string) => void;
	onDeleted: () => void;
}) {
	const save = useSaveAnalysis(kind);
	const del = useDeleteAnalysis(kind);
	const [name, setName] = useState('');
	const [description, setDescription] = useState('');
	const [code, setCode] = useState('');
	const [check, setCheck] = useState<{ ok: boolean; message: string } | null>(null);
	const [checking, setChecking] = useState(false);
	const [confirm, setConfirm] = useState(false);
	useEffect(() => {
		setName(analysis?.name ?? '');
		setDescription(analysis?.description ?? '');
		setCode((kind === 'sql' ? analysis?.sql : analysis?.pql) ?? '');
		setCheck(null);
	}, [analysis?.id, kind]);
	const dirty =
		!analysis ||
		name !== (analysis.name ?? '') ||
		description !== (analysis.description ?? '') ||
		code !== ((kind === 'sql' ? analysis.sql : analysis.pql) ?? '');
	const validate = async () => {
		setChecking(true);
		try {
			await validateAnalysisSql(code);
			setCheck({ ok: true, message: 'Valid query' });
		} catch (e) {
			setCheck({ ok: false, message: (e as Error).message });
		} finally {
			setChecking(false);
		}
	};
	const submit = () =>
		save.mutate(
			{
				id: analysis?.id,
				name: name.trim(),
				description: description.trim(),
				...(kind === 'sql' ? { sql: code } : { pql: code }),
			},
			{
				onSuccess: (res) => {
					toast.success(analysis ? 'Analysis saved' : 'Analysis created');
					onSaved((res as { data?: { id?: string } })?.data?.id ?? analysis?.id);
				},
				onError: (e) => toast.error('Could not save', { description: (e as Error).message }),
			},
		);
	return (
		<Card className="overflow-hidden">
			<div className="space-y-4 p-5">
				<label className="block space-y-1.5">
					<span className="font-medium text-sm">Name</span>
					<Input
						value={name}
						onChange={(e) => setName(e.target.value)}
						readOnly={readOnly}
						placeholder="e.g. Monthly revenue by region"
						autoFocus={!analysis}
					/>
				</label>
				<label className="block space-y-1.5">
					<span className="font-medium text-sm">Description</span>
					<Textarea
						rows={2}
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						readOnly={readOnly}
						placeholder="When should an agent use this?"
					/>
				</label>
				<div className="space-y-1.5">
					<div className="flex items-center gap-2">
						<span className="font-medium text-sm">{kind === 'sql' ? 'SQL' : 'PQL'}</span>
						<AnimatePresence>
							{check && (
								<motion.span
									initial={{ opacity: 0, x: -4 }}
									animate={{ opacity: 1, x: 0 }}
									exit={{ opacity: 0 }}
									className={cn('flex items-center gap-1 text-xs', check.ok ? 'text-success' : 'text-danger')}
								>
									{check.ok ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
									{check.message}
								</motion.span>
							)}
						</AnimatePresence>
						{kind === 'sql' && !readOnly && (
							<Button
								variant="ghost"
								size="xs"
								className="ml-auto"
								loading={checking}
								disabled={!code.trim()}
								onClick={validate}
							>
								Validate
							</Button>
						)}
					</div>
					{kind === 'sql' ? (
						<SqlEditor
							value={code}
							onChange={
								readOnly
									? undefined
									: (v) => {
											setCode(v);
											setCheck(null);
										}
							}
							readOnly={readOnly}
							minHeight="220px"
							maxHeight="480px"
							placeholder="SELECT …"
						/>
					) : (
						<Textarea
							rows={8}
							value={code}
							onChange={(e) => setCode(e.target.value)}
							readOnly={readOnly}
							className="font-mono text-[0.8125rem]"
							placeholder="PREDICT … FOR EACH …"
						/>
					)}
				</div>
			</div>
			{!readOnly && (
				<div className="flex items-center gap-2 border-border border-t bg-bg-subtle px-5 py-3">
					{analysis && (
						<Button variant="danger-ghost" size="sm" onClick={() => setConfirm(true)}>
							<Trash2 /> Delete
						</Button>
					)}
					<Button
						className="ml-auto"
						disabled={!name.trim() || !code.trim() || !dirty}
						loading={save.isPending}
						onClick={submit}
					>
						<Save /> {analysis ? 'Save changes' : 'Create analysis'}
					</Button>
				</div>
			)}
			<ConfirmDialog
				open={confirm}
				onOpenChange={setConfirm}
				title={`Delete “${analysis?.name}”?`}
				description="Agents will no longer be able to use it."
				confirmLabel="Delete"
				destructive
				loading={del.isPending}
				onConfirm={() => {
					if (!analysis) return;
					return del.mutateAsync(analysis.id).then(() => {
						setConfirm(false);
						onDeleted();
						toast('Analysis deleted');
					});
				}}
			/>
		</Card>
	);
}
