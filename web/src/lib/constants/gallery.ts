export const GAP = 3; // between tiles, in pixels
const MIN_SIZE = 2;
const MAX_SIZE = 24;
const MIN_TILE = 98; // in pixels
const PHONE = 500; // the longest short side of one, in pixels
const PHONE_TILES = 5; // the most along that side
const SECTION_GAP = 16; // such as between the folders and the photos

const columnsFor = (size: number, width: number, height: number) =>
	Math.max(1, Math.round((width * size) / (Math.max(width, height) || 1)));

/**
 * The steps of the slider, from the largest tiles to the smallest that are still useful. A size is
 * the number of tiles along the longer side of the window, so that they stay the same when it is turned.
 * Each step has another number of columns, or it would change nothing in an upright window.
 */
export function sizeSteps(width: number, height: number) {
	const [short, long] = [Math.min(width, height), Math.max(width, height)];
	const fitting = short && short <= PHONE ? Math.round((PHONE_TILES * long) / short) : Math.floor(long / MIN_TILE);
	const most = Math.max(MIN_SIZE, Math.min(MAX_SIZE, fitting));
	const steps: number[] = [];
	for (let size = MIN_SIZE; size <= most; size++) {
		const columns = columnsFor(size, width, height);
		if (!steps.length || columns > columnsFor(steps[steps.length - 1], width, height)) steps.push(size);
	}
	return steps;
}

/** The step that looks like this size, which may have been saved in another window */
export function stepOf(size: number, steps: number[], width: number, height: number) {
	const columns = columnsFor(size, width, height);
	return Math.max(0, steps.findLastIndex((step) => columnsFor(step, width, height) <= columns));
}

/** The size for tiles that are at most this wide, or as close to it as there is a step for */
export function sizeForTile(pixels: number, width: number, height: number) {
	const steps = sizeSteps(width, height);
	const fits = (size: number) => {
		const columns = columnsFor(size, width, height);
		return (width - GAP * (columns - 1)) / columns <= pixels;
	};
	return steps.find(fits) ?? steps[steps.length - 1];
}

export interface Section {
	top: number;
	columns: number;
	tile: number; // width and height in pixels
	count: number;
	height: number;
}

function section(top: number, width: number, columns: number, count: number): Section {
	const tile = (width - GAP * (columns - 1)) / columns;
	return {
		top,
		columns,
		tile,
		count,
		height: Math.ceil(count / columns) * (tile + GAP)
	};
}

interface Around {
	width: number;
	height: number;
	/** Free space above and below, so that everything can be scrolled out from under the controls */
	above: number;
	below: number;
	/** Room for a heading above each section */
	heading: number;
}

/** Where everything is, for the number of tiles in each section. `size` is the number of them along the longer side of the window. */
export function galleryLayout(size: number, counts: number[], { width, height, above, below, heading }: Around) {
	const columns = columnsFor(size, width, height);
	let end = above;
	const sections = counts.map((count) => {
		const top = end + (count ? (end > above ? SECTION_GAP : 0) + heading : 0);
		const added = section(top, width, columns, count);
		end = top + added.height;
		return added;
	});
	return { sections, height: end + below };
}

/** The tiles with a part between these two heights */
export function tilesBetween({ top, columns, tile, count }: Section, from: number, to: number) {
	const row = tile + GAP;
	const first = Math.max(0, Math.floor((from - top) / row)) * columns;
	const last = Math.min(count, Math.max(0, Math.ceil((to - top) / row)) * columns);
	return Array.from({ length: Math.max(0, last - first) }, (_, i) => {
		const index = first + i;
		return {
			index,
			x: (index % columns) * row,
			y: top + Math.floor(index / columns) * row
		};
	});
}
