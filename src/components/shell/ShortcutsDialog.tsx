import { Kbd } from '@/components/ui/badge';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { modKey, useHotkey } from '@/lib/hotkeys';
import { useUi } from '@/lib/ui-store';
import { nav } from './nav';

const sections: { title: string; rows: [string, string[]][] }[] = [
	{
		title: 'General',
		rows: [
			['Command palette', [modKey, 'K']],
			['Quick search', ['/']],
			['Keyboard shortcuts', ['?']],
			['Toggle sidebar', ['[']],
			['Close panel / dialog', ['Esc']],
		],
	},
	{
		title: 'Go to',
		rows: nav
			.flatMap((g) => g.items)
			.filter((i) => i.keys)
			.map((i) => [i.label, i.keys!.toUpperCase().split(' ')] as [string, string[]]),
	},
	{
		title: 'Review inbox',
		rows: [
			['Next / previous item', ['J', 'K']],
			['Certify', ['A']],
			['Edit description', ['E']],
			['Skip', ['S']],
			['Save and certify', [modKey, '↵']],
		],
	},
	{
		title: 'Graph',
		rows: [
			['Fit to screen', ['F']],
			['Toggle edit mode', ['M']],
			['Re-run layout', ['L']],
			['Path finder', ['P']],
			['New term (edit mode)', ['N']],
			['Delete selection (edit mode)', ['⌫']],
		],
	},
];

export function ShortcutsDialog() {
	const open = useUi((s) => s.shortcutsOpen);
	const setOpen = useUi((s) => s.setShortcutsOpen);
	useHotkey('shift+?', () => setOpen(true));
	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogContent
				title="Keyboard shortcuts"
				description="Work faster without leaving the keyboard."
				size="lg"
			>
				<div className="grid gap-x-8 gap-y-5 pb-2 sm:grid-cols-2">
					{sections.map((s) => (
						<section key={s.title}>
							<h3 className="mb-2 font-medium text-fg-muted text-xs uppercase tracking-wider">{s.title}</h3>
							<dl className="grid gap-1.5">
								{s.rows.map(([label, keys]) => (
									<div key={label} className="flex items-center justify-between gap-3 text-sm">
										<dt className="text-fg-muted">{label}</dt>
										<dd className="flex gap-1">
											{keys.map((k, i) => (
												<Kbd key={`${k}${i}`}>{k}</Kbd>
											))}
										</dd>
									</div>
								))}
							</dl>
						</section>
					))}
				</div>
			</DialogContent>
		</Dialog>
	);
}
