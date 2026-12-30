import type { ClientSettingsDto } from "$lib/immichFrameApi";

// Positions of the frame shape slider, from tall to wide: width divided by height
export const FRAME_SHAPES = [
	{ value: '9:16', ratio: 9 / 16, text: 'Tall 9:16' },
	{ value: '2:3', ratio: 2 / 3, text: 'Tall 2:3' },
	{ value: '3:4', ratio: 3 / 4, text: 'Tall 3:4' },
	{ value: '4:5', ratio: 4 / 5, text: 'Tall 4:5' },
	{ value: '1:1', ratio: 1, text: 'Square' },
	{ value: '5:4', ratio: 5 / 4, text: 'Wide 5:4' },
	{ value: '4:3', ratio: 4 / 3, text: 'Wide 4:3' },
	{ value: '3:2', ratio: 3 / 2, text: 'Wide 3:2' },
	{ value: '16:9', ratio: 16 / 9, text: 'Wide 16:9' }
];
export const GRID_SIZES = Array.from({ length: 22 }, (_, i) => i + 1);
const MAX_CELLS = 288;

// Percentages for the zoom and pan sliders. The same are in admin.html.
export const GRID_ZOOMS = [0, 20, 25, 30, 35];
export const GRID_PANS = [0, 10, 15, 20, 25];

// Moving more photos at once than these grid sizes show is too much for most devices
const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
export const LARGEST_MOVING = isTouchDevice ? 10 : 15;

export const frameShape = (settings: ClientSettingsDto) =>
	FRAME_SHAPES.find((x) => x.value === settings.gridShape) ?? FRAME_SHAPES[6];

export const canMove = (settings: ClientSettingsDto) => (settings.gridSize ?? 5) <= LARGEST_MOVING;

/** Where a photo in the grid starts and ends its slow movement, or nothing if it stays still. */
export function gridMovement(settings: ClientSettingsDto, zoomIn: boolean, direction: number) {
	const zoom = (settings.gridZoom ?? 20) / 100;
	const pan = settings.gridPan ?? 0;
	if (!canMove(settings) || !(zoom || pan)) return;
	// A photo that pans is always a little larger than its frame, so that no edge comes into it
	const small = pan ? 1.02 + pan / 100 : 1;
	const large = small + zoom;
	const half = pan / 2;
	const [x, y] = [[half, 0], [-half, 0], [0, half], [0, -half]][direction];
	return {
		from: `translate(${x}%, ${y}%) scale(${zoomIn ? small : large})`,
		to: `translate(${-x}%, ${-y}%) scale(${zoomIn ? large : small})`
	};
}

/**
 * The grid for a window. `gridSize` is the number of square frames along its longer side. Other
 * shapes have the same area, so the shape hardly changes how many photos there are.
 */
export function gridLayout(
	settings: ClientSettingsDto,
	width: number,
	height: number,
) {
	const { ratio } = frameShape(settings);
	const side = Math.max(
		Math.max(width, height) / (settings.gridSize ?? 5),
		Math.sqrt((width * height) / MAX_CELLS),
	);
	const columns = Math.max(1, Math.round(width / (side * Math.sqrt(ratio))));
	const rows = Math.max(1, Math.round(height / (side / Math.sqrt(ratio))));
	const allowed = settings.gridWideCells !== false;
	// Which photos may take two frames: wide ones side by side, or tall ones one above the other
	const doubles: "wide" | "tall" | "" =
		allowed && ratio < 1 && columns > 1
			? "wide"
			: allowed && ratio > 1 && rows > 1
				? "tall"
				: "";
	return { columns, rows, doubles };
}
