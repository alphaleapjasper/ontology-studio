import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { Slot } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
	'relative inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium text-sm outline-none transition-[background-color,color,box-shadow,transform,border-color] duration-150 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
	{
		variants: {
			variant: {
				primary:
					'bg-accent text-accent-fg shadow-sm hover:bg-accent-hover [box-shadow:inset_0_1px_0_oklch(1_0_0/0.15),var(--shadow-sm)]',
				secondary:
					'border border-border bg-surface text-fg shadow-sm hover:border-border-strong hover:bg-bg-subtle',
				ghost: 'text-fg-muted hover:bg-muted hover:text-fg',
				soft: 'bg-accent-soft text-accent-soft-fg hover:brightness-95 dark:hover:brightness-125',
				danger: 'bg-danger text-white shadow-sm hover:brightness-110',
				'danger-ghost': 'text-danger hover:bg-danger-soft',
				link: 'h-auto px-0 text-accent underline-offset-4 hover:underline',
			},
			size: {
				xs: 'h-6 rounded-sm px-2 text-xs [&_svg]:size-3.5',
				sm: 'h-7 px-2.5 text-[0.8125rem]',
				md: 'h-8 px-3',
				lg: 'h-10 px-4 text-[0.9375rem]',
				icon: 'size-8',
				'icon-sm': 'size-7',
				'icon-xs': 'size-6 rounded-sm [&_svg]:size-3.5',
			},
		},
		defaultVariants: { variant: 'secondary', size: 'md' },
	},
);

export interface ButtonProps extends React.ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
	asChild?: boolean;
	loading?: boolean;
}

export function Button({
	className,
	variant,
	size,
	asChild,
	loading,
	children,
	disabled,
	...props
}: ButtonProps) {
	const Comp = asChild ? Slot.Root : 'button';
	return (
		<Comp
			className={cn(buttonVariants({ variant, size }), className)}
			disabled={disabled || loading}
			{...(asChild ? {} : { type: props.type ?? 'button' })}
			{...props}
		>
			{asChild ? (
				children
			) : (
				<>
					{loading && <Loader2 className="animate-spin" />}
					{children}
				</>
			)}
		</Comp>
	);
}
