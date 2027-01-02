import { isMouseWheel, wheelClicks } from '$lib/constants/pinch';
import type { Frame } from '$lib/constants/wall';
import type { View } from '$lib/components/wall-page/wall-images';

const WHEEL_STEP = 1.2; // how much larger for each click of the wheel
export const KEY_STEP = 1.25;
const TOUCHPAD_ZOOM = 100; // pixels of a pinch, which are small
const ZOOM_MS = 70; // how quickly it follows a new size
const GLIDE_MS = 325; // until about a third of the speed is left
const SLOWEST = 0.02; // pixels in a millisecond. Slower, it stands still.
const FASTEST = 8;
const SPEED_OVER_MS = 80; // the last movement of the finger, which it goes on with
const KEY_SPEED = 1.1; // pixels in a millisecond, while an arrow key is down
const KEY_START_MS = 120; // until it has that speed
const MIN_DISTANCE = 40; // of two fingers. Closer together, they would count for too much.
const DRAG_START = 4; // in pixels, before which it may still be a click

export interface Point {
	x: number;
	y: number;
}

interface Options {
	/** The frame of a picture with this size, and the way from one to the next */
	pitch: (size?: number) => Frame;
	limit: (size: number) => number;
	/** There is a new size to go to */
	onsize: (size: number) => void;
	/** Something moves */
	onchange: () => void;
	/** The first frame after a pause is next */
	onstart: () => void;
	/** Corrects the place after each movement */
	keepIn: () => void;
}

/** How the mouse, fingers, a touchpad and keys move a wall of pictures and change their size */
export class WallMovement {
	goal: number; // the size that it goes to
	zoomed = 1; // times that size, while the wall moves by itself
	speed = { x: 0, y: 0 }; // in pixels in a millisecond
	gliding = false;
	hasStopped = false; // this press has only stopped it
	dragging = $state(false);
	readonly keys = new Set<string>();
	readonly pointers = new Map<number, Point>();
	private around = { x: 0, y: 0 }; // the point on the screen that stays where it is meanwhile, from the middle
	private trail: (Point & { time: number })[] = [];
	private pressed: Point | undefined; // where a click may still come from
	private touchpadAt = -Infinity;

	constructor(
		private view: View,
		private options: Options
	) {
		this.goal = view.size;
	}

	zoomTo(size: number, at = { x: 0, y: 0 }) {
		this.goal = this.options.limit(size);
		this.around = at;
		this.options.onsize(this.goal);
		this.options.onchange();
	}

	moveBy(x: number, y: number) {
		const { across, down } = this.options.pitch();
		this.view.x += x / across;
		this.view.y += y / down;
	}

	private setSize(size: number, at: Point) {
		const { view } = this;
		const [old, now] = [this.options.pitch(), this.options.pitch(size)];
		view.x += at.x / old.across - at.x / now.across;
		view.y += at.y / old.down - at.y / now.down;
		view.size = size;
	}

	stop() {
		this.gliding = false;
		this.speed = { x: 0, y: 0 };
	}

	/** Stays just as it is now */
	halt() {
		this.stop();
		this.keys.clear();
		const size = this.options.limit(this.view.size / this.zoomed);
		if (Math.abs(size - this.goal) < 0.01) return;
		this.goal = size;
		this.options.onsize(size);
	}

	/** Forgets what is pressed */
	end() {
		this.pointers.clear();
		this.dragging = false;
		this.stop();
	}

	/** One frame. Returns whether it moves. `drifting` is while it also moves by itself. */
	step(passed: number, drifting = false) {
		const { view, keys, speed } = this;
		let moving = false;
		const size = this.goal * this.zoomed;
		if (view.size !== size) {
			const left = Math.log(size / view.size) * Math.exp(-passed / ZOOM_MS);
			this.setSize(Math.abs(left) < 0.0001 ? size : size / Math.exp(left), drifting ? { x: 0, y: 0 } : this.around);
			moving = !drifting;
		}
		if (keys.size) {
			const to = { x: Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')), y: Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp')) };
			const part = 1 - Math.exp(-passed / KEY_START_MS);
			speed.x += (to.x * KEY_SPEED - speed.x) * part;
			speed.y += (to.y * KEY_SPEED - speed.y) * part;
			moving = true;
		} else if (this.gliding) {
			const slower = Math.exp(-passed / GLIDE_MS);
			speed.x *= slower;
			speed.y *= slower;
			if (Math.hypot(speed.x, speed.y) < SLOWEST) this.stop();
			moving = true;
		}
		if (keys.size || this.gliding) this.moveBy(this.speed.x * passed, this.speed.y * passed);
		this.options.keepIn();
		return moving;
	}

	// ---- Mouse and fingers

	fromMiddle = ({ x, y }: Point) => ({ x: x - this.view.width / 2, y: y - this.view.height / 2 });

	private fingers() {
		const all = [...this.pointers.values()];
		const middle = { x: all.reduce((sum, { x }) => sum + x, 0) / all.length, y: all.reduce((sum, { y }) => sum + y, 0) / all.length };
		const distance = all.length > 1 ? Math.max(MIN_DISTANCE, Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y)) : 0;
		return { middle, distance };
	}

	/** Returns whether it takes hold of the wall. It doesn't while something is over it, which is `covered`. */
	down(event: PointerEvent, covered = false) {
		if (event.isPrimary) {
			this.pointers.clear();
			this.hasStopped = this.gliding;
			this.dragging = false;
			this.pressed = { x: event.clientX, y: event.clientY };
		}
		if (covered || (event.pointerType === 'mouse' && event.button !== 0) || (event.ctrlKey && event.shiftKey)) return false;
		this.stop();
		this.goal = this.options.limit(this.view.size / this.zoomed);
		this.options.onsize(this.goal);
		this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		this.trail = [];
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		return true;
	}

	move(event: PointerEvent) {
		const { pointers, pressed } = this;
		if (!pointers.has(event.pointerId)) return;
		const old = this.fingers();
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (!this.dragging) {
			if (pointers.size < 2 && pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < DRAG_START) return;
			this.dragging = true;
		}
		const now = this.fingers();
		this.moveBy(old.middle.x - now.middle.x, old.middle.y - now.middle.y);
		if (old.distance && now.distance !== old.distance) {
			this.goal = this.options.limit(((this.view.size / this.zoomed) * now.distance) / old.distance);
			this.options.onsize(this.goal);
			this.setSize(this.goal * this.zoomed, this.fromMiddle(now.middle));
		}
		const time = event.timeStamp;
		this.trail = [...this.trail.filter((x) => time - x.time < SPEED_OVER_MS), { ...now.middle, time }];
		this.speed = this.speedOf(time);
		this.options.onchange();
	}

	private speedOf(time: number) {
		const [first, last] = [this.trail[0], this.trail.at(-1)];
		if (!first || !last || time - last.time > SPEED_OVER_MS) return { x: 0, y: 0 };
		const passed = Math.max(8, last.time - first.time);
		const limited = (way: number) => Math.max(-FASTEST, Math.min(FASTEST, way / passed));
		return { x: limited(first.x - last.x), y: limited(first.y - last.y) };
	}

	up(event: PointerEvent) {
		if (!this.pointers.delete(event.pointerId)) return;
		if (this.pointers.size) return void (this.trail = []);
		this.speed = this.dragging && event.type === 'pointerup' ? this.speedOf(event.timeStamp) : { x: 0, y: 0 };
		this.gliding = Math.hypot(this.speed.x, this.speed.y) > SLOWEST;
		if (!this.gliding) this.stop();
		this.options.onstart();
		window.setTimeout(() => (this.dragging = false)); // after the click
	}

	/** The wheel of a mouse changes the size. Two fingers on a touchpad move the wall, and pinching arrives with Control. */
	wheel(event: WheelEvent) {
		event.preventDefault(); // or the browser would zoom the page, or go back to the one before
		const isMouse = !event.deltaX && isMouseWheel(event) && event.timeStamp - this.touchpadAt > 250;
		if (!event.deltaX && !event.deltaY) return;
		const at = this.fromMiddle({ x: event.clientX, y: event.clientY });
		if (isMouse && !event.shiftKey) {
			this.stop();
			this.zoomTo(this.goal * WHEEL_STEP ** -wheelClicks(event), at);
			return this.options.onstart();
		}
		if (event.ctrlKey) {
			this.touchpadAt = event.timeStamp;
			return this.zoomTo(this.goal * Math.exp(-event.deltaY / TOUCHPAD_ZOOM), at);
		}
		if (!event.shiftKey) this.touchpadAt = event.timeStamp;
		this.stop();
		const unit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 40;
		this.moveBy(event.deltaX * unit || (event.shiftKey ? event.deltaY * unit : 0), event.shiftKey ? 0 : event.deltaY * unit);
		this.options.onchange();
	}

	/** Returns whether the key is for the wall */
	keyDown({ key }: KeyboardEvent) {
		if (key.startsWith('Arrow')) {
			if (!this.keys.size) this.options.onstart();
			this.gliding = false;
			this.keys.add(key);
		} else if (key === '+' || key === '-') {
			this.zoomTo(this.goal * (key === '+' ? KEY_STEP : 1 / KEY_STEP));
			this.options.onstart();
		} else return false;
		return true;
	}

	keyUp({ key }: KeyboardEvent) {
		if (this.keys.delete(key) && !this.keys.size) this.gliding = true;
	}
}
