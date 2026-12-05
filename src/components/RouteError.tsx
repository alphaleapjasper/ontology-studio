import { type ErrorComponentProps, useRouter } from '@tanstack/react-router';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/button';
import { EmptyState } from './EmptyState';

export function RouteError({ error, reset }: ErrorComponentProps) {
	const router = useRouter();
	const forbidden = error instanceof ApiError && error.status === 403;
	return (
		<EmptyState
			icon={<AlertTriangle />}
			title={forbidden ? "You don't have access to this page" : 'Something went wrong'}
			description={forbidden ? 'Ask an administrator for the permission you need.' : (error as Error).message}
			action={
				!forbidden && (
					<Button
						variant="secondary"
						onClick={() => {
							reset();
							router.invalidate();
						}}
					>
						<RotateCw /> Try again
					</Button>
				)
			}
		/>
	);
}
