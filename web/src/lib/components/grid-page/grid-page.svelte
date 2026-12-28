<script lang="ts">
	import * as api from '$lib/index';
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { configStore } from '$lib/stores/config.store';
	import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
	import { applyBaseFontSize, applyFrameColors } from '$lib/hooks/useTheme';
	import { page } from '$app/state';
	import OverlayControls from '../elements/overlay-controls.svelte';
	import ErrorElement from '../elements/error-element.svelte';
	import LoadingElement from '../elements/LoadingElement.svelte';
	import { ProgressBarStatus } from '../elements/progress-bar.types';

	// A photo ready to display: its image is already downloaded and decoded
	interface Photo {
		asset: api.AssetResponseDto;
		url: string;
	}

	const authsecret = page.url.searchParams.get('authsecret');
	if (authsecret && authsecret != $authSecretStore) authSecretStore.set(authsecret);
	api.init();

	const columns = $configStore.gridColumns ?? 4;
	const rows = $configStore.gridRows ?? 3;
	const changeCount = $configStore.gridChangeCount ?? 1;
	const intervalMs = ($configStore.gridInterval ?? 2) * 1000;
	const fadeMs = $derived(($configStore.transitionDuration ?? 1) * 1000);

	let cells: (Photo | null)[] = $state(Array(columns * rows).fill(null));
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
	const busyUntil: number[] = Array(columns * rows).fill(0);
	const history: { cell: number; asset: api.AssetResponseDto }[][] = [];
	let timer: number | undefined;
	let cursorTimer: number | undefined;

	async function download(asset: api.AssetResponseDto): Promise<Photo> {
		const cell = Math.max(window.innerWidth / columns, window.innerHeight / rows);
		const size = Math.ceil(cell * window.devicePixelRatio * 1.5); // sharp even when cropped
		const address = api.getAssetStreamUrl(asset.id, $clientIdentifierStore);
		const res = await fetch(`${address}&size=${size}`, {
			headers: { Authorization: 'Bearer ' + $authSecretStore }
		});
		if (!res.ok) throw new Error(`Photo ${asset.id}: status ${res.status}`);
		const url = URL.createObjectURL(await res.blob());
		const image = new Image();
		image.src = url;
		await image.decode();
		return { asset, url };
	}

	function inUse() {
		const ids = new Set(ready.map((x) => x.asset.id));
		for (const photo of cells) if (photo) ids.add(photo.asset.id);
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

	// Keep `wanted` photos downloaded ahead of time, a few requests at once
	async function fill(wanted: number, onReady?: () => void) {
		if (filling) return;
		filling = true;
		try {
			let fetches = 0;
			const pending = new Set<string>();
			const worker = async () => {
				while (!stopped && ready.length + pending.size < wanted) {
					const used = inUse();
					let index = queue.findIndex((x) => !used.has(x.id) && !pending.has(x.id));
					if (index < 0 && repeats && queue.length) index = 0;
					if (index < 0) {
						// Everything queued is already on screen: ask for more, within reason
						if (!fetching && ++fetches > Math.ceil((columns * rows) / 25) + 4) {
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

	function show(cell: number, photo: Photo) {
		const old = cells[cell];
		cells[cell] = photo;
		busyUntil[cell] = performance.now() + fadeMs;
		// Free the old image once it has faded out
		if (old) window.setTimeout(() => URL.revokeObjectURL(old.url), fadeMs + 500);
	}

	// Random cells, each changed once per round; cells still fading are left alone
	function pickCells(count: number) {
		const picked: number[] = [];
		const now = performance.now();
		for (let pass = 0; pass < 2 && picked.length < count; pass++) {
			if (!order.length) {
				order = cells.map((_, i) => i).sort(() => Math.random() - 0.5);
			}
			order = order.filter((cell) => {
				if (picked.length >= count || picked.includes(cell) || busyUntil[cell] > now) return true;
				picked.push(cell);
				return false;
			});
			if (picked.length < count && pass === 0) order = [];
		}
		return picked;
	}

	function change() {
		const changed: (typeof history)[number] = [];
		for (const cell of pickCells(Math.min(changeCount, ready.length))) {
			const old = cells[cell];
			show(cell, ready.shift()!);
			if (old) changed.push({ cell, asset: old.asset });
		}
		if (changed.length) history.push(changed);
		if (history.length > 50) history.shift();
		fill(changeCount * 3);
	}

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
		change();
		schedule();
	}

	async function back() {
		window.clearTimeout(timer);
		const previous = history.pop();
		if (previous) {
			await Promise.all(
				previous.map(async ({ cell, asset }) => {
					try {
						show(cell, await download(asset));
					} catch (err) {
						console.warn(err);
					}
				})
			);
		}
		schedule();
	}

	// Fill the screen as photos arrive, then start changing them
	async function start() {
		let cell = 0;
		await fill(cells.length, () => {
			while (ready.length && cell < cells.length) show(cell++, ready.shift()!);
			loading = false;
		});
		if (cell === 0) failed = true;
		loading = false;
		await fill(changeCount * 3);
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

	$effect(() => applyFrameColors($configStore));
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
			for (const photo of [...cells, ...ready]) if (photo) URL.revokeObjectURL(photo.url);
		};
	});
</script>

<section class="fixed grid h-dvh-safe w-screen bg-black" class:cursor-none={!cursorVisible}>
	{#if failed}
		<ErrorElement {authError} message={authError ? '' : 'No photos could be loaded.'} />
	{:else}
		<div
			id="image_grid"
			class="absolute grid h-dvh-safe w-screen gap-0.5 overflow-hidden"
			style="grid-template-columns: repeat({columns}, minmax(0, 1fr));
				grid-template-rows: repeat({rows}, minmax(0, 1fr));"
		>
			{#each cells as photo, i (i)}
				<div class="relative isolate min-h-0 min-w-0 overflow-hidden">
					{#if photo}
						{#key photo.url}
							<div class="absolute inset-0 bg-black" in:fade={{ duration: fadeMs }} out:hold={{ duration: fadeMs }}>
								<img
									class="h-full w-full {$configStore.imageFill ? 'object-cover' : 'object-contain'}"
									src={photo.url}
									alt={photo.asset.originalFileName}
								/>
							</div>
						{/key}
					{/if}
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
