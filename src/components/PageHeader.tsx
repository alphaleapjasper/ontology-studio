import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { ease } from '@/lib/motion';

export function PageHeader({
	title,
	description,
	actions,
	icon,
	className,
	children,
}: {
	title: React.ReactNode;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	icon?: React.ReactNode;
	className?: string;
	children?: React.ReactNode;
}) {
	return (
		<header className={cn('flex flex-col gap-4 pb-5', className)}>
			<div className="flex flex-wrap items-start gap-x-4 gap-y-3">
				{icon && (
					<div className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-surface text-fg-muted shadow-sm [&_svg]:size-5">
						{icon}
					</div>
				)}
				<motion.div
					initial={{ opacity: 0, x: -4 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ duration: 0.3, ease: ease.out }}
					className="min-w-0 flex-1"
				>
					<h1 className="font-semibold text-fg text-xl tracking-tight">{title}</h1>
					{description && <p className="mt-1 max-w-3xl text-fg-muted text-sm">{description}</p>}
				</motion.div>
				{actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
			</div>
			{children}
		</header>
	);
}

/** Standard scrollable page body with consistent gutters. */
export function Page({
	children,
	className,
	wide,
}: {
	children: React.ReactNode;
	className?: string;
	wide?: boolean;
}) {
	return (
		<div
			className={cn(
				'@container mx-auto w-full px-6 py-6 lg:px-8',
				wide ? 'max-w-[1600px]' : 'max-w-6xl',
				className,
			)}
		>
			{children}
		</div>
	);
}
