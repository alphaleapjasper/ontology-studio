import { Link } from '@tanstack/react-router';
import { ArrowLeft, ExternalLink, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { EntityIcon } from '@/lib/entities';
import { useHotkey } from '@/lib/hotkeys';
import { spring } from '@/lib/motion';
import { type InspectorKind, useUi } from '@/lib/ui-store';
import { AttributePanel, ColumnPanel, MetricPanel, TablePanel } from './OtherPanels';
import { TermPanel } from './TermPanel';

const kindType: Record<InspectorKind, string> = {
	term: 'Term',
	table: 'Table',
	view: 'View',
	column: 'Column',
	'column-attribute': 'ColumnAttribute',
	'sql-attribute': 'SqlAttribute',
};
const kindLabel: Record<InspectorKind, string> = {
	term: 'Term',
	table: 'Table',
	view: 'View',
	column: 'Column',
	'column-attribute': 'Attribute',
	'sql-attribute': 'Metric',
};

const WIDTH_KEY = 'studio-inspector-width';

/** Docked, resizable right panel that shows and edits any model object. */
export function Inspector() {
	const target = useUi((s) => s.inspector);
	const history = useUi((s) => s.inspectorHistory);
	const inspect = useUi((s) => s.inspect);
	const back = useUi((s) => s.inspectBack);
	const [width, setWidth] = useState(() => Number(localStorage.getItem(WIDTH_KEY)) || 420);
	const scroller = useRef<HTMLDivElement>(null);
	const close = useCallback(() => inspect(null), [inspect]);

	useHotkey('escape', () => {
		if (!document.querySelector('[role="dialog"]')) close();
	});
	useEffect(() => {
		scroller.current?.scrollTo({ top: 0 });
	}, [target?.id]);

	const startResize = (e: React.PointerEvent) => {
		const startX = e.clientX;
		const startW = width;
		const move = (ev: PointerEvent) => setWidth(Math.min(720, Math.max(340, startW + (startX - ev.clientX))));
		const up = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			setWidth((w) => (localStorage.setItem(WIDTH_KEY, String(w)), w));
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
	};

	if (!target) return null;
	return (
		<motion.aside
			aria-label={`${kindLabel[target.kind]} details`}
			initial={{ x: 40, opacity: 0, width: 0 }}
			animate={{ x: 0, opacity: 1, width }}
			exit={{ x: 40, opacity: 0, width: 0 }}
			transition={spring.smooth}
			className="fixed inset-y-0 right-0 z-40 flex shrink-0 flex-col border-border border-l bg-surface shadow-xl max-lg:max-w-[100vw] lg:relative lg:z-auto lg:shadow-none"
		>
			<div
				onPointerDown={startResize}
				className="absolute inset-y-0 -left-1 z-10 hidden w-2 cursor-col-resize hover:bg-accent/20 lg:block"
				aria-hidden="true"
			/>
			<div className="flex h-12 shrink-0 items-center gap-1 px-3">
				{history.length > 0 && (
					<Tooltip content="Back">
						<Button variant="ghost" size="icon-sm" aria-label="Back" onClick={back}>
							<ArrowLeft />
						</Button>
					</Tooltip>
				)}
				<span className="ml-1 flex items-center gap-1.5 font-medium text-fg-muted text-xs">
					<EntityIcon type={kindType[target.kind]} className="size-3.5" /> {kindLabel[target.kind]}
				</span>
				<div className="ml-auto flex items-center gap-0.5">
					{target.kind === 'term' && (
						<Tooltip content="Open full page">
							<Button variant="ghost" size="icon-sm" asChild>
								<Link
									to="/glossary/$termId"
									params={{ termId: target.id }}
									aria-label="Open full page"
									onClick={close}
								>
									<ExternalLink />
								</Link>
							</Button>
						</Tooltip>
					)}
					<Tooltip content="Close" shortcut={['Esc']}>
						<Button variant="ghost" size="icon-sm" aria-label="Close panel" onClick={close}>
							<X />
						</Button>
					</Tooltip>
				</div>
			</div>
			<motion.div
				ref={scroller}
				key={`${target.kind}-${target.id}`}
				initial={{ opacity: 0, x: 8 }}
				animate={{ opacity: 1, x: 0 }}
				transition={{ duration: 0.2 }}
				className="min-h-0 flex-1 overflow-y-auto pb-8"
			>
				{target.kind === 'term' && <TermPanel id={target.id} />}
				{target.kind === 'column-attribute' && (
					<AttributePanel id={target.id} termHint={target.hint?.termId} />
				)}
				{target.kind === 'sql-attribute' && <MetricPanel id={target.id} />}
				{(target.kind === 'table' || target.kind === 'view') && (
					<TablePanel id={target.id} schemaHint={target.hint?.schemaId} />
				)}
				{target.kind === 'column' && <ColumnPanel id={target.id} tableHint={target.hint?.tableId} />}
			</motion.div>
		</motion.aside>
	);
}
