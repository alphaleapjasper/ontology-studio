import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Dialog as D } from 'radix-ui';
import type * as React from 'react';
import { cn } from '@/lib/cn';
import { spring } from '@/lib/motion';
import { Button } from './button';

/** Modal side panel. For a non-modal docked panel use <InspectorPanel>. */
export function Sheet({
	open,
	onOpenChange,
	title,
	description,
	children,
	footer,
	width = 'w-[520px]',
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	title: React.ReactNode;
	description?: React.ReactNode;
	children: React.ReactNode;
	footer?: React.ReactNode;
	width?: string;
}) {
	return (
		<D.Root open={open} onOpenChange={onOpenChange}>
			<AnimatePresence>
				{open && (
					<D.Portal forceMount>
						<D.Overlay asChild forceMount>
							<motion.div
								className="fixed inset-0 z-50 bg-[oklch(0.15_0.02_275/0.3)]"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
							/>
						</D.Overlay>
						<D.Content asChild forceMount>
							<motion.div
								className={cn(
									'fixed inset-y-2 right-2 z-50 flex max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-xl border border-border bg-surface-raised shadow-xl outline-none',
									width,
								)}
								initial={{ x: '105%' }}
								animate={{ x: 0 }}
								exit={{ x: '105%' }}
								transition={spring.smooth}
							>
								<div className="flex items-start gap-3 border-border border-b px-5 py-4">
									<div className="min-w-0 flex-1">
										<D.Title className="font-semibold text-base tracking-tight">{title}</D.Title>
										<D.Description className={description ? 'mt-1 text-fg-muted text-sm' : 'sr-only'}>
											{description ?? 'Panel'}
										</D.Description>
									</div>
									<D.Close asChild>
										<Button variant="ghost" size="icon-sm" aria-label="Close">
											<X />
										</Button>
									</D.Close>
								</div>
								<div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
								{footer && (
									<div className="flex justify-end gap-2 border-border border-t px-5 py-3">{footer}</div>
								)}
							</motion.div>
						</D.Content>
					</D.Portal>
				)}
			</AnimatePresence>
		</D.Root>
	);
}
