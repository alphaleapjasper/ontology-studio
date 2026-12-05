import { BadgeCheck, Pencil } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { modKey } from '@/lib/hotkeys';

/**
 * Click-to-edit text. Enter (or ⌘↵ for multiline) saves, Esc cancels.
 * Visible pencil affordance on hover so editing is discoverable.
 */
export function InlineEdit({
	value,
	onSave,
	multiline,
	placeholder = 'Add a value',
	disabled,
	className,
	textClassName,
	label,
	startEditing,
	onEditingChange,
}: {
	value: string | null | undefined;
	onSave: (v: string) => void | Promise<unknown>;
	multiline?: boolean;
	placeholder?: string;
	disabled?: boolean;
	className?: string;
	textClassName?: string;
	label: string;
	startEditing?: boolean;
	onEditingChange?: (editing: boolean) => void;
}) {
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState(value ?? '');
	const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);

	const set = (e: boolean) => {
		setEditing(e);
		onEditingChange?.(e);
	};
	useEffect(() => {
		if (startEditing && !disabled) {
			setDraft(value ?? '');
			set(true);
		}
	}, [startEditing]);
	useEffect(() => {
		if (editing) {
			ref.current?.focus();
			ref.current?.select();
		}
	}, [editing]);

	const save = async () => {
		const v = draft.trim();
		set(false);
		if (v !== (value ?? '').trim() && (v || !multiline || value)) await onSave(v);
	};

	if (editing) {
		const props = {
			ref,
			value: draft,
			'aria-label': label,
			onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setDraft(e.target.value),
			onKeyDown: (e: React.KeyboardEvent) => {
				if (e.key === 'Escape') {
					e.stopPropagation();
					set(false);
				}
				if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
					e.preventDefault();
					save();
				}
			},
		};
		return (
			<div className={cn('grid gap-2', className)}>
				{multiline ? <Textarea rows={4} {...props} className="min-h-24" /> : <Input {...props} />}
				<div className="flex items-center gap-2">
					<Button size="xs" onClick={save}>
						Save
					</Button>
					<Button size="xs" variant="ghost" onClick={() => set(false)}>
						Cancel
					</Button>
					<span className="ml-auto text-fg-subtle text-xs">
						{multiline ? `${modKey}↵ to save` : '↵ to save'} · Esc to cancel
					</span>
				</div>
			</div>
		);
	}

	return (
		<button
			type="button"
			disabled={disabled}
			onClick={() => {
				setDraft(value ?? '');
				set(true);
			}}
			title={disabled ? undefined : `Edit ${label}`}
			className={cn(
				'group -mx-1.5 flex w-[calc(100%+0.75rem)] items-start gap-2 rounded-md px-1.5 py-0.5 text-left outline-none transition-colors enabled:hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
				className,
			)}
		>
			<span
				className={cn(
					'min-w-0 flex-1 whitespace-pre-wrap break-words',
					!value && 'text-fg-subtle italic',
					textClassName,
				)}
			>
				{value || placeholder}
			</span>
			{!disabled && <span className="sr-only">(edit {label})</span>}
			{!disabled && (
				<Pencil className="mt-1 size-3.5 shrink-0 text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
			)}
		</button>
	);
}

/** Toggle that marks a single field as certified by a human expert. */
export function CertifyToggle({
	certified,
	onToggle,
	disabled,
	label,
}: {
	certified: boolean | null | undefined;
	onToggle: (v: boolean) => void;
	disabled?: boolean;
	label: string;
}) {
	return (
		<Tooltip
			content={disabled ? undefined : certified ? `Remove certification of ${label}` : `Certify ${label}`}
		>
			<button
				type="button"
				disabled={disabled}
				aria-pressed={!!certified}
				aria-label={certified ? `${label} certified` : `Certify ${label}`}
				onClick={() => onToggle(!certified)}
				className={cn(
					'inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 font-medium text-[0.6875rem] outline-none transition-all focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
					certified
						? 'border-success/30 bg-success-soft text-success'
						: 'border-border border-dashed text-fg-muted enabled:hover:border-success/50 enabled:hover:text-success',
				)}
			>
				<BadgeCheck className="size-3.5" />
				{certified ? 'Certified' : 'Certify'}
			</button>
		</Tooltip>
	);
}
