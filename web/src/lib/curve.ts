import type { Point } from '$lib/constants/swipe';

/** Where something is on its way from one point to another, as a part from 0 to 1. The two in between bend it (a cubic Bézier curve). */
export function curve(part: number, from: Point, bend: Point, bend2: Point, to: Point): Point {
	const back = 1 - part;
	const along = (axis: 'x' | 'y') =>
		back ** 3 * from[axis] + 3 * back ** 2 * part * bend[axis] + 3 * back * part ** 2 * bend2[axis] + part ** 3 * to[axis];
	return { x: along('x'), y: along('y') };
}
