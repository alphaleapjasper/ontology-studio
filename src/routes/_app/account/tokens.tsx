import { createFileRoute } from '@tanstack/react-router';
import { AlertTriangle, Check, Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCreateToken, useRevokeToken, useTokens } from '@/api/hooks/admin';
import type { ApiToken } from '@/api/types';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Page, PageHeader } from '@/components/PageHeader';
import { SqlBlock } from '@/components/SqlEditor';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Select } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatDate, timeAgo } from '@/lib/format';
import { spring } from '@/lib/motion';

export const Route = createFileRoute('/_app/account/tokens')({
	staticData: { crumb: 'API tokens' },
	component: TokensPage,
});

function TokensPage() {
	const tokens = useTokens();
	const revoke = useRevokeToken();
	const [creating, setCreating] = useState(false);
	const [revoking, setRevoking] = useState<ApiToken | null>(null);
	const origin = window.location.origin;
	return (
		<Page>
			<PageHeader
				icon={<KeyRound />}
				title="API tokens"
				description="Tokens let agents, scripts and MCP clients use the API as you, with your permissions. Treat them like passwords."
				actions={
					<Button onClick={() => setCreating(true)}>
						<Plus /> New token
					</Button>
				}
			/>
			{tokens.isLoading ? (
				<Skeleton className="h-24 rounded-xl" />
			) : !tokens.data?.length ? (
				<Card className="p-2">
					<EmptyState
						icon={<KeyRound />}
						title="No tokens yet"
						description="Create one to connect an agent or script."
						action={<Button onClick={() => setCreating(true)}>Create a token</Button>}
					/>
				</Card>
			) : (
				<Card className="divide-y divide-border">
					<AnimatePresence initial={false}>
						{tokens.data.map((t) => (
							<motion.div
								key={t.id}
								layout
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0, height: 0 }}
								transition={spring.snappy}
								className="flex items-center gap-3 px-4 py-3"
							>
								<span className="grid size-9 place-items-center rounded-lg bg-muted text-fg-muted">
									<KeyRound className="size-4" />
								</span>
								<div className="min-w-0 flex-1">
									<div className="font-medium">{t.name || 'Unnamed token'}</div>
									<div className="text-fg-muted text-xs">
										<span className="font-mono">{t.start ? `${t.start}…` : '••••'}</span> · created{' '}
										{timeAgo(t.created_at)} ·{' '}
										{t.last_used_at ? `last used ${timeAgo(t.last_used_at)}` : 'never used'} ·{' '}
										{t.expires_at ? `expires ${formatDate(t.expires_at)}` : 'no expiry'}
									</div>
								</div>
								<Button variant="ghost" size="sm" onClick={() => setRevoking(t)}>
									<Trash2 /> Revoke
								</Button>
							</motion.div>
						))}
					</AnimatePresence>
				</Card>
			)}
			<Card className="mt-6 space-y-3 p-4">
				<h2 className="font-medium text-sm">Use a token</h2>
				<p className="text-fg-muted text-sm">
					Send it in the <code className="rounded bg-muted px-1 font-mono text-xs">x-api-key</code> header.
					MCP clients can connect to{' '}
					<code className="rounded bg-muted px-1 font-mono text-xs">{origin}/api/mcp</code>.
				</p>
				<SqlBlock
					value={`curl ${origin}/api/terms?limit=5 \\\n  -H "x-api-key: $ONTOLOGY_TOKEN"`}
					maxHeight="120px"
				/>
			</Card>
			<CreateTokenDialog open={creating} onOpenChange={setCreating} />
			<ConfirmDialog
				open={!!revoking}
				onOpenChange={(o) => !o && setRevoking(null)}
				title={`Revoke “${revoking?.name}”?`}
				description="Anything using it stops working immediately."
				confirmLabel="Revoke token"
				destructive
				loading={revoke.isPending}
				onConfirm={() => {
					if (!revoking) return;
					return revoke.mutateAsync(revoking.id).then(() => {
						setRevoking(null);
						toast('Token revoked');
					});
				}}
			/>
		</Page>
	);
}

function CreateTokenDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
	const create = useCreateToken();
	const [name, setName] = useState('');
	const [days, setDays] = useState('90');
	const [created, setCreated] = useState<ApiToken | null>(null);
	const [copied, setCopied] = useState(false);
	const close = (o: boolean) => {
		if (!o) {
			setCreated(null);
			setName('');
			setCopied(false);
		}
		onOpenChange(o);
	};
	return (
		<Dialog open={open} onOpenChange={close}>
			{created ? (
				<DialogContent
					size="md"
					title="Copy your token"
					description="This is the only time it's shown."
					footer={<Button onClick={() => close(false)}>{copied ? 'Done' : "I've saved it"}</Button>}
				>
					<div className="flex gap-2">
						<Input
							readOnly
							value={created.key ?? ''}
							className="font-mono text-xs"
							onFocus={(e) => e.target.select()}
						/>
						<Button
							variant="secondary"
							onClick={() => {
								navigator.clipboard.writeText(created.key ?? '');
								setCopied(true);
							}}
						>
							{copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy'}
						</Button>
					</div>
					<p className="mt-3 flex items-center gap-2 rounded-lg bg-warning-soft p-2.5 text-sm">
						<AlertTriangle className="size-4 shrink-0 text-warning" /> Store it in a secret manager. Revoke it
						here if it leaks.
					</p>
				</DialogContent>
			) : (
				<DialogContent
					size="sm"
					title="New API token"
					footer={
						<>
							<Button variant="ghost" onClick={() => close(false)}>
								Cancel
							</Button>
							<Button
								disabled={!name.trim()}
								loading={create.isPending}
								onClick={() =>
									create.mutate(
										{ name: name.trim(), expires_in_days: days === 'never' ? undefined : Number(days) },
										{ onSuccess: setCreated, onError: (e) => toast.error((e as Error).message) },
									)
								}
							>
								Create token
							</Button>
						</>
					}
				>
					<div className="space-y-4">
						<label className="block space-y-1.5">
							<span className="font-medium text-sm">Name</span>
							<Input
								autoFocus
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="e.g. Claude Desktop MCP"
							/>
						</label>
						<div className="space-y-1.5">
							<span className="font-medium text-sm">Expires</span>
							<Select
								value={days}
								onValueChange={setDays}
								options={[
									{ value: '30', label: 'In 30 days' },
									{ value: '90', label: 'In 90 days' },
									{ value: '365', label: 'In a year' },
									{ value: 'never', label: 'Never' },
								]}
							/>
						</div>
					</div>
				</DialogContent>
			)}
		</Dialog>
	);
}
