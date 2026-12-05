import { Tooltip as T } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/cn';
import { Kbd } from './badge';

export const TooltipProvider = T.Provider;

export function Tooltip({
	content,
	shortcut,
	children,
	side = 'top',
	disabled,
}: {
	content: React.ReactNode;
	shortcut?: string[];
	children: React.ReactNode;
	side?: 'top' | 'bottom' | 'left' | 'right';
	disabled?: boolean;
}) {
	if (disabled || !content) return <>{children}</>;
	return (
		<T.Root>
			<T.Trigger asChild>{children}</T.Trigger>
			<T.Portal>
				<T.Content
					side={side}
					sideOffset={6}
					className={cn(
						'pop-in z-[60] flex max-w-72 items-center gap-2 rounded-md bg-fg px-2 py-1 text-bg text-xs shadow-lg',
					)}
				>
					{content}
					{shortcut && (
						<span className="flex gap-0.5">
							{shortcut.map((k) => (
								<Kbd
									key={k}
									className="h-4 min-w-4 border-fg-muted/40 bg-transparent text-[0.625rem] text-bg/80"
								>
									{k}
								</Kbd>
							))}
						</span>
					)}
				</T.Content>
			</T.Portal>
		</T.Root>
	);
}
