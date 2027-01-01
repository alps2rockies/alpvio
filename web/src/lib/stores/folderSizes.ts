/*
 * The size of the tiles in each folder of the gallery where it was changed. It is only for this
 * browser, because it depends on its screen.
 */
const KEY = 'folderSizes';
const UNUSED = ['favorites', 'videos:favorites']; // from versions in which the favorites had sizes of their own
const MOST = 1000; // the ones that weren't opened for the longest time go first

function read(): Map<string, number> {
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		return new Map(stored.filter((x: unknown) => Array.isArray(x) && typeof x[0] === 'string' && !UNUSED.includes(x[0]) && Number.isInteger(x[1])));
	} catch {
		return new Map();
	}
}

const sizes = read();
let changed = false;

export function setSize(folder: string, size: number) {
	sizes.delete(folder); // so that it is the last one
	sizes.set(folder, size);
	changed = true;
}

/** The size of the last folder of this path, or else of the nearest one above it that has one */
export function sizeOf(path: string[]) {
	const folder = path.findLast((id) => sizes.has(id));
	if (folder === undefined) return undefined;
	const size = sizes.get(folder)!;
	setSize(folder, size);
	return size;
}

export function saveSizes() {
	if (!changed) return;
	changed = false;
	for (const folder of [...sizes.keys()].slice(0, Math.max(0, sizes.size - MOST))) sizes.delete(folder);
	try {
		localStorage.setItem(KEY, JSON.stringify([...sizes]));
	} catch (err) {
		console.warn('Could not save the sizes of the folders:', err);
	}
}
