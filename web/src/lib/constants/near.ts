const NEAR = 200; // how close the mouse comes to a button until it shows, in pixels, and less in a small window

export const isNear = (x: number, y: number) =>
	Math.hypot(x, y) < Math.min(NEAR, 0.3 * Math.min(window.innerWidth, window.innerHeight));

/** For the buttons along the top, which show together. `rem` is the size of the text in pixels. */
export const isNearTop = (y: number, rem: number) => y < Math.min(8 * rem, 0.25 * window.innerHeight);
