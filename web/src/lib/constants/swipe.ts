export interface Point {
	x: number;
	y: number;
}

const SWIPE_MIN = 50; // in pixels

/** The direction of a finger that came down at `start`, or undefined if it isn't clearly a swipe */
export function swipeOf(start: Point, { clientX, clientY }: { clientX: number; clientY: number }) {
	const x = clientX - start.x;
	const y = clientY - start.y;
	if (Math.abs(x) > SWIPE_MIN && Math.abs(x) > 2 * Math.abs(y)) return x < 0 ? 'left' : 'right';
	if (Math.abs(y) > SWIPE_MIN && Math.abs(y) > 2 * Math.abs(x)) return y < 0 ? 'up' : 'down';
}
