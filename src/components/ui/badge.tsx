import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/lib/cn';

export const badgeVariants = cva(
	'inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 font-medium text-[0.6875rem] leading-none [&_svg]:size-3',
	{
		variants: {
			variant: {
				neutral: 'bg-muted text-fg-muted',
				outline: 'border border-border text-fg-muted',
				accent: 'bg-accent-soft text-accent-soft-fg',
				success: 'bg-success-soft text-success',
				warning: 'bg-warning-soft text-[color-mix(in_oklab,var(--warning)_75%,var(--fg))]',
				danger: 'bg-danger-soft text-danger',
			},
		},
		defaultVariants: { variant: 'neutral' },
	},
);

export function Badge({
	className,
	variant,
	...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
	return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
	return (
		<kbd
			className={cn(
				'inline-flex h-5 min-w-5 items-center justify-center rounded border border-border border-b-2 bg-surface px-1 font-medium font-sans text-[0.6875rem] text-fg-muted',
				className,
			)}
			{...props}
		/>
	);
}
