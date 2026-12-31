const NEAR = 200; // how close the mouse comes to a button until it shows, in pixels, and less in a small window

export const isNear = (x: number, y: number) =>
	Math.hypot(x, y) < Math.min(NEAR, 0.3 * Math.min(window.innerWidth, window.innerHeight));
