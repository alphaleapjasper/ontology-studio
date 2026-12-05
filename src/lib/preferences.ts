import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark' | 'system';
export type Density = 'comfortable' | 'compact';

interface Preferences {
	theme: Theme;
	density: Density;
	sidebarCollapsed: boolean;
	reduceMotion: boolean;
	setTheme: (t: Theme) => void;
	setDensity: (d: Density) => void;
	toggleSidebar: () => void;
	setReduceMotion: (v: boolean) => void;
}

export const usePreferences = create<Preferences>()(
	persist(
		(set) => ({
			theme: 'system',
			density: 'comfortable',
			sidebarCollapsed: false,
			reduceMotion: false,
			setTheme: (theme) => set({ theme }),
			setDensity: (density) => set({ density }),
			toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
			setReduceMotion: (reduceMotion) => set({ reduceMotion }),
		}),
		{ name: 'studio-preferences' },
	),
);

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function applyPreferences(p: Pick<Preferences, 'theme' | 'density'>) {
	const root = document.documentElement;
	const dark = p.theme === 'dark' || (p.theme === 'system' && !!media?.matches);
	root.classList.toggle('dark', dark);
	root.dataset.density = p.density;
}

/** Keep <html> in sync with preferences and the OS theme. */
export function bindPreferences() {
	applyPreferences(usePreferences.getState());
	usePreferences.subscribe(applyPreferences);
	media?.addEventListener('change', () => applyPreferences(usePreferences.getState()));
}
