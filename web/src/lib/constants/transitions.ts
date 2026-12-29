import { cubicInOut, cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';

// In the grid, a new photo always covers the old one, so that a fade there already is a crossfade.
export const transitions = [
	['fade', 'Fade'],
	['crossfade', 'Crossfade'],
	['slide', 'Slide'],
	['flip', 'Flip'],
	['scale', 'Scale in'],
	['random', 'Random mix']
] as const;

export type Kind = 'fade' | 'crossfade' | 'slide' | 'flip' | 'scale';

const GRID_KINDS: Kind[] = ['crossfade', 'slide', 'flip', 'scale'];
const ALL_KINDS: Kind[] = ['fade', ...GRID_KINDS];

/** The transition for the next change, which is another one each time with a random mix. */
export function pickKind(setting: string | undefined, inGrid: boolean): Kind {
	const kinds = inGrid ? GRID_KINDS : ALL_KINDS;
	if (setting === 'random') return kinds[Math.floor(Math.random() * kinds.length)];
	return kinds.find((kind) => kind === setting) ?? kinds[0];
}

interface Options {
	kind: Kind;
	duration: number; // of the whole change, in milliseconds
	inGrid?: boolean;
}

const turn = (degrees: number, inGrid?: boolean) =>
	`transform: perspective(${inGrid ? 40 : 200}vw) rotateY(${degrees}deg);`;

// How a new photo appears. It is on top of the old one.
export function enter(
	_node: Element,
	{ kind, duration, inGrid }: Options
): TransitionConfig {
	switch (kind) {
		case 'fade':
			return {
				duration: duration / 2,
				delay: duration && duration / 2 + 25,
				css: (t) => `opacity: ${t}`
			};
		case 'crossfade':
			return { duration, css: (t) => `opacity: ${t}` };
		case 'slide':
			return { duration, easing: cubicInOut, css: (_t, u) => `transform: translateX(${u * 100}%);` };
		case 'flip':
			return {
				duration,
				easing: cubicInOut,
				css: (t) => turn(t < 0.5 ? -90 : (t - 1) * 180, inGrid)
			};
		case 'scale':
			return {
				duration,
				easing: cubicOut,
				css: (t) => `opacity: ${t}; transform: scale(${0.8 + 0.2 * t});`
			};
	}
}

// How the old photo leaves meanwhile. Unless it moves, it stays until the new one covers it.
export function leave(
	_node: Element,
	{ kind, duration, inGrid }: Options
): TransitionConfig {
	switch (kind) {
		case 'fade':
			return { duration: duration / 2, css: (t) => `opacity: ${t}` };
		case 'slide':
			if (inGrid) return { duration };
			return { duration, easing: cubicInOut, css: (_t, u) => `transform: translateX(${-u * 100}%);` };
		case 'flip':
			return { duration, easing: cubicInOut, css: (_t, u) => turn(Math.min(90, u * 180), inGrid) };
		default:
			return { duration };
	}
}
