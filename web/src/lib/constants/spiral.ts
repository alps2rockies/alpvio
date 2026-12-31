import type { Point } from '$lib/constants/swipe';

/** How long a large photo takes to fly into the trash can, in ms */
export const SPIRAL_MS = 700;
const STEPS = 28;
const mix = (from: number, to: number, part: number) => from + (to - from) * part;

/**
 * Keyframes that bring a photo around the trash can and into it, while it flips over once like a falling card.
 * `from` and `to` are how far its middle is from where the style puts it, and `depth` is how far away the viewer is.
 */
export function spiral(from: Point & { zoom: number }, to: Point & { zoom: number }, depth: number): Keyframe[] {
	return Array.from({ length: STEPS + 1 }, (_, i) => {
		const time = i / STEPS;
		const done = time ** 1.4; // it starts slowly
		const near = (1 - done) ** 1.8;
		const angle = 3 * Math.PI * done; // one and a half times around
		const [dx, dy] = [(from.x - to.x) * near, (from.y - to.y) * near];
		const x = to.x + dx * Math.cos(angle) - dy * Math.sin(angle);
		const below = dx * Math.sin(angle) + dy * Math.cos(angle);
		const y = to.y + (below > 0 ? below * 0.3 : below); // the trash can is close to the edge of the screen
		const scale = mix(to.zoom, from.zoom, (1 - done) ** 2);
		return {
			transform: `translate(${x}px, ${y}px) perspective(${depth}px) rotate(${90 * done}deg) rotate3d(0.4, 1, 0, ${360 * done}deg) scale(${scale})`,
			opacity: Math.min(1, (1 - time) / 0.12)
		};
	});
}
