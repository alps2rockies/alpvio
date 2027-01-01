<script lang="ts">
	import * as api from '$lib/index';
	import { onMount, untrack } from 'svelte';
	import CacheMessage from '$lib/components/elements/cache-message.svelte';
	import { frameShape } from '$lib/constants/grid';
	import { isMouseWheel, wheelClicks } from '$lib/constants/pinch';
	import { limitSize, placeOfSize, sizeAtPlace, Wall, WALL_SIZE, wallFrame, wrap } from '$lib/constants/wall';
	import { configStore } from '$lib/stores/config.store';
	import { galleryOpen, holdingShield, menuButtonShown, removedPhotos, viewedPhoto, viewedVideo, wallPhotos, wallSize, wheelTaken, type ViewedPhoto } from '$lib/stores/viewer.store';
	import { WallImages, type View } from './wall-images';

	const WHEEL_STEP = 1.2; // how much larger for each click of the wheel
	const KEY_STEP = 1.25;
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
	const LOAD_MS = 90; // between two looks at what has to be loaded, while it moves
	const AHEAD_MS = 500; // how far it looks ahead
	const SAVE_MS = 700;
	const SHOWN_MS = 1200; // the slider, after the size was changed
	const REFRESH_MS = 120_000; // for new photos
	const LOOKING_MS = 5000; // while there are none, or the server still looks for them
	const SHARPEST = 2; // pixels of the screen in one of the page. More would only be slower.
	const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
	const BUDGET = (isTouchDevice ? 180 : 360) * 1e6; // bytes of pictures in memory

	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D;
	let wall: Wall | undefined;
	let images: WallImages | undefined;
	let version = '';
	let message = $state('');
	let waiting = $state(false); // some pictures on the screen aren't there yet
	let stopped = false;

	const saved = untrack(() => $configStore.wallSize ?? WALL_SIZE);
	const view: View = { x: 0, y: 0, size: saved, width: 1, height: 1, density: 1 };
	$wallSize = saved;

	// What is over it gets the keys, the wheel and the fingers
	const covered = $derived($galleryOpen || !!$viewedPhoto || !!$viewedVideo);

	// ---- Which photos there are

	let refreshTimer: number | undefined;
	let refreshing = false;
	let again = false;

	async function refresh() {
		if (refreshing) return (again = true);
		refreshing = true;
		window.clearTimeout(refreshTimer);
		let wait = REFRESH_MS;
		try {
			const found = await api.getWall(version);
			if (stopped) return;
			if (found) {
				version = found.version;
				show(found.ids);
			}
			if (!wall || wall.cells.length < 2000) {
				const { problem, looking } = await api.getProblem();
				if (stopped) return;
				message = wall ? '' : problem || 'No photos were found.';
				if (looking || !wall) wait = LOOKING_MS;
			} else message = '';
		} catch (err) {
			if (stopped) return;
			wait = LOOKING_MS;
			if (!wall) message = (err as Error).message;
		} finally {
			refreshing = false;
			if (!stopped) refreshTimer = window.setTimeout(refresh, again ? 0 : wait);
			again = false;
		}
	}

	function show(ids: string[]) {
		if (!ids.length) {
			images?.end();
			wall = images = undefined;
			return changed();
		}
		const change = wall?.update(ids);
		if (wall && images && change) images.setWall(wall, change);
		else {
			const { ratio } = frameShape($configStore);
			wall = new Wall(ids, view.width / view.height / ratio);
			if (images) images.setWall(wall);
			else images = new WallImages(wall, $state.snapshot($configStore), view.density, BUDGET, draw);
		}
		changed();
	}

	// Photos were deleted or put back, or marked while there is a filter
	let before = untrack(() => [$removedPhotos, $configStore.favoritesVersion]);
	$effect(() => {
		const now = [$removedPhotos, $configStore.favoritesVersion];
		if (now.every((x, i) => x === before[i])) return;
		before = now;
		untrack(refresh);
	});

	$effect(() => {
		const settings = $configStore;
		untrack(() => {
			images?.setSettings($state.snapshot(settings));
			changed();
		});
	});

	// ---- Size

	let goal = saved; // the size that it goes to
	let around = { x: 0, y: 0 }; // the point on the screen that stays where it is meanwhile, from the middle
	let sliderShown = $state(false);
	let sliderTimer: number | undefined;
	let saveTimer: number | undefined;
	const sizeText = $derived(`${Math.round($wallSize)} px`);

	function zoomTo(size: number, at = { x: 0, y: 0 }) {
		goal = limitSize(size);
		around = at;
		$wallSize = goal;
		changed();
	}

	// Also from the quick settings
	$effect(() => {
		const size = $wallSize;
		untrack(() => {
			if (size !== goal) zoomTo(size);
			if (Math.round(size) === Math.round($configStore.wallSize ?? WALL_SIZE)) return;
			showSlider();
			window.clearTimeout(saveTimer);
			saveTimer = window.setTimeout(save, SAVE_MS);
		});
	});

	// Changed on the admin page
	let configured = saved;
	$effect(() => {
		const size = $configStore.wallSize ?? WALL_SIZE;
		if (size === configured) return;
		configured = size;
		untrack(() => {
			if (!saveTimer && size !== Math.round(goal)) zoomTo(size);
		});
	});

	async function save() {
		window.clearTimeout(saveTimer);
		const size = Math.round($wallSize);
		try {
			const config = await api.saveDeviceSettings({ wallSize: size });
			configured = size;
			configStore.ps(config);
		} catch (err) {
			console.warn('Could not save the size:', err);
		}
		saveTimer = undefined;
	}

	function showSlider() {
		sliderShown = true;
		window.clearTimeout(sliderTimer);
		sliderTimer = window.setTimeout(() => (sliderShown = false), SHOWN_MS);
	}

	// ---- Movement

	let speed = { x: 0, y: 0 }; // of the wall, in pixels in a millisecond
	let gliding = false;
	const keys = new Set<string>();
	let frameAsked = 0;
	let lastFrame = 0;
	let lookedAt = -Infinity;
	let lookTimer: number | undefined;

	const pitch = (size = view.size) => wallFrame($configStore, size, view.density);

	function draw() {
		if (!frameAsked && !stopped) frameAsked = requestAnimationFrame(frame);
	}

	/** Something moves, so other pictures may be needed */
	function changed() {
		draw();
		if (lookTimer) return;
		lookTimer = window.setTimeout(look, Math.max(0, lookedAt + LOAD_MS - performance.now()));
	}

	function look() {
		lookTimer = undefined;
		lookedAt = performance.now();
		const way = (value: number, length: number) => Math.max(-1.5, Math.min(1.5, (value * AHEAD_MS) / length));
		images?.want(view, way(speed.x, view.width), way(speed.y, view.height));
	}

	function moveBy(x: number, y: number) {
		const { across, down } = pitch();
		view.x += x / across;
		view.y += y / down;
	}

	function setSize(size: number, at: { x: number; y: number }) {
		const [old, now] = [pitch(), pitch(size)];
		view.x += at.x / old.across - at.x / now.across;
		view.y += at.y / old.down - at.y / now.down;
		view.size = size;
	}

	function frame(now: number) {
		frameAsked = 0;
		const passed = Math.min(50, now - lastFrame);
		lastFrame = now;
		let moving = false;

		if (view.size !== goal) {
			const left = Math.log(goal / view.size) * Math.exp(-passed / ZOOM_MS);
			setSize(Math.abs(left) < 0.002 ? goal : goal / Math.exp(left), around);
			moving = true;
		}
		if (keys.size) {
			const to = { x: Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')), y: Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp')) };
			const part = 1 - Math.exp(-passed / KEY_START_MS);
			speed.x += (to.x * KEY_SPEED - speed.x) * part;
			speed.y += (to.y * KEY_SPEED - speed.y) * part;
			moving = true;
		} else if (gliding) {
			const slower = Math.exp(-passed / GLIDE_MS);
			speed.x *= slower;
			speed.y *= slower;
			if (Math.hypot(speed.x, speed.y) < SLOWEST) stop();
			moving = true;
		}
		if (keys.size || gliding) moveBy(speed.x * passed, speed.y * passed);
		if (wall) {
			view.x = wrap(view.x, wall.columns);
			view.y = wrap(view.y, wall.rows);
		}
		if (images) waiting = !images.draw(ctx, view);
		else ctx.clearRect(0, 0, canvas.width, canvas.height);
		if (moving) changed();
	}

	function stop() {
		gliding = false;
		speed = { x: 0, y: 0 };
	}

	// The first frame after a pause has nothing to catch up with
	function start() {
		lastFrame = performance.now();
		changed();
	}

	// ---- Mouse and fingers

	interface Point {
		x: number;
		y: number;
	}
	const pointers = new Map<number, Point>();
	let trail: (Point & { time: number })[] = [];
	let pressed: Point | undefined; // where a click may still come from
	let dragging = $state(false);
	let hasStopped = false; // this press has only stopped the wall

	const fromMiddle = ({ x, y }: Point) => ({ x: x - view.width / 2, y: y - view.height / 2 });

	function fingers() {
		const all = [...pointers.values()];
		const middle = { x: all.reduce((sum, { x }) => sum + x, 0) / all.length, y: all.reduce((sum, { y }) => sum + y, 0) / all.length };
		const distance = all.length > 1 ? Math.max(MIN_DISTANCE, Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y)) : 0;
		return { middle, distance };
	}

	function onDown(event: PointerEvent) {
		if (event.isPrimary) {
			pointers.clear();
			hasStopped = gliding;
			dragging = false;
			pressed = { x: event.clientX, y: event.clientY };
		}
		if (covered || (event.pointerType === 'mouse' && event.button !== 0) || (event.ctrlKey && event.shiftKey)) return;
		stop();
		goal = $wallSize = view.size;
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		trail = [];
		canvas.setPointerCapture(event.pointerId);
	}

	function onMove(event: PointerEvent) {
		if (!pointers.has(event.pointerId)) return;
		if (covered || $holdingShield) return end();
		const old = fingers();
		pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (!dragging) {
			if (pointers.size < 2 && pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < DRAG_START) {
				return;
			}
			dragging = true;
		}
		const now = fingers();
		moveBy(old.middle.x - now.middle.x, old.middle.y - now.middle.y);
		if (old.distance && now.distance !== old.distance) {
			setSize(limitSize((view.size * now.distance) / old.distance), fromMiddle(now.middle));
			goal = $wallSize = view.size;
		}
		const time = event.timeStamp;
		trail = [...trail.filter((x) => time - x.time < SPEED_OVER_MS), { ...now.middle, time }];
		speed = speedOf(time);
		changed();
	}

	function speedOf(time: number) {
		const [first, last] = [trail[0], trail.at(-1)];
		if (!first || !last || time - last.time > SPEED_OVER_MS) return { x: 0, y: 0 };
		const passed = Math.max(8, last.time - first.time);
		const limited = (way: number) => Math.max(-FASTEST, Math.min(FASTEST, way / passed));
		return { x: limited(first.x - last.x), y: limited(first.y - last.y) };
	}

	function onUp(event: PointerEvent) {
		if (!pointers.delete(event.pointerId)) return;
		if (pointers.size) return (trail = []);
		speed = dragging && event.type === 'pointerup' ? speedOf(event.timeStamp) : { x: 0, y: 0 };
		gliding = Math.hypot(speed.x, speed.y) > SLOWEST;
		if (gliding) start();
		else stop();
		window.setTimeout(() => (dragging = false)); // after the click
	}

	function end() {
		pointers.clear();
		dragging = false;
		stop();
	}

	// The wheel of a mouse changes the size. Two fingers on a touchpad move the wall, and pinching arrives with Control.
	let touchpadAt = -Infinity;

	function onWheel(event: WheelEvent) {
		if (covered || $wheelTaken || (event.target as Element | null)?.closest?.('[data-quick-settings]')) return;
		event.preventDefault(); // or the browser would zoom the page, or go back to the one before
		const isMouse = !event.deltaX && isMouseWheel(event) && event.timeStamp - touchpadAt > 250;
		if (!event.deltaX && !event.deltaY) return;
		const at = fromMiddle({ x: event.clientX, y: event.clientY });
		if (isMouse && !event.shiftKey) {
			stop();
			zoomTo(goal * WHEEL_STEP ** -wheelClicks(event), at);
			return start();
		}
		if (event.ctrlKey) {
			touchpadAt = event.timeStamp;
			return zoomTo(goal * Math.exp(-event.deltaY / TOUCHPAD_ZOOM), at);
		}
		if (!event.shiftKey) touchpadAt = event.timeStamp;
		stop();
		const unit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 40;
		moveBy(event.deltaX * unit || (event.shiftKey ? event.deltaY * unit : 0), event.shiftKey ? 0 : event.deltaY * unit);
		changed();
	}

	function onKey(event: KeyboardEvent) {
		const target = event.target as Element | null;
		if (covered || event.ctrlKey || event.altKey || event.metaKey) return;
		if (target?.closest?.('[data-quick-settings], input, select')) return;
		if (event.key.startsWith('Arrow')) {
			if (!keys.size) start();
			gliding = false;
			keys.add(event.key);
		} else if (event.key === '+' || event.key === '-') {
			zoomTo(goal * (event.key === '+' ? KEY_STEP : 1 / KEY_STEP));
			start();
		} else if (event.key !== ' ' || target?.closest?.('button')) return;
		// The slideshow behind it waits
		event.preventDefault();
		event.stopPropagation();
	}

	function onKeyUp(event: KeyboardEvent) {
		if (keys.delete(event.key) && !keys.size) gliding = true;
	}

	$effect(() => {
		if (!covered) return;
		keys.clear();
		untrack(end);
	});

	// For the large view
	function photoAt(clientX: number, clientY: number): ViewedPhoto | undefined {
		if (!images || hasStopped || dragging || document.elementFromPoint(clientX, clientY) !== canvas) return;
		const { width, height, across, down } = pitch();
		const at = fromMiddle({ x: clientX, y: clientY });
		const [column, row] = [Math.floor(view.x + at.x / across), Math.floor(view.y + at.y / down)];
		const found = images.pick(column, row);
		if (!found) return;
		const { id, src, ratio } = found;
		const fits = (ratio > width / height) !== !!$configStore.imageFill;
		const [w, h] = fits ? [width, width / ratio] : [height * ratio, height];
		const left = view.width / 2 + (column - view.x) * across + (width - w) / 2;
		const top = view.height / 2 + (row - view.y) * down + (height - h) / 2;
		pointers.clear(); // or a finger that is still down would go on moving it
		return { id, src, ratio, from: { left, top, width: w, height: h } };
	}

	function resizing(node: HTMLElement) {
		const observer = new ResizeObserver(() => {
			const density = Math.min(SHARPEST, window.devicePixelRatio || 1);
			Object.assign(view, { width: node.clientWidth || 1, height: node.clientHeight || 1, density });
			canvas.width = Math.round(view.width * density);
			canvas.height = Math.round(view.height * density);
			images?.setDensity(density);
			lastFrame = performance.now();
			changed();
		});
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}

	onMount(() => {
		ctx = canvas.getContext('2d')!;
		wallPhotos.at = photoAt;
		refresh();
		window.addEventListener('wheel', onWheel, { capture: true, passive: false });
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('keyup', onKeyUp, true);
		const leave = () => keys.clear();
		window.addEventListener('blur', leave);
		return () => {
			stopped = true;
			wallPhotos.at = undefined;
			window.removeEventListener('wheel', onWheel, true);
			window.removeEventListener('keydown', onKey, true);
			window.removeEventListener('keyup', onKeyUp, true);
			window.removeEventListener('blur', leave);
			cancelAnimationFrame(frameAsked);
			for (const timer of [refreshTimer, lookTimer, sliderTimer]) window.clearTimeout(timer);
			if (saveTimer) save();
			images?.end();
		};
	});

	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

{#snippet step(label: string, text: string, by: number)}
	<button type="button" class="step" aria-label={label} title={label} onmousedown={keepFocus} onclick={() => zoomTo(goal * by)}>{text}</button>
{/snippet}

<section
	id="wall"
	use:resizing
	class="fixed inset-0 z-140 overflow-hidden bg-frame-secondary text-frame-primary"
	aria-label="Picture wall"
>
	<canvas
		bind:this={canvas}
		class:dragging
		aria-label="A wall of photos. Drag it, or use the arrow keys."
		onpointerdown={onDown}
		onpointermove={onMove}
		onpointerup={onUp}
		onpointercancel={onUp}
	></canvas>
	{#if message}<p role="status" class="pointer-events-none absolute inset-x-6 top-1/3 text-center text-lg">{message}</p>{/if}
	{#if !covered}<CacheMessage {waiting} />{/if}
	<div class="zoom" class:away={covered || !($menuButtonShown || sliderShown)} data-bar>
		{@render step('Smaller pictures', '−', 1 / KEY_STEP)}
		<!-- It gives the focus back, so that the arrow keys stay for the wall -->
		<input
			type="range"
			id="wall-slider"
			aria-label="Size of the pictures"
			aria-valuetext={sizeText}
			min="0"
			max="1"
			step="0.002"
			value={placeOfSize($wallSize || WALL_SIZE)}
			oninput={(event) => zoomTo(sizeAtPlace(event.currentTarget.valueAsNumber))}
			onpointerup={(event) => event.currentTarget.blur()}
		/>
		{@render step('Larger pictures', '+', KEY_STEP)}
		<output>{sizeText}</output>
	</div>
</section>

<style>
	canvas {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: none;
		cursor: grab;
		user-select: none;
		-webkit-touch-callout: none;
	}
	canvas.dragging {
		cursor: grabbing;
	}
	.zoom {
		position: absolute;
		right: 1.5rem;
		bottom: 1.5rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		height: 2.75rem;
		padding: 0 0.5rem;
		border-radius: 0.75rem;
		background: color-mix(in srgb, var(--secondary-color) 70%, transparent);
		transition:
			opacity 0.2s,
			visibility 0.2s;
	}
	.zoom.away {
		opacity: 0;
		visibility: hidden;
	}
	.step {
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 0.5rem;
		font-size: 1.3rem;
		line-height: 1;
		cursor: pointer;
		touch-action: manipulation;
	}
	@media (hover: hover) {
		.step:hover {
			background: color-mix(in srgb, currentColor 20%, transparent);
		}
	}
	input {
		width: 13.2rem;
		accent-color: currentColor;
		touch-action: none;
	}
	output {
		min-width: 4.2rem;
		font-size: 0.85rem;
		text-align: center;
	}
	@media (pointer: coarse) {
		input {
			height: 2.75rem;
		}
	}
	@media (max-width: 640px) {
		.zoom {
			right: 1rem;
			max-width: calc(100% - 2rem);
		}
		.step {
			flex: none;
		}
		input {
			width: 9.6rem;
			min-width: 0;
			flex: 0 1 auto;
		}
	}
</style>
