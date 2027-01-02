import { TRASH_MS } from '$lib/constants/pinch';
import type { Point } from '$lib/constants/swipe';
import { copyOf, crumple, PAPER_MS, type Area, type Picture } from '$lib/paper';

/** Of a large photo or a video. What is deleted there crumples into a paper ball that is thrown into it. */
export class TrashCan {
	flights: (() => void)[] = $state.raw([]); // how to stop each. Several, when photos are deleted quickly.
	private falling: (() => void)[] = $state.raw([]); // those that haven't landed yet
	open = $derived(this.falling.length > 0);

	/** With the id of its button */
	constructor(private id: string) {}

	// Of its opening, while the lid is open. It is where it was if the button is gone meanwhile.
	private last: Point | undefined;
	private mouth = () => {
		const can = document.querySelector(`#${this.id} svg`)?.getBoundingClientRect();
		if (can?.width) this.last = { x: can.left + can.width / 2, y: can.top + can.height / 4 };
		return this.last ?? { x: window.innerWidth - 90, y: 30 };
	};

	/** `landed` is for what has to wait for it. Nothing else does. */
	toss(picture: Picture | undefined, area: Area) {
		const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let ms = 0;
		let stop: (() => void) | undefined;
		try {
			if (picture && !still) {
				const { copy, area: seen } = copyOf(picture, area);
				stop = crumple(copy, seen, this.mouth);
				ms = stop ? PAPER_MS : TRASH_MS;
				stop ??= this.shrink(copy, seen);
			}
		} catch (err) {
			console.warn('No animation:', err); // such as a video without any picture yet
			ms = 0;
		}
		const flight = () => stop?.();
		const land = () => (this.falling = this.falling.filter((x) => x !== flight));
		this.flights = [...this.flights, flight];
		if (ms) this.falling = [...this.falling, flight];
		const landed = new Promise<void>((resolve) => window.setTimeout(resolve, ms));
		landed.then(land);
		const end = () => {
			flight();
			land();
			this.flights = this.flights.filter((x) => x !== flight);
		};
		window.setTimeout(end, ms + TRASH_MS); // the trash can stays a little longer
		return { end, landed };
	}

	/** Straight into the trash can, on devices that can't do the other one */
	private shrink(copy: HTMLCanvasElement, { left, top, width, height }: Area) {
		const { x, y } = this.mouth();
		copy.style.cssText = `position: fixed; left: ${left}px; top: ${top}px; width: ${width}px; height: ${height}px; z-index: 1200; pointer-events: none`;
		document.body.append(copy);
		const to = `translate(${x - left - width / 2}px, ${y - top - height / 2}px) scale(${30 / Math.max(width, height)})`;
		copy.animate([{ transform: 'none' }, { opacity: 1, offset: 0.6 }, { transform: to, opacity: 0 }], { duration: TRASH_MS, easing: 'ease-in', fill: 'forwards' });
		window.setTimeout(() => copy.remove(), TRASH_MS);
		return () => copy.remove();
	}

	clear() {
		for (const stop of this.flights) stop();
		this.flights = this.falling = [];
	}
}
