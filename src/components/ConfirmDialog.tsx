import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export function ConfirmDialog({
	open,
	onOpenChange,
	title,
	description,
	confirmLabel = 'Confirm',
	destructive,
	typeToConfirm,
	onConfirm,
	loading,
	children,
}: {
	open: boolean;
	onOpenChange: (o: boolean) => void;
	title: React.ReactNode;
	description?: React.ReactNode;
	confirmLabel?: string;
	destructive?: boolean;
	/** Require the user to type this text before confirming. */
	typeToConfirm?: string;
	onConfirm: () => void | Promise<unknown>;
	loading?: boolean;
	children?: React.ReactNode;
}) {
	const [typed, setTyped] = useState('');
	const blocked = !!typeToConfirm && typed.trim() !== typeToConfirm;
	return (
		<Dialog
			open={open}
			onOpenChange={(o) => {
				if (!o) setTyped('');
				onOpenChange(o);
			}}
		>
			<DialogContent
				size="sm"
				title={title}
				description={description}
				footer={
					<>
						<Button variant="ghost" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button
							variant={destructive ? 'danger' : 'primary'}
							disabled={blocked}
							loading={loading}
							onClick={async () => {
								await onConfirm();
								setTyped('');
							}}
						>
							{confirmLabel}
						</Button>
					</>
				}
			>
				{children}
				{typeToConfirm && (
					<div className="grid gap-1.5">
						<p className="text-fg-muted text-sm">
							Type{' '}
							<span className="rounded bg-muted px-1 font-medium font-mono text-fg">{typeToConfirm}</span> to
							confirm.
						</p>
						<Input
							autoFocus
							value={typed}
							onChange={(e) => setTyped(e.target.value)}
							aria-label="Confirmation text"
						/>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
