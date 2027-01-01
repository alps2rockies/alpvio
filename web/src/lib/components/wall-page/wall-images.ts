import * as api from '$lib/index';
import {
	blockSide, fitted, PHOTO_SIZES, photoCopy, SHEET_SIZES, sheetFor, wallFrame, WHOLE_BLOCK, wrap, type Frame, type Wall
} from '$lib/constants/wall';
import type { ClientSettingsDto } from '$lib/immichFrameApi';
import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
import { get } from 'svelte/store';

const DOWNLOADS = 5; // at once. Browsers open 6 connections, and one stays free for the rest.
const INCOMPLETE_MS = 700; // until a block is asked for again whose copies the server still makes
const RETRY_MS = 8000; // after an error
const LARGE_BYTES = 2000 * 1500 * 4; // about, for the largest copy, until it is known
const EMPTY = 'rgb(128 128 128 / 18%)'; // a place whose photo isn't there yet

/** Where the screen is on the wall. The place is that of its middle, in pictures from the top left of the wall. */
export interface View {
	x: number;
	y: number;
	size: number;
	width: number;
	height: number;
	density: number;
}

interface Block {
	sheet: number;
	data?: Blob;
	ratios: Float32Array;
	picture?: HTMLCanvasElement; // the photos in their frames with the borders
	look?: string; // the settings that it was drawn for
	again: number; // when it is asked for again, or Infinity if it is complete
}

interface Photo {
	image?: ImageBitmap;
	bytes: number;
	again: number;
}

interface Job {
	key: string;
	bytes: number;
	isReady: () => boolean;
	load: () => Promise<void>;
}

interface Area {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/**
 * The pictures of the wall. Small ones come in blocks of many, each of which is drawn as one image, so that
 * thousands of them move smoothly. Larger ones come one by one. What is on screen is loaded first, and then
 * what is around it, most of all where the wall moves to.
 */
export class WallImages {
	private blocks = new Map<string, Block>(); // the ones used longest ago first
	private photos = new Map<string, Photo>();
	private jobs: Job[] = [];
	private loading = new Set<string>();
	private ended = false;
	private look = '';
	private empty = new Map<string, HTMLCanvasElement>();
	private timer = 0;
	private changes = 0; // of the wall

	constructor(
		private wall: Wall,
		private settings: ClientSettingsDto,
		private density: number,
		private budget: number, // for the pictures in memory, in bytes
		private onchange: () => void
	) {
		this.setSettings(settings);
	}

	setSettings(settings: ClientSettingsDto) {
		this.settings = settings;
		const look = JSON.stringify([settings.gridShape, settings.borderSize, settings.imageFill, this.density]);
		if (look === this.look) return;
		this.look = look;
		this.empty.clear();
		this.onchange();
	}

	setDensity(density: number) {
		this.density = density;
		this.setSettings(this.settings);
	}

	/** After photos were added or deleted */
	setWall(wall: Wall, changed?: number[]) {
		const moved = wall !== this.wall || !changed;
		this.wall = wall;
		this.changes++;
		if (moved) this.blocks.clear();
		for (const at of changed ?? []) {
			const [column, row] = [at % wall.columns, Math.floor(at / wall.columns)];
			for (const sheet of SHEET_SIZES) {
				const side = blockSide(sheet);
				this.blocks.delete(`${sheet} ${Math.floor(column / side)} ${Math.floor(row / side)}`);
			}
		}
		this.onchange();
	}

	end() {
		this.ended = true;
		window.clearTimeout(this.timer);
		this.jobs = [];
		for (const { image } of this.photos.values()) image?.close();
		this.photos.clear();
		this.blocks.clear();
	}

	private frameOf = (view: View) => wallFrame(this.settings, view.size, view.density);
	private sheetFrame = (sheet: number) => wallFrame(this.settings, sheet, 1);

	private areaOf(view: View, frame: Frame, around = 0, toX = 0, toY = 0): Area {
		const [x, y] = [view.width / 2 / frame.across, view.height / 2 / frame.down];
		const reach = 1 + 2 * around;
		return {
			left: view.x - x * (reach + Math.max(0, -toX)),
			right: view.x + x * (reach + Math.max(0, toX)),
			top: view.y - y * (reach + Math.max(0, -toY)),
			bottom: view.y + y * (reach + Math.max(0, toY))
		};
	}

	// ---- Loading

	/** Loads what this view needs, and lets go of what is far away. `toX` and `toY` are where it moves, in screens. */
	want(view: View, toX = 0, toY = 0) {
		const frame = this.frameOf(view);
		const sheet = sheetFor(view.size * view.density);
		const here = this.areaOf(view, frame);
		const near = this.areaOf(view, frame, 1, 2 * toX, 2 * toY);
		const jobs = new Map<string, Job>();
		let left = this.budget;
		const add = (list: Job[]) => {
			for (const job of list) {
				if (jobs.has(job.key)) continue;
				if (left < job.bytes) return;
				left -= job.bytes;
				jobs.set(job.key, job);
			}
		};
		if (sheet) {
			add(this.blocksIn(here, sheet, view));
			if (sheet > SHEET_SIZES[0]) add(this.blocksIn(here, SHEET_SIZES[0], view));
			add(this.blocksIn(near, sheet, view));
		} else {
			const copy = photoCopy(view.size * view.density);
			add(this.photosIn(here, copy, view));
			add(this.blocksIn(here, 128, view));
			add(this.photosIn(near, copy, view));
			add(this.blocksIn(near, 128, view));
		}
		// For zooming out
		if (sheet !== SHEET_SIZES[0]) add(this.blocksIn(this.areaOf(view, frame, 2), SHEET_SIZES[0], view));
		this.jobs = [...jobs.values()];
		this.trim(jobs, left);
		this.next();
	}

	private blocksIn(area: Area, sheet: number, view: View) {
		const side = blockSide(sheet);
		const { across, down } = this.sheetFrame(sheet);
		const bytes = side * across * side * down * 4;
		return this.placesIn(area, side, view).map(([column, row]): Job => {
			const [x, y] = [wrap(column, this.wall.columns / side), wrap(row, this.wall.rows / side)];
			const key = `${sheet} ${x} ${y}`;
			const isReady = () => {
				const block = this.blocks.get(key);
				return !!block && block.look === this.look && performance.now() < block.again;
			};
			return { key, bytes, isReady, load: () => this.loadBlock(key, sheet, x, y) };
		});
	}

	private photosIn(area: Area, copy: number, view: View) {
		return this.placesIn(area, 1, view).map(([column, row]): Job => {
			const id = this.wall.cells[this.wall.index(column, row)];
			const key = `${id} ${copy}`;
			const isReady = () => {
				const photo = this.photos.get(key);
				return !!photo && performance.now() < photo.again;
			};
			const bytes = this.photos.get(key)?.bytes || (copy ? copy * copy * 3 : LARGE_BYTES);
			return { key, bytes, isReady, load: () => this.loadPhoto(key, id, copy) };
		});
	}

	/** The blocks with a part in this area, those in the middle of the screen first */
	private placesIn({ left, top, right, bottom }: Area, side: number, view: View) {
		const places: [number, number, number][] = [];
		for (let row = Math.floor(top / side); row * side < bottom; row++)
			for (let column = Math.floor(left / side); column * side < right; column++)
				places.push([column, row, Math.hypot((column + 0.5) * side - view.x, (row + 0.5) * side - view.y)]);
		return places.sort((a, b) => a[2] - b[2]);
	}

	private next() {
		window.clearTimeout(this.timer);
		if (this.ended) return;
		for (const job of this.jobs) {
			if (this.loading.size >= DOWNLOADS) return;
			if (this.loading.has(job.key) || job.isReady()) continue;
			this.loading.add(job.key);
			job.load().finally(() => {
				this.loading.delete(job.key);
				if (this.ended) return;
				this.onchange();
				this.next();
			});
		}
		// Blocks that aren't complete yet
		const now = performance.now();
		const waits = this.jobs.map(({ key }) => (this.blocks.get(key) ?? this.photos.get(key))?.again ?? Infinity);
		const soonest = waits.reduce((a, b) => (b > now && b < a ? b : a), Infinity);
		if (soonest < Infinity) this.timer = window.setTimeout(() => this.next(), soonest - now + 10);
	}

	private headers = () => ({ Authorization: 'Bearer ' + get(authSecretStore), 'Content-Type': 'application/json' });

	private async loadBlock(key: string, sheet: number, x: number, y: number) {
		const { wall, changes } = this;
		const side = blockSide(sheet);
		let block = this.blocks.get(key);
		try {
			if (!block || performance.now() >= block.again) {
				const photos = Array.from({ length: side * side }, (_, i) =>
					wall.cells[wall.index(x * side + (i % side), y * side + Math.floor(i / side))]);
				const address = `/api/Wall?clientIdentifier=${encodeURIComponent(get(clientIdentifierStore))}`;
				const body = JSON.stringify({ photos, size: sheet, columns: side });
				const res = await fetch(address, { method: 'POST', headers: this.headers(), body });
				if (!res.ok) throw new Error(`status ${res.status}`);
				const data = await res.arrayBuffer();
				const ratios = new Float32Array(data.slice(0, 4 * photos.length));
				const again = ratios.includes(0) ? performance.now() + INCOMPLETE_MS : Infinity;
				const before = block;
				block = { sheet, ratios, again, data: new Blob([data.slice(4 * photos.length)], { type: 'image/jpeg' }) };
				block.picture = before?.picture; // until the new one is drawn
			}
			const look = this.look;
			const picture = await this.drawBlock(block);
			// Some of its photos were deleted meanwhile
			if (this.ended || changes !== this.changes) return;
			this.blocks.set(key, { ...block, picture, look });
		} catch (err) {
			if (this.ended) return;
			console.warn('Picture wall:', err);
			const again = performance.now() + RETRY_MS;
			this.blocks.set(key, { ...(block ?? { sheet, ratios: new Float32Array() }), look: this.look, again });
		}
	}

	private async drawBlock({ sheet, data, ratios }: Block) {
		const { width, height, across, down } = this.sheetFrame(sheet);
		const side = blockSide(sheet);
		const image = data?.size ? await createImageBitmap(data) : undefined;
		const picture = document.createElement('canvas');
		picture.width = Math.round(side * across);
		picture.height = Math.round(side * down);
		const ctx = picture.getContext('2d')!;
		ctx.imageSmoothingQuality = 'high';
		for (let i = 0; i < side * side; i++) {
			const [column, row] = [i % side, Math.floor(i / side)];
			const [left, top] = [Math.round(column * across), Math.round(row * down)];
			const place = [left, top, Math.round(column * across + width) - left, Math.round(row * down + height) - top] as const;
			if (ratios[i] > 0 && image) {
				const [w, h] = fitted(ratios[i], sheet);
				this.place(ctx, image, column * sheet, row * sheet, w, h, ...place);
			} else {
				ctx.fillStyle = EMPTY;
				ctx.fillRect(...place);
			}
		}
		image?.close();
		return picture;
	}

	private async loadPhoto(key: string, id: string, copy: number) {
		try {
			const res = await fetch(api.getAssetStreamUrl(id, get(clientIdentifierStore)) + (copy ? `&size=${copy}` : ''), {
				headers: this.headers()
			});
			if (!res.ok) throw new Error(`status ${res.status}`);
			let image = await createImageBitmap(await res.blob());
			const longest = Math.max(image.width, image.height);
			if (copy && copy < longest * 0.9) {
				const whole = image;
				const resizeWidth = Math.max(1, Math.round((whole.width * copy) / longest));
				const resizeHeight = Math.max(1, Math.round((whole.height * copy) / longest));
				image = await createImageBitmap(whole, { resizeWidth, resizeHeight, resizeQuality: 'medium' });
				whole.close();
			}
			if (this.ended) return image.close();
			this.photos.set(key, { image, bytes: image.width * image.height * 4, again: Infinity });
		} catch (err) {
			console.warn(`Photo ${id}:`, err);
			this.photos.set(key, { bytes: 0, again: performance.now() + RETRY_MS });
		}
	}

	/** What isn't wanted stays as long as there is room, for going back */
	private trim(wanted: Map<string, Job>, room: number) {
		for (const key of wanted.keys()) {
			for (const map of [this.blocks, this.photos] as Map<string, Block | Photo>[]) {
				const entry = map.get(key);
				if (!entry) continue;
				map.delete(key);
				map.set(key, entry);
			}
		}
		const sizeOf = ({ picture }: Block) => (picture ? picture.width * picture.height * 4 : 0);
		for (const [key, block] of [...this.blocks].reverse())
			if (!wanted.has(key) && (room -= sizeOf(block)) < 0) this.blocks.delete(key);
		for (const [key, { image, bytes }] of [...this.photos].reverse())
			if (!wanted.has(key) && (room -= bytes) < 0) {
				image?.close();
				this.photos.delete(key);
			}
	}

	// ---- Drawing

	/** A photo in its frame: all of it, or cropped so that it fills the frame */
	private place(
		ctx: CanvasRenderingContext2D, image: CanvasImageSource, sx: number, sy: number, sw: number, sh: number,
		x: number, y: number, width: number, height: number
	) {
		const ratio = sw / sh;
		const frame = width / height;
		if (this.settings.imageFill) {
			const [w, h] = ratio > frame ? [sh * frame, sh] : [sw, sw / frame];
			ctx.drawImage(image, sx + (sw - w) / 2, sy + (sh - h) / 2, w, h, x, y, width, height);
		} else {
			const [w, h] = ratio > frame ? [width, width / ratio] : [height * ratio, height];
			ctx.drawImage(image, sx, sy, sw, sh, x + (width - w) / 2, y + (height - h) / 2, w, h);
		}
	}

	/** Draws the wall in pixels of the screen. Returns whether everything on it is there. */
	draw(ctx: CanvasRenderingContext2D, view: View) {
		const { density } = view;
		const frame = this.frameOf(view);
		const [across, down] = [frame.across * density, frame.down * density];
		const left = (view.width * density) / 2 - view.x * across;
		const top = (view.height * density) / 2 - view.y * down;
		const area = this.areaOf(view, frame);
		const sheet = sheetFor(view.size * density);
		let complete = true;
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		ctx.imageSmoothingQuality = 'medium';
		const side = sheet ? blockSide(sheet) : 1;
		for (let row = Math.floor(area.top / side); row * side < area.bottom; row++) {
			for (let column = Math.floor(area.left / side); column * side < area.right; column++) {
				const [x, y] = [left + column * side * across, top + row * side * down];
				if (!sheet) {
					const [w, h] = [frame.width * density, frame.height * density];
					complete = this.drawPhoto(ctx, column, row, photoCopy(view.size * density), x, y, w, h) && complete;
					continue;
				}
				// Whole pixels, so that there is no gap between two blocks
				const [fromX, fromY] = [Math.round(x), Math.round(y)];
				const [toX, toY] = [Math.round(x + side * across), Math.round(y + side * down)];
				complete = this.drawBlocks(ctx, column, row, sheet, fromX, fromY, toX - fromX, toY - fromY) && complete;
			}
		}
		return complete;
	}

	private blockAt(sheet: number, column: number, row: number) {
		const side = blockSide(sheet);
		const [x, y] = [wrap(column, this.wall.columns), wrap(row, this.wall.rows)].map((at) => Math.floor(at / side));
		return this.blocks.get(`${sheet} ${x} ${y}`);
	}

	/** One block, or if it isn't there the same pictures from blocks of another size */
	private drawBlocks(
		ctx: CanvasRenderingContext2D, column: number, row: number, sheet: number, x: number, y: number, width: number, height: number
	) {
		const side = blockSide(sheet);
		const [firstColumn, firstRow] = [column * side, row * side];
		const own = this.blockAt(sheet, firstColumn, firstRow);
		if (own?.picture) {
			ctx.drawImage(own.picture, x, y, width, height);
			return own.again === Infinity;
		}
		const others = SHEET_SIZES.filter((other) => other !== sheet && blockSide(other) === WHOLE_BLOCK);
		if (sheet < 64) others.sort((a, b) => Math.abs(Math.log(a / sheet)) - Math.abs(Math.log(b / sheet)));
		else others.reverse();
		for (const other of others) {
			const picture = this.blockAt(other, firstColumn, firstRow)?.picture;
			if (!picture) continue;
			const part = side / WHOLE_BLOCK;
			const [w, h] = [picture.width * part, picture.height * part];
			const [fromX, fromY] = [wrap(firstColumn, WHOLE_BLOCK) / side, wrap(firstRow, WHOLE_BLOCK) / side];
			ctx.drawImage(picture, fromX * w, fromY * h, w, h, x, y, width, height);
			return false;
		}
		ctx.drawImage(this.emptyBlock(sheet), x, y, width, height);
		const small = blockSide(128);
		if (side === small) return false;
		const parts = side / small;
		for (let i = 0; i < parts * parts; i++) {
			const [c, r] = [i % parts, Math.floor(i / parts)];
			const picture = this.blockAt(128, firstColumn + c * small, firstRow + r * small)?.picture;
			const [w, h] = [width / parts, height / parts];
			if (!picture) continue;
			ctx.clearRect(x + c * w, y + r * h, w, h);
			ctx.drawImage(picture, x + c * w, y + r * h, w, h);
		}
		return false;
	}

	private emptyBlock(sheet: number) {
		const key = `${blockSide(sheet)}`;
		let picture = this.empty.get(key);
		if (!picture) {
			const { width, height, across, down } = this.sheetFrame(64);
			const side = blockSide(sheet);
			picture = document.createElement('canvas');
			[picture.width, picture.height] = [Math.round(side * across), Math.round(side * down)];
			const ctx = picture.getContext('2d')!;
			ctx.fillStyle = EMPTY;
			for (let i = 0; i < side * side; i++) ctx.fillRect((i % side) * across, Math.floor(i / side) * down, width, height);
			this.empty.set(key, picture);
		}
		return picture;
	}

	private photoOf(id: string, copy: number) {
		// The next larger one, or else the largest of the smaller ones
		const at = PHOTO_SIZES.indexOf(copy);
		for (const wanted of [...PHOTO_SIZES.slice(at), ...PHOTO_SIZES.slice(0, at).reverse()]) {
			const image = this.photos.get(`${id} ${wanted}`)?.image;
			if (image) return { image, sharp: wanted === copy };
		}
	}

	private drawPhoto(
		ctx: CanvasRenderingContext2D, column: number, row: number, copy: number, x: number, y: number, width: number, height: number
	) {
		const id = this.wall.cells[this.wall.index(column, row)];
		const found = this.photoOf(id, copy);
		if (found) {
			this.place(ctx, found.image, 0, 0, found.image.width, found.image.height, x, y, width, height);
			return found.sharp;
		}
		const small = this.smallPicture(column, row);
		if (small) ctx.drawImage(small.picture, ...small.part, x, y, width, height);
		else {
			ctx.fillStyle = EMPTY;
			ctx.fillRect(x, y, width, height);
		}
		return false;
	}

	/** The frame of this photo in one of the blocks, in the largest size there is */
	private smallPicture(column: number, row: number) {
		for (const sheet of [...SHEET_SIZES].reverse()) {
			const block = this.blockAt(sheet, column, row);
			if (!block?.picture) continue;
			const side = blockSide(sheet);
			const [c, r] = [wrap(column, side), wrap(row, side)];
			const { width, height, across, down } = this.sheetFrame(sheet);
			return { picture: block.picture, ratio: block.ratios[r * side + c], part: [c * across, r * down, width, height] as const };
		}
	}

	/** A photo of the wall for the large view: its id, a small copy and the width divided by the height */
	pick(column: number, row: number) {
		const id = this.wall.cells[this.wall.index(column, row)];
		const image = this.photoOf(id, 0)?.image;
		const small = this.smallPicture(column, row);
		const ratio = image ? image.width / image.height : (small?.ratio ?? 0);
		if (!(ratio > 0)) return;
		const picture = document.createElement('canvas');
		const scale = image ? Math.min(1, 800 / Math.max(image.width, image.height)) : 1;
		const frame = wallFrame(this.settings, 1, 1);
		const isWide = ratio > frame.width / frame.height;
		const ctx = picture.getContext('2d')!;
		if (image) {
			[picture.width, picture.height] = [Math.round(image.width * scale), Math.round(image.height * scale)];
			ctx.drawImage(image, 0, 0, picture.width, picture.height);
		} else {
			// Without the empty space around it. What was cropped stays black until the photo itself is there.
			const [x, y, width, height] = small!.part;
			const fits = isWide !== !!this.settings.imageFill;
			const [w, h] = fits ? [width, width / ratio] : [height * ratio, height];
			[picture.width, picture.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
			ctx.drawImage(small!.picture, x, y, width, height, (picture.width - width) / 2, (picture.height - height) / 2, width, height);
		}
		return { id, ratio, src: picture.toDataURL('image/jpeg', 0.9) };
	}
}
