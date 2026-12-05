import { cn } from '@/lib/cn';

export function ZoneChips({
	zones,
	max = 2,
	className,
}: {
	zones?: { id: string; name?: string | null; color?: string | null }[] | null;
	max?: number;
	className?: string;
}) {
	if (!zones?.length) return null;
	return (
		<span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
			{zones.slice(0, max).map((z) => (
				<span
					key={z.id}
					className="inline-flex h-5 items-center gap-1 rounded-full border border-border bg-surface px-1.5 text-[0.6875rem] text-fg-muted"
				>
					<span className="size-1.5 rounded-full" style={{ background: z.color ?? 'var(--accent)' }} />
					{z.name}
				</span>
			))}
			{zones.length > max && <span className="text-fg-subtle text-xs">+{zones.length - max}</span>}
		</span>
	);
}
