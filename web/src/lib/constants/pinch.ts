import type { ClientSettingsDto } from '$lib/immichFrameApi';
import { GRID_SIZES, gridLayout } from './grid';

// From the largest photos to the smallest. After these come the grid sizes.
export const layouts = [
	['single', 'Single'],
	['splitview', 'Split view'],
	['tripleview', 'Triple view'],
	['quadview', 'Quad view'],
	['grid', 'Grid']
];

export const MAC_NOTCH = 4.000244140625; // Chrome on a Mac sends a multiple of this for a mouse wheel

/** Clicks of the wheel out that close a large photo at normal size, the longest time between two of them, and the
 * pause that ends a turn of the wheel */
export const WHEEL_CLOSES = 4;
export const WHEEL_ROW_MS = 1000;
export const WHEEL_PAUSE_MS = 400;

const wheelUnits = (event: WheelEvent) => (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0;

/** A mouse sends large steps, and a touchpad many small ones */
export const isMouseWheel = (event: WheelEvent) =>
	event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
	(wheelUnits(event) !== 0 && wheelUnits(event) % 120 === 0 && Math.abs(event.deltaY) >= 30) ||
	event.deltaY % MAC_NOTCH === 0;

const TOUCHPAD_MS = 250; // without a small step, before a large one is from a mouse again

/** Tells whether the wheel is that of a mouse. A fast swipe on a touchpad has some steps that look like it. */
export function mouseDetector() {
	let touchpadAt = -Infinity;
	return (event: WheelEvent) => {
		if (event.deltaX || !isMouseWheel(event)) touchpadAt = event.timeStamp;
		return event.timeStamp - touchpadAt > TOUCHPAD_MS;
	};
}

/** Of a mouse. More than 0 is down. Browsers send several as one when it turns fast. */
export const wheelClicks = (event: WheelEvent) =>
	Math.sign(event.deltaY) * Math.max(1, Math.round(Math.abs(wheelUnits(event)) / 120));

const STEP = Math.log(1.22); // how much closer or further apart the fingers are for one step

interface Step {
	text: string;
	changes: ClientSettingsDto;
}

/** What each step shows in a window. Grid sizes that look like quad view or the size before are left out. */
function pinchSteps(settings: ClientSettingsDto, width: number, height: number) {
	const steps: Step[] = layouts
		.filter(([layout]) => layout !== 'grid')
		.map(([layout, text]) => ({ text, changes: { layout } }));
	let before = '';
	for (const gridSize of GRID_SIZES) {
		const { columns, rows, doubles } = gridLayout({ ...settings, gridSize }, width, height);
		const photos = (columns * rows) / (doubles ? 1.5 : 1); // about, because some take two frames
		if (photos <= 4 || before === `${columns}x${rows}`) continue;
		before = `${columns}x${rows}`;
		steps.push({ text: `Grid size ${gridSize}`, changes: { layout: 'grid', gridSize } });
	}
	return steps;
}

/**
 * Where a pinch leads. `scale` is the distance of the fingers divided by that at the start, so less
 * than 1 means together, for more and smaller photos. There are no `changes` if it stays as it is.
 */
export const pinchTarget = (settings: ClientSettingsDto, scale: number, width: number, height: number) =>
	stepTarget(settings, -Math.trunc(Math.log(scale) / STEP), width, height);

/** Where a number of steps leads. More than 0 is for more and smaller photos. */
export function stepTarget(settings: ClientSettingsDto, move: number, width: number, height: number) {
	const steps = pinchSteps(settings, width, height);
	const isGrid = settings.layout === 'grid';
	const size = settings.gridSize ?? 5;
	const now = isGrid
		? { layout: 'grid', gridSize: size }
		: { layout: settings.layout ?? 'splitview' };
	const text = isGrid ? `Grid size ${size}` : (layouts.find(([x]) => x === now.layout)?.[1] ?? '');
	if (!move) return { text };

	// A grid size that isn't one of the steps lies between two of them
	const isSmaller = (step: Step) =>
		isGrid && (step.changes.gridSize === undefined || step.changes.gridSize < size);
	const isNow = (step: Step) => step.changes.layout === now.layout && step.changes.gridSize === now.gridSize;
	let index = steps.findIndex(isNow);
	if (index < 0) {
		const smaller = steps.filter(isSmaller).length;
		index = move > 0 ? smaller - 1 : smaller;
	}
	const step = steps[Math.max(0, Math.min(steps.length - 1, index + move))];
	return isNow(step) ? { text } : { text: step.text, changes: step.changes };
}

/** How long something takes to shrink into the trash can, and how long a heart is red after it was given, in ms */
export const TRASH_MS = 330;
export const DELETE_RED = 'rgb(220 38 38)'; // fills a trash can that is held down
export const RED_MS = 1000;
