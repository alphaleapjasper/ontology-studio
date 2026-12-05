/** Deterministic UUID-shaped ids so demo deep links survive a reset. */
function fnv(str: string, seed: number) {
	let h = 0x811c9dc5 ^ seed;
	for (let i = 0; i < str.length; i++) {
		h ^= str.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return (h >>> 0).toString(16).padStart(8, '0');
}

export function uid(...parts: string[]): string {
	const s = parts.join(':');
	const h = fnv(s, 1) + fnv(s, 2) + fnv(s, 3) + fnv(s, 4);
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const randomId = () => crypto.randomUUID();

/** Small seeded PRNG (mulberry32) for stable demo numbers. */
export function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
