<script lang="ts">
	import * as api from '$lib/index';
	import { onMount, tick, untrack } from 'svelte';
	import { mdiArrowUp, mdiFolderOutline, mdiImageBrokenVariant, mdiInformationVariant } from '@mdi/js';
	import Icon from '../elements/icon.svelte';
	import CacheMessage from '../elements/cache-message.svelte';
	import { galleryLayout, maxSize, MIN_SIZE, tilesBetween } from '$lib/constants/gallery';
	import { galleryState, goBackTo, onStep, push } from '$lib/hooks/galleryHistory';
	import { MAC_NOTCH } from '$lib/constants/pinch';
	import { configStore } from '$lib/stores/config.store';
	import { galleryOpen, removedPhotos, viewedPhoto } from '$lib/stores/viewer.store';
	import { Thumbnails } from './thumbnails';

	const IDLE_MS = 5 * 60000; // without any input, the slideshow goes on
	const RETRY_MS = 3000; // while the server is still looking for photos
	const SAVE_MS = 500;
	const MIN_NAMED = 60; // smaller photos have no room for their name, in pixels
	const PINCH_STEP = Math.log(1.18);
	const TOUCHPAD_STEP = 40; // in pixels

	let folder: api.GalleryFolder = $state.raw({ path: [], folders: [], photos: [] });
	let id = ''; // of the folder on screen, or empty for the top
	let loaded = $state(false);
	let message = $state('');
	let waiting = $state(false);
	let request = 0;
	let stopped = false;
	let retryTimer: number | undefined;
	const places = new Map<string, number>(); // how far each folder was scrolled

	const thumbnails = new Thumbnails((value) => (waiting = value));

	let list: HTMLElement;
	let crumbs: HTMLElement;
	let width = $state(0);
	let height = $state(0);
	let scrolled = $state(0);

	let size = $state($configStore.gallerySize ?? 8);
	const largest = $derived(maxSize(width, height));
	const shownSize = $derived(Math.min(size, largest));
	const layout = $derived(galleryLayout(shownSize, folder.folders.length, folder.photos.length, width, height));
	const between = (section: number) => tilesBetween(layout.sections[section], scrolled - height / 2, scrolled + height * 2);
	const folderTiles = $derived(between(0));
	const photoTiles = $derived(between(1));

	async function show(wanted: string, keepPlace = false) {
		window.clearTimeout(retryTimer);
		const current = ++request;
		const isOld = () => stopped || current !== request;
		try {
			const answer = await api.getGalleryFolder(wanted);
			if (isOld()) return;
			message = '';
			if (!answer.folders.length && !answer.photos.length) {
				const { problem, looking } = await api.getProblem();
				if (isOld()) return;
				message = problem || 'There are no photos here.';
				if (looking) retryTimer = window.setTimeout(() => show(wanted, true), RETRY_MS);
			}
			const place = keepPlace ? list.scrollTop : (places.get(wanted) ?? 0);
			if (!keepPlace && loaded) places.set(id, list.scrollTop);
			folder = answer;
			id = wanted;
			loaded = true;
			await tick();
			list.scrollTop = scrolled = place;
			crumbs.scrollLeft = crumbs.scrollWidth;
			if (!list.contains(document.activeElement)) list.focus({ preventScroll: true });
		} catch (err) {
			if (isOld()) return;
			// The last photo of the folder may have been deleted
			if (keepPlace && folder.path.length > 1) return goUp();
			message = (err as Error).message;
			loaded = true;
		}
	}

	// Folders open by going through the history, which has one entry for each folder of the path
	const open = (wanted: string) => push({ folder: wanted }).then(() => show(wanted));
	const goUp = () => folder.path.length > 1 && goBackTo(folder.path.length - 1);

	function onHistory() {
		const { gallery, folder: wanted = '' } = galleryState();
		if (!gallery) $galleryOpen = false;
		else if (wanted !== id) show(wanted);
	}

	// Photos were deleted or put back
	let removedBefore = $removedPhotos;
	$effect(() => {
		const removed = $removedPhotos;
		if (removed === removedBefore) return;
		removedBefore = removed;
		untrack(() => show(id, true));
	});

	// What is in the middle of the screen stays there when the tiles change their size
	async function keepMiddle(change: () => void) {
		const middle = list.scrollTop + height / 2;
		const atTop = !list.scrollTop;
		const at = layout.sections[1].count && middle >= layout.sections[1].top ? 1 : 0;
		const before = layout.sections[at];
		const row = (middle - before.top) / (before.height || 1);
		change();
		await tick();
		const after = layout.sections[at];
		list.scrollTop = atTop ? 0 : after.top + row * after.height - height / 2;
		scrolled = list.scrollTop;
	}

	let saveTimer: number | undefined;

	/** More than 0 is for more and smaller photos */
	function zoom(steps: number, from = shownSize) {
		const wanted = Math.max(MIN_SIZE, Math.min(largest, from + steps));
		if (wanted === shownSize) return;
		keepMiddle(() => (size = wanted));
		saveSoon();
	}

	// Larger photos are to the right
	function onSlider(event: Event & { currentTarget: HTMLInputElement }) {
		zoom(MIN_SIZE + largest - event.currentTarget.valueAsNumber, 0); // from 0, so it is the size itself
	}

	let names = $state($configStore.galleryNames !== false);

	function toggleNames() {
		names = !names;
		saveSoon();
	}

	function saveSoon() {
		window.clearTimeout(saveTimer);
		saveTimer = window.setTimeout(save, SAVE_MS);
	}

	async function save() {
		saveTimer = undefined;
		try {
			configStore.ps(await api.saveDeviceSettings({ gallerySize: size, galleryNames: names }));
		} catch (err) {
			console.warn('Could not save the size and names:', err);
		}
	}

	// The wheel scrolls, and with Control it zooms. Pinching on a touchpad arrives as that too, in small steps.
	let turned = 0;
	function onWheel(event: WheelEvent) {
		if (!event.ctrlKey || $viewedPhoto || inMenu(event)) return;
		event.preventDefault(); // or the browser would zoom the page
		const isMouse =
			event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL || Math.abs(event.deltaY) >= 30 || event.deltaY % MAC_NOTCH === 0;
		if (isMouse) return zoom(Math.sign(event.deltaY));
		if (turned * event.deltaY < 0) turned = 0;
		turned += event.deltaY * 4; // a pinch sends only a few pixels
		const steps = Math.trunc(turned / TOUCHPAD_STEP);
		turned -= steps * TOUCHPAD_STEP;
		if (steps) zoom(steps);
	}

	const inMenu = (event: Event) => !!(event.target as Element | null)?.closest?.('[data-quick-settings]');

	// Two fingers zoom. Touch events, because pointer events end once a finger scrolls.
	let pinch: { distance: number; size: number } | undefined;
	const distance = ([a, b]: TouchList) => Math.max(40, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));

	function onTouch(event: TouchEvent) {
		if (event.touches.length !== 2 || $viewedPhoto || inMenu(event)) return (pinch = undefined);
		if (event.cancelable) event.preventDefault();
		if (!pinch) return (pinch = { distance: distance(event.touches), size: shownSize });
		zoom(-Math.trunc(Math.log(distance(event.touches) / pinch.distance) / PINCH_STEP), pinch.size);
	}

	function onKey(event: KeyboardEvent) {
		if ($viewedPhoto || event.defaultPrevented || inMenu(event)) return;
		if (event.key.startsWith('Arrow')) return event.stopPropagation(); // they scroll, and aren't for the slideshow
		if (event.ctrlKey || event.altKey || event.metaKey) return;
		if (event.key === 'Escape' && !document.getElementById('quick-settings')) $galleryOpen = false;
		else if (event.key === 'Backspace') goUp();
		else if (event.key === '+') zoom(-1);
		else if (event.key === '-') zoom(1);
	}

	let idleTimer: number | undefined;
	function onInput() {
		window.clearTimeout(idleTimer);
		idleTimer = window.setTimeout(() => ($galleryOpen = false), IDLE_MS);
	}

	// Buttons don't take the focus, so that the space bar stays for the shield
	const keepFocus = (event: MouseEvent) => event.preventDefault();

	function thumbnail(place: HTMLElement, tile: { photo: string; size: number }) {
		const image = place.querySelector('img')!;
		let current = '';
		let cancel: (() => void) | undefined;
		const isVisible = () => {
			const { top, bottom } = place.getBoundingClientRect();
			return bottom > 0 && top < window.innerHeight;
		};
		function update({ photo, size: pixels }: typeof tile) {
			const copy = pixels * window.devicePixelRatio > 400 ? 800 : 400;
			if (current === `${photo} ${copy}`) return;
			current = `${photo} ${copy}`;
			const before = cancel;
			cancel = thumbnails.want(photo, copy, isVisible, (url) => {
				if (url) image.src = url;
				else if (!image.src) place.dataset.broken = '';
			});
			before?.();
		}
		image.onload = () => (image.style.opacity = '1');
		update(tile);
		return { update, destroy: () => cancel?.() };
	}

	onMount(() => {
		const inputs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'];
		for (const name of inputs) window.addEventListener(name, onInput, { capture: true, passive: true });
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('wheel', onWheel, { capture: true, passive: false });
		const touches = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
		for (const name of touches) window.addEventListener(name, onTouch, { capture: true, passive: false });
		onInput();
		if (galleryState().gallery) goBackTo(1); // the shield has changed
		else push({ folder: '' });
		show('');
		const stopSteps = onStep(onHistory);
		return () => {
			stopped = true;
			stopSteps();
			for (const name of inputs) window.removeEventListener(name, onInput, true);
			window.removeEventListener('keydown', onKey, true);
			window.removeEventListener('wheel', onWheel, true);
			for (const name of touches) window.removeEventListener(name, onTouch, true);
			window.clearTimeout(idleTimer);
			window.clearTimeout(retryTimer);
			if (saveTimer) {
				window.clearTimeout(saveTimer);
				save();
			}
			thumbnails.end();
		};
	});

	// Turning the device or resizing the window
	let measured: { width: number; height: number } | undefined;
	function onResize(entry: { width: number; height: number }) {
		if (!measured) [width, height] = [entry.width, entry.height];
		else keepMiddle(() => ([width, height] = [entry.width, entry.height]));
		measured = entry;
	}

	function resizing(node: HTMLElement) {
		const observer = new ResizeObserver(() => onResize({ width: node.clientWidth, height: node.clientHeight }));
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}
</script>

<section id="gallery" class="fixed inset-0 z-150 flex flex-col bg-frame-secondary text-frame-primary" aria-label="Gallery">
	<!-- The symbol for deleted photos, the close button and the menu button are over its corners -->
	<header>
		<div class="way">
		{#if folder.path.length > 1}
			<button type="button" id="gallery-up" class="tool" aria-label="One folder up" title="One folder up" onmousedown={keepFocus} onclick={goUp}>
				<Icon path={mdiArrowUp} size="1.4rem" ariaHidden />
			</button>
		{/if}
		<nav bind:this={crumbs} aria-label="Folders above">
			{#each folder.path as { id, name }, i (id)}
				{#if i}<span aria-hidden="true" class="opacity-60">/</span>{/if}
				{#if i < folder.path.length - 1}
					<button type="button" class="crumb" onmousedown={keepFocus} onclick={() => goBackTo(i + 1)}>{name}</button>
				{:else}
					<span class="crumb" aria-current="page">{name}</span>
				{/if}
			{:else}
				<span class="crumb">{loaded ? 'All sources' : ''}</span>
			{/each}
		</nav>
		</div>
		<div class="zoom">
			<!-- It gives the focus back, so that the space bar stays for the shield -->
			<input
				type="range"
				id="gallery-size"
				aria-label="Size of the photos"
				min={MIN_SIZE}
				max={largest}
				value={MIN_SIZE + largest - shownSize}
				oninput={onSlider}
				onpointerup={() => list.focus({ preventScroll: true })}
			/>
			<button
				type="button"
				id="gallery-names"
				class="tool"
				aria-label="Show the names"
				title="Show the names"
				aria-pressed={names}
				onmousedown={keepFocus}
				onclick={toggleNames}
			>
				<Icon path={mdiInformationVariant} size="1.4rem" ariaHidden />
			</button>
		</div>
	</header>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={list}
		use:resizing
		id="gallery-list"
		tabindex="-1"
		class="relative min-h-0 flex-auto overflow-x-hidden overflow-y-scroll overscroll-contain outline-none"
		onscroll={() => (scrolled = list.scrollTop)}
	>
		<div class="relative" style="height: {layout.height}px">
			{#each folderTiles as { index, x, y } (folder.folders[index].id)}
				{@const { id, name, count, cover } = folder.folders[index]}
				{@const { tile } = layout.sections[0]}
				<button
					type="button"
					class="tile"
					data-folder={id}
					style="left: {x}px; top: {y}px; width: {tile}px; height: {tile}px;"
					title={name}
					use:thumbnail={{ photo: cover, size: tile }}
					onmousedown={keepFocus}
					onclick={() => open(id)}
				>
					<img alt="" draggable="false" />
					<span class="name">
						<Icon path={mdiFolderOutline} size="1.1rem" class="flex-none" ariaHidden />
						<span class="min-w-0 flex-auto truncate">{names ? name : ''}</span>
						<span class="flex-none opacity-80">{count.toLocaleString()}</span>
					</span>
				</button>
			{/each}
			{#each photoTiles as { index, x, y } (folder.photos[index].id)}
				{@const { id, name } = folder.photos[index]}
				{@const { tile } = layout.sections[1]}
				<div
					class="tile"
					role="button"
					tabindex="0"
					data-photo={id}
					style="left: {x}px; top: {y}px; width: {tile}px; height: {tile}px;"
					title={name}
					use:thumbnail={{ photo: id, size: tile }}
				>
					<span class="broken"><Icon path={mdiImageBrokenVariant} size="1.6rem" ariaHidden /></span>
					<img alt={name} draggable="false" />
					{#if names && tile >= MIN_NAMED}<span class="name photo"><span class="min-w-0 truncate">{name}</span></span>{/if}
				</div>
			{/each}
		</div>
		{#if message}<p role="status" class="absolute inset-x-6 top-1/3 text-center text-lg">{message}</p>{/if}
	</div>
	<!-- The transform puts the message below the header instead of over it -->
	<div class="message"><CacheMessage {waiting} /></div>
</section>

<style>
	#gallery {
		--row: 3.6rem;
	}
	header {
		display: flex;
		flex: none;
		align-items: center;
		height: var(--row);
		padding: 0 6.6rem 0 3.6rem;
	}
	.way {
		display: flex;
		flex: auto;
		align-items: center;
		min-width: 0;
	}
	nav {
		display: flex;
		flex: auto;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
		overflow-x: auto;
		scrollbar-width: none;
		white-space: nowrap;
	}
	.zoom {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.75rem;
		padding-left: 0.75rem;
	}
	.crumb {
		padding: 0.4rem 0.3rem;
		line-height: 1.6;
	}
	button.crumb {
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.tool {
		display: grid;
		flex: none;
		width: 2.1rem;
		height: 2.1rem;
		place-items: center;
		border-radius: 0.5rem;
		cursor: pointer;
	}
	.tool:hover,
	.tool[aria-pressed='true'] {
		background: color-mix(in srgb, currentColor 20%, transparent);
	}
	#gallery-size {
		flex: auto;
		width: 11rem;
		min-width: 0;
		accent-color: currentColor;
		touch-action: none;
	}
	/* Large enough for a finger, like the sliders in the quick menu */
	@media (pointer: coarse) {
		#gallery-size {
			height: 2.75rem;
		}
	}
	.tile {
		position: absolute;
		overflow: hidden;
		cursor: pointer;
		-webkit-touch-callout: none;
		user-select: none;
		background: color-mix(in srgb, currentColor 12%, transparent);
	}
	.tile:focus-visible {
		outline: 3px solid currentColor;
		outline-offset: -3px;
	}
	.tile img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		opacity: 0;
		transition: opacity 0.12s;
	}
	.broken {
		position: absolute;
		inset: 0;
		display: none;
		place-items: center;
		opacity: 0.5;
	}
	.tile:global([data-broken]) .broken {
		display: grid;
	}
	.name {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 1.4rem 0.5rem 0.4rem;
		background: linear-gradient(transparent, rgb(0 0 0 / 75%));
		color: #fff;
		font-size: 0.85rem;
		text-align: left;
	}
	.name.photo {
		padding: 1rem 0.35rem 0.25rem;
		font-size: 0.7rem;
		pointer-events: none;
	}
	.message {
		position: absolute;
		inset: var(--row) 0 auto;
		height: 0;
		transform: translateZ(0);
	}
	/* The way to the folder gets its own line */
	@media (max-width: 640px) {
		header {
			flex-wrap: wrap;
			height: calc(var(--row) + 2.6rem);
		}
		.way {
			flex: 0 0 calc(100% + 9rem);
			order: 1;
			height: 2.6rem;
			margin-left: -3rem;
		}
		.zoom {
			flex: 1 1 0;
			min-width: 0;
			height: var(--row);
			padding-left: 0;
		}
		#gallery-size {
			width: 5rem;
		}
		.message {
			top: calc(var(--row) + 2.6rem);
		}
	}
</style>
