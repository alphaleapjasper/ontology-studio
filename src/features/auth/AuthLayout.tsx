import { motion } from 'motion/react';
import { LogoMark } from '@/components/Logo';
import { ease } from '@/lib/motion';

const nodes = [
	{ x: 120, y: 90, r: 9, c: 'var(--e-term)' },
	{ x: 260, y: 60, r: 7, c: 'var(--e-table)' },
	{ x: 330, y: 170, r: 10, c: 'var(--e-term)' },
	{ x: 200, y: 210, r: 7, c: 'var(--e-attribute)' },
	{ x: 80, y: 230, r: 6, c: 'var(--e-column)' },
	{ x: 410, y: 80, r: 6, c: 'var(--e-metric)' },
	{ x: 440, y: 250, r: 8, c: 'var(--e-table)' },
	{ x: 300, y: 300, r: 6, c: 'var(--e-column)' },
	{ x: 150, y: 330, r: 8, c: 'var(--e-term)' },
];
const links: [number, number][] = [
	[0, 1],
	[1, 2],
	[0, 3],
	[3, 2],
	[0, 4],
	[2, 5],
	[2, 6],
	[3, 7],
	[7, 6],
	[4, 8],
	[8, 3],
];

function GraphArt() {
	return (
		<svg viewBox="0 0 520 380" className="h-auto w-full max-w-lg" aria-hidden="true">
			{links.map(([a, b], i) => (
				<motion.line
					key={`${a}-${b}`}
					x1={nodes[a]!.x}
					y1={nodes[a]!.y}
					x2={nodes[b]!.x}
					y2={nodes[b]!.y}
					stroke="currentColor"
					strokeOpacity={0.22}
					strokeWidth={1.5}
					initial={{ pathLength: 0 }}
					animate={{ pathLength: 1 }}
					transition={{ duration: 0.9, delay: 0.2 + i * 0.06, ease: ease.out }}
				/>
			))}
			{nodes.map((n, i) => (
				<motion.g
					key={`${n.x}-${n.y}`}
					initial={{ scale: 0, opacity: 0 }}
					animate={{ scale: 1, opacity: 1 }}
					transition={{ delay: 0.1 + i * 0.05, type: 'spring', stiffness: 300, damping: 18 }}
					style={{ transformOrigin: `${n.x}px ${n.y}px` }}
				>
					<motion.circle
						cx={n.x}
						cy={n.y}
						fill={n.c}
						opacity={0.14}
						initial={{ r: n.r + 6 }}
						animate={{ r: [n.r + 6, n.r + 11, n.r + 6] }}
						transition={{ duration: 3.2 + i * 0.3, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
					/>
					<circle cx={n.x} cy={n.y} r={n.r} fill={n.c} />
				</motion.g>
			))}
		</svg>
	);
}

export function AuthLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className="grid min-h-dvh bg-bg lg:grid-cols-[1.05fr_1fr]">
			<div className="relative hidden overflow-hidden border-border border-r bg-bg-subtle lg:flex lg:flex-col">
				<div className="dot-grid absolute inset-0 opacity-60" />
				<div className="relative flex items-center gap-2.5 p-8">
					<LogoMark />
					<span className="font-semibold tracking-tight">Ontology Studio</span>
				</div>
				<div className="relative flex flex-1 items-center justify-center px-10 text-fg">
					<GraphArt />
				</div>
				<div className="relative max-w-lg p-10 pt-0">
					<h2 className="font-semibold text-2xl tracking-tight">
						A trusted business language for your data.
					</h2>
					<p className="mt-2 text-fg-muted">
						Generate an ontology from your databases, refine it visually and certify it with your experts.
						Every agent and analyst then works from the same definitions.
					</p>
				</div>
			</div>
			<div className="flex items-center justify-center p-6">
				<motion.div
					initial={{ opacity: 0, y: 10 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.4, ease: ease.out }}
					className="w-full max-w-sm"
				>
					{children}
				</motion.div>
			</div>
		</div>
	);
}
