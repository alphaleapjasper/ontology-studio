import { createFileRoute, Link } from '@tanstack/react-router';
import { Command } from 'cmdk';
import { Check, MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2, UsersRound } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useUsers } from '@/api/hooks/admin';
import { useDeleteGroup, useGroups, useOwners, useSaveGroup } from '@/api/hooks/governance';
import { usePermission } from '@/api/hooks/session';
import type { Group } from '@/api/types';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Page, PageHeader } from '@/components/PageHeader';
import { OwnerAvatar } from '@/components/semantic/OwnerPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Segmented } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { cn } from '@/lib/cn';
import { fadeUp, stagger } from '@/lib/motion';

export const Route = createFileRoute('/_app/governance/owners')({
	staticData: { crumb: 'Owners & groups' },
	component: OwnersPage,
});

const COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#22c55e', '#eab308', '#f97316', '#ef4444', '#ec4899'];

function OwnersPage() {
	const can = usePermission();
	const manage = can('group', 'manage');
	const groups = useGroups(manage);
	const owners = useOwners();
	const del = useDeleteGroup();
	const [editing, setEditing] = useState<Group | 'new' | null>(null);
	const [deleting, setDeleting] = useState<Group | null>(null);
	const people = (owners.data ?? []).filter((o) => o.kind === 'user');
	const ownerGroups = (owners.data ?? []).filter((o) => o.kind === 'group');

	return (
		<Page>
			<PageHeader
				icon={<UsersRound />}
				title="Owners & groups"
				description="Anything in the model can have an owner — a person or a group. Owners are accountable for its definition, and a group's members can edit what the group owns."
				actions={
					manage && (
						<Button onClick={() => setEditing('new')}>
							<Plus /> New group
						</Button>
					)
				}
			/>

			<h2 className="mb-3 font-medium text-fg-muted text-sm">Groups</h2>
			{manage ? (
				groups.isLoading ? (
					<div className="grid gap-3 @3xl:grid-cols-2">
						{[0, 1].map((i) => (
							<Skeleton key={i} className="h-32 rounded-xl" />
						))}
					</div>
				) : !groups.data?.length ? (
					<Card className="p-2">
						<EmptyState
							icon={<UsersRound />}
							title="No groups yet"
							description="Groups let a team own terms and tables together."
							action={<Button onClick={() => setEditing('new')}>Create a group</Button>}
						/>
					</Card>
				) : (
					<motion.div
						variants={stagger()}
						initial="hidden"
						animate="show"
						className="grid gap-3 @3xl:grid-cols-2"
					>
						{groups.data.map((g) => (
							<motion.div key={g.id} variants={fadeUp}>
								<Card className="h-full p-4">
									<div className="flex items-start gap-3">
										<OwnerAvatar name={g.name} kind="group" color={g.color} size="md" />
										<div className="min-w-0 flex-1">
											<div className="flex items-center gap-2">
												<h3 className="truncate font-semibold">{g.name}</h3>
												<Badge variant={g.role === 'admin' ? 'accent' : 'neutral'}>
													{g.role === 'admin' ? 'Admin' : 'Viewer'}
												</Badge>
											</div>
											<p className="mt-0.5 line-clamp-2 text-fg-muted text-sm">
												{g.description || 'No description.'}
											</p>
										</div>
										<DropdownMenu>
											<DropdownMenuTrigger asChild>
												<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${g.name}`}>
													<MoreHorizontal />
												</Button>
											</DropdownMenuTrigger>
											<DropdownMenuContent align="end">
												<DropdownMenuItem onSelect={() => setEditing(g)}>
													<Pencil /> Edit
												</DropdownMenuItem>
												<DropdownMenuItem destructive onSelect={() => setDeleting(g)}>
													<Trash2 /> Delete
												</DropdownMenuItem>
											</DropdownMenuContent>
										</DropdownMenu>
									</div>
									<div className="mt-4 flex items-center">
										<div className="-space-x-1.5 flex">
											{g.users.slice(0, 6).map((u) => (
												<span key={u.id} title={u.name} className="rounded-full ring-2 ring-surface">
													<OwnerAvatar name={u.name} kind="user" size="md" />
												</span>
											))}
										</div>
										<span className="ml-2 text-fg-muted text-xs">
											{g.users.length} member{g.users.length === 1 ? '' : 's'}
										</span>
									</div>
								</Card>
							</motion.div>
						))}
					</motion.div>
				)
			) : (
				<div className="flex flex-wrap gap-2">
					{ownerGroups.map((o) => (
						<span
							key={o.id}
							className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm"
						>
							<OwnerAvatar name={o.name} kind="group" color={o.color} />
							{o.name}
						</span>
					))}
				</div>
			)}

			<h2 className="mt-8 mb-3 font-medium text-fg-muted text-sm">People</h2>
			<Card className="divide-y divide-border">
				{owners.isLoading
					? [0, 1, 2].map((i) => (
							<div key={i} className="p-3">
								<Skeleton className="h-5" />
							</div>
						))
					: people.map((p) => (
							<div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
								<OwnerAvatar name={p.name} kind="user" color={p.color} size="md" />
								<span className="flex-1 font-medium text-sm">{p.name}</span>
								{p.permissions.includes('catalog:edit') && (
									<span className="flex items-center gap-1 text-fg-muted text-xs">
										<ShieldCheck className="size-3.5" /> Can edit
									</span>
								)}
							</div>
						))}
			</Card>
			{manage && (
				<p className="mt-3 text-fg-subtle text-xs">
					Invite people and change their role in{' '}
					<Link to="/admin/users" className="text-accent hover:underline">
						Users & invites
					</Link>
					.
				</p>
			)}

			<GroupDialog group={editing} onClose={() => setEditing(null)} />
			<ConfirmDialog
				open={!!deleting}
				onOpenChange={(o) => !o && setDeleting(null)}
				title={`Delete group “${deleting?.name}”?`}
				description="Items it owns become unowned. Members keep their own accounts."
				confirmLabel="Delete group"
				destructive
				loading={del.isPending}
				onConfirm={() => {
					if (!deleting) return;
					return del.mutateAsync(deleting.id).then(() => {
						setDeleting(null);
						toast('Group deleted');
					});
				}}
			/>
		</Page>
	);
}

function GroupDialog({ group, onClose }: { group: Group | 'new' | null; onClose: () => void }) {
	const users = useUsers(!!group);
	const save = useSaveGroup();
	const existing = group && group !== 'new' ? group : null;
	const [name, setName] = useState('');
	const [description, setDescription] = useState('');
	const [color, setColor] = useState(COLORS[0]!);
	const [role, setRole] = useState<'admin' | 'viewer'>('viewer');
	const [members, setMembers] = useState<string[]>([]);
	useEffect(() => {
		if (!group) return;
		setName(existing?.name ?? '');
		setDescription(existing?.description ?? '');
		setColor(existing?.color ?? COLORS[0]!);
		setRole(existing?.role === 'admin' ? 'admin' : 'viewer');
		setMembers(existing?.users.map((u) => u.id) ?? []);
	}, [group]);
	return (
		<Dialog open={!!group} onOpenChange={(o) => !o && onClose()}>
			<DialogContent
				size="md"
				title={existing ? 'Edit group' : 'New group'}
				footer={
					<>
						<Button variant="ghost" onClick={onClose}>
							Cancel
						</Button>
						<Button
							disabled={!name.trim()}
							loading={save.isPending}
							onClick={() =>
								save.mutate(
									{
										id: existing?.id,
										name: name.trim(),
										description: description.trim(),
										color,
										role,
										user_ids: members,
									},
									{
										onSuccess: () => {
											toast.success(existing ? 'Group updated' : `Group “${name.trim()}” created`);
											onClose();
										},
										onError: (e) => toast.error((e as Error).message),
									},
								)
							}
						>
							{existing ? 'Save' : 'Create group'}
						</Button>
					</>
				}
			>
				<div className="space-y-4">
					<div className="flex gap-3">
						<label className="block flex-1 space-y-1.5">
							<span className="font-medium text-sm">Name</span>
							<Input
								autoFocus
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="e.g. Finance Analytics"
							/>
						</label>
						<div className="space-y-1.5">
							<span className="font-medium text-sm">Colour</span>
							<div className="flex h-8 items-center gap-1">
								{COLORS.map((c) => (
									<button
										key={c}
										type="button"
										aria-label={`Colour ${c}`}
										aria-pressed={color === c}
										onClick={() => setColor(c)}
										className={cn(
											'size-5 rounded-full outline-none ring-offset-2 ring-offset-surface transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring',
											color === c && 'ring-2 ring-fg/40',
										)}
										style={{ background: c }}
									/>
								))}
							</div>
						</div>
					</div>
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">Description</span>
						<Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
					</label>
					<div className="space-y-1.5">
						<span className="font-medium text-sm">Role for members</span>
						<div>
							<Segmented
								value={role}
								onChange={setRole}
								options={[
									{ value: 'viewer', label: 'Viewer' },
									{ value: 'admin', label: 'Admin' },
								]}
							/>
						</div>
						<p className="text-fg-subtle text-xs">
							{role === 'admin'
								? 'Members can manage the whole workspace.'
								: 'Members can read everything and edit what the group owns.'}
						</p>
					</div>
					<div className="space-y-1.5">
						<span className="font-medium text-sm">
							Members <span className="text-fg-subtle">{members.length}</span>
						</span>
						<Command loop className="rounded-lg border border-border">
							<Command.Input
								placeholder="Search people…"
								className="h-9 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
							/>
							<Command.List className="max-h-48 overflow-y-auto p-1">
								<Command.Empty className="p-3 text-center text-fg-muted text-sm">
									{users.isLoading ? 'Loading…' : 'No people'}
								</Command.Empty>
								{users.data?.map((u) => {
									const on = members.includes(u.id);
									return (
										<Command.Item
											key={u.id}
											value={`${u.name} ${u.email}`}
											onSelect={() => setMembers((m) => (on ? m.filter((x) => x !== u.id) : [...m, u.id]))}
											className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted"
										>
											<span
												className={cn(
													'grid size-4 place-items-center rounded border',
													on ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong',
												)}
											>
												{on && <Check className="size-3" />}
											</span>
											<OwnerAvatar name={u.name} kind="user" />
											<span>{u.name}</span>
											<span className="ml-auto text-fg-subtle text-xs">{u.email}</span>
										</Command.Item>
									);
								})}
							</Command.List>
						</Command>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
