<script lang="ts">
	import * as api from '$lib/index';
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { configStore } from '$lib/stores/config.store';
	import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
	import { applyBaseFontSize } from '$lib/hooks/useTheme';
	import { page } from '$app/state';
	import OverlayControls from '../elements/overlay-controls.svelte';
	import ErrorElement from '../elements/error-element.svelte';
	import LoadingElement from '../elements/LoadingElement.svelte';
	import { ProgressBarStatus } from '../elements/progress-bar.types';

	// A photo ready to display: its image is already downloaded and decoded
	interface Photo {
		asset: api.AssetResponseDto;
		url: string;
		span: 1 | 2; // cells it should cover, side by side
	}

	// A photo on screen, covering `span` cells from `cell` to the right
	interface Tile {
		id: number;
		cell: number;
		span: 1 | 2;
		photo: Photo;
	}

	const authsecret = page.url.searchParams.get('authsecret');
	if (authsecret && authsecret != $authSecretStore) authSecretStore.set(authsecret);
	api.init();

	const columns = $configStore.gridColumns ?? 4;
	const rows = $configStore.gridRows ?? 3;
	const changeCount = $configStore.gridChangeCount ?? 1;
	const intervalMs = ($configStore.gridInterval ?? 2) * 1000;
	const fadeMs = $derived(($configStore.transitionDuration ?? 1) * 1000);

	const cellCount = columns * rows;
	const MAX_WAITING = 8;

	let tiles: Tile[] = $state.raw([]);
	let status: ProgressBarStatus = $state(ProgressBarStatus.Playing);
	let cursorVisible = $state(false);
	let authError = $state(false);
	let failed = $state(false);
	let loading = $state(true);

	let queue: api.AssetResponseDto[] = []; // waiting to be downloaded
	let ready: Photo[] = []; // downloaded, waiting for a cell
	let filling = false;
	let fetching: Promise<void> | undefined;
	let repeats = false; // there are too few photos to fill the grid without repeating some
	let stopped = false;
	let order: number[] = []; // cells not yet changed in this round
	const busyUntil: number[] = Array(cellCount).fill(0);
	const history: { cell: number; span: 1 | 2; asset: api.AssetResponseDto }[][] = [];
	let nextId = 1;
	let sinceNarrow = 0; // photos downloaded since the last one that needs a single cell
	let goingBack = false;
	let timer: number | undefined;
	let cursorTimer: number | undefined;

	// Landscape photos take two cells, unless one cell is already as wide as the photo
	function wantedSpan(asset: api.AssetResponseDto): 1 | 2 {
		const width = asset.exifInfo?.exifImageWidth ?? 0;
		const height = asset.exifInfo?.exifImageHeight ?? 0;
		const cellShape = window.innerWidth / columns / (window.innerHeight / rows);
		return columns > 1 && width > height && width / height > cellShape * 1.05 ? 2 : 1;
	}

	async function download(asset: api.AssetResponseDto): Promise<Photo> {
		const span = wantedSpan(asset);
		const longest = Math.max((window.innerWidth / columns) * span, window.innerHeight / rows);
		const size = Math.ceil(longest * window.devicePixelRatio * 1.5); // sharp even when cropped
		const address = api.getAssetStreamUrl(asset.id, $clientIdentifierStore);
		const res = await fetch(`${address}&size=${size}`, {
			headers: { Authorization: 'Bearer ' + $authSecretStore }
		});
		if (!res.ok) throw new Error(`Photo ${asset.id}: status ${res.status}`);
		const url = URL.createObjectURL(await res.blob());
		const image = new Image();
		image.src = url;
		await image.decode();
		return { asset, url, span };
	}

	function inUse() {
		const ids = new Set(ready.map((x) => x.asset.id));
		for (const tile of tiles) ids.add(tile.photo.asset.id);
		return ids;
	}

	// Shared, so that simultaneous downloads don't each ask for a batch
	function fetchMore() {
		fetching ??= requestAssets().finally(() => (fetching = undefined));
		return fetching;
	}

	async function requestAssets() {
		const res = await api.getAssets({ clientIdentifier: $clientIdentifierStore });
		if (res.status != 200) {
			authError = res.status == 401;
			throw new Error(`Asset list: status ${res.status}`);
		}
		queue = res.data;
	}

	// Downloads photos, a few at once, while more than those on their way are needed
	async function fill(needed: () => number, onReady?: () => void) {
		if (filling) return;
		filling = true;
		try {
			let fetches = 0;
			const pending = new Set<string>();
			const worker = async () => {
				while (!stopped && pending.size < needed()) {
					const used = inUse();
					let index = queue.findIndex((x) => !used.has(x.id) && !pending.has(x.id));
					if (index < 0 && repeats && queue.length) index = 0;
					if (index < 0) {
						// Everything queued is already on screen: ask for more, within reason
						if (!fetching && ++fetches > Math.ceil(cellCount / 25) + 4) {
							if (repeats || !queue.length) return;
							repeats = true;
							fetches = 0;
							continue;
						}
						await fetchMore();
						continue;
					}
					const [asset] = queue.splice(index, 1);
					pending.add(asset.id);
					try {
						const photo = await download(asset);
						if (stopped) return URL.revokeObjectURL(photo.url);
						ready.push(photo);
						sinceNarrow = photo.span === 1 ? 0 : sinceNarrow + 1;
						fetches = 0;
						onReady?.();
					} catch (err) {
						console.warn('Skipping photo:', err);
					} finally {
						pending.delete(asset.id);
					}
				}
			};
			await Promise.all(Array.from({ length: 4 }, worker));
		} catch (err) {
			console.warn(err);
			if (loading) failed = true;
		} finally {
			filling = false;
		}
	}

	// The tile covering each cell
	function owners() {
		const covering: (Tile | undefined)[] = Array(cellCount).fill(undefined);
		for (const tile of tiles) {
			for (let i = 0; i < tile.span; i++) covering[tile.cell + i] = tile;
		}
		return covering;
	}

	// Puts photos on screen in place of the tiles they cover, and returns those tiles
	function show(added: { cell: number; span: 1 | 2; photo: Photo }[]) {
		const covered = new Set(
			added.flatMap(({ cell, span }) => (span === 2 ? [cell, cell + 1] : [cell]))
		);
		const removed = tiles.filter(
			(tile) => covered.has(tile.cell) || (tile.span === 2 && covered.has(tile.cell + 1))
		);
		tiles = [
			...tiles.filter((tile) => !removed.includes(tile)),
			...added.map((tile) => ({ ...tile, id: nextId++ }))
		];
		for (const cell of covered) busyUntil[cell] = performance.now() + fadeMs;
		// Free the old images once they have faded out
		for (const { photo } of removed) {
			window.setTimeout(() => URL.revokeObjectURL(photo.url), fadeMs + 500);
		}
		return removed;
	}

	const sameRow = (a: number, b: number) =>
		Math.floor(a / columns) === Math.floor(b / columns) && b >= 0 && b < cellCount;

	// The other cell of a pair that a two-cell photo could take, or -1
	function partner(cell: number, isFree: (cell: number) => boolean) {
		const sides = Math.random() < 0.5 ? [cell + 1, cell - 1] : [cell - 1, cell + 1];
		return sides.find((side) => sameRow(cell, side) && isFree(side)) ?? -1;
	}

	// Finds photos in `ready` that fit exactly at this cell
	function placeAt(cell: number, covering: (Tile | undefined)[], now: number) {
		const idle = (i: number) => busyUntil[i] <= now;
		const tile = covering[cell];
		const first = tile?.cell ?? cell;
		if (!idle(first) || (tile?.span === 2 && !idle(first + 1))) return;
		const narrow = ready.filter((photo) => photo.span === 1);

		// The photo that has waited longest goes first, if it fits here
		for (const photo of ready) {
			if (tile?.span === 2) {
				if (photo.span === 2) return [{ cell: first, span: 2 as const, photo }];
				if (narrow.length > 1) {
					return narrow.slice(0, 2).map((x, i) => ({ cell: first + i, span: 1 as const, photo: x }));
				}
			} else if (photo.span === 1) {
				return [{ cell, span: 1 as const, photo }];
			} else {
				const other = partner(cell, (i) => covering[i]?.span !== 2 && idle(i));
				if (other >= 0) return [{ cell: Math.min(cell, other), span: 2 as const, photo }];
				// With only wide photos, a leftover single cell would never change
				const alone = partner(cell, (i) => covering[i]?.span !== 2) < 0;
				if (alone && sinceNarrow > 20) return [{ cell, span: 1 as const, photo }];
			}
		}
	}

	// Changes photos in random places, each cell once per round; cells still fading are left alone
	function change() {
		const changed: (typeof history)[number] = [];
		let count = 0;
		for (let pass = 0; pass < 2 && count < changeCount; pass++) {
			if (pass || !order.length) {
				order = Array.from({ length: cellCount }, (_, i) => i).sort(() => Math.random() - 0.5);
			}
			for (const cell of [...order]) {
				if (count >= changeCount || !ready.length) break;
				if (!order.includes(cell)) continue; // changed together with another cell
				const added = placeAt(cell, owners(), performance.now());
				if (!added) continue;
				const used = added.map((x) => x.photo);
				ready = ready.filter((photo) => !used.includes(photo));
				for (const old of show(added)) {
					changed.push({ cell: old.cell, span: old.span, asset: old.photo.asset });
				}
				const covered = added.flatMap((x) => (x.span === 2 ? [x.cell, x.cell + 1] : [x.cell]));
				order = order.filter((x) => !covered.includes(x));
				count += added.length;
			}
			if (!ready.length) break;
		}
		if (changed.length) history.push(changed);
		if (history.length > 50) history.shift();
		stockUp();
	}

	const stockUp = () => fill(() => changeCount * 3 - ready.length);

	function schedule() {
		window.clearTimeout(timer);
		if (stopped || status === ProgressBarStatus.Paused) return;
		timer = window.setTimeout(() => {
			change();
			schedule();
		}, intervalMs);
	}

	function togglePause() {
		status =
			status === ProgressBarStatus.Paused ? ProgressBarStatus.Playing : ProgressBarStatus.Paused;
		schedule();
	}

	function next() {
		if (goingBack) return;
		change();
		schedule();
	}

	async function back() {
		if (goingBack) return;
		window.clearTimeout(timer);
		const previous = history.pop();
		if (previous) {
			goingBack = true;
			try {
				const added = await Promise.all(
					previous.map(async ({ cell, span, asset }) => ({ cell, span, photo: await download(asset) }))
				);
				if (stopped) added.forEach(({ photo }) => URL.revokeObjectURL(photo.url));
				else show(added);
			} catch (err) {
				console.warn(err);
			} finally {
				goingBack = false;
			}
		}
		schedule();
	}

	// Puts downloaded photos into empty cells. Wide ones wait a little for two free neighbours.
	function fillEmptyCells(waiting: number) {
		for (;;) {
			const covering = owners();
			const empty = (cell: number) => sameRow(cell, cell) && !covering[cell];
			const free = covering.flatMap((tile, cell) => (tile ? [] : [cell]));
			if (!free.length || !ready.length) return;
			const pair = free.find((cell) => sameRow(cell, cell + 1) && empty(cell + 1));
			const alone = free.find(
				(cell) =>
					!(sameRow(cell, cell + 1) && empty(cell + 1)) &&
					!(sameRow(cell, cell - 1) && empty(cell - 1))
			);
			let index = ready.findIndex((photo) => photo.span === 1 || pair !== undefined);
			if (index < 0) {
				if (ready.length <= waiting) return;
				index = 0;
			}
			const [photo] = ready.splice(index, 1);
			const wide = photo.span === 2 && pair !== undefined;
			show([{ cell: wide ? pair : (alone ?? free[0]), span: wide ? 2 : 1, photo }]);
			loading = false;
		}
	}

	// Fill the screen as photos arrive, then start changing them
	async function start() {
		const emptyCells = () => owners().filter((tile) => !tile).length;
		await fill(emptyCells, () => fillEmptyCells(MAX_WAITING));
		if (stopped) return;
		fillEmptyCells(0);
		if (!tiles.length) failed = true;
		loading = false;
		await stockUp();
		schedule();
	}

	// Keeps the old photo in place while the new one fades in over it
	function hold(_node: Element, { duration }: { duration: number }) {
		return { duration };
	}

	function showCursor() {
		cursorVisible = true;
		window.clearTimeout(cursorTimer);
		cursorTimer = window.setTimeout(() => (cursorVisible = false), 2000);
	}

	$effect(() => applyBaseFontSize($configStore.baseFontSize));

	onMount(() => {
		window.addEventListener('mousemove', showCursor);
		window.addEventListener('click', showCursor);

		const retry = window.setInterval(() => {
			if (failed) window.location.reload();
		}, 30000);

		// Reload when the settings are changed on the admin page
		const settings = window.setInterval(async () => {
			try {
				const res = await api.getConfig({ clientIdentifier: $clientIdentifierStore });
				if (res.status == 200 && JSON.stringify(res.data) !== JSON.stringify($configStore)) {
					window.location.reload();
				}
			} catch {
				// Server unreachable; try again next time
			}
		}, 60000);

		start();

		return () => {
			stopped = true;
			window.removeEventListener('mousemove', showCursor);
			window.removeEventListener('click', showCursor);
			window.clearTimeout(timer);
			window.clearTimeout(cursorTimer);
			window.clearInterval(retry);
			window.clearInterval(settings);
			for (const photo of [...tiles.map((tile) => tile.photo), ...ready]) {
				URL.revokeObjectURL(photo.url);
			}
		};
	});
</script>

<section class="fixed grid h-dvh-safe w-screen bg-frame-secondary" class:cursor-none={!cursorVisible}>
	{#if failed}
		<ErrorElement {authError} message={authError ? '' : 'No photos could be loaded.'} />
	{:else}
		<div
			id="image_grid"
			class="absolute isolate grid h-dvh-safe w-screen gap-0.5 overflow-hidden"
			style="grid-template-columns: repeat({columns}, minmax(0, 1fr));
				grid-template-rows: repeat({rows}, minmax(0, 1fr));"
		>
			{#each tiles as { id, cell, span, photo } (id)}
				<!-- A newer photo is stacked above the one it replaces, which stays until the fade ends -->
				<div
					class="min-h-0 min-w-0 overflow-hidden bg-frame-secondary"
					style="grid-row: {Math.floor(cell / columns) + 1};
						grid-column: {(cell % columns) + 1} / span {span}; z-index: {id};"
					data-span={span}
					in:fade={{ duration: fadeMs }}
					out:hold={{ duration: fadeMs }}
				>
					<img
						class="h-full w-full {$configStore.imageFill ? 'object-cover' : 'object-contain'}"
						src={photo.url}
						alt={photo.asset.originalFileName}
					/>
				</div>
			{/each}
		</div>
		{#if loading}
			<LoadingElement />
		{/if}
		<OverlayControls
			{next}
			{back}
			pause={togglePause}
			bind:status
			overlayVisible={cursorVisible}
		/>
	{/if}
</section>
