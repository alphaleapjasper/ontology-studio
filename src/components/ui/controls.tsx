import { Check, ChevronDown, Minus } from 'lucide-react';
import { motion } from 'motion/react';
import { Checkbox as Cb, Select as S, Switch as Sw, Tabs as T } from 'radix-ui';
import * as React from 'react';
import { cn } from '@/lib/cn';
import { spring } from '@/lib/motion';
import { inputClass } from './input';
import { floatingPanel } from './popover';

/* ---------- Switch ---------- */
export function Switch({ className, ...props }: React.ComponentProps<typeof Sw.Root>) {
	return (
		<Sw.Root
			className={cn(
				'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-border-strong p-0.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-accent',
				className,
			)}
			{...props}
		>
			<Sw.Thumb className="block size-4 rounded-full bg-white shadow-sm transition-transform duration-200 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] data-[state=checked]:translate-x-4" />
		</Sw.Root>
	);
}

/* ---------- Checkbox ---------- */
export function Checkbox({ className, ...props }: React.ComponentProps<typeof Cb.Root>) {
	return (
		<Cb.Root
			className={cn(
				'peer grid size-4 shrink-0 place-items-center rounded-[4px] border border-border-strong bg-surface shadow-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:border-accent data-[state=indeterminate]:border-accent data-[state=checked]:bg-accent data-[state=indeterminate]:bg-accent data-[state=checked]:text-accent-fg data-[state=indeterminate]:text-accent-fg',
				className,
			)}
			{...props}
		>
			<Cb.Indicator>
				{props.checked === 'indeterminate' ? (
					<Minus className="size-3" strokeWidth={3} />
				) : (
					<Check className="size-3" strokeWidth={3} />
				)}
			</Cb.Indicator>
		</Cb.Root>
	);
}

/* ---------- Select ---------- */
export interface SelectOption {
	value: string;
	label: React.ReactNode;
	icon?: React.ReactNode;
	description?: string;
}

export function Select({
	value,
	onValueChange,
	options,
	placeholder,
	className,
	size = 'md',
	'aria-label': ariaLabel,
	disabled,
}: {
	value?: string;
	onValueChange: (v: string) => void;
	options: SelectOption[];
	placeholder?: string;
	className?: string;
	size?: 'sm' | 'md';
	'aria-label'?: string;
	disabled?: boolean;
}) {
	return (
		<S.Root value={value} onValueChange={onValueChange} disabled={disabled}>
			<S.Trigger
				aria-label={ariaLabel}
				className={cn(
					inputClass,
					'items-center justify-between gap-2 text-left [&>span]:truncate',
					size === 'sm' && 'h-7 text-[0.8125rem]',
					className,
				)}
			>
				<S.Value placeholder={placeholder} />
				<S.Icon>
					<ChevronDown className="size-4 text-fg-subtle" />
				</S.Icon>
			</S.Trigger>
			<S.Portal>
				<S.Content
					position="popper"
					sideOffset={4}
					className={cn(floatingPanel, 'pop-in max-h-80 min-w-[var(--radix-select-trigger-width)] p-1')}
				>
					<S.Viewport>
						{options.map((o) => (
							<S.Item
								key={o.value}
								value={o.value}
								className="relative flex h-8 cursor-default select-none items-center gap-2 rounded-md pr-8 pl-2 text-sm outline-none data-[highlighted]:bg-muted [&_svg]:size-4"
							>
								{o.icon}
								<S.ItemText>{o.label}</S.ItemText>
								<S.ItemIndicator className="absolute right-2 text-accent">
									<Check />
								</S.ItemIndicator>
							</S.Item>
						))}
					</S.Viewport>
				</S.Content>
			</S.Portal>
		</S.Root>
	);
}

/* ---------- Tabs (with a sliding indicator) ---------- */
const TabsCtx = React.createContext<{ value: string; id: string }>({ value: '', id: '' });

export function Tabs({
	value,
	onValueChange,
	children,
	className,
}: {
	value: string;
	onValueChange: (v: string) => void;
	children: React.ReactNode;
	className?: string;
}) {
	const id = React.useId();
	return (
		<TabsCtx.Provider value={{ value, id }}>
			<T.Root value={value} onValueChange={onValueChange} className={className}>
				{children}
			</T.Root>
		</TabsCtx.Provider>
	);
}

export function TabsList({ className, children }: { className?: string; children: React.ReactNode }) {
	return (
		<T.List className={cn('flex items-center gap-1 border-border border-b', className)}>{children}</T.List>
	);
}

export function TabsTrigger({
	value,
	children,
	count,
}: {
	value: string;
	children: React.ReactNode;
	count?: number;
}) {
	const ctx = React.useContext(TabsCtx);
	const active = ctx.value === value;
	return (
		<T.Trigger
			value={value}
			className={cn(
				'relative flex h-9 items-center gap-1.5 px-2.5 font-medium text-sm outline-none transition-colors focus-visible:text-fg [&_svg]:size-4',
				active ? 'text-fg' : 'text-fg-muted hover:text-fg',
			)}
		>
			{children}
			{count != null && (
				<span
					className={cn(
						'rounded-full px-1.5 text-[0.6875rem] tabular-nums',
						active ? 'bg-accent-soft text-accent-soft-fg' : 'bg-muted text-fg-subtle',
					)}
				>
					{count}
				</span>
			)}
			{active && (
				<motion.span
					layoutId={`tab-${ctx.id}`}
					className="absolute inset-x-1.5 -bottom-px h-0.5 rounded-full bg-accent"
					transition={spring.snappy}
				/>
			)}
		</T.Trigger>
	);
}

export const TabsContent = T.Content;

/* ---------- Segmented control ---------- */
export function Segmented<V extends string>({
	value,
	onChange,
	options,
	className,
	size = 'md',
	'aria-label': ariaLabel,
}: {
	value: V;
	onChange: (v: V) => void;
	options: { value: V; label: React.ReactNode; icon?: React.ReactNode; title?: string }[];
	className?: string;
	size?: 'sm' | 'md';
	'aria-label'?: string;
}) {
	const id = React.useId();
	return (
		<div
			role="radiogroup"
			aria-label={ariaLabel}
			className={cn('inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5', className)}
		>
			{options.map((o) => {
				const active = o.value === value;
				return (
					<button
						key={o.value}
						type="button"
						role="radio"
						aria-checked={active}
						title={o.title}
						onClick={() => onChange(o.value)}
						className={cn(
							'relative flex items-center gap-1.5 rounded-md px-2.5 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5',
							size === 'sm' ? 'h-6 text-xs' : 'h-7 text-[0.8125rem]',
							active ? 'text-fg' : 'text-fg-muted hover:text-fg',
						)}
					>
						{active && (
							<motion.span
								layoutId={`seg-${id}`}
								className="absolute inset-0 rounded-md bg-surface shadow-sm"
								transition={spring.snappy}
							/>
						)}
						<span className="relative flex items-center gap-1.5">
							{o.icon}
							{o.label}
						</span>
					</button>
				);
			})}
		</div>
	);
}

/* ---------- Progress ---------- */
export function Progress({
	value,
	className,
	tone = 'accent',
	label = 'Progress',
}: {
	value: number;
	className?: string;
	tone?: 'accent' | 'success';
	label?: string;
}) {
	return (
		<div
			className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
			role="progressbar"
			aria-label={label}
			aria-valuenow={Math.round(value)}
			aria-valuemin={0}
			aria-valuemax={100}
		>
			<motion.div
				className={cn('h-full rounded-full', tone === 'success' ? 'bg-success' : 'bg-accent')}
				initial={{ width: 0 }}
				animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
				transition={spring.gentle}
			/>
		</div>
	);
}
