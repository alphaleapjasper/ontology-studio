import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useCreateRule, useTags } from '@/api/hooks/governance';
import { useSearchCounts } from '@/api/hooks/search';
import type { GlobalSearchFilters } from '@/api/types';
import { TagChip } from '@/components/semantic/TagPicker';
import { Button } from '@/components/ui/button';
import { Select, Switch } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { metaFor } from '@/lib/entities';
import { formatNumber } from '@/lib/format';
import { useDebounced } from '@/lib/use-debounced';

const TYPES = ['Term', 'ColumnAttribute', 'SqlAttribute', 'Table', 'View', 'Column'];

/** Create a tagging rule: a saved search whose matches are tagged now and after every regeneration. */
export function RuleDialog({
	open,
	onOpenChange,
	initialQuery = '',
	filters: initialFilters,
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	initialQuery?: string;
	filters?: Partial<GlobalSearchFilters>;
}) {
	const tags = useTags();
	const create = useCreateRule();
	const [name, setName] = useState('');
	const [q, setQ] = useState('');
	const [type, setType] = useState<string>('all');
	const [desc, setDesc] = useState(false);
	const [picked, setPicked] = useState<string[]>([]);
	useEffect(() => {
		if (!open) return;
		setQ(initialQuery);
		setName(initialQuery ? `Tag “${initialQuery}”` : '');
		setType(initialFilters?.objects?.[0] ?? 'all');
		setDesc(!!initialFilters?.description);
		setPicked([]);
	}, [open]);
	const filters: GlobalSearchFilters = {
		description: desc,
		synonyms: true,
		objects: type === 'all' ? null : [type],
		tags: initialFilters?.tags ?? null,
		data: initialFilters?.data ?? null,
	};
	const dq = useDebounced(q, 300);
	const counts = useSearchCounts(dq, { ...filters, objects: null }, open);
	const count =
		type === 'all' ? Object.values(counts.data ?? {}).reduce((a, b) => a + b, 0) : (counts.data?.[type] ?? 0);
	const valid = name.trim() && q.trim().length >= 2 && picked.length > 0;
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				size="md"
				title="New tagging rule"
				description="A rule tags everything a search matches, now and after every regeneration."
				footer={
					<>
						<Button variant="ghost" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button
							disabled={!valid}
							loading={create.isPending}
							onClick={() =>
								create.mutate(
									{ name: name.trim(), search_term: q.trim(), filters, tags: picked.map((id) => ({ id })) },
									{
										onSuccess: () => {
											onOpenChange(false);
											toast.success('Rule created', {
												description: `${formatNumber(count)} item${count === 1 ? '' : 's'} tagged.`,
											});
										},
										onError: (e) =>
											toast.error('Could not create rule', { description: (e as Error).message }),
									},
								)
							}
						>
							Create rule
						</Button>
					</>
				}
			>
				<div className="space-y-4">
					<label className="block space-y-1.5">
						<span className="font-medium text-sm">Rule name</span>
						<Input
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="e.g. Customer PII"
							autoFocus={!initialQuery}
						/>
					</label>
					<div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
						<label className="block space-y-1.5">
							<span className="font-medium text-sm">Matches names containing</span>
							<Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. email" />
						</label>
						<div className="space-y-1.5">
							<span className="font-medium text-sm">Of type</span>
							<Select
								aria-label="Item type"
								value={type}
								onValueChange={setType}
								options={[
									{ value: 'all', label: 'Anything' },
									...TYPES.map((t) => ({ value: t, label: metaFor(t).plural })),
								]}
							/>
						</div>
					</div>
					<label className="flex items-center gap-2 text-sm">
						<Switch checked={desc} onCheckedChange={setDesc} /> Also match descriptions
					</label>
					<div
						className={cn(
							'rounded-lg px-3 py-2 text-sm transition-colors',
							q.trim().length >= 2 ? 'bg-accent-soft text-accent-soft-fg' : 'bg-bg-subtle text-fg-muted',
						)}
					>
						{q.trim().length < 2
							? 'Type at least two characters to preview matches.'
							: counts.isFetching && !counts.data
								? 'Counting matches…'
								: `Matches ${formatNumber(count)} item${count === 1 ? '' : 's'} today.`}
					</div>
					<div className="space-y-1.5">
						<span className="font-medium text-sm">Apply tags</span>
						<div className="flex flex-wrap gap-1.5">
							{(tags.data?.items ?? []).map((t) => {
								const on = picked.includes(t.id);
								return (
									<button
										key={t.id}
										type="button"
										aria-pressed={on}
										onClick={() => setPicked((p) => (on ? p.filter((x) => x !== t.id) : [...p, t.id]))}
										className={cn(
											'rounded-md outline-none ring-accent ring-offset-1 ring-offset-surface transition-shadow focus-visible:ring-2',
											on && 'ring-2',
										)}
									>
										<TagChip
											name={t.name}
											className={cn('h-6 cursor-pointer px-2 text-xs', !on && 'opacity-70 hover:opacity-100')}
										/>
									</button>
								);
							})}
						</div>
						{tags.data && !tags.data.items.length && (
							<p className="text-fg-muted text-sm">
								No tags yet.{' '}
								<Link to="/governance/tags" className="text-accent hover:underline">
									Create one
								</Link>{' '}
								first.
							</p>
						)}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
