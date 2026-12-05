import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { ease } from '@/lib/motion';

export function EmptyState({
	icon,
	title,
	description,
	action,
	className,
	compact,
}: {
	icon?: React.ReactNode;
	title: React.ReactNode;
	description?: React.ReactNode;
	action?: React.ReactNode;
	className?: string;
	compact?: boolean;
}) {
	return (
		<motion.div
			initial={{ opacity: 0, y: 6 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.3, ease: ease.out }}
			className={cn(
				'flex flex-col items-center justify-center text-center',
				compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-16',
				className,
			)}
		>
			{icon && (
				<div
					className={cn(
						'grid place-items-center rounded-xl border border-border bg-surface text-fg-muted shadow-sm',
						compact ? 'size-9 [&_svg]:size-4' : 'size-12 [&_svg]:size-5',
					)}
				>
					{icon}
				</div>
			)}
			<div className="max-w-sm">
				<h3 className="font-semibold text-fg">{title}</h3>
				{description && <p className="mt-1 text-fg-muted text-sm">{description}</p>}
			</div>
			{action && <div className="mt-1 flex items-center gap-2">{action}</div>}
		</motion.div>
	);
}
