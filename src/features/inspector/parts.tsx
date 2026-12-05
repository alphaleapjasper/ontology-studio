import { ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Skeleton } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { EntityIcon } from '@/lib/entities';
import { ease } from '@/lib/motion';

export function Section({
	title,
	count,
	action,
	children,
	className,
}: {
	title: React.ReactNode;
	count?: number;
	action?: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<motion.section
			initial={{ opacity: 0, y: 4 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.25, ease: ease.out }}
			className={cn('border-border border-t px-5 py-4', className)}
		>
			<div className="mb-2.5 flex items-center gap-2">
				<h3 className="font-medium text-fg-subtle text-xs uppercase tracking-wider">{title}</h3>
				{count != null && (
					<span className="rounded-full bg-muted px-1.5 text-[0.6875rem] text-fg-muted tabular-nums">
						{count}
					</span>
				)}
				{action && <div className="ml-auto">{action}</div>}
			</div>
			{children}
		</motion.section>
	);
}

/** Label/value rows for properties. */
export function Props({ children }: { children: React.ReactNode }) {
	return (
		<dl className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">{children}</dl>
	);
}
export function Prop({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<>
			<dt className="text-fg-muted">{label}</dt>
			<dd className="min-w-0">{children}</dd>
		</>
	);
}

export function LinkRow({
	type,
	name,
	meta,
	onClick,
	trailing,
}: {
	type: string;
	name: string | null | undefined;
	meta?: React.ReactNode;
	onClick?: () => void;
	trailing?: React.ReactNode;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-2.5 rounded-lg px-2 py-1.5 text-left outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring"
		>
			<EntityIcon type={type} boxed />
			<span className="min-w-0 flex-1">
				<span className="block truncate text-fg text-sm">{name ?? 'Untitled'}</span>
				{meta && <span className="block truncate text-fg-subtle text-xs">{meta}</span>}
			</span>
			{trailing}
			<ChevronRight className="size-4 shrink-0 text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100" />
		</button>
	);
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
	return (
		<div className="grid gap-2">
			{Array.from({ length: rows }, (_, i) => (
				<div key={i} className="flex items-center gap-2.5">
					<Skeleton className="size-6 rounded-md" />
					<Skeleton className="h-4 flex-1" />
				</div>
			))}
		</div>
	);
}

export function PanelSkeleton() {
	return (
		<div className="grid gap-4 p-5">
			<Skeleton className="h-6 w-2/3" />
			<Skeleton className="h-4 w-full" />
			<Skeleton className="h-4 w-5/6" />
			<div className="mt-4">
				<ListSkeleton rows={4} />
			</div>
		</div>
	);
}

export function ShowMore<T>({
	items,
	limit = 6,
	render,
}: {
	items: T[];
	limit?: number;
	render: (item: T) => React.ReactNode;
}) {
	const [all, setAll] = useState(false);
	const shown = all ? items : items.slice(0, limit);
	return (
		<div className="grid gap-0.5">
			{shown.map(render)}
			{items.length > limit && (
				<button
					type="button"
					onClick={() => setAll(!all)}
					className="mt-1 w-fit rounded text-accent text-xs hover:underline"
				>
					{all ? 'Show less' : `Show all ${items.length}`}
				</button>
			)}
		</div>
	);
}

export function SampleValues({ values }: { values?: string[] | null }) {
	if (!values?.length) return <span className="text-fg-subtle text-sm">No samples</span>;
	return (
		<div className="flex flex-wrap gap-1">
			{values.slice(0, 8).map((v) => (
				<span
					key={v}
					className="max-w-full truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.6875rem] text-fg-muted"
				>
					{v}
				</span>
			))}
		</div>
	);
}
