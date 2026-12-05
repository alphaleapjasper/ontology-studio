import { createFileRoute, Link } from '@tanstack/react-router';
import {
	CheckCircle2,
	ChevronRight,
	Loader2,
	MoreHorizontal,
	Pencil,
	Plug,
	Plus,
	RefreshCw,
	Trash2,
	XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
	testConnection,
	useConnectionSource,
	useConnections,
	useDeleteConnection,
	useSaveConnection,
	useSsoFederation,
} from '@/api/hooks/admin';
import { usePermission } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Page, PageHeader } from '@/components/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Checkbox, Switch } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { fadeUp, spring, stagger } from '@/lib/motion';

export const Route = createFileRoute('/_app/admin/connections')({
	staticData: { crumb: 'Connections' },
	component: ConnectionsPage,
});

type Field = {
	key: string;
	label: string;
	placeholder?: string;
	secret?: boolean;
	type?: 'number' | 'textarea';
	optional?: boolean;
	hint?: string;
};
type SourceType = { id: string; label: string; color: string; fields: Field[] };

const TYPES: SourceType[] = [
	{
		id: 'postgres',
		label: 'PostgreSQL',
		color: '#336791',
		fields: [
			{ key: 'host', label: 'Host', placeholder: 'db.internal' },
			{ key: 'port', label: 'Port', placeholder: '5432', type: 'number' },
			{ key: 'database', label: 'Database', placeholder: 'analytics' },
			{ key: 'user', label: 'User', placeholder: 'ontology_reader' },
			{ key: 'password', label: 'Password', secret: true },
		],
	},
	{
		id: 'snowflake',
		label: 'Snowflake',
		color: '#1777a6',
		fields: [
			{ key: 'account', label: 'Account', placeholder: 'acme-analytics' },
			{ key: 'warehouse', label: 'Warehouse', placeholder: 'COMPUTE_WH' },
			{ key: 'database', label: 'Database', placeholder: 'ANALYTICS' },
			{ key: 'user', label: 'User', placeholder: 'svc_ontology' },
			{
				key: 'password',
				label: 'Password',
				secret: true,
				optional: true,
				hint: 'Or use a private key below.',
			},
			{ key: 'private_key', label: 'Private key (PEM)', secret: true, type: 'textarea', optional: true },
		],
	},
	{
		id: 'databricks',
		label: 'Databricks',
		color: '#c42b17',
		fields: [
			{ key: 'host', label: 'Server hostname', placeholder: 'adb-123.azuredatabricks.net' },
			{ key: 'http_path', label: 'HTTP path', placeholder: '/sql/1.0/warehouses/abc' },
			{ key: 'database', label: 'Catalog', placeholder: 'main' },
			{ key: 'token', label: 'Access token', secret: true },
		],
	},
	{
		id: 'bigquery',
		label: 'BigQuery',
		color: '#2563c9',
		fields: [
			{ key: 'project_id', label: 'Project ID', placeholder: 'acme-data' },
			{ key: 'database', label: 'Dataset', placeholder: 'analytics' },
			{ key: 'credentials_json', label: 'Service account JSON', secret: true, type: 'textarea' },
		],
	},
];
const typeOf = (id?: unknown) =>
	TYPES.find((t) => t.id === id) ?? {
		id: String(id ?? 'db'),
		label: String(id ?? 'Database'),
		color: '#64748b',
		fields: [],
	};

type Conn = { database_name: string; connection?: Record<string, unknown> | null; sso_federation?: boolean };

function ConnectionsPage() {
	const can = usePermission();
	const manage = can('connection', 'manage');
	const conns = useConnections();
	const envSource = useConnectionSource();
	const sso = useSsoFederation();
	const del = useDeleteConnection();
	const [wizard, setWizard] = useState<Conn | 'new' | null>(null);
	const [deleting, setDeleting] = useState<Conn | null>(null);
	const readOnly = !manage || envSource.data === true;

	return (
		<Page>
			<PageHeader
				icon={<Plug />}
				title="Connections"
				description="The databases Auto Ontology reads metadata from. Credentials are stored server-side and never shown again after saving."
				actions={
					!readOnly && (
						<Button onClick={() => setWizard('new')}>
							<Plus /> Add connection
						</Button>
					)
				}
			/>
			{envSource.data === true && (
				<div className="mb-4 rounded-lg bg-warning-soft p-3 text-sm">
					Connections are defined by the server's environment configuration, so they can't be changed here.
				</div>
			)}
			{conns.isLoading ? (
				<div className="grid gap-3 @3xl:grid-cols-2">
					{[0, 1].map((i) => (
						<Skeleton key={i} className="h-36 rounded-xl" />
					))}
				</div>
			) : !conns.data?.length ? (
				<Card className="p-2">
					<EmptyState
						icon={<Plug />}
						title="No connections yet"
						description="Connect your first database. Studio reads schemas, tables, columns and sample values — never your data rows, except samples."
						action={!readOnly && <Button onClick={() => setWizard('new')}>Add connection</Button>}
					/>
				</Card>
			) : (
				<motion.div
					variants={stagger()}
					initial="hidden"
					animate="show"
					className="grid gap-3 @3xl:grid-cols-2"
				>
					{conns.data.map((c) => {
						const t = typeOf(c.connection?.type);
						const host = String(
							c.connection?.host ?? c.connection?.account ?? c.connection?.project_id ?? '',
						);
						const schemas = (c.connection?.schemas as string[] | undefined) ?? [];
						return (
							<motion.div key={c.database_name} variants={fadeUp}>
								<Card className="h-full p-4">
									<div className="flex items-start gap-3">
										<span
											className="grid size-10 shrink-0 place-items-center rounded-xl font-bold text-sm text-white shadow-sm"
											style={{ background: t.color }}
										>
											{t.label.slice(0, 2)}
										</span>
										<div className="min-w-0 flex-1">
											<div className="flex items-center gap-2">
												<h2 className="truncate font-semibold">{c.database_name}</h2>
												<Badge>{t.label}</Badge>
											</div>
											<p className="truncate font-mono text-fg-muted text-xs">{host || '—'}</p>
										</div>
										{!readOnly && (
											<DropdownMenu>
												<DropdownMenuTrigger asChild>
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label={`Actions for ${c.database_name}`}
													>
														<MoreHorizontal />
													</Button>
												</DropdownMenuTrigger>
												<DropdownMenuContent align="end">
													<DropdownMenuItem onSelect={() => setWizard(c)}>
														<Pencil /> Edit settings
													</DropdownMenuItem>
													<DropdownMenuItem destructive onSelect={() => setDeleting(c)}>
														<Trash2 /> Remove
													</DropdownMenuItem>
												</DropdownMenuContent>
											</DropdownMenu>
										)}
									</div>
									<div className="mt-3 flex flex-wrap gap-1">
										{schemas.map((s) => (
											<span
												key={s}
												className="rounded-md border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-xs"
											>
												{s}
											</span>
										))}
									</div>
									<div className="mt-4 flex items-center gap-2 border-border border-t pt-3 text-sm">
										<Switch
											id={`sso-${c.database_name}`}
											checked={!!c.sso_federation}
											disabled={readOnly}
											onCheckedChange={(enabled) =>
												sso.mutate(
													{ name: c.database_name, enabled },
													{
														onSuccess: () =>
															toast(
																enabled
																	? 'Queries now run as the signed-in user'
																	: 'Queries run as the service account',
															),
													},
												)
											}
										/>
										<label htmlFor={`sso-${c.database_name}`} className="text-fg-muted">
											Run questions as the signed-in user (SSO federation)
										</label>
										<Button variant="ghost" size="xs" className="ml-auto" asChild>
											<Link to="/catalog">
												Browse <ChevronRight />
											</Link>
										</Button>
									</div>
								</Card>
							</motion.div>
						);
					})}
				</motion.div>
			)}
			<ConnectionWizard target={wizard} onClose={() => setWizard(null)} />
			<ConfirmDialog
				open={!!deleting}
				onOpenChange={(o) => !o && setDeleting(null)}
				title={`Remove ${deleting?.database_name}?`}
				description="Its catalog and every term, attribute and metric built only on it are deleted. This can't be undone."
				confirmLabel="Remove connection"
				destructive
				typeToConfirm={deleting?.database_name}
				loading={del.isPending}
				onConfirm={() => {
					if (!deleting) return;
					return del.mutateAsync(deleting.database_name).then(() => {
						setDeleting(null);
						toast('Connection removed');
					});
				}}
			/>
		</Page>
	);
}

const STEPS = ['Source', 'Credentials', 'Schemas'];

function ConnectionWizard({ target, onClose }: { target: Conn | 'new' | null; onClose: () => void }) {
	const existing = target && target !== 'new' ? target : null;
	const save = useSaveConnection();
	const [step, setStep] = useState(0);
	const [type, setType] = useState<SourceType | null>(null);
	const [values, setValues] = useState<Record<string, string>>({});
	const [test, setTest] = useState<{
		state: 'idle' | 'running' | 'ok' | 'fail';
		schemas: string[];
		error?: string;
	}>({ state: 'idle', schemas: [] });
	const [schemas, setSchemas] = useState<string[]>([]);
	useEffect(() => {
		if (!target) return;
		const c = existing?.connection ?? {};
		const t = existing ? typeOf(c.type) : null;
		setType(t && 'fields' in t && t.fields.length ? (t as SourceType) : null);
		setValues(
			Object.fromEntries(
				Object.entries(c)
					.filter(([k]) => k !== 'type' && k !== 'schemas')
					.map(([k, v]) => [k, String(v ?? '')]),
			),
		);
		setSchemas((c.schemas as string[] | undefined) ?? []);
		setTest({ state: 'idle', schemas: [] });
		setStep(existing ? 1 : 0);
	}, [target]);

	const connection = () => ({
		type: type?.id,
		...Object.fromEntries(
			Object.entries(values)
				.filter(([, v]) => v !== '')
				.map(([k, v]) => [k, type?.fields.find((f) => f.key === k)?.type === 'number' ? Number(v) : v]),
		),
		schemas,
	});
	const required = (type?.fields ?? []).filter((f) => !f.optional && !(existing && f.secret));
	const filled = required.every((f) => values[f.key]?.trim());

	const runTest = async () => {
		setTest({ state: 'running', schemas: [] });
		try {
			const r = await testConnection(connection(), existing?.database_name);
			if (r.success) {
				setTest({ state: 'ok', schemas: r.schemas });
				setSchemas((s) => (s.length ? s.filter((x) => r.schemas.includes(x)) : r.schemas.slice(0, 1)));
			} else setTest({ state: 'fail', schemas: [], error: r.error ?? 'Connection failed' });
		} catch (e) {
			setTest({ state: 'fail', schemas: [], error: (e as Error).message });
		}
	};

	const submit = () =>
		save.mutate(
			{ name: existing?.database_name, connection: connection() },
			{
				onSuccess: () => {
					toast.success(existing ? 'Connection updated' : 'Connected', {
						description: existing
							? 'Metadata will refresh on the next pull.'
							: 'Metadata was pulled. Run generation to build the ontology.',
						action: existing
							? undefined
							: { label: 'Generate', onClick: () => window.location.assign('/admin/generation') },
					});
					onClose();
				},
				onError: (e) => toast.error('Could not save', { description: (e as Error).message }),
			},
		);

	return (
		<Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
			<DialogContent
				size="lg"
				title={existing ? `Edit ${existing.database_name}` : 'Add a connection'}
				description={
					<span className="flex items-center gap-1.5">
						{STEPS.map((s, i) => (
							<span key={s} className="flex items-center gap-1.5">
								{i > 0 && <ChevronRight className="size-3 text-fg-subtle" />}
								<span
									className={cn(
										i === step ? 'font-medium text-fg' : i < step ? 'text-fg-muted' : 'text-fg-subtle',
									)}
								>
									{s}
								</span>
							</span>
						))}
					</span>
				}
				footer={
					<>
						{step > (existing ? 1 : 0) && (
							<Button variant="ghost" className="mr-auto" onClick={() => setStep(step - 1)}>
								Back
							</Button>
						)}
						<Button variant="ghost" onClick={onClose}>
							Cancel
						</Button>
						{step === 1 && (
							<Button disabled={test.state !== 'ok'} onClick={() => setStep(2)}>
								Next <ChevronRight />
							</Button>
						)}
						{step === 2 && (
							<Button disabled={!schemas.length} loading={save.isPending} onClick={submit}>
								{existing ? 'Save' : 'Connect and pull metadata'}
							</Button>
						)}
					</>
				}
			>
				<AnimatePresence mode="wait" initial={false}>
					<motion.div
						key={step}
						initial={{ opacity: 0, x: 12 }}
						animate={{ opacity: 1, x: 0 }}
						exit={{ opacity: 0, x: -12 }}
						transition={spring.snappy}
					>
						{step === 0 && (
							<div className="grid gap-2 sm:grid-cols-2">
								{TYPES.map((t) => (
									<button
										key={t.id}
										type="button"
										onClick={() => {
											setType(t);
											setValues({});
											setTest({ state: 'idle', schemas: [] });
											setStep(1);
										}}
										className="group flex items-center gap-3 rounded-xl border border-border bg-surface p-4 text-left transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md"
									>
										<span
											className="grid size-10 place-items-center rounded-xl font-bold text-sm text-white"
											style={{ background: t.color }}
										>
											{t.label.slice(0, 2)}
										</span>
										<span className="font-medium">{t.label}</span>
										<ChevronRight className="ml-auto size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" />
									</button>
								))}
							</div>
						)}
						{step === 1 && type && (
							<div className="space-y-4">
								<div className="grid gap-3 sm:grid-cols-2">
									{type.fields.map((f) => (
										<label
											key={f.key}
											className={cn('block space-y-1.5', f.type === 'textarea' && 'sm:col-span-2')}
										>
											<span className="font-medium text-sm">
												{f.label}
												{f.optional && <span className="ml-1 font-normal text-fg-subtle">optional</span>}
											</span>
											{f.type === 'textarea' ? (
												<Textarea
													rows={3}
													className="font-mono text-xs"
													value={values[f.key] ?? ''}
													placeholder={existing && f.secret ? '•••••• (unchanged)' : f.placeholder}
													onChange={(e) => (
														setValues({ ...values, [f.key]: e.target.value }),
														setTest({ state: 'idle', schemas: [] })
													)}
												/>
											) : (
												<Input
													type={f.secret ? 'password' : f.type === 'number' ? 'number' : 'text'}
													autoComplete={f.secret ? 'new-password' : 'off'}
													value={values[f.key] ?? ''}
													placeholder={existing && f.secret ? '•••••• (unchanged)' : f.placeholder}
													disabled={!!existing && f.key === 'database'}
													onChange={(e) => (
														setValues({ ...values, [f.key]: e.target.value }),
														setTest({ state: 'idle', schemas: [] })
													)}
												/>
											)}
											{f.hint && <span className="text-fg-subtle text-xs">{f.hint}</span>}
										</label>
									))}
								</div>
								<div
									className={cn(
										'flex items-center gap-3 rounded-lg p-3 text-sm transition-colors',
										test.state === 'ok'
											? 'bg-success-soft'
											: test.state === 'fail'
												? 'bg-danger-soft'
												: 'bg-bg-subtle',
									)}
								>
									{test.state === 'running' ? (
										<Loader2 className="size-4 animate-spin text-accent" />
									) : test.state === 'ok' ? (
										<CheckCircle2 className="size-4 text-success" />
									) : test.state === 'fail' ? (
										<XCircle className="size-4 text-danger" />
									) : (
										<Plug className="size-4 text-fg-muted" />
									)}
									<span className="flex-1">
										{test.state === 'running'
											? 'Testing the connection…'
											: test.state === 'ok'
												? `Connected · found ${test.schemas.length} schemas`
												: test.state === 'fail'
													? test.error
													: 'Test the connection to continue.'}
									</span>
									<Tooltip content={filled ? undefined : 'Fill in the required fields first'}>
										<span>
											<Button
												variant="secondary"
												size="sm"
												disabled={!filled || test.state === 'running'}
												onClick={runTest}
											>
												<RefreshCw /> {test.state === 'idle' ? 'Test connection' : 'Test again'}
											</Button>
										</span>
									</Tooltip>
								</div>
							</div>
						)}
						{step === 2 && (
							<div className="space-y-3">
								<p className="text-fg-muted text-sm">
									Choose the schemas to include. You can change this later.
								</p>
								<div className="grid gap-1.5 sm:grid-cols-2">
									{[...new Set([...test.schemas, ...schemas])].map((s) => (
										<label
											key={s}
											className={cn(
												'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 transition-colors',
												schemas.includes(s)
													? 'border-accent/50 bg-accent-soft'
													: 'border-border hover:bg-muted',
											)}
										>
											<Checkbox
												checked={schemas.includes(s)}
												onCheckedChange={(v) =>
													setSchemas((xs) => (v ? [...xs, s] : xs.filter((x) => x !== s)))
												}
											/>
											<span className="font-mono text-sm">{s}</span>
										</label>
									))}
								</div>
							</div>
						)}
					</motion.div>
				</AnimatePresence>
			</DialogContent>
		</Dialog>
	);
}
