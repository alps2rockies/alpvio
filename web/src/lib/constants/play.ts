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

// Ken Burns: a large photo slowly moves around and gets larger or smaller
const ZOOM_SPEED = 0.033; // for each second while playing, so that a short delay doesn't look rushed
const MOST_ZOOM = 0.133;
const WANDER_ZOOM = [0.027, 0.089]; // when it isn't playing. Never none, so that there is always room to move.
const SPOT_MS = 4600; // from one spot to the next, when it isn't playing
const SPOTS = 40; // before it is back at the start, after about 3 minutes
const STEPS = 16; // for the curve between two spots

/** Somewhere in the movement. `x` and `y` go from -1 to 1, where an edge of the photo is at the edge of its place. */
interface Spot {
	zoom: number;
	x: number;
	y: number;
}

export const WHOLE = { scale: '1', translate: '0% 0%' }; // the photo as it is without the effect

const between = (low: number, high: number) => low + (high - low) * Math.random();
const spotAt = (zoom: number, angle: number): Spot => ({ zoom, x: Math.cos(angle), y: Math.sin(angle) });
const frameAt = ({ zoom, x, y }: Spot) => ({ scale: `${1 + zoom}`, translate: `${50 * zoom * x}% ${50 * zoom * y}%` });

/** One move across the photo, which gets larger on the way. It is as long as the photo is seen while playing. */
export function playedMove(ms: number) {
	const zoom = Math.min(MOST_ZOOM, (ZOOM_SPEED * ms) / 1000);
	const angle = between(0, 2 * Math.PI);
	const across = angle + Math.PI + between(-1, 1);
	return [spotAt(zoom * 0.35, angle), spotAt(zoom, across)].map(frameAt);
}

/** From the whole photo to one random spot after the other, without stopping, and back to the whole photo. */
export function wander() {
	const whole: Spot = { zoom: 0, x: 0, y: 0 };
	const [least, most] = WANDER_ZOOM;
	const spots = [whole];
	let angle = between(0, 2 * Math.PI);
	while (spots.length < SPOTS) {
		const last = spots.at(-1)!.zoom;
		let zoom = last;
		while (Math.abs(zoom - last) < 0.02) zoom = between(least, most);
		spots.push(spotAt(zoom, angle));
		// To another side, but not straight back
		angle += between(1.2, 2.5) * (Math.random() < 0.5 ? -1 : 1);
	}
	spots.push(whole);
	// A Catmull-Rom curve. It starts and ends slowly, because the spots beyond its ends are the same as the ones next to them.
	const curve = (i: number, t: number, key: keyof Spot) => {
		const [a, b, c, d] = [spots[i - 1] ?? spots[1], spots[i], spots[i + 1], spots[i + 2] ?? spots[SPOTS - 1]].map((spot) => spot[key]);
		return b + (t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * b - a - 3 * c + d)))) / 2;
	};
	const limited = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
	const frames = Array.from({ length: SPOTS * STEPS + 1 }, (_, n) => {
		const i = Math.min(SPOTS - 1, Math.floor(n / STEPS));
		const t = n / STEPS - i;
		return frameAt({
			zoom: limited(curve(i, t, 'zoom'), 0, most),
			x: limited(curve(i, t, 'x'), -1, 1),
			y: limited(curve(i, t, 'y'), -1, 1)
		});
	});
	return { frames, duration: SPOTS * SPOT_MS };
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
