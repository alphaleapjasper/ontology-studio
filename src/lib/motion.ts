import type { Transition, Variants } from 'motion/react';

/** Spring presets tuned for UI: quick, no wobble on small elements. */
export const spring = {
	snappy: { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 } satisfies Transition,
	smooth: { type: 'spring', stiffness: 300, damping: 32 } satisfies Transition,
	gentle: { type: 'spring', stiffness: 180, damping: 26 } satisfies Transition,
};

export const ease = {
	out: [0.16, 1, 0.3, 1] as const,
	inOut: [0.65, 0, 0.35, 1] as const,
};

export const fadeUp: Variants = {
	hidden: { opacity: 0, y: 6 },
	show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: ease.out } },
};

export const stagger = (step = 0.035, delay = 0): Variants => ({
	hidden: {},
	show: { transition: { staggerChildren: step, delayChildren: delay } },
});

export const page: Variants = {
	initial: { opacity: 0, y: 8, filter: 'blur(2px)' },
	animate: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.34, ease: ease.out } },
	exit: { opacity: 0, transition: { duration: 0.12 } },
};
