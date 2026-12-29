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

// Where a sliding photo starts, in widths and heights of its own place
const SIDES = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] } as const;
type Side = keyof typeof SIDES;

type Choice = 'fade' | 'crossfade' | 'slide' | 'flip' | 'scale';
export type Kind = Exclude<Choice, 'slide'> | `slide-${Side}`;

const GRID_KINDS: Choice[] = ['crossfade', 'slide', 'flip', 'scale'];
const ALL_KINDS: Choice[] = ['fade', ...GRID_KINDS];

/** The transition for the next change. Random are the kind in a random mix, and the side of a slide. */
export function pickKind(setting: string | undefined, inGrid: boolean): Kind {
	const kinds = inGrid ? GRID_KINDS : ALL_KINDS;
	const choice =
		setting === 'random' ? oneOf(kinds) : (kinds.find((kind) => kind === setting) ?? kinds[0]);
	return choice === 'slide' ? `slide-${oneOf(Object.keys(SIDES) as Side[])}` : choice;
}

function oneOf<T>(items: T[]) {
	return items[Math.floor(Math.random() * items.length)];
}

function slide(kind: Kind, distance: number) {
	const [x, y] = SIDES[kind.slice('slide-'.length) as Side];
	return `transform: translate(${x * distance * 100}%, ${y * distance * 100}%);`;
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
		case 'slide-left':
		case 'slide-right':
		case 'slide-top':
		case 'slide-bottom':
			return { duration, easing: cubicInOut, css: (_t, u) => slide(kind, u) };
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
		case 'slide-left':
		case 'slide-right':
		case 'slide-top':
		case 'slide-bottom':
			if (inGrid) return { duration };
			return { duration, easing: cubicInOut, css: (_t, u) => slide(kind, -u) };
		case 'flip':
			return { duration, easing: cubicInOut, css: (_t, u) => turn(Math.min(90, u * 180), inGrid) };
		default:
			return { duration };
	}
}
