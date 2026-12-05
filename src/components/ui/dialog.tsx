import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Dialog as D } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/cn';
import { ease } from '@/lib/motion';
import { Button } from './button';

export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function Dialog({
	open,
	onOpenChange,
	children,
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	children: React.ReactNode;
}) {
	return (
		<D.Root open={open} onOpenChange={onOpenChange}>
			<AnimatePresence>{open && children}</AnimatePresence>
		</D.Root>
	);
}

export function DialogContent({
	title,
	description,
	children,
	footer,
	className,
	size = 'md',
	hideClose,
}: {
	title: React.ReactNode;
	description?: React.ReactNode;
	children?: React.ReactNode;
	footer?: React.ReactNode;
	className?: string;
	size?: 'sm' | 'md' | 'lg' | 'xl';
	hideClose?: boolean;
}) {
	const width = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
	return (
		<D.Portal forceMount>
			<D.Overlay asChild forceMount>
				<motion.div
					className="fixed inset-0 z-50 bg-[oklch(0.15_0.02_275/0.38)] backdrop-blur-[2px]"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: 0.18 }}
				/>
			</D.Overlay>
			<D.Content asChild forceMount aria-describedby={description ? undefined : undefined}>
				<motion.div
					className={cn(
						'fixed top-[12vh] left-1/2 z-50 flex max-h-[76vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-border bg-surface-raised shadow-xl outline-none',
						width,
						className,
					)}
					initial={{ opacity: 0, scale: 0.96, x: '-50%', y: 8 }}
					animate={{ opacity: 1, scale: 1, x: '-50%', y: 0 }}
					exit={{ opacity: 0, scale: 0.98, x: '-50%', y: 4, transition: { duration: 0.12 } }}
					transition={{ duration: 0.26, ease: ease.out }}
				>
					<div className="flex items-start gap-3 px-5 pt-4 pb-1">
						<div className="min-w-0 flex-1">
							<D.Title className="font-semibold text-base tracking-tight">{title}</D.Title>
							{description ? (
								<D.Description className="mt-1 text-fg-muted text-sm">{description}</D.Description>
							) : (
								<D.Description className="sr-only">
									{typeof title === 'string' ? title : 'Dialog'}
								</D.Description>
							)}
						</div>
						{!hideClose && (
							<D.Close asChild>
								<Button variant="ghost" size="icon-sm" aria-label="Close" className="-mr-2 -mt-1">
									<X />
								</Button>
							</D.Close>
						)}
					</div>
					<div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">{children}</div>
					{footer && (
						<div className="flex items-center justify-end gap-2 border-border border-t bg-bg-subtle/60 px-5 py-3">
							{footer}
						</div>
					)}
				</motion.div>
			</D.Content>
		</D.Portal>
	);
}
