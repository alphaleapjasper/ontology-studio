import { Command } from 'cmdk';
import { Check, ChevronDown, X } from 'lucide-react';
import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';

export interface FacetOption {
	value: string;
	label: React.ReactNode;
	keywords?: string;
	icon?: React.ReactNode;
	count?: number;
}

/** Multi-select filter button. Shows the selection inline so active filters are always visible. */
export function FacetFilter({
	label,
	icon,
	options,
	value,
	onChange,
	searchable = true,
}: {
	label: string;
	icon?: React.ReactNode;
	options: FacetOption[];
	value: string[];
	onChange: (v: string[]) => void;
	searchable?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const selected = new Set(value);
	const active = value.length > 0;
	const first = options.find((o) => o.value === value[0]);
	const toggle = (v: string) => {
		const next = new Set(selected);
		if (next.has(v)) next.delete(v);
		else next.add(v);
		onChange([...next]);
	};
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<div
				className={cn(
					'inline-flex h-8 items-center rounded-lg border text-sm transition-colors',
					active
						? 'border-accent/40 bg-accent-soft/50 text-fg'
						: 'border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg',
				)}
			>
				<PopoverTrigger asChild>
					<button
						type="button"
						className="flex h-full items-center gap-1.5 rounded-lg pr-2 pl-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5"
					>
						{icon}
						<span>{label}</span>
						{active && (
							<span className="max-w-32 truncate font-medium text-accent-soft-fg">
								:{' '}
								{value.length === 1
									? typeof first?.label === 'string'
										? first.label
										: '1 selected'
									: `${value.length} selected`}
							</span>
						)}
						{!active && <ChevronDown className="text-fg-subtle" />}
					</button>
				</PopoverTrigger>
				{active && (
					<button
						type="button"
						aria-label={`Clear ${label} filter`}
						onClick={() => onChange([])}
						className="mr-1 grid size-5 place-items-center rounded text-fg-muted hover:bg-accent/10 hover:text-fg"
					>
						<X className="size-3.5" />
					</button>
				)}
			</div>
			<PopoverContent align="start" className="w-64 p-0">
				<Command loop>
					{searchable && options.length > 6 && (
						<Command.Input
							placeholder={`Filter ${label.toLowerCase()}…`}
							className="h-9 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
						/>
					)}
					<Command.List className="max-h-72 overflow-y-auto p-1">
						<Command.Empty className="px-3 py-4 text-center text-fg-muted text-sm">No options</Command.Empty>
						{options.map((o) => (
							<Command.Item
								key={o.value}
								value={`${typeof o.label === 'string' ? o.label : ''} ${o.keywords ?? ''} ${o.value}`}
								onSelect={() => toggle(o.value)}
								className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted"
							>
								<span
									className={cn(
										'grid size-4 place-items-center rounded border',
										selected.has(o.value) ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong',
									)}
								>
									{selected.has(o.value) && <Check className="size-3" />}
								</span>
								{o.icon}
								<span className="flex-1 truncate">{o.label}</span>
								{o.count != null && <span className="text-fg-subtle text-xs tabular-nums">{o.count}</span>}
							</Command.Item>
						))}
					</Command.List>
					{active && (
						<div className="border-border border-t p-1">
							<button
								type="button"
								onClick={() => onChange([])}
								className="h-8 w-full rounded-md text-fg-muted text-sm hover:bg-muted"
							>
								Clear selection
							</button>
						</div>
					)}
				</Command>
			</PopoverContent>
		</Popover>
	);
}

export function SearchInput({
	value,
	onChange,
	placeholder,
	className,
	autoFocus,
}: {
	value: string;
	onChange: (v: string) => void;
	placeholder?: string;
	className?: string;
	autoFocus?: boolean;
}) {
	return (
		<label
			className={cn(
				'flex h-8 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-ring/40',
				className,
			)}
		>
			<svg
				viewBox="0 0 24 24"
				className="size-4 shrink-0 text-fg-subtle"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				aria-hidden="true"
			>
				<circle cx="11" cy="11" r="7" />
				<path d="m20 20-3.5-3.5" />
			</svg>
			<input
				value={value}
				onChange={(e) => onChange(e.target.value)}
				placeholder={placeholder}
				autoFocus={autoFocus}
				aria-label={placeholder ?? 'Search'}
				className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-subtle"
			/>
			{value && (
				<button
					type="button"
					aria-label="Clear search"
					onClick={() => onChange('')}
					className="text-fg-subtle hover:text-fg"
				>
					<X className="size-3.5" />
				</button>
			)}
		</label>
	);
}
