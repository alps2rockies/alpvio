export const GAP = 3; // between tiles, in pixels
export const MIN_SIZE = 2;
const MAX_SIZE = 24;
const MIN_TILE = 60; // in pixels
const HEADING = 16; // between the folders and the photos

/** The most tiles along the longer side of the window that are still large enough to hit */
export const maxSize = (width: number, height: number) =>
	Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.floor(Math.max(width, height) / MIN_TILE)));

export interface Section {
	top: number;
	columns: number;
	tile: number; // width and height in pixels
	count: number;
	height: number;
}

function section(top: number, width: number, wanted: number, count: number): Section {
	const columns = Math.max(1, Math.round(width / wanted));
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
}

/** Where everything is. `size` is the number of tiles along the longer side of the window. */
export function galleryLayout(size: number, folders: number, photos: number, { width, height, above, below }: Around) {
	const wanted = Math.max(width, height) / size;
	const first = section(above, width, wanted, folders);
	const top = above + first.height + (folders && photos ? HEADING : 0);
	const second = section(top, width, wanted, photos);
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
