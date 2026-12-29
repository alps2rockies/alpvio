<script lang="ts">
	import * as api from '$lib/index';
	import { onMount, untrack } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fade } from 'svelte/transition';
	import { configStore } from '$lib/stores/config.store';
	import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
	import { shieldPending } from '$lib/stores/shield.store';
	import { viewedPhoto, type ViewedPhoto } from '$lib/stores/viewer.store';

	const LONG_PRESS_MS = 500;
	const LONG_PRESS_MOVE = 10; // in pixels. More is not a press but a swipe.
	const GROW_MS = 300;
	const MAX_BORDER = 40; // between photos, in pixels

	let width = $state(window.innerWidth);
	let height = $state(window.innerHeight);

	// As large as fits, without cropping
	const box = $derived.by(() => {
		const ratio = $viewedPhoto?.ratio ?? 1;
		const w = Math.min(width, height * ratio);
		const h = w / ratio;
		return { left: (width - w) / 2, top: (height - h) / 2, width: w, height: h };
	});

	const placeAt = (x: number, y: number) =>
		document
			.elementsFromPoint(x, y)
			.map((element) => element.closest<HTMLElement>('[data-photo]'))
			.find((element) => element);

	// Finds the photo at a point, also under the symbols. On a border it takes one beside it, because
	// the pause symbol is often right on one.
	function photoAt(x: number, y: number): ViewedPhoto | undefined {
		const d = MAX_BORDER / 2 + 1;
		const around = [[0, 0], [-d, 0], [d, 0], [0, -d], [0, d], [-d, -d]];
		const place = around.map(([dx, dy]) => placeAt(x + dx, y + dy)).find((element) => element);
		const image = place?.querySelector<HTMLImageElement>('img:not([alt=""])');
		if (!place || !image?.naturalWidth) return;
		const ratio = image.naturalWidth / image.naturalHeight;
		let from = place.getBoundingClientRect();
		if (!$configStore.imageFill) {
			const w = Math.min(from.width, from.height * ratio);
			const h = w / ratio;
			from = new DOMRect(from.x + (from.width - w) / 2, from.y + (from.height - h) / 2, w, h);
		}
		const { left, top } = from;
		return {
			id: place.dataset.photo!,
			src: image.src,
			small: place.dataset.small !== undefined,
			ratio,
			from: { left, top, width: from.width, height: from.height }
		};
	}

	let large = $state(''); // address of the large copy, once it is loaded
	let closable = false; // the press that opened the photo must not close it

	function open(photo: ViewedPhoto) {
		closable = false;
		hidden = false;
		$viewedPhoto = photo;
		if (photo.small) loadLarge(photo);
	}

	function close() {
		$viewedPhoto = undefined;
		const old = large;
		large = '';
		if (old) window.setTimeout(() => URL.revokeObjectURL(old), 1000); // it still fades out
	}

	const request = (id: string, size = '') =>
		fetch(api.getAssetStreamUrl(id, $clientIdentifierStore) + size, {
			headers: { Authorization: 'Bearer ' + $authSecretStore }
		});

	async function loadLarge(photo: ViewedPhoto) {
		try {
			const res = await request(photo.id);
			if (!res.ok) throw new Error(`status ${res.status}`);
			const url = URL.createObjectURL(await res.blob());
			const image = new Image();
			image.src = url;
			await image.decode().catch(() => {});
			if ($viewedPhoto === photo && image.naturalWidth) large = url;
			else URL.revokeObjectURL(url);
		} catch (err) {
			console.warn('Showing the small copy:', err);
		}
	}

	// When the shield is turned on, the photo is hidden at once. It comes back only if the server still
	// gives it to this screen, because it is from the default source.
	let hidden = $state(false);
	const invisible = $derived(hidden || $shieldPending !== undefined);
	let shieldBefore = '';
	$effect.pre(() => {
		const shield = $configStore.defaultOnly ? `on ${$configStore.defaultSource}` : '';
		const pending = $shieldPending !== undefined;
		untrack(() => {
			const changed = shield !== shieldBefore;
			shieldBefore = shield;
			const photo = $viewedPhoto;
			if (!photo) return;
			if (pending) hidden = true;
			else if (shield && (changed || hidden)) check(photo);
			else hidden = false;
		});
	});

	async function check(photo: ViewedPhoto) {
		hidden = true;
		const allowed = await request(photo.id, '&size=400').then((res) => res.ok, () => false);
		if ($viewedPhoto !== photo || $shieldPending !== undefined) return;
		if (allowed) hidden = false;
		else close();
	}

	function grow(_node: Element, from: ViewedPhoto['from']) {
		const to = { ...box };
		const between = (key: keyof typeof to, t: number) => `${key}: ${from[key] + (to[key] - from[key]) * t}px;`;
		return {
			duration: GROW_MS,
			easing: cubicOut,
			css: (t: number) => (['left', 'top', 'width', 'height'] as const).map((key) => between(key, t)).join('')
		};
	}

	const inMenu = (event: Event) => !!(event.target as Element | null)?.closest?.('[data-quick-settings]');

	function onContextMenu(event: MouseEvent) {
		if ($viewedPhoto) return event.preventDefault();
		if (inMenu(event)) return;
		const photo = photoAt(event.clientX, event.clientY);
		if (!photo) return;
		event.preventDefault();
		stopPress();
		open(photo);
	}

	// Safari on iPhones and iPads sends no contextmenu event for a long press
	let press: { x: number; y: number; timer: number } | undefined;

	function stopPress() {
		window.clearTimeout(press?.timer);
		press = undefined;
	}

	function onDown(event: PointerEvent) {
		stopPress();
		if (event.pointerType !== 'touch' || !event.isPrimary || $viewedPhoto || inMenu(event)) return;
		const { clientX: x, clientY: y } = event;
		const timer = window.setTimeout(() => {
			press = undefined;
			const photo = photoAt(x, y);
			if (photo) open(photo);
		}, LONG_PRESS_MS);
		press = { x, y, timer };
	}

	function onMove(event: PointerEvent) {
		if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > LONG_PRESS_MOVE) stopPress();
	}

	function onKey(event: KeyboardEvent) {
		if (!$viewedPhoto) return;
		if (event.key === 'Escape') close();
		else if (!event.key.startsWith('Arrow')) return;
		// The slideshow behind it waits
		event.preventDefault();
		event.stopPropagation();
	}

	onMount(() => {
		const listeners = [
			['contextmenu', onContextMenu],
			['pointerdown', onDown],
			['pointermove', onMove],
			['pointerup', stopPress],
			['pointercancel', stopPress],
			['keydown', onKey]
		] as [string, (event: Event) => void][];
		for (const [name, listener] of listeners) window.addEventListener(name, listener, true);
		return () => {
			for (const [name, listener] of listeners) window.removeEventListener(name, listener, true);
			stopPress();
			close();
		};
	});
</script>

<svelte:window bind:innerWidth={width} bind:innerHeight={height} />

{#if $viewedPhoto}
	<!-- Above everything else. Escape closes it too. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		id="photo-viewer"
		class="fixed inset-0 z-1100"
		class:invisible
		onpointerdown={() => (closable = true)}
		onpointerup={(event) => event.stopPropagation()}
		onclick={() => closable && close()}
		out:fade={{ duration: 200 }}
	>
		<div class="backdrop absolute inset-0" in:fade={{ duration: GROW_MS }}></div>
		<img
			class="absolute max-w-none object-cover select-none"
			style="left: {box.left}px; top: {box.top}px; width: {box.width}px; height: {box.height}px;"
			src={large || $viewedPhoto.src}
			alt=""
			draggable="false"
			in:grow={$viewedPhoto.from}
		/>
	</div>
{/if}

<style>
	#photo-viewer {
		-webkit-touch-callout: none;
	}
	.backdrop {
		background: rgb(0 0 0 / 0.88);
	}
	:global([data-theme='day']) .backdrop {
		background: rgb(247 245 240 / 0.9);
	}
</style>
