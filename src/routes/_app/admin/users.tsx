import { createFileRoute } from '@tanstack/react-router';
import {
	Check,
	Copy,
	KeyRound,
	Link2,
	MailPlus,
	MoreHorizontal,
	Trash2,
	UserMinus,
	UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
	useInvitations,
	useInvite,
	useRemoveUser,
	useResetLink,
	useRevokeInvitation,
	useUpdateUser,
	useUsers,
} from '@/api/hooks/admin';
import { usePermission, useUser } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/FacetFilter';
import { Page, PageHeader } from '@/components/PageHeader';
import { OwnerAvatar } from '@/components/semantic/OwnerPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Segmented, Select, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { formatDate, timeAgo } from '@/lib/format';

export const Route = createFileRoute('/_app/admin/users')({
	staticData: { crumb: 'Users & invites' },
	component: UsersPage,
});

const roleOptions = [
	{ value: 'admin', label: 'Admin', description: 'Manage everything' },
	{ value: 'viewer', label: 'Viewer', description: 'Read, ask, and edit what they own' },
];

function UsersPage() {
	const can = usePermission();
	const me = useUser();
	const users = useUsers();
	const invites = useInvitations();
	const update = useUpdateUser();
	const remove = useRemoveUser();
	const reset = useResetLink();
	const revoke = useRevokeInvitation();
	const [tab, setTab] = useState('people');
	const [q, setQ] = useState('');
	const [inviting, setInviting] = useState(false);
	const [link, setLink] = useState<{ url: string; email: string; title: string } | null>(null);
	const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
	const list = (users.data ?? []).filter(
		(u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()),
	);
	const pending = invites.data ?? [];

	if (!can('group', 'manage'))
		return (
			<Page>
				<EmptyState icon={<UsersRound />} title="Only admins can manage users" />
			</Page>
		);

	return (
		<Page>
			<PageHeader
				icon={<UsersRound />}
				title="Users & invites"
				description="Invite people with a one-time link and choose what they can do. Groups and ownership are managed under Owners & groups."
				actions={
					<Button onClick={() => setInviting(true)}>
						<MailPlus /> Invite people
					</Button>
				}
			/>
			<Tabs value={tab} onValueChange={setTab}>
				<div className="flex flex-wrap items-center gap-3">
					<TabsList>
						<TabsTrigger value="people">
							People <span className="text-fg-subtle">{users.data?.length ?? ''}</span>
						</TabsTrigger>
						<TabsTrigger value="invites">
							Pending links {pending.length > 0 && <Badge variant="accent">{pending.length}</Badge>}
						</TabsTrigger>
					</TabsList>
					{tab === 'people' && (
						<SearchInput value={q} onChange={setQ} placeholder="Find people…" className="ml-auto h-8 w-60" />
					)}
				</div>
				<TabsContent value="people" className="pt-4">
					<Card className="overflow-hidden">
						<div className="overflow-x-auto">
							<table className="w-full min-w-[40rem] text-sm">
								<thead className="border-border border-b bg-bg-subtle text-left text-fg-muted text-xs">
									<tr>
										<th className="px-4 py-2 font-medium">Name</th>
										<th className="px-4 py-2 font-medium">Role</th>
										<th className="px-4 py-2 font-medium">Joined</th>
										<th className="w-12 px-2 py-2" />
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{users.isLoading
										? [0, 1, 2].map((i) => (
												<tr key={i}>
													<td colSpan={4} className="px-4 py-3">
														<Skeleton className="h-5" />
													</td>
												</tr>
											))
										: list.map((u) => {
												const self = u.id === me?.id;
												return (
													<tr key={u.id} className="hover:bg-bg-subtle">
														<td className="px-4 py-2.5">
															<div className="flex items-center gap-3">
																<OwnerAvatar name={u.name} kind="user" size="md" />
																<div className="min-w-0">
																	<div className="font-medium">
																		{u.name}{' '}
																		{self && <span className="font-normal text-fg-subtle">(you)</span>}
																	</div>
																	<div className="text-fg-muted text-xs">{u.email}</div>
																</div>
															</div>
														</td>
														<td className="px-4 py-2.5">
															<Select
																size="sm"
																className="w-28"
																aria-label={`Role for ${u.name}`}
																disabled={self}
																value={u.role === 'admin' ? 'admin' : 'viewer'}
																options={roleOptions}
																onValueChange={(role) =>
																	update.mutate(
																		{ userId: u.id, role: role as 'admin' | 'viewer' },
																		{
																			onSuccess: () =>
																				toast.success(
																					`${u.name} is now ${role === 'admin' ? 'an admin' : 'a viewer'}`,
																				),
																		},
																	)
																}
															/>
														</td>
														<td className="px-4 py-2.5 text-fg-muted">{formatDate(String(u.createdAt))}</td>
														<td className="px-2 py-2.5">
															<DropdownMenu>
																<DropdownMenuTrigger asChild>
																	<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.name}`}>
																		<MoreHorizontal />
																	</Button>
																</DropdownMenuTrigger>
																<DropdownMenuContent align="end">
																	<DropdownMenuItem
																		onSelect={() =>
																			reset.mutate(u.id, {
																				onSuccess: (r) =>
																					setLink({
																						url: r.url,
																						email: r.email,
																						title: 'Password reset link',
																					}),
																				onError: (e) => toast.error((e as Error).message),
																			})
																		}
																	>
																		<KeyRound /> Create password reset link
																	</DropdownMenuItem>
																	{!self && (
																		<>
																			<DropdownMenuSeparator />
																			<DropdownMenuItem
																				destructive
																				onSelect={() => setRemoving({ id: u.id, name: u.name })}
																			>
																				<UserMinus /> Remove from workspace
																			</DropdownMenuItem>
																		</>
																	)}
																</DropdownMenuContent>
															</DropdownMenu>
														</td>
													</tr>
												);
											})}
								</tbody>
							</table>
						</div>
					</Card>
				</TabsContent>
				<TabsContent value="invites" className="pt-4">
					{!pending.length ? (
						<Card className="p-2">
							<EmptyState
								compact
								icon={<Link2 />}
								title="No pending links"
								description="Invitations and password reset links appear here until they're used or expire."
							/>
						</Card>
					) : (
						<Card className="divide-y divide-border">
							{pending.map((i) => (
								<div key={i.id} className="flex items-center gap-3 px-4 py-3">
									<span className="grid size-8 place-items-center rounded-full bg-muted text-fg-muted">
										{i.kind === 'reset' ? <KeyRound className="size-4" /> : <MailPlus className="size-4" />}
									</span>
									<div className="min-w-0 flex-1">
										<div className="truncate font-medium text-sm">{i.name || i.email}</div>
										<div className="text-fg-muted text-xs">
											{i.kind === 'reset' ? 'Password reset' : `Invited as ${i.role}`} · {i.email} · expires{' '}
											{timeAgo(i.expires_at)}
										</div>
									</div>
									<Button
										variant="ghost"
										size="sm"
										onClick={() => revoke.mutate(i.token ?? i.id, { onSuccess: () => toast('Link revoked') })}
									>
										<Trash2 /> Revoke
									</Button>
								</div>
							))}
						</Card>
					)}
				</TabsContent>
			</Tabs>
			<InviteDialog
				open={inviting}
				onOpenChange={setInviting}
				onCreated={(r) => {
					setInviting(false);
					setLink({ ...r, title: 'Invitation link' });
					setTab('invites');
				}}
			/>
			<LinkDialog link={link} onClose={() => setLink(null)} />
			<ConfirmDialog
				open={!!removing}
				onOpenChange={(o) => !o && setRemoving(null)}
				title={`Remove ${removing?.name}?`}
				description="They lose access immediately. Things they own become unowned."
				confirmLabel="Remove"
				destructive
				loading={remove.isPending}
				onConfirm={() => {
					if (!removing) return;
					return remove.mutateAsync(removing.id).then(() => {
						setRemoving(null);
						toast('User removed');
					});
				}}
			/>
		</Page>
	);
}

function InviteDialog({
	open,
	onOpenChange,
	onCreated,
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	onCreated: (r: { url: string; email: string }) => void;
}) {
	const invite = useInvite();
	const [email, setEmail] = useState('');
	const [name, setName] = useState('');
	const [role, setRole] = useState<'admin' | 'viewer'>('viewer');
	const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
	const submit = () =>
		invite.mutate(
			{ email: email.trim(), name: name.trim() || undefined, role },
			{
				onSuccess: (r) => {
					setEmail('');
					setName('');
					onCreated(r);
				},
				onError: (e) => toast.error('Could not invite', { description: (e as Error).message }),
			},
		);
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				size="sm"
				title="Invite someone"
				description="You'll get a one-time link to send them. It expires in 7 days."
				footer={
					<>
						<Button variant="ghost" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button disabled={!valid} loading={invite.isPending} onClick={submit}>
							Create invite link
						</Button>
					</>
				}
			>
				<form
					className="space-y-4"
					onSubmit={(e) => {
						e.preventDefault();
						if (valid) submit();
					}}
				>
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">Email</span>
						<Input
							type="email"
							autoFocus
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="name@company.com"
						/>
					</label>
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">
							Name <span className="font-normal text-fg-subtle">optional</span>
						</span>
						<Input value={name} onChange={(e) => setName(e.target.value)} />
					</label>
					<div className="space-y-1.5">
						<span className="font-medium text-sm">Role</span>
						<div>
							<Segmented
								value={role}
								onChange={setRole}
								options={roleOptions.map((r) => ({ value: r.value as 'admin' | 'viewer', label: r.label }))}
							/>
						</div>
						<p className="text-fg-subtle text-xs">{roleOptions.find((r) => r.value === role)?.description}</p>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}

function LinkDialog({
	link,
	onClose,
}: {
	link: { url: string; email: string; title: string } | null;
	onClose: () => void;
}) {
	const [copied, setCopied] = useState(false);
	const url = link ? new URL(link.url, window.location.origin).toString() : '';
	return (
		<Dialog open={!!link} onOpenChange={(o) => !o && (onClose(), setCopied(false))}>
			<DialogContent
				size="md"
				title={link?.title ?? ''}
				description={`Send this link to ${link?.email}. It works once.`}
				footer={<Button onClick={onClose}>Done</Button>}
			>
				<div className="flex gap-2">
					<Input readOnly value={url} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
					<Button
						variant="secondary"
						onClick={() => {
							navigator.clipboard.writeText(url);
							setCopied(true);
							toast.success('Link copied');
						}}
					>
						{copied ? <Check /> : <Copy />} {copied ? 'Copied' : 'Copy'}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
