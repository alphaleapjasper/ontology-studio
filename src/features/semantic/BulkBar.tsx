import { useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Tag, UserRound, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { api, unwrap } from '@/api/client';
import { useOwners, useTagObject, useTags } from '@/api/hooks/governance';
import { usePermission } from '@/api/hooks/session';
import { qk } from '@/api/keys';
import { Button } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { pluralize } from '@/lib/format';
import { spring } from '@/lib/motion';

/** Floating action bar for multi-selected terms. */
export function TermBulkBar({ ids, onClear }: { ids: string[]; onClear: () => void }) {
	const qc = useQueryClient();
	const can = usePermission();
	const owners = useOwners();
	const tags = useTags();
	const tagObject = useTagObject();
	const [busy, setBusy] = useState<string | null>(null);
	const editable = can('catalog', 'edit');

	const run = async (label: string, fn: (id: string) => Promise<unknown>) => {
		setBusy(label);
		const results = await Promise.allSettled(ids.map(fn));
		setBusy(null);
		const failed = results.filter((r) => r.status === 'rejected').length;
		await Promise.all([
			qc.invalidateQueries({ queryKey: qk.terms.all }),
			qc.invalidateQueries({ queryKey: qk.graph.all }),
		]);
		if (failed) toast.error(`${failed} of ${ids.length} updates failed`);
		else toast.success(`${label} · ${pluralize(ids.length, 'term')}`);
		onClear();
	};
	const patch = (body: Record<string, unknown>) => (id: string) =>
		unwrap(api.PATCH('/api/terms/{term_id}', { params: { path: { term_id: id } }, body }));

	return (
		<AnimatePresence>
			{ids.length > 0 && (
				<motion.div
					initial={{ y: 24, opacity: 0, x: '-50%' }}
					animate={{ y: 0, opacity: 1, x: '-50%' }}
					exit={{ y: 24, opacity: 0, x: '-50%' }}
					transition={spring.snappy}
					role="toolbar"
					aria-label="Bulk actions"
					className="fixed bottom-6 left-1/2 z-40 flex items-center gap-1 rounded-xl border border-border bg-surface-raised p-1.5 pl-3 shadow-xl"
				>
					<span className="mr-2 font-medium text-sm tabular-nums">
						{pluralize(ids.length, 'term')} selected
					</span>
					{editable && (
						<Button
							size="sm"
							variant="soft"
							loading={busy === 'Certified'}
							onClick={() => run('Certified', patch({ name_certified: true, description_certified: true }))}
						>
							<BadgeCheck /> Certify
						</Button>
					)}
					{editable && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button size="sm" variant="ghost" loading={busy === 'Owner assigned'}>
									<UserRound /> Owner
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="center" side="top" className="max-h-72 w-56 overflow-y-auto">
								<DropdownMenuLabel>Assign owner</DropdownMenuLabel>
								{owners.data?.map((o) => (
									<DropdownMenuItem
										key={o.id}
										onSelect={() => run('Owner assigned', patch({ owner_id: o.id }))}
									>
										{o.name}
									</DropdownMenuItem>
								))}
							</DropdownMenuContent>
						</DropdownMenu>
					)}
					{can('tag', 'manage') && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button size="sm" variant="ghost" loading={busy === 'Tagged'}>
									<Tag /> Tag
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="center" side="top" className="max-h-72 w-56 overflow-y-auto">
								<DropdownMenuLabel>Add tag</DropdownMenuLabel>
								{tags.data?.items.map((t) => (
									<DropdownMenuItem
										key={t.id}
										onSelect={() =>
											run('Tagged', (id) => tagObject.mutateAsync({ tagId: t.id, type: 'term', id }))
										}
									>
										{t.name}
									</DropdownMenuItem>
								))}
							</DropdownMenuContent>
						</DropdownMenu>
					)}
					<Button size="icon-sm" variant="ghost" aria-label="Clear selection" onClick={onClear}>
						<X />
					</Button>
				</motion.div>
			)}
		</AnimatePresence>
	);
}
