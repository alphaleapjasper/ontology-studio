import { useNavigate } from '@tanstack/react-router';
import { Command } from 'cmdk';
import {
	Crosshair,
	ExternalLink,
	EyeOff,
	Link2,
	MessagesSquare,
	PanelRight,
	Pencil,
	Route as RouteIcon,
	Trash2,
	Unlink,
	Waypoints,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDataGraph } from '@/api/hooks/graph';
import { usePermission } from '@/api/hooks/session';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { useUi } from '@/lib/ui-store';
import { useChangeSet } from '../changesets/ops';
import type { GNode } from './build';
import { useGraph } from './store';

export type NodeMenuState = { x: number; y: number } & (
	| { node: GNode; edge?: undefined }
	| { node?: undefined; edge: { term: GNode; table: GNode } }
);

export function NodeMenu({
	state,
	onClose,
	onFocus,
}: {
	state: NodeMenuState | null;
	onClose: () => void;
	onFocus: (id: string | null) => void;
}) {
	const navigate = useNavigate();
	const can = usePermission();
	const inspect = useUi((s) => s.inspect);
	const { editMode, expand, hide, setPath, setPathFinderOpen, path } = useGraph();
	const addOp = useChangeSet((s) => s.add);
	const [rename, setRename] = useState<GNode | null>(null);
	const [link, setLink] = useState<GNode | null>(null);
	const n = state?.node;
	const isTerm = n?.kind === 'term';
	const canEdit = can('catalog', 'edit');

	return (
		<>
			<DropdownMenu open={!!state} onOpenChange={(o) => !o && onClose()} modal={false}>
				<DropdownMenuTrigger asChild>
					<span
						aria-hidden="true"
						style={{ position: 'fixed', left: state?.x ?? 0, top: state?.y ?? 0, width: 1, height: 1 }}
					/>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" sideOffset={2} className="w-60">
					{state?.edge ? (
						<>
							<DropdownMenuLabel>
								{state.edge.term.label} → {state.edge.table.label}
							</DropdownMenuLabel>
							<DropdownMenuItem
								destructive
								onSelect={() => {
									const { term, table } = state.edge!;
									addOp({
										kind: 'unlinkTable',
										termId: term.id,
										termName: term.label,
										tableId: table.id,
										tableName: table.label,
										dbIds: [...new Set([...term.dbIds, ...table.dbIds])],
									});
									toast('Staged: unlink');
								}}
							>
								<Unlink /> Unlink table
							</DropdownMenuItem>
						</>
					) : n ? (
						<>
							<DropdownMenuLabel className="truncate">{n.label}</DropdownMenuLabel>
							{n.pending !== 'added' && (
								<DropdownMenuItem
									onSelect={() =>
										inspect(
											isTerm
												? { kind: 'term', id: n.id }
												: {
														kind: n.kind === 'view' ? 'view' : 'table',
														id: n.id,
														hint: { schemaId: n.schemaId },
													},
										)
									}
								>
									<PanelRight /> Show details
								</DropdownMenuItem>
							)}
							{isTerm && n.pending !== 'added' && (
								<DropdownMenuItem
									onSelect={() => navigate({ to: '/glossary/$termId', params: { termId: n.id } })}
								>
									<ExternalLink /> Open term page
								</DropdownMenuItem>
							)}
							<DropdownMenuSeparator />
							<DropdownMenuItem onSelect={() => onFocus(n.id)} shortcut="Double-click">
								<Crosshair /> Focus here
							</DropdownMenuItem>
							{!!n.hiddenNeighbors && (
								<DropdownMenuItem onSelect={() => (useGraph.getState().focus ? expand(n.id) : onFocus(n.id))}>
									<Waypoints /> Show {n.hiddenNeighbors} hidden connections
								</DropdownMenuItem>
							)}
							<DropdownMenuItem onSelect={() => hide(n.id)}>
								<EyeOff /> Hide from view
							</DropdownMenuItem>
							{isTerm && (
								<>
									<DropdownMenuSeparator />
									<DropdownMenuItem
										onSelect={() => {
											setPathFinderOpen(true);
											setPath(path.from && path.from !== n.id ? { to: n.id } : { from: n.id, to: null });
										}}
									>
										<RouteIcon />{' '}
										{path.from && path.from !== n.id ? 'Find path to here' : 'Find path from here'}
									</DropdownMenuItem>
									{can('chat', 'use') && (
										<DropdownMenuItem
											onSelect={() =>
												navigate({
													to: '/ask',
													search: { new: true, q: `What can you tell me about ${n.label}?` } as never,
												})
											}
										>
											<MessagesSquare /> Ask about {n.label}
										</DropdownMenuItem>
									)}
								</>
							)}
							{editMode && isTerm && canEdit && (
								<>
									<DropdownMenuSeparator />
									<DropdownMenuLabel>Edit (staged)</DropdownMenuLabel>
									<DropdownMenuItem onSelect={() => setRename(n)}>
										<Pencil /> Rename…
									</DropdownMenuItem>
									<DropdownMenuItem onSelect={() => setLink(n)}>
										<Link2 /> Link to a table…
									</DropdownMenuItem>
									<DropdownMenuItem
										destructive
										onSelect={() => {
											addOp({ kind: 'deleteTerm', termId: n.id, name: n.label, dbIds: n.dbIds });
											toast(`Staged: delete ${n.label}`);
										}}
									>
										<Trash2 /> Delete term
									</DropdownMenuItem>
								</>
							)}
						</>
					) : null}
				</DropdownMenuContent>
			</DropdownMenu>
			<RenameDialog node={rename} onClose={() => setRename(null)} />
			<LinkDialog node={link} onClose={() => setLink(null)} />
		</>
	);
}

function RenameDialog({ node, onClose }: { node: GNode | null; onClose: () => void }) {
	const addOp = useChangeSet((s) => s.add);
	const [name, setName] = useState('');
	const open = !!node;
	return (
		<Dialog open={open} onOpenChange={(o) => !o && onClose()}>
			{node && (
				<DialogContent
					size="sm"
					title="Rename term"
					description="The new name is staged with your other changes."
					footer={
						<>
							<Button variant="ghost" onClick={onClose}>
								Cancel
							</Button>
							<Button
								disabled={!name.trim() || name.trim() === node.label}
								onClick={() => {
									addOp({
										kind: 'renameTerm',
										termId: node.id,
										from: node.label,
										to: name.trim(),
										dbIds: node.dbIds,
									});
									onClose();
								}}
							>
								Stage rename
							</Button>
						</>
					}
				>
					<Input
						autoFocus
						defaultValue={node.label}
						onChange={(e) => setName(e.target.value)}
						aria-label="New name"
						onFocus={(e) => setName(e.target.value)}
					/>
				</DialogContent>
			)}
		</Dialog>
	);
}

function LinkDialog({ node, onClose }: { node: GNode | null; onClose: () => void }) {
	const addOp = useChangeSet((s) => s.add);
	const data = useDataGraph(null, !!node);
	return (
		<Dialog open={!!node} onOpenChange={(o) => !o && onClose()}>
			{node && (
				<DialogContent
					size="md"
					title={`Link ${node.label} to a table`}
					description="The term will represent the table you pick. Staged until you publish."
				>
					<Command loop className="rounded-lg border border-border">
						<Command.Input
							autoFocus
							placeholder="Search tables…"
							className="h-10 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
						/>
						<Command.List className="max-h-72 overflow-y-auto p-1">
							<Command.Empty className="p-4 text-center text-fg-muted text-sm">No tables</Command.Empty>
							{data.data?.nodes.map((t) => (
								<Command.Item
									key={t.id}
									value={`${t.name} ${t.schema_name} ${t.database_name}`}
									onSelect={() => {
										addOp({
											kind: 'linkTable',
											termId: node.id,
											termName: node.label,
											tableId: t.id,
											tableName: t.name ?? '',
											dbIds: [...new Set([...node.dbIds, ...(t.database_id ? [t.database_id] : [])])],
										});
										toast.success(`Staged: ${node.label} represents ${t.name}`);
										onClose();
									}}
									className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted"
								>
									<span className="font-mono">{t.name}</span>
									<span className="ml-auto text-fg-subtle text-xs">
										{t.database_name} / {t.schema_name}
									</span>
								</Command.Item>
							))}
						</Command.List>
					</Command>
				</DialogContent>
			)}
		</Dialog>
	);
}
