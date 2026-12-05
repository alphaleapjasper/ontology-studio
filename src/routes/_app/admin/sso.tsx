import { createFileRoute } from '@tanstack/react-router';
import { CheckCircle2, Copy, Loader2, Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { discoverIssuer, useDeleteSso, useRegisterSso, useSsoProviders } from '@/api/hooks/admin';
import { usePermission } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Page, PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useDebounced } from '@/lib/use-debounced';

export const Route = createFileRoute('/_app/admin/sso')({
	staticData: { crumb: 'Single sign-on' },
	component: SsoPage,
});

function SsoPage() {
	const can = usePermission();
	const manage = can('sso', 'manage');
	const providers = useSsoProviders();
	const del = useDeleteSso();
	const [adding, setAdding] = useState(false);
	const [deleting, setDeleting] = useState<string | null>(null);
	return (
		<Page>
			<PageHeader
				icon={<ShieldCheck />}
				title="Single sign-on"
				description="Let people sign in with your identity provider over OpenID Connect (Okta, Entra ID, Google Workspace, Auth0, Keycloak…). New users who sign in with SSO join as viewers."
				actions={
					manage && (
						<Button onClick={() => setAdding(true)}>
							<Plus /> Add provider
						</Button>
					)
				}
			/>
			{providers.isLoading ? (
				<Skeleton className="h-24 rounded-xl" />
			) : !providers.data?.length ? (
				<Card className="p-2">
					<EmptyState
						icon={<ShieldCheck />}
						title="No identity providers"
						description="People sign in with email and password until you add one."
						action={manage && <Button onClick={() => setAdding(true)}>Add provider</Button>}
					/>
				</Card>
			) : (
				<Card className="divide-y divide-border">
					{providers.data.map((p) => (
						<div key={p.provider_id} className="flex items-center gap-3 px-4 py-3">
							<span className="grid size-9 place-items-center rounded-lg bg-success-soft text-success">
								<ShieldCheck className="size-4" />
							</span>
							<div className="min-w-0 flex-1">
								<div className="font-medium">{p.provider_id}</div>
								<div className="truncate font-mono text-fg-muted text-xs">{p.issuer}</div>
							</div>
							{manage && (
								<Button variant="ghost" size="sm" onClick={() => setDeleting(p.provider_id)}>
									<Trash2 /> Remove
								</Button>
							)}
						</div>
					))}
				</Card>
			)}
			<Card className="mt-6 p-4 text-sm">
				<h2 className="font-medium">Redirect URI for your provider</h2>
				<p className="mt-1 text-fg-muted">
					Register this callback URL in your identity provider's app settings, replacing the provider ID.
				</p>
				<CopyField value={`${window.location.origin}/api/auth/sso/callback/{providerId}`} />
			</Card>
			<AddProviderDialog open={adding} onOpenChange={setAdding} />
			<ConfirmDialog
				open={!!deleting}
				onOpenChange={(o) => !o && setDeleting(null)}
				title={`Remove ${deleting}?`}
				description="People who sign in with it will need another way in, such as a password reset link."
				confirmLabel="Remove provider"
				destructive
				loading={del.isPending}
				onConfirm={() => {
					if (!deleting) return;
					return del.mutateAsync(deleting).then(() => {
						setDeleting(null);
						toast('Provider removed');
					});
				}}
			/>
		</Page>
	);
}

function CopyField({ value }: { value: string }) {
	return (
		<div className="mt-2 flex gap-2">
			<Input readOnly value={value} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
			<Button
				variant="secondary"
				onClick={() => {
					navigator.clipboard.writeText(value);
					toast.success('Copied');
				}}
			>
				<Copy /> Copy
			</Button>
		</div>
	);
}

function AddProviderDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
	const register = useRegisterSso();
	const [providerId, setProviderId] = useState('');
	const [issuer, setIssuer] = useState('');
	const [clientId, setClientId] = useState('');
	const [clientSecret, setClientSecret] = useState('');
	const [disc, setDisc] = useState<{ state: 'idle' | 'loading' | 'ok' | 'fail'; message?: string }>({
		state: 'idle',
	});
	const dIssuer = useDebounced(issuer.trim(), 600);
	useEffect(() => {
		if (!/^https:\/\/.+/.test(dIssuer)) return setDisc({ state: 'idle' });
		let cancelled = false;
		setDisc({ state: 'loading' });
		discoverIssuer(dIssuer).then(
			(d) =>
				!cancelled && setDisc({ state: 'ok', message: `Found ${new URL(d.authorization_endpoint).host}` }),
			(e) => !cancelled && setDisc({ state: 'fail', message: (e as Error).message }),
		);
		return () => {
			cancelled = true;
		};
	}, [dIssuer]);
	useEffect(() => {
		if (open) {
			setProviderId('');
			setIssuer('');
			setClientId('');
			setClientSecret('');
		}
	}, [open]);
	const valid = /^[a-z0-9-]{2,}$/.test(providerId) && disc.state === 'ok' && clientId && clientSecret;
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				size="md"
				title="Add an OIDC provider"
				footer={
					<>
						<Button variant="ghost" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button
							disabled={!valid}
							loading={register.isPending}
							onClick={() =>
								register.mutate(
									{ providerId, issuer: issuer.trim(), clientId, clientSecret },
									{
										onSuccess: () => {
											toast.success(`${providerId} added`, {
												description: 'Its button now appears on the sign-in page.',
											});
											onOpenChange(false);
										},
										onError: (e) =>
											toast.error('Could not add provider', { description: (e as Error).message }),
									},
								)
							}
						>
							Add provider
						</Button>
					</>
				}
			>
				<div className="space-y-4">
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">Provider ID</span>
						<Input
							autoFocus
							value={providerId}
							onChange={(e) => setProviderId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
							placeholder="okta"
						/>
						<span className="text-fg-subtle text-xs">
							Lowercase letters, numbers and dashes. Shown on the sign-in button.
						</span>
					</label>
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">Issuer URL</span>
						<Input
							value={issuer}
							onChange={(e) => setIssuer(e.target.value)}
							placeholder="https://acme.okta.com"
						/>
						<span className="flex items-center gap-1.5 text-xs">
							{disc.state === 'loading' && (
								<>
									<Loader2 className="size-3.5 animate-spin text-accent" /> Discovering endpoints…
								</>
							)}
							{disc.state === 'ok' && (
								<span className="flex items-center gap-1.5 text-success">
									<CheckCircle2 className="size-3.5" /> {disc.message}
								</span>
							)}
							{disc.state === 'fail' && (
								<span className="flex items-center gap-1.5 text-danger">
									<XCircle className="size-3.5" /> {disc.message}
								</span>
							)}
							{disc.state === 'idle' && (
								<span className="text-fg-subtle">We read /.well-known/openid-configuration from here.</span>
							)}
						</span>
					</label>
					<div className="grid gap-3 sm:grid-cols-2">
						<label className="block space-y-1.5">
							<span className="font-medium text-sm">Client ID</span>
							<Input value={clientId} onChange={(e) => setClientId(e.target.value)} />
						</label>
						<label className="block space-y-1.5">
							<span className="font-medium text-sm">Client secret</span>
							<Input
								type="password"
								autoComplete="new-password"
								value={clientSecret}
								onChange={(e) => setClientSecret(e.target.value)}
							/>
						</label>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
