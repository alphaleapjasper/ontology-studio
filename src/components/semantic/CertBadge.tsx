import { BadgeCheck, CircleDashed, CircleDot } from 'lucide-react';
import type { Certification } from '@/api/types';
import { cn } from '@/lib/cn';

const meta: Record<Certification, { label: string; icon: typeof BadgeCheck; cls: string }> = {
	certified: { label: 'Certified', icon: BadgeCheck, cls: 'bg-success-soft text-success' },
	partial: { label: 'Partly certified', icon: CircleDot, cls: 'bg-warning-soft text-warning' },
	pending: { label: 'Needs review', icon: CircleDashed, cls: 'bg-muted text-fg-muted' },
};

export function CertBadge({
	value,
	compact,
	className,
}: {
	value: Certification | boolean | null | undefined;
	compact?: boolean;
	className?: string;
}) {
	const v: Certification =
		value === true ? 'certified' : value === false || value == null ? 'pending' : value;
	const m = meta[v];
	return (
		<span
			title={m.label}
			className={cn(
				'inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 font-medium text-[0.6875rem]',
				m.cls,
				compact && 'w-5 justify-center px-0',
				className,
			)}
		>
			<m.icon className="size-3" />
			{!compact && m.label}
		</span>
	);
}

export const certificationOptions: { value: Certification; label: string }[] = [
	{ value: 'pending', label: 'Needs review' },
	{ value: 'partial', label: 'Partly certified' },
	{ value: 'certified', label: 'Certified' },
];
