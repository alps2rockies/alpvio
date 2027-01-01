import { cubicInOut, cubicOut } from 'svelte/easing';

// How the play button on a large photo goes to the next one
export const playTransitions = [
	['fade', 'Fade'],
	['slide', 'Slide'],
	['flip', 'Flip'],
	['scale', 'Scale'],
	['random', 'Random']
] as const;
export type PlayTransition = (typeof playTransitions)[number][0];
export type PlayKind = Exclude<PlayTransition, 'random'>;

const KINDS: PlayKind[] = ['fade', 'slide', 'flip', 'scale'];

/** The transition for the next change. `random` picks another one than the last. */
export function pickPlay(setting: PlayTransition, last?: PlayKind): PlayKind {
	if (setting !== 'random') return setting;
	const others = KINDS.filter((kind) => kind !== last);
	return others[Math.floor(Math.random() * others.length)];
}

export const playDelays = [1, 2, 3, 5]; // in seconds
export const PLAY_MS = 500; // for the transition

// Ken Burns: a large photo slowly gets larger or smaller, and drifts a little
const ZOOM_SPEED = 0.05; // for each second while playing, so that a short delay doesn't look rushed
const MOST_ZOOM = 0.2;
const DRIFT = 0.6; // of what is beyond the edges. With less than 1, none of them comes into the photo's place.
export const KEN_BURNS_MS = 8000; // each way, when it isn't playing

export const WHOLE = { scale: '1', translate: '0% 0%' }; // the photo as it is without the effect

/** Where the movement goes to from the whole photo, in some direction. Without a time, it goes all the way. */
export function kenBurnsEnd(ms = Infinity) {
	const zoom = Math.min(MOST_ZOOM, (ZOOM_SPEED * ms) / 1000);
	const angle = 2 * Math.PI * Math.random();
	const drift = (DRIFT * zoom * 100) / 2; // in percent of the photo
	return { scale: `${1 + zoom}`, translate: `${drift * Math.cos(angle)}% ${drift * Math.sin(angle)}%` };
}

const FRAMES = 20;

/** The steps of a change, where `at` goes from 0 to 1 */
const steps = (at: (t: number) => Keyframe) => Array.from({ length: FRAMES + 1 }, (_, i) => at(i / FRAMES));

const flip = (degrees: number) => `perspective(200vw) rotateY(${degrees}deg)`;

/** What the old and the new photo do meanwhile, at the same time. The new one is on top. */
export function playFrames(kind: PlayKind): { old: Keyframe[]; new: Keyframe[] } {
	const appear = steps((t) => ({ opacity: t }));
	const vanish = steps((t) => ({ opacity: 1 - t }));
	switch (kind) {
		case 'slide':
			return {
				old: steps((t) => ({ transform: `translateX(${-100 * cubicInOut(t)}vw)` })),
				new: steps((t) => ({ transform: `translateX(${100 - 100 * cubicInOut(t)}vw)` }))
			};
		case 'flip':
			// Each is seen for half of the time, and from its edge in the middle
			return {
				old: steps((t) => ({ transform: flip(Math.min(90, 180 * cubicInOut(t))) })),
				new: steps((t) => ({ transform: flip(Math.max(-90, 180 * cubicInOut(t) - 180)) }))
			};
		case 'scale':
			return { old: vanish, new: steps((t) => ({ opacity: t, transform: `scale(${0.8 + 0.2 * cubicOut(t)})` })) };
		default:
			return { old: vanish, new: appear };
	}
}
