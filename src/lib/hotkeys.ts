import { useEffect, useRef } from 'react';

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const modKey = isMac ? '⌘' : 'Ctrl';

function isTyping(e: KeyboardEvent) {
	const t = e.target as HTMLElement | null;
	if (!t) return false;
	return (
		t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || !!t.closest('.cm-editor')
	);
}

/**
 * Bind a keyboard shortcut. `combo` examples: "mod+k", "shift+?", "g g", "a", "escape".
 * Single-key shortcuts are ignored while the user is typing.
 */
export function useHotkey(
	combo: string,
	handler: (e: KeyboardEvent) => void,
	opts: { enabled?: boolean; allowInInputs?: boolean } = {},
) {
	const ref = useRef(handler);
	ref.current = handler;
	const { enabled = true, allowInInputs = false } = opts;

	useEffect(() => {
		if (!enabled) return;
		const sequence = combo.toLowerCase().split(' ');
		let step = 0;
		let timer: ReturnType<typeof setTimeout> | undefined;

		const matches = (e: KeyboardEvent, part: string) => {
			const keys = part.split('+');
			const key = keys[keys.length - 1];
			const mod = keys.includes('mod');
			const shift = keys.includes('shift');
			const alt = keys.includes('alt');
			if (mod !== (isMac ? e.metaKey : e.ctrlKey)) return false;
			if (alt !== e.altKey) return false;
			if (shift && !e.shiftKey) return false;
			if (!shift && e.shiftKey && key !== '?') return false;
			const pressed = e.key.toLowerCase();
			return (
				pressed === key || (key === 'enter' && pressed === 'enter') || (key === 'esc' && pressed === 'escape')
			);
		};

		const onKey = (e: KeyboardEvent) => {
			const hasMod = sequence[step]?.includes('mod');
			if (!allowInInputs && !hasMod && isTyping(e)) return;
			if (matches(e, sequence[step]!)) {
				if (step === sequence.length - 1) {
					step = 0;
					e.preventDefault();
					ref.current(e);
				} else {
					step++;
					clearTimeout(timer);
					timer = setTimeout(() => {
						step = 0;
					}, 900);
				}
			} else {
				step = 0;
			}
		};
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('keydown', onKey);
			clearTimeout(timer);
		};
	}, [combo, enabled, allowInInputs]);
}
