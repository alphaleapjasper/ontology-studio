import { Popover as P } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/cn';

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverAnchor = P.Anchor;
export const PopoverClose = P.Close;

export const floatingPanel =
	'z-50 rounded-lg border border-border bg-surface-raised text-fg shadow-lg outline-none data-[state=open]:animate-in data-[side=bottom]:origin-top data-[side=top]:origin-bottom';

export function PopoverContent({
	className,
	align = 'start',
	sideOffset = 6,
	...props
}: React.ComponentProps<typeof P.Content>) {
	return (
		<P.Portal>
			<P.Content
				align={align}
				sideOffset={sideOffset}
				className={cn(floatingPanel, 'pop-in w-72 p-3', className)}
				{...props}
			/>
		</P.Portal>
	);
}
