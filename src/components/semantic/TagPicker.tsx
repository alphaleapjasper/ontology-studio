import { Command } from 'cmdk';
import { Check, Plus, Tag as TagIcon, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCreateTag, useTagObject, useTags } from '@/api/hooks/governance';
import { usePermission } from '@/api/hooks/session';
import type { TagTargetType } from '@/api/types';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';
import { spring } from '@/lib/motion';

/** Stable hue per tag name so tags are recognisable at a glance. */
export function tagHue(name: string) {
	let h = 0;
	for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
	return h;
}

export function TagChip({
	name,
	onRemove,
	className,
}: {
	name: string;
	onRemove?: () => void;
	className?: string;
}) {
	const hue = tagHue(name);
	return (
		<span
			style={{ ['--h' as string]: hue }}
			className={cn(
				'inline-flex h-5 items-center gap-1 rounded-md border border-[oklch(0.7_0.1_var(--h)/0.35)] bg-[oklch(0.7_0.1_var(--h)/0.12)] px-1.5 font-medium text-[0.6875rem] text-[oklch(0.45_0.12_var(--h))] dark:text-[oklch(0.82_0.1_var(--h))]',
				className,
			)}
		>
			{name}
			{onRemove && (
				<button
					type="button"
					aria-label={`Remove tag ${name}`}
					onClick={onRemove}
					className="-mr-0.5 rounded opacity-60 hover:opacity-100"
				>
					<X className="size-3" />
				</button>
			)}
		</span>
	);
}

export function TagList({ tags, max = 3 }: { tags?: { id: string; name: string }[] | null; max?: number }) {
	if (!tags?.length) return null;
	return (
		<span className="inline-flex flex-wrap items-center gap-1">
			{tags.slice(0, max).map((t) => (
				<TagChip key={t.id} name={t.name} />
			))}
			{tags.length > max && <span className="text-fg-subtle text-xs">+{tags.length - max}</span>}
		</span>
	);
}

/** Editable tag list for one object. Adds/removes through the tag-target API and supports creating tags inline. */
export function TagEditor({
	type,
	id,
	tags,
	readOnly,
}: {
	type: TagTargetType;
	id: string;
	tags: { id: string; name: string }[];
	readOnly?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState('');
	const can = usePermission();
	const all = useTags();
	const tagObject = useTagObject();
	const createTag = useCreateTag();
	const editable = !readOnly && can('tag', 'manage');
	const current = new Set(tags.map((t) => t.id));
	const [local, setLocal] = useState<{ id: string; name: string }[] | null>(null);
	const shown = local ?? tags;

	const toggle = async (tag: { id: string; name: string }) => {
		const remove = shown.some((t) => t.id === tag.id);
		const next = remove ? shown.filter((t) => t.id !== tag.id) : [...shown, tag];
		setLocal(next);
		try {
			await tagObject.mutateAsync({ tagId: tag.id, type, id, remove });
		} catch (e) {
			setLocal(null);
			toast.error(e instanceof Error ? e.message : 'Could not update tags');
			return;
		}
		setLocal(null);
	};
	const exact = all.data?.items.some((t) => t.name.toLowerCase() === query.trim().toLowerCase());
	const item =
		'flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted';

	return (
		<div className="flex flex-wrap items-center gap-1">
			<AnimatePresence initial={false}>
				{shown.map((t) => (
					<motion.span
						key={t.id}
						layout
						initial={{ opacity: 0, scale: 0.8 }}
						animate={{ opacity: 1, scale: 1 }}
						exit={{ opacity: 0, scale: 0.8 }}
						transition={spring.snappy}
					>
						<TagChip name={t.name} onRemove={editable ? () => toggle(t) : undefined} />
					</motion.span>
				))}
			</AnimatePresence>
			{!shown.length && !editable && <span className="text-fg-subtle text-sm">No tags</span>}
			{editable && (
				<Popover open={open} onOpenChange={(o) => (setOpen(o), setQuery(''))}>
					<PopoverTrigger asChild>
						<button
							type="button"
							className="inline-flex h-5 items-center gap-0.5 rounded-md border border-border border-dashed px-1.5 text-[0.6875rem] text-fg-muted outline-none hover:border-border-strong hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
						>
							<Plus className="size-3" /> Tag
						</button>
					</PopoverTrigger>
					<PopoverContent align="start" className="w-64 p-0">
						<Command loop>
							<Command.Input
								value={query}
								onValueChange={setQuery}
								placeholder="Find or create a tag…"
								className="h-10 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
							/>
							<Command.List className="max-h-64 overflow-y-auto p-1">
								<Command.Empty className="px-3 py-4 text-center text-fg-muted text-sm">
									No tags yet
								</Command.Empty>
								{all.data?.items.map((t) => (
									<Command.Item key={t.id} value={t.name} className={item} onSelect={() => toggle(t)}>
										<TagIcon className="size-3.5 text-fg-subtle" />
										<span className="flex-1 truncate">{t.name}</span>
										{(local ? local.some((x) => x.id === t.id) : current.has(t.id)) && (
											<Check className="size-4 text-accent" />
										)}
									</Command.Item>
								))}
								{query.trim() && !exact && (
									<Command.Item
										value={`__create ${query}`}
										className={item}
										onSelect={async () => {
											const t = await createTag.mutateAsync(query.trim());
											setQuery('');
											await toggle({ id: t.id, name: t.name });
										}}
									>
										<Plus className="size-3.5 text-accent" /> Create “{query.trim()}”
									</Command.Item>
								)}
							</Command.List>
						</Command>
					</PopoverContent>
				</Popover>
			)}
		</div>
	);
}
