import { cn } from '@/lib/cn';

/** Ontology Studio mark: three linked nodes. */
export function LogoMark({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 32 32" className={cn('size-7', className)} aria-hidden="true">
			<defs>
				<linearGradient id="os-g" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="oklch(0.62 0.21 279)" />
					<stop offset="1" stopColor="oklch(0.68 0.17 220)" />
				</linearGradient>
			</defs>
			<rect width="32" height="32" rx="8" fill="url(#os-g)" />
			<path
				d="M10 21.5 16 10l6 11.5H10Z"
				fill="none"
				stroke="white"
				strokeOpacity=".55"
				strokeWidth="1.6"
				strokeLinejoin="round"
			/>
			<circle cx="16" cy="10" r="3.2" fill="white" />
			<circle cx="10" cy="21.5" r="3.2" fill="white" />
			<circle cx="22" cy="21.5" r="3.2" fill="white" fillOpacity=".85" />
		</svg>
	);
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
	return (
		<div className="flex items-center gap-2.5">
			<LogoMark />
			{!collapsed && (
				<div className="leading-none">
					<div className="font-semibold text-[0.9375rem] text-fg tracking-tight">Ontology Studio</div>
				</div>
			)}
		</div>
	);
}
