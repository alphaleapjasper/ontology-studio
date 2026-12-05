import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useCompilationStatus } from '@/api/hooks/compilation';
import { usePermission } from '@/api/hooks/session';
import { qk } from '@/api/keys';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/format';

/** Live generation status. Polls quickly while a run is active and refreshes semantics when it finishes. */
export function useCompilationWatcher() {
	const can = usePermission();
	const status = useCompilationStatus(can('chat', 'use'));
	const qc = useQueryClient();
	const wasRunning = useRef<boolean | null>(null);
	const running = status.data?.running ?? false;

	useEffect(() => {
		if (!status.data) return;
		// While running, keep the model views fresh so terms appear as they are generated.
		if (running) {
			qc.invalidateQueries({ queryKey: qk.terms.all });
			qc.invalidateQueries({ queryKey: qk.graph.all });
		}
		if (wasRunning.current && !running) {
			qc.invalidateQueries({ queryKey: qk.terms.all });
			qc.invalidateQueries({ queryKey: qk.graph.all });
			qc.invalidateQueries({ queryKey: ['search'] });
			if (status.data.last_failure_at)
				toast.error('Ontology generation failed', { description: 'See Generation for details.' });
			else toast.success('Ontology generation finished', { description: 'New terms are ready for review.' });
		}
		wasRunning.current = running;
	}, [running, status.data, qc]);

	return status;
}

export function CompilationPill() {
	const status = useCompilationWatcher();
	const can = usePermission();
	if (!status.data) return null;
	const { running, last_success_at, last_failure_at, calculated } = status.data;
	const failed = !running && !!last_failure_at;
	const label = running
		? 'Generating…'
		: failed
			? 'Generation failed'
			: calculated
				? 'Model up to date'
				: 'Not generated';
	const tip = running
		? 'Ontology generation is running. Terms appear as they are created.'
		: failed
			? `Last run failed ${timeAgo(last_failure_at)}`
			: last_success_at
				? `Last generated ${timeAgo(last_success_at)}`
				: 'Generate an ontology from your connected sources';

	const pill = (
		<span
			className={cn(
				'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 font-medium text-xs transition-colors',
				running && 'border-accent/30 bg-accent-soft text-accent-soft-fg',
				failed && 'border-danger/30 bg-danger-soft text-danger',
				!running && !failed && 'border-border bg-surface text-fg-muted hover:text-fg',
			)}
		>
			<AnimatePresence mode="wait" initial={false}>
				<motion.span
					key={label}
					initial={{ opacity: 0, scale: 0.6 }}
					animate={{ opacity: 1, scale: 1 }}
					exit={{ opacity: 0, scale: 0.6 }}
					className="grid place-items-center"
				>
					{running ? (
						<LoaderCircle className="size-3.5 animate-spin" />
					) : failed ? (
						<CircleAlert className="size-3.5" />
					) : (
						<CircleCheck className={cn('size-3.5', calculated && 'text-success')} />
					)}
				</motion.span>
			</AnimatePresence>
			<span className="hidden lg:inline">{label}</span>
		</span>
	);

	return (
		<Tooltip content={tip} side="bottom">
			{can('semanticCompilation', 'manage') ? (
				<Link
					to="/admin/generation"
					className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
					aria-label={label}
				>
					{pill}
				</Link>
			) : (
				<span role="status" aria-label={label}>
					{pill}
				</span>
			)}
		</Tooltip>
	);
}
