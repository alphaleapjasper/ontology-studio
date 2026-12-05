import { Link } from '@tanstack/react-router';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from './EmptyState';

export function NotFound() {
	return (
		<EmptyState
			icon={<Compass />}
			title="Page not found"
			description="The page you're looking for doesn't exist or was moved."
			action={
				<Button asChild variant="secondary">
					<Link to="/">Back to overview</Link>
				</Button>
			}
		/>
	);
}
