import { BookOpen } from 'lucide-react';
import { cn } from '@/lib/cn';
import { guideUrl } from '@/lib/runtime-config';

/** A small "learn more" link into the beginner's guide. Opens in a new tab. */
export function HelpLink({
	page,
	children = 'Learn more',
	className,
}: {
	page?: string;
	children?: React.ReactNode;
	className?: string;
}) {
	return (
		<a
			href={guideUrl(page)}
			target="_blank"
			rel="noreferrer"
			className={cn(
				'inline-flex items-center gap-1 font-medium text-accent text-sm hover:underline',
				className,
			)}
		>
			<BookOpen className="size-3.5" />
			{children}
			<span className="sr-only">(opens the guide in a new tab)</span>
		</a>
	);
}
