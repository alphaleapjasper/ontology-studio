import { Command } from 'cmdk';
import { Check, ChevronsUpDown, UserRound, Users, X } from 'lucide-react';
import { useState } from 'react';
import { useOwners } from '@/api/hooks/governance';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

export function OwnerAvatar({
	name,
	kind,
	color,
	size = 'sm',
}: {
	name?: string | null;
	kind?: string;
	color?: string | null;
	size?: 'sm' | 'md';
}) {
	const s = size === 'sm' ? 'size-5 text-[0.5625rem]' : 'size-7 text-[0.6875rem]';
	return (
		<span
			aria-hidden="true"
			style={color ? { background: color } : undefined}
			className={cn(
				'grid shrink-0 place-items-center font-semibold text-white',
				s,
				kind === 'group' ? 'rounded-md' : 'rounded-full',
				!color && 'bg-gradient-to-br from-accent to-[oklch(0.68_0.17_220)]',
			)}
		>
			{kind === 'group' ? <Users className="size-3" /> : initials(name)}
		</span>
	);
}

export function OwnerChip({
	ownerId,
	className,
}: {
	ownerId: string | null | undefined;
	className?: string;
}) {
	const owners = useOwners();
	const o = owners.data?.find((x) => x.id === ownerId);
	if (!ownerId || !o) return <span className={cn('text-fg-subtle text-sm', className)}>No owner</span>;
	return (
		<span className={cn('inline-flex min-w-0 items-center gap-1.5 text-sm', className)}>
			<OwnerAvatar name={o.name} kind={o.kind} color={o.color} />
			<span className="truncate">{o.name}</span>
		</span>
	);
}

export function OwnerPicker({
	value,
	onChange,
	disabled,
	placeholder = 'Assign owner',
	className,
}: {
	value: string | null | undefined;
	onChange: (id: string | null) => void;
	disabled?: boolean;
	placeholder?: string;
	className?: string;
}) {
	const [open, setOpen] = useState(false);
	const owners = useOwners();
	const groups = owners.data?.filter((o) => o.kind === 'group') ?? [];
	const users = owners.data?.filter((o) => o.kind !== 'group') ?? [];
	const item =
		'flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-[selected=true]:bg-muted';
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild disabled={disabled}>
				<button
					type="button"
					className={cn(
						'flex h-8 min-w-0 items-center gap-2 rounded-md border border-transparent px-2 text-left text-sm outline-none transition-colors hover:border-border hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
						className,
					)}
				>
					{value ? (
						<OwnerChip ownerId={value} className="flex-1" />
					) : (
						<span className="flex flex-1 items-center gap-1.5 text-fg-subtle">
							<UserRound className="size-4" />
							{placeholder}
						</span>
					)}
					{!disabled && <ChevronsUpDown className="size-3.5 shrink-0 text-fg-subtle" />}
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-72 p-0">
				<Command loop>
					<Command.Input
						placeholder="Search people and groups…"
						className="h-10 w-full border-border border-b bg-transparent px-3 text-sm outline-none placeholder:text-fg-subtle"
					/>
					<Command.List className="max-h-72 overflow-y-auto p-1">
						<Command.Empty className="px-3 py-6 text-center text-fg-muted text-sm">No matches</Command.Empty>
						{value && (
							<Command.Item
								value="__none remove owner"
								className={cn(item, 'text-fg-muted')}
								onSelect={() => (onChange(null), setOpen(false))}
							>
								<X className="size-4" /> Remove owner
							</Command.Item>
						)}
						{[
							['Groups', groups],
							['People', users],
						].map(([label, list]) =>
							(list as typeof groups).length ? (
								<Command.Group
									key={label as string}
									heading={label as string}
									className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-fg-subtle [&_[cmdk-group-heading]]:text-xs"
								>
									{(list as typeof groups).map((o) => (
										<Command.Item
											key={o.id}
											value={`${o.name} ${o.id}`}
											className={item}
											onSelect={() => (onChange(o.id), setOpen(false))}
										>
											<OwnerAvatar name={o.name} kind={o.kind} color={o.color} />
											<span className="flex-1 truncate">{o.name}</span>
											{o.id === value && <Check className="size-4 text-accent" />}
										</Command.Item>
									))}
								</Command.Group>
							) : null,
						)}
					</Command.List>
				</Command>
			</PopoverContent>
		</Popover>
	);
}
