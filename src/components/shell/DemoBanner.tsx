import { useQueryClient } from '@tanstack/react-query';
import { FlaskConical, RotateCcw, UserRound } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { authApi, useUser } from '@/api/hooks/session';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from '@/components/ui/menu';
import { isDemo } from '@/lib/runtime-config';

const personas = [
	{ email: 'demo@ontology.studio', name: 'Demo Admin', role: 'admin', hint: 'Full access' },
	{
		email: 'marcus.chen@example.com',
		name: 'Marcus Chen',
		role: 'viewer',
		hint: 'Read-only, member of Sales',
	},
];

export function DemoBanner() {
	const user = useUser();
	const qc = useQueryClient();
	const [confirm, setConfirm] = useState(false);
	const [busy, setBusy] = useState(false);
	if (!isDemo) return null;

	const switchTo = async (email: string) => {
		await authApi.signIn(email, 'demo');
		await qc.resetQueries();
		toast.success(`Now viewing as ${personas.find((p) => p.email === email)?.name}`);
	};

	return (
		<div className="flex h-8 shrink-0 items-center gap-3 border-border border-b bg-accent-soft/60 px-4 text-accent-soft-fg text-xs lg:px-6">
			<FlaskConical className="size-3.5" />
			<span className="truncate">
				<strong className="font-semibold">Demo mode</strong>
				<span className="hidden sm:inline">
					{' '}
					· Sample data stored in your browser. Changes are safe to make.
				</span>
			</span>
			<div className="ml-auto flex items-center gap-1">
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<button
							type="button"
							className="flex h-6 items-center gap-1.5 rounded-md px-2 font-medium outline-none hover:bg-accent/10 focus-visible:ring-2 focus-visible:ring-ring"
						>
							<UserRound className="size-3.5" /> View as {user?.role ?? '…'}
						</button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-64">
						<DropdownMenuLabel>Preview the studio as</DropdownMenuLabel>
						{personas.map((p) => (
							<DropdownMenuItem
								key={p.email}
								onSelect={() => switchTo(p.email)}
								disabled={user?.email === p.email}
							>
								<UserRound />
								<div className="flex flex-col">
									<span className="text-fg">
										{p.name} <span className="text-fg-subtle capitalize">· {p.role}</span>
									</span>
									<span className="text-fg-subtle text-xs">{p.hint}</span>
								</div>
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
				<button
					type="button"
					onClick={() => setConfirm(true)}
					className="flex h-6 items-center gap-1.5 rounded-md px-2 font-medium outline-none hover:bg-accent/10 focus-visible:ring-2 focus-visible:ring-ring"
				>
					<RotateCcw className="size-3.5" /> Reset data
				</button>
			</div>
			<ConfirmDialog
				open={confirm}
				onOpenChange={setConfirm}
				title="Reset demo data?"
				description="Every change you made in this browser is discarded and the sample model is restored."
				confirmLabel="Reset"
				destructive
				loading={busy}
				onConfirm={async () => {
					setBusy(true);
					const { resetDb } = await import('@/mocks/db');
					await resetDb();
					qc.clear();
					window.location.assign('/');
				}}
			/>
		</div>
	);
}
