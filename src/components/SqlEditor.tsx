import { sql } from '@codemirror/lang-sql';
import { EditorView } from '@codemirror/view';
import CodeMirror from '@uiw/react-codemirror';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

const theme = EditorView.theme({
	'&': { fontSize: '12.5px', backgroundColor: 'transparent' },
	'.cm-content': { fontFamily: 'var(--font-mono)', padding: '10px 0' },
	'.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--fg-subtle)' },
	'.cm-activeLine, .cm-activeLineGutter': {
		backgroundColor: 'color-mix(in oklch, var(--muted) 60%, transparent)',
	},
	'&.cm-focused': { outline: 'none' },
	'.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
		backgroundColor: 'color-mix(in oklch, var(--accent) 22%, transparent) !important',
	},
	'.cm-cursor': { borderLeftColor: 'var(--accent)' },
	'.cm-tooltip': {
		border: '1px solid var(--border)',
		backgroundColor: 'var(--surface-raised)',
		borderRadius: '8px',
	},
});

export function SqlEditor({
	value,
	onChange,
	readOnly,
	minHeight = '120px',
	maxHeight = '360px',
	className,
	schema,
	placeholder,
	ariaLabel = 'SQL',
}: {
	value: string;
	onChange?: (v: string) => void;
	readOnly?: boolean;
	minHeight?: string;
	maxHeight?: string;
	className?: string;
	schema?: Record<string, string[]>;
	placeholder?: string;
	ariaLabel?: string;
}) {
	const dark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
	return (
		<div
			className={cn(
				'overflow-hidden rounded-lg border border-border bg-bg-subtle focus-within:border-accent focus-within:ring-2 focus-within:ring-ring/40',
				className,
			)}
		>
			<CodeMirror
				value={value}
				onChange={onChange}
				readOnly={readOnly}
				editable={!readOnly}
				theme={dark ? 'dark' : 'light'}
				extensions={[
					sql({ schema, upperCaseKeywords: true }),
					theme,
					EditorView.lineWrapping,
					EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
				]}
				basicSetup={{
					lineNumbers: !readOnly,
					foldGutter: false,
					highlightActiveLine: !readOnly,
					highlightActiveLineGutter: !readOnly,
				}}
				minHeight={minHeight}
				maxHeight={maxHeight}
				placeholder={placeholder}
			/>
		</div>
	);
}

/** Read-only SQL block with copy button. */
export function SqlBlock({
	value,
	className,
	maxHeight = '240px',
}: {
	value: string;
	className?: string;
	maxHeight?: string;
}) {
	const [copied, setCopied] = useState(false);
	return (
		<div className={cn('group relative', className)}>
			<SqlEditor value={value} readOnly minHeight="0" maxHeight={maxHeight} />
			<button
				type="button"
				aria-label="Copy SQL"
				onClick={() => {
					navigator.clipboard?.writeText(value);
					setCopied(true);
					setTimeout(() => setCopied(false), 1400);
				}}
				className="absolute top-2 right-2 grid size-7 place-items-center rounded-md border border-border bg-surface text-fg-muted opacity-0 shadow-sm transition-opacity hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
			>
				{copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
			</button>
		</div>
	);
}
