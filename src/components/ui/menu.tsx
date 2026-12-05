import { Check, ChevronRight } from 'lucide-react';
import { ContextMenu as C, DropdownMenu as M } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/cn';
import { floatingPanel } from './popover';

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;
export const DropdownMenuSub = M.Sub;
export const ContextMenu = C.Root;
export const ContextMenuTrigger = C.Trigger;

const itemClass =
	'relative flex h-8 cursor-default select-none items-center gap-2 rounded-md px-2 text-sm outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-muted data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-muted';

export function DropdownMenuContent({
	className,
	sideOffset = 6,
	align = 'end',
	...props
}: React.ComponentProps<typeof M.Content>) {
	return (
		<M.Portal>
			<M.Content
				sideOffset={sideOffset}
				align={align}
				className={cn(floatingPanel, 'pop-in min-w-48 p-1', className)}
				{...props}
			/>
		</M.Portal>
	);
}

export function DropdownMenuItem({
	className,
	destructive,
	shortcut,
	children,
	...props
}: React.ComponentProps<typeof M.Item> & { destructive?: boolean; shortcut?: string }) {
	return (
		<M.Item
			className={cn(
				itemClass,
				destructive && 'text-danger data-[highlighted]:bg-danger-soft [&_svg]:text-danger',
				className,
			)}
			{...props}
		>
			{children}
			{shortcut && <span className="ml-auto pl-4 text-fg-subtle text-xs">{shortcut}</span>}
		</M.Item>
	);
}

export function DropdownMenuCheckboxItem({
	children,
	...props
}: React.ComponentProps<typeof M.CheckboxItem>) {
	return (
		<M.CheckboxItem className={cn(itemClass, 'pl-7')} {...props}>
			<M.ItemIndicator className="absolute left-2">
				<Check />
			</M.ItemIndicator>
			{children}
		</M.CheckboxItem>
	);
}

export function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof M.Label>) {
	return (
		<M.Label className={cn('px-2 pt-1.5 pb-1 font-medium text-fg-subtle text-xs', className)} {...props} />
	);
}

export function DropdownMenuSeparator() {
	return <M.Separator className="-mx-1 my-1 h-px bg-border" />;
}

export function DropdownMenuSubTrigger({ children, ...props }: React.ComponentProps<typeof M.SubTrigger>) {
	return (
		<M.SubTrigger className={cn(itemClass, 'data-[state=open]:bg-muted')} {...props}>
			{children}
			<ChevronRight className="ml-auto" />
		</M.SubTrigger>
	);
}

export function DropdownMenuSubContent({ className, ...props }: React.ComponentProps<typeof M.SubContent>) {
	return (
		<M.Portal>
			<M.SubContent className={cn(floatingPanel, 'pop-in min-w-44 p-1', className)} {...props} />
		</M.Portal>
	);
}

export function ContextMenuContent({ className, ...props }: React.ComponentProps<typeof C.Content>) {
	return (
		<C.Portal>
			<C.Content className={cn(floatingPanel, 'pop-in min-w-52 p-1', className)} {...props} />
		</C.Portal>
	);
}

export function ContextMenuItem({
	className,
	destructive,
	shortcut,
	children,
	...props
}: React.ComponentProps<typeof C.Item> & { destructive?: boolean; shortcut?: string }) {
	return (
		<C.Item
			className={cn(
				itemClass,
				destructive && 'text-danger data-[highlighted]:bg-danger-soft [&_svg]:text-danger',
				className,
			)}
			{...props}
		>
			{children}
			{shortcut && <span className="ml-auto pl-4 text-fg-subtle text-xs">{shortcut}</span>}
		</C.Item>
	);
}

export function ContextMenuSeparator() {
	return <C.Separator className="-mx-1 my-1 h-px bg-border" />;
}

export function ContextMenuLabel({ className, ...props }: React.ComponentProps<typeof C.Label>) {
	return (
		<C.Label className={cn('px-2 pt-1.5 pb-1 font-medium text-fg-subtle text-xs', className)} {...props} />
	);
}
