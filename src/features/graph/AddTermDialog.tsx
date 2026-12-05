import { Command } from 'cmdk';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDataGraph } from '@/api/hooks/graph';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { useChangeSet, uuid } from '../changesets/ops';

/** Stage a brand-new term. A term needs at least one table so the import knows which database it belongs to. */
export function AddTermDialog({
	open,
	onOpenChange,
	onAdded,
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	onAdded?: (id: string) => void;
}) {
	const addOp = useChangeSet((s) => s.add);
	const tables = useDataGraph(null, open);
	const [name, setName] = useState('');
	const [description, setDescription] = useState('');
	const [picked, setPicked] = useState<string[]>([]);
	const byId = new Map((tables.data?.nodes ?? []).map((t) => [t.id, t]));
	const reset = () => {
		setName('');
		setDescription('');
		setPicked([]);
	};
	const valid = name.trim().length > 1 && picked.length > 0;
	const submit = () => {
		if (!valid) return;
		const termId = uuid();
		const ts = picked.map((id) => byId.get(id)!).filter(Boolean);
		addOp({
			kind: 'addTerm',
			termId,
			name: name.trim(),
			description: description.trim(),
			tableIds: ts.map((t) => t.id),
			tableNames: ts.map((t) => t.name ?? ''),
			dbIds: [...new Set(ts.map((t) => t.database_id).filter((x): x is string => !!x))],
		});
		toast.success(`Staged: new term ${name.trim()}`, {
			description: 'It appears on the canvas with a dashed outline until you publish.',
		});
		onAdded?.(termId);
		reset();
		onOpenChange(false);
	};
	return (
		<Dialog
			open={open}
			onOpenChange={(o) => {
				if (!o) reset();
				onOpenChange(o);
			}}
		>
			<DialogContent
				size="md"
				title="Add a term"
				description="Describe a business concept and choose the tables that represent it."
				footer={
					<>
						<Button variant="ghost" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button disabled={!valid} onClick={submit}>
							Stage term
						</Button>
					</>
				}
			>
				<form
					className="space-y-4"
					onSubmit={(e) => {
						e.preventDefault();
						submit();
					}}
				>
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">Name</span>
						<Input
							autoFocus
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="e.g. Customer Order"
						/>
					</label>
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">Description</span>
						<Textarea
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							rows={2}
							placeholder="What it means to the business"
						/>
					</label>
					<div className="space-y-1.5">
						<div className="flex items-baseline justify-between">
							<span className="font-medium text-sm">Represented by</span>
							<span className="text-fg-subtle text-xs">
								{picked.length ? `${picked.length} selected` : 'Pick at least one table'}
							</span>
						</div>
						{picked.length > 0 && (
							<div className="flex flex-wrap gap-1">
								{picked.map((id) => (
									<span
										key={id}
										className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-bg-subtle pr-1 pl-2 font-mono text-xs"
									>
										{byId.get(id)?.name}
										<button
											type="button"
											aria-label={`Remove ${byId.get(id)?.name}`}
											onClick={() => setPicked((p) => p.filter((x) => x !== id))}
											className="rounded-sm p-0.5 hover:bg-muted"
										>
											<X className="size-3" />
										</button>
									</span>
								))}
							</div>
						)}
						<Command loop className="rounded-lg border border-border">
							<Command.Input
								placeholder="Search tables…"
								className="h-9 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
							/>
							<Command.List className="max-h-48 overflow-y-auto p-1">
								<Command.Empty className="p-3 text-center text-fg-muted text-sm">
									{tables.isLoading ? 'Loading…' : 'No tables'}
								</Command.Empty>
								{tables.data?.nodes.map((t) => {
									const on = picked.includes(t.id);
									return (
										<Command.Item
											key={t.id}
											value={`${t.name} ${t.schema_name} ${t.database_name} ${t.id}`}
											onSelect={() => setPicked((p) => (on ? p.filter((x) => x !== t.id) : [...p, t.id]))}
											className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted"
										>
											<span
												className={cn(
													'grid size-4 place-items-center rounded border',
													on ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong',
												)}
											>
												{on && <Check className="size-3" />}
											</span>
											<span className="font-mono">{t.name}</span>
											<span className="ml-auto text-fg-subtle text-xs">
												{t.database_name} / {t.schema_name}
											</span>
										</Command.Item>
									);
								})}
							</Command.List>
						</Command>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}
