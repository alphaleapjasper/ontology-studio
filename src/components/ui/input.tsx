import type * as React from 'react';
import { cn } from '@/lib/cn';

export const inputClass =
	'flex h-8 w-full min-w-0 rounded-md border border-border bg-surface px-2.5 text-sm text-fg shadow-sm outline-none transition-[border-color,box-shadow] placeholder:text-fg-subtle hover:border-border-strong focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger';

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
	return <input className={cn(inputClass, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
	return (
		<textarea
			className={cn(inputClass, 'h-auto min-h-20 resize-y py-2 leading-relaxed', className)}
			{...props}
		/>
	);
}

export function Label({ className, ...props }: React.ComponentProps<'label'>) {
	// biome-ignore lint/a11y/noLabelWithoutControl: generic label primitive; callers pass htmlFor or wrap a control.
	return <label className={cn('font-medium text-[0.8125rem] text-fg', className)} {...props} />;
}

export function Field({
	label,
	hint,
	error,
	children,
	htmlFor,
	className,
}: {
	label: React.ReactNode;
	hint?: React.ReactNode;
	error?: React.ReactNode;
	htmlFor?: string;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<div className={cn('grid gap-1.5', className)}>
			<Label htmlFor={htmlFor}>{label}</Label>
			{children}
			{error ? (
				<p className="text-danger text-xs">{error}</p>
			) : hint ? (
				<p className="text-fg-subtle text-xs">{hint}</p>
			) : null}
		</div>
	);
}
