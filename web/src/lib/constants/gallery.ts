export const GAP = 3; // between tiles, in pixels
const MIN_SIZE = 2;
const MAX_SIZE = 24;
const MIN_TILE = 98; // in pixels
const PHONE = 500; // the longest short side of one, in pixels
const PHONE_TILES = 5; // the most along that side
const SECTION_GAP = 16; // between the folders and the photos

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
	/** Room for a heading above the folders, and above the photos */
	heading: number;
}

/** Where everything is. `size` is the number of tiles along the longer side of the window. */
export function galleryLayout(size: number, folders: number, photos: number, { width, height, above, below, heading }: Around) {
	const columns = columnsFor(size, width, height);
	const start = above + (folders ? heading : 0);
	const first = section(start, width, columns, folders);
	const top = start + first.height + (folders && photos ? SECTION_GAP : 0) + (photos ? heading : 0);
	const second = section(top, width, columns, photos);
	return { sections: [first, second], height: top + second.height + below };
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
