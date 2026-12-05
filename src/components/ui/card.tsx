import type * as React from 'react';
import { cn } from '@/lib/cn';

export function Card({ className, ...props }: React.ComponentProps<'div'>) {
	return <div className={cn('rounded-xl border border-border bg-surface shadow-sm', className)} {...props} />;
}

export function CardHeader({
	title,
	description,
	actions,
	icon,
	className,
}: {
	title: React.ReactNode;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	icon?: React.ReactNode;
	className?: string;
}) {
	return (
		<div className={cn('flex items-start gap-3 px-5 pt-4 pb-3', className)}>
			{icon && <div className="mt-0.5 text-fg-muted">{icon}</div>}
			<div className="min-w-0 flex-1">
				<h3 className="font-semibold text-[0.9375rem] text-fg tracking-tight">{title}</h3>
				{description && <p className="mt-0.5 text-fg-muted text-sm">{description}</p>}
			</div>
			{actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
		</div>
	);
}

export function Separator({ className, vertical }: { className?: string; vertical?: boolean }) {
	return (
		<div
			role="separator"
			aria-orientation={vertical ? 'vertical' : 'horizontal'}
			className={cn(vertical ? 'mx-1 h-4 w-px' : 'h-px w-full', 'shrink-0 bg-border', className)}
		/>
	);
}

export function Skeleton({ className }: { className?: string }) {
	return <div className={cn('skeleton rounded-md', className)} />;
}
