import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { AlertTriangle, ArrowLeftRight, CheckCircle2, Download, FileUp, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import { exportModel, importModel } from '@/api/hooks/admin';
import { useDatabases } from '@/api/hooks/catalog';
import { usePermission } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Page, PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Segmented, Switch } from '@/components/ui/controls';
import { cn } from '@/lib/cn';
import { downloadBlob } from '@/lib/format';
import { spring } from '@/lib/motion';

export const Route = createFileRoute('/_app/admin/interchange')({
	staticData: { crumb: 'Import & export' },
	component: InterchangePage,
});

type Conflict = {
	kind: string;
	existing_ids: string[];
	entity_type?: string | null;
	proposed_id?: string | null;
	path?: string[];
};
type Result =
	| { summary: Record<string, unknown> }
	| { conflicts: Conflict[]; resolution?: string }
	| { error: string };

const conflictLabel: Record<string, string> = {
	duplicate_payload_id: 'The file uses the same ID twice',
	duplicate_payload_path: 'The file defines the same object twice',
	ambiguous_id: 'An ID matches more than one existing object',
	identity_path_mismatch: 'An ID exists, but at a different location',
	natural_name_conflict: 'A different object already has this name',
	integrity_conflict: 'The change would break a reference',
};

function InterchangePage() {
	const can = usePermission();
	const canExport = can('modelInterchange', 'export');
	const canImport = can('modelInterchange', 'import');
	if (!canExport && !canImport)
		return (
			<Page>
				<EmptyState icon={<ArrowLeftRight />} title="Only admins can import and export the model" />
			</Page>
		);
	return (
		<Page>
			<PageHeader
				icon={<ArrowLeftRight />}
				title="Import & export"
				description="Move the semantic model between environments, keep it in version control, or share it with other tools."
			/>
			<div className="grid gap-4 @3xl:grid-cols-2">
				{canExport && <ExportCard />}
				{canImport && <ImportCard />}
			</div>
		</Page>
	);
}

function ExportCard() {
	const dbs = useDatabases();
	const [picked, setPicked] = useState<string[] | null>(null);
	const [format, setFormat] = useState<'auto_ontology' | 'ossie'>('auto_ontology');
	const [busy, setBusy] = useState(false);
	const selected = picked ?? (dbs.data ?? []).map((d) => d.id);
	const run = async () => {
		setBusy(true);
		try {
			const { blob, filename } = await exportModel({ databases: selected, format });
			downloadBlob(blob, filename);
			toast.success('Model exported', { description: filename });
		} catch (e) {
			toast.error('Export failed', { description: (e as Error).message });
		} finally {
			setBusy(false);
		}
	};
	return (
		<Card className="flex flex-col p-5">
			<div className="flex items-center gap-2">
				<Download className="size-4 text-accent" />
				<h2 className="font-semibold">Export</h2>
			</div>
			<p className="mt-1 text-fg-muted text-sm">
				Download terms, attributes, metrics and relationships as YAML.
			</p>
			<div className="mt-4 space-y-1.5">
				<span className="font-medium text-sm">Databases</span>
				<div className="space-y-1">
					{dbs.data?.map((d) => (
						<label
							key={d.id}
							className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
						>
							<Checkbox
								checked={selected.includes(d.id)}
								onCheckedChange={(v) =>
									setPicked(v ? [...selected, d.id] : selected.filter((x) => x !== d.id))
								}
							/>
							<span className="font-mono">{d.name}</span>
						</label>
					))}
				</div>
			</div>
			<div className="mt-4 space-y-1.5">
				<span className="font-medium text-sm">Format</span>
				<div>
					<Segmented
						value={format}
						onChange={setFormat}
						options={[
							{ value: 'auto_ontology', label: 'Native' },
							{ value: 'ossie', label: 'Open Semantic Interchange' },
						]}
					/>
				</div>
				<p className="text-fg-subtle text-xs">
					{format === 'auto_ontology'
						? 'Lossless. Use it to back up or move between Auto Ontology deployments.'
						: 'Portable format for other semantic-layer tools.'}
				</p>
			</div>
			<Button className="mt-auto self-start" disabled={!selected.length} loading={busy} onClick={run}>
				<Download /> Export {selected.length} database{selected.length === 1 ? '' : 's'}
			</Button>
		</Card>
	);
}

function ImportCard() {
	const qc = useQueryClient();
	const input = useRef<HTMLInputElement>(null);
	const [file, setFile] = useState<File | null>(null);
	const [drag, setDrag] = useState(false);
	const [replace, setReplace] = useState(false);
	const [embed, setEmbed] = useState(true);
	const [busy, setBusy] = useState(false);
	const [confirm, setConfirm] = useState(false);
	const [result, setResult] = useState<Result | null>(null);
	const run = async () => {
		if (!file) return;
		setBusy(true);
		setResult(null);
		try {
			const r = await importModel(file, { replace, embed });
			setResult({ summary: r.summary });
			qc.invalidateQueries();
			toast.success('Model imported');
		} catch (e) {
			const d =
				e instanceof ApiError
					? (e.body as { detail?: { conflicts?: Conflict[]; resolution?: string } })?.detail
					: undefined;
			if (e instanceof ApiError && e.status === 409 && d?.conflicts)
				setResult({ conflicts: d.conflicts, resolution: d.resolution });
			else setResult({ error: (e as Error).message });
		} finally {
			setBusy(false);
			setConfirm(false);
		}
	};
	return (
		<Card className="flex flex-col p-5">
			<div className="flex items-center gap-2">
				<Upload className="size-4 text-accent" />
				<h2 className="font-semibold">Import</h2>
			</div>
			<p className="mt-1 text-fg-muted text-sm">
				Load a native YAML export. Objects are matched by ID, then created or updated.
			</p>
			<button
				type="button"
				onClick={() => input.current?.click()}
				onDragOver={(e) => {
					e.preventDefault();
					setDrag(true);
				}}
				onDragLeave={() => setDrag(false)}
				onDrop={(e) => {
					e.preventDefault();
					setDrag(false);
					const f = e.dataTransfer.files[0];
					if (f) setFile(f), setResult(null);
				}}
				className={cn(
					'mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors',
					drag
						? 'border-accent bg-accent-soft'
						: 'border-border hover:border-border-strong hover:bg-bg-subtle',
				)}
			>
				<FileUp className={cn('size-6', drag ? 'text-accent' : 'text-fg-subtle')} />
				{file ? (
					<span className="flex items-center gap-2 font-medium text-sm">
						{file.name}
						<span className="font-normal text-fg-subtle">{(file.size / 1024).toFixed(1)} KB</span>
					</span>
				) : (
					<span className="text-fg-muted text-sm">Drop a .yaml file here, or click to choose</span>
				)}
			</button>
			<input
				ref={input}
				type="file"
				accept=".yaml,.yml,application/x-yaml,text/yaml"
				className="hidden"
				onChange={(e) => {
					const f = e.target.files?.[0];
					if (f) setFile(f), setResult(null);
					e.target.value = '';
				}}
			/>
			<div className="mt-4 space-y-3">
				<label className="flex items-start gap-3 text-sm">
					<Switch checked={replace} onCheckedChange={setReplace} className="mt-0.5" />
					<span>
						<span className="font-medium">Replace</span>
						<span className="block text-fg-muted">
							Delete terms, attributes and metrics in the file's databases that the file doesn't contain.
						</span>
					</span>
				</label>
				<label className="flex items-start gap-3 text-sm">
					<Switch checked={embed} onCheckedChange={setEmbed} className="mt-0.5" />
					<span>
						<span className="font-medium">Refresh embeddings</span>
						<span className="block text-fg-muted">
							Recommended so search and Ask find the imported concepts.
						</span>
					</span>
				</label>
			</div>
			<Button
				className="mt-5 self-start"
				disabled={!file}
				loading={busy}
				variant={replace ? 'danger' : 'primary'}
				onClick={() => (replace ? setConfirm(true) : run())}
			>
				<Upload /> {replace ? 'Import and replace' : 'Import'}
			</Button>
			<AnimatePresence>
				{result && <ResultPanel key="r" result={result} onClose={() => setResult(null)} />}
			</AnimatePresence>
			<ConfirmDialog
				open={confirm}
				onOpenChange={setConfirm}
				title="Import in replace mode?"
				description="Anything in the file's databases that the file doesn't contain will be deleted. Export first if you might want it back."
				confirmLabel="Import and replace"
				destructive
				loading={busy}
				onConfirm={run}
			/>
		</Card>
	);
}

function ResultPanel({ result, onClose }: { result: Result; onClose: () => void }) {
	return (
		<motion.div
			initial={{ opacity: 0, height: 0 }}
			animate={{ opacity: 1, height: 'auto' }}
			exit={{ opacity: 0, height: 0 }}
			transition={spring.snappy}
			className="overflow-hidden"
		>
			<div
				className={cn(
					'relative mt-4 rounded-lg p-3 text-sm',
					'summary' in result ? 'bg-success-soft' : 'bg-danger-soft',
				)}
			>
				<button
					type="button"
					aria-label="Dismiss"
					onClick={onClose}
					className="absolute top-2 right-2 rounded p-0.5 text-fg-muted hover:bg-black/5"
				>
					<X className="size-3.5" />
				</button>
				{'summary' in result ? (
					<>
						<div className="flex items-center gap-2 font-medium">
							<CheckCircle2 className="size-4 text-success" /> Imported
						</div>
						<dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
							{Object.entries(result.summary)
								.filter(([, v]) => typeof v === 'number' || (typeof v === 'object' && v && !Array.isArray(v)))
								.map(([k, v]) => (
									<div key={k} className="flex justify-between gap-2">
										<dt className="text-fg-muted capitalize">{k.replaceAll('_', ' ')}</dt>
										<dd className="font-medium tabular-nums">
											{typeof v === 'number'
												? v
												: Object.values(v as Record<string, unknown>).reduce<number>(
														(a, b) => a + (typeof b === 'number' ? b : Array.isArray(b) ? b.length : 0),
														0,
													)}
										</dd>
									</div>
								))}
						</dl>
					</>
				) : 'conflicts' in result ? (
					<>
						<div className="flex items-center gap-2 font-medium">
							<AlertTriangle className="size-4 text-danger" /> {result.conflicts.length} conflict
							{result.conflicts.length === 1 ? '' : 's'} — nothing was changed
						</div>
						<ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
							{result.conflicts.map((c, i) => (
								<li key={i} className="rounded-md bg-surface/70 px-2.5 py-1.5">
									<div className="font-medium">{conflictLabel[c.kind] ?? c.kind}</div>
									<div className="font-mono text-fg-muted text-xs">
										{[c.entity_type, ...(c.path ?? [])].filter(Boolean).join(' › ')}
									</div>
								</li>
							))}
						</ul>
						{result.resolution && <p className="mt-2 text-fg-muted">{result.resolution}</p>}
					</>
				) : (
					<div className="flex items-start gap-2">
						<AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
						<span>{result.error}</span>
					</div>
				)}
			</div>
		</motion.div>
	);
}
