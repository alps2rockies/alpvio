<script lang="ts">
	import * as api from '$lib/index';
	import { onMount, untrack } from 'svelte';
	import CacheMessage from '$lib/components/elements/cache-message.svelte';
	import { frameShape } from '$lib/constants/grid';
	import { isMouseWheel, wheelClicks } from '$lib/constants/pinch';
	import { limitSize, placeOfSize, sizeAtPlace, Wall, WALL_SIZE, wallFrame, wrap } from '$lib/constants/wall';
	import { configStore } from '$lib/stores/config.store';
	import { galleryOpen, holdingShield, menuButtonShown, removedPhotos, videosLeaving, viewedPhoto, viewedVideo, wallPhotos, wallSize, wheelTaken, type ViewedPhoto } from '$lib/stores/viewer.store';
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
	// It moves slowly by itself: how far in a second, in parts of the longer side of the screen
	const DRIFT = 0.016;
	const DRIFT_TURNS_S = [15, 25]; // until it takes another direction
	const TURN_MS = 3000; // about, for the curve to it
	const DRIFT_ZOOM = 0.1; // larger and smaller than the chosen size
	const DRIFT_ZOOM_MS = 50_000; // both ways
	const CRAWL = 0.28; // on the way from standing still to full speed. It is about a fifth of the speed, while somebody uses the wall.
	const FASTER_MS = 4000; // from there to the full speed
	const SLOWER_MS = 1500; // and back
	const REST_MS = 500; // after the last input
	const CURSOR_HIDE_MS = 2000; // the same as in the slideshow
	const LOOK_AGAIN_MS = 200; // whether a menu is still open
	const DRIFT_LOAD_MS = 400;
	const SLOW_MS = 24; // for a frame. Then it does without the zoom, and after that it draws every second one.
	const FRAMES_TIMED = 120;
	const BUDGET = (isTouchDevice ? 180 : 360) * 1e6; // bytes of pictures in memory

	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D;
	let wall: Wall | undefined;
	let images: WallImages | undefined;
	let version = '';
	let found: { ids: string[]; videos: Set<string> } = { ids: [], videos: new Set() };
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
			const now = await api.getWall(version);
			if (stopped) return;
			if (now) {
				version = now.version;
				found = now;
				show();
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

	function show() {
		const { videos } = found;
		const ids = $videosLeaving.size ? found.ids.filter((id) => !$videosLeaving.has(id)) : found.ids;
		if (!ids.length) {
			images?.end();
			wall = images = undefined;
			return changed();
		}
		const change = wall?.update(ids);
		if (wall && images && change) images.setWall(wall, videos, change);
		else {
			const { ratio } = frameShape($configStore);
			wall = new Wall(ids, view.width / view.height / ratio);
			if (images) images.setWall(wall, videos);
			else images = new WallImages(wall, videos, $state.snapshot($configStore), view.density, BUDGET, draw);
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
		if (!$videosLeaving.size && !found.videos.size) return;
		untrack(show);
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
	function changed(wait = LOAD_MS) {
		draw();
		if (lookTimer) return;
		lookTimer = window.setTimeout(look, Math.max(0, lookedAt + wait - performance.now()));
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
		const drifting = drift(passed);
		if (drifting && tooSlow >= 2 && (skipped = !skipped)) return draw();

		const size = goal * zoomed;
		if (view.size !== size) {
			const left = Math.log(size / view.size) * Math.exp(-passed / ZOOM_MS);
			setSize(Math.abs(left) < 0.0001 ? size : size / Math.exp(left), drifting ? { x: 0, y: 0 } : around);
			moving = !drifting;
		}
		view.detail = zoomed === 1 ? undefined : view.size / zoomed;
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
		if (images) waiting = !images.draw(ctx, view, drifting, drifting && tooSlow > 0);
		else ctx.clearRect(0, 0, canvas.width, canvas.height);
		if (moving || drifting) changed(moving ? LOAD_MS : DRIFT_LOAD_MS);
	}

	// ---- Moving by itself

	let pace = 0; // from 0 to 1, while it starts and stops
	let heading = Math.random() * 2 * Math.PI;
	let headingTo = heading;
	let turnIn = 0; // ms
	let zoomed = 1; // times the chosen size
	let zoomPhase = 0;
	let resting = false; // somebody uses the wall, so it only crawls
	let restTimer: number | undefined;
	let tooSlow = 0;
	let skipped = false;
	let times: number[] = [];

	/** The next step of it. Returns whether it moves. */
	function drift(passed: number) {
		const wanted = !!$configStore.wallMotion;
		const free = wanted && !covered && !!wall && !keys.size && !gliding && !pointers.size;
		const goes = free && !resting;
		const aim = goes ? 1 : free ? CRAWL : 0;
		if (!wanted) zoomed = 1;
		const change = (1 - CRAWL) * passed;
		pace = covered ? 0 : pace < aim ? Math.min(aim, pace + change / FASTER_MS) : Math.max(aim, pace - change / SLOWER_MS);
		if (!aim && !pace) {
			times = [];
			return false;
		}
		const strength = pace * pace * (3 - 2 * pace);
		turnIn -= passed;
		if (turnIn <= 0) {
			const [least, most] = DRIFT_TURNS_S;
			turnIn = 1000 * (least + Math.random() * (most - least));
			headingTo = heading + (Math.random() < 0.5 ? -1 : 1) * Math.PI * (1 / 3 + Math.random() / 2);
		}
		heading += (headingTo - heading) * (1 - Math.exp(-passed / TURN_MS));
		const way = (strength * passed * DRIFT * Math.max(view.width, view.height)) / 1000;
		moveBy(way * Math.cos(heading), way * Math.sin(heading));
		if (wanted && !tooSlow) {
			zoomPhase += (strength * passed * 2 * Math.PI) / DRIFT_ZOOM_MS;
			zoomed = (1 + DRIFT_ZOOM) ** Math.sin(zoomPhase);
		}
		if (goes && tooSlow < 2) {
			times.push(passed);
			if (times.length >= FRAMES_TIMED) {
				if (times.sort((a, b) => a - b)[FRAMES_TIMED / 2] > SLOW_MS) tooSlow++;
				times = [];
			}
		}
		return true;
	}

	const menuIsOpen = () => !!document.querySelector('#quick-settings, #filter-menu, #mode-list');

	/** Goes on a moment after the last input, once no menu is open */
	function goOn() {
		window.clearTimeout(restTimer);
		if (!resting) return;
		const wait = restedAt + REST_MS - performance.now();
		if (wait > 0 || menuIsOpen()) {
			restTimer = window.setTimeout(goOn, Math.max(LOOK_AGAIN_MS, wait));
			return;
		}
		resting = false;
		start();
	}

	function rest() {
		resting = true;
		restedAt = performance.now();
		goOn();
	}

	let restedAt = -Infinity;
	// The cursor goes away when it doesn't move, but not in a menu or while it holds the wall
	let cursorHidden = $state(false);
	let cursorTimer: number | undefined;
	let cursorAt = '';

	function showCursor(event?: MouseEvent) {
		if (event?.type === 'mousemove') {
			// Browsers also report movement when only what is under it changes
			const at = `${event.screenX},${event.screenY}`;
			if (at === cursorAt) return;
			cursorAt = at;
		}
		cursorHidden = false;
		window.clearTimeout(cursorTimer);
		cursorTimer = window.setTimeout(() => {
			if (pointers.size || menuIsOpen()) showCursor();
			else cursorHidden = true;
		}, CURSOR_HIDE_MS);
	}

	let justOn = false; // the switch was just used, so what happens in the menu doesn't stop it
	let mouseAt = '';
	function onInput(event: Event) {
		if (!$configStore.wallMotion) return;
		if (justOn && (event.target as Element | null)?.closest?.('[data-quick-settings]')) return;
		if (event.type === 'pointermove') {
			const { screenX, screenY } = event as PointerEvent;
			const at = `${screenX},${screenY}`;
			if (at === mouseAt) return;
			mouseAt = at;
		}
		justOn = false;
		rest();
	}

	let wasOn = untrack(() => !!$configStore.wallMotion);
	$effect(() => {
		const isOn = !!$configStore.wallMotion;
		if (isOn && !wasOn) {
			justOn = true;
			resting = false;
		}
		wasOn = isOn;
		// Also when what was over the wall is closed
		if (isOn && !covered) untrack(start);
	});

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
		pace = 0;
		goal = $wallSize = limitSize(view.size / zoomed);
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
			goal = $wallSize = limitSize(((view.size / zoomed) * now.distance) / old.distance);
			setSize(goal * zoomed, fromMiddle(now.middle));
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
		if (!gliding) stop();
		start();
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
		const picked = images.pick(column, row);
		if (!picked) return;
		const { id, src, ratio } = picked;
		const fits = (ratio > width / height) !== !!$configStore.imageFill;
		const [w, h] = fits ? [width, width / ratio] : [height * ratio, height];
		const left = view.width / 2 + (column - view.x) * across + (width - w) / 2;
		const top = view.height / 2 + (row - view.y) * down + (height - h) / 2;
		pointers.clear(); // or a finger that is still down would go on moving it
		return { id, src, ratio, from: { left, top, width: w, height: h }, video: found.videos.has(id) };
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
		const inputs = ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown'];
		for (const name of inputs) window.addEventListener(name, onInput, { capture: true, passive: true });
		showCursor();
		window.addEventListener('mousemove', showCursor);
		window.addEventListener('click', showCursor);
		window.addEventListener('wheel', onWheel, { capture: true, passive: false });
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('keyup', onKeyUp, true);
		const leave = () => keys.clear();
		window.addEventListener('blur', leave);
		return () => {
			stopped = true;
			wallPhotos.at = undefined;
			for (const name of inputs) window.removeEventListener(name, onInput, true);
			window.removeEventListener('mousemove', showCursor);
			window.removeEventListener('click', showCursor);
			window.removeEventListener('wheel', onWheel, true);
			window.removeEventListener('keydown', onKey, true);
			window.removeEventListener('keyup', onKeyUp, true);
			window.removeEventListener('blur', leave);
			cancelAnimationFrame(frameAsked);
			for (const timer of [refreshTimer, lookTimer, sliderTimer, restTimer, cursorTimer]) window.clearTimeout(timer);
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
		class:cursor-hidden={cursorHidden}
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
	canvas.cursor-hidden {
		cursor: none;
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
