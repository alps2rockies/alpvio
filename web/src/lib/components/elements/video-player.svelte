<script lang="ts" module>
	// For the next videos too, until the page is loaded again
	let volume = 1;
	let muted = false;
</script>

<script lang="ts">
	import * as api from '$lib/index';
	import { onMount, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { mdiChevronLeft, mdiChevronRight, mdiClose, mdiTrashCanOutline } from '@mdi/js';
	import Icon from './icon.svelte';
	import Mark from './mark.svelte';
	import { markLabel, nextMark, typeOfKey } from '$lib/constants/favorites';
	import { canHear, canPlay, type VideoFormat } from '$lib/constants/video';
	import { deleteVideo } from '$lib/hooks/deleteVideos';
	import { RED_MS } from '$lib/constants/pinch';
	import { galleryState, onStep } from '$lib/hooks/galleryHistory';
	import { configStore } from '$lib/stores/config.store';
	import { inFavorites, markChanged, videoControls, videoPlaying, videosLeaving, viewedVideo } from '$lib/stores/viewer.store';

	const CONTROLS_MS = 2500; // without any movement of the mouse, or after a tap
	const SKIP = 5; // seconds, with the arrow keys
	const LOUDER = 0.1;
	const NOTE_MS = 6000;

	let video: HTMLVideoElement;
	let format: (VideoFormat & { url: string }) | undefined = $state.raw();
	let around: api.PhotoAround | undefined = $state.raw();
	let mark: string | undefined = $state();
	let given = $state(false);
	let message = $state(''); // why it doesn't play
	let note = $state('');
	let paused = $state(true);
	let controls = $state(true);
	const controlsShown = $derived(controls || paused || !!message);
	$effect(() => videoControls.set(controlsShown));
	let failedAt = -Infinity; // in seconds, where it was tried again
	let controlsTimer: number | undefined;
	let noteTimer: number | undefined;
	let givenTimer: number | undefined;

	const close = () => ($viewedVideo = undefined);

	$effect(() => {
		const id = $viewedVideo?.id;
		if (id) untrack(() => load(id));
	});
	const isOld = (id: string) => $viewedVideo?.id !== id;

	async function load(id: string) {
		format = around = mark = undefined;
		message = note = '';
		failedAt = -Infinity;
		stop();
		showControls();
		api.getPhotoAround(id, $inFavorites ? 'favorites' : 'folder', true).then(
			(found) => {
				if (isOld(id)) return;
				around = found;
				mark = found.mark;
			},
			(err) => console.warn('No other videos:', err)
		);
		await start(id);
	}

	async function start(id: string, from = 0) {
		try {
			const found = await api.getVideo(id);
			if (isOld(id)) return;
			format = found;
			if (!canPlay(found)) {
				message = `This video can't play on this device. Its format is ${found.name}, which this browser doesn't support.`;
				return;
			}
			if (!canHear(found)) say("The sound of this video can't play on this device.");
			video.src = found.url;
			if (from) video.currentTime = from;
			await video.play();
		} catch (err) {
			// Safari can ask for another tap on its play button first, and the next video ends the wait for this one
			if (isOld(id) || ['NotAllowedError', 'AbortError', 'NotSupportedError'].includes((err as Error).name)) return;
			message = (err as Error).message;
		}
	}

	/** Also ends its download */
	function stop() {
		video.pause();
		video.removeAttribute('src');
		video.load();
	}

	// The link may have ended, or the server was away, so it is tried once more from the same place
	function onError() {
		if (!$viewedVideo || !video.getAttribute('src')) return;
		const at = video.currentTime;
		if (at <= failedAt + 1) {
			message = `This video can't be played${format?.name ? ` (${format.name})` : ''}. The file may be damaged, or this device doesn't support it.`;
			return;
		}
		failedAt = at;
		start($viewedVideo.id, at);
	}

	function say(text: string) {
		note = text;
		window.clearTimeout(noteTimer);
		noteTimer = window.setTimeout(() => (note = ''), NOTE_MS);
	}

	// Those that are being deleted are left out
	const beside = (way: 'next' | 'previous') =>
		around?.[way === 'next' ? 'after' : 'before'].find((id) => id !== $viewedVideo?.id && !$videosLeaving.has(id));

	// Both lists go round, so near the ends a video can be in both
	const leaving = (ids: string[]) => ids.filter((id) => $videosLeaving.has(id)).length;

	function go(way: 'next' | 'previous') {
		const id = beside(way);
		if (id) $viewedVideo = { id, name: '' };
	}

	let canDelete = $state(false);

	function remove() {
		const video = $viewedVideo;
		if (!video || !around) return; // it has just appeared
		if (!canDelete) {
			if (around.destructive) say('To delete videos, sign in at the admin page in this browser.');
			return;
		}
		const next = beside('next');
		stop();
		deleteVideo(video.id);
		if (next) $viewedVideo = { id: next, name: '' };
		else close();
	}

	async function setMark(wanted: string) {
		const video = $viewedVideo;
		if (!video || mark === undefined) return;
		const before = mark;
		mark = wanted;
		given = !!wanted;
		window.clearTimeout(givenTimer);
		givenTimer = window.setTimeout(() => (given = false), RED_MS);
		$markChanged = { photo: video.id, mark: wanted };
		try {
			await api.markFavorites([], [video.id], wanted, true);
		} catch (err) {
			$markChanged = { photo: video.id, mark: before };
			if (isOld(video.id)) return;
			mark = before;
			given = false;
			say((err as Error).message);
		}
	}
	const changeMark = () => setMark(nextMark(mark ?? '', $configStore.favoriteTypes));

	function showControls() {
		controls = true;
		window.clearTimeout(controlsTimer);
		controlsTimer = window.setTimeout(() => {
			if (document.querySelector('#video-player button:hover') && window.matchMedia('(hover: hover)').matches) showControls();
			else controls = false;
		}, CONTROLS_MS);
	}

	function onVolume() {
		({ volume, muted } = video);
	}

	const togglePlay = () => (video.paused ? video.play().catch(() => {}) : video.pause());

	// All keys are for the video, and not for the gallery or the slideshow behind it
	function onKey(event: KeyboardEvent) {
		if (event.ctrlKey || event.altKey || event.metaKey) return;
		const at = event.target as Element | null;
		if (at?.closest?.('[data-quick-settings], [data-deleted-photos], input, select')) return;
		showControls();
		event.stopPropagation();
		const onButton = !!at?.closest?.('#video-player button');
		const type = typeOfKey(event.key);
		if (event.key === 'Tab' || (onButton && [' ', 'Enter'].includes(event.key))) return;
		if (event.key === 'Escape') close();
		else if (event.key === ' ') {
			if (!event.repeat) togglePlay();
		}
		else if (event.key === 'ArrowRight') video.currentTime += SKIP;
		else if (event.key === 'ArrowLeft') video.currentTime -= SKIP;
		else if (event.key === 'ArrowUp') video.volume = Math.min(1, video.volume + LOUDER);
		else if (event.key === 'ArrowDown') video.volume = Math.max(0, video.volume - LOUDER);
		else if (event.key === 'PageDown') go('next');
		else if (event.key === 'PageUp') go('previous');
		else if (event.key === 'Delete') {
			if (!event.repeat) remove();
		} else if (event.key.toLowerCase() === 'm') video.muted = !video.muted;
		else if (type && !event.repeat) {
			if ($configStore.favoriteTypes?.includes(type.id)) setMark(mark === type.id ? '' : type.id);
		} else return;
		event.preventDefault();
	}

	onMount(() => {
		video.volume = volume;
		video.muted = muted;
		window.addEventListener('keydown', onKey, true);
		api.canDeletePhotos().then((can) => (canDelete = can));
		const stopSteps = onStep(() => {
			if (!galleryState().photo) close();
		});
		return () => {
			window.removeEventListener('keydown', onKey, true);
			stopSteps();
			for (const timer of [controlsTimer, noteTimer, givenTimer]) window.clearTimeout(timer);
			$videoPlaying = false;
			stop();
		};
	});

	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

{#snippet arrow(way: 'previous' | 'next', label: string, path: string, position: string)}
	<button
		type="button"
		data-shown
		class="group absolute top-1/2 grid size-24 -translate-y-1/2 cursor-pointer place-items-center {position}"
		aria-label={label}
		title={label}
		onmousedown={keepFocus}
		onclick={() => go(way)}
		transition:fade={{ duration: 150 }}
	>
		<span class="round size-14 group-hover:bg-frame-secondary/80"><Icon {path} size="2.2rem" ariaHidden /></span>
	</button>
{/snippet}

<div
	id="video-player"
	role="group"
	aria-label="Video"
	class="fixed inset-0 z-1100 text-frame-primary"
	class:cursor-none={!controlsShown}
	onpointermove={showControls}
	onpointerdown={showControls}
	transition:fade={{ duration: 150 }}
>
	<video
		bind:this={video}
		class="absolute inset-0 size-full object-contain"
		controls={!message}
		playsinline
		preload="auto"
		aria-label={$viewedVideo?.name}
		onplaying={() => {
			paused = false;
			$videoPlaying = true;
			showControls();
		}}
		onpause={() => {
			paused = true;
			$videoPlaying = false;
		}}
		onvolumechange={onVolume}
		onerror={onError}
	></video>
	{#if message}
		<p id="video-problem" role="alert" class="absolute inset-x-24 top-1/2 -translate-y-1/2 text-center text-lg">{message}</p>
	{/if}
	{#if controlsShown}
		<header transition:fade={{ duration: 150 }}>
			<p class="min-w-0 flex-1 truncate">
				{$viewedVideo?.name || around?.name}
				{#if around && around.count > 1}<span class="ml-2 opacity-70">{(around.position - leaving(around.before.slice(0, around.position - 1))).toLocaleString()} / {(around.count - leaving([...new Set([...around.before, ...around.after])])).toLocaleString()}</span>{/if}
			</p>
			{#if mark !== undefined}
				<button
					type="button"
					id="favorite-video"
					data-shown
					class="round size-11"
					aria-label={markLabel(mark, $configStore.favoriteTypes)}
					title={markLabel(mark, $configStore.favoriteTypes)}
					onmousedown={keepFocus}
					onclick={changeMark}
				>
					<Mark {mark} size="1.5rem" {given} />
				</button>
			{/if}
			{#if canDelete}
				<button type="button" id="delete-video" data-shown class="round size-11" aria-label="Delete this video" title="Delete this video" onmousedown={keepFocus} onclick={remove}>
					<Icon path={mdiTrashCanOutline} size="1.5rem" ariaHidden />
				</button>
			{/if}
			<button type="button" id="close-video" data-shown class="round size-11" aria-label="Close the video" title="Close" onmousedown={keepFocus} onclick={close}>
				<Icon path={mdiClose} size="1.5rem" ariaHidden />
			</button>
		</header>
		{#if beside('next')}
			{@render arrow('previous', 'Previous video', mdiChevronLeft, 'left-0')}
			{@render arrow('next', 'Next video', mdiChevronRight, 'right-0')}
		{/if}
	{/if}
	{#if note}
		<p id="video-note" role="status" class="pointer-events-none absolute top-20 left-1/2 w-max max-w-[90vw] -translate-x-1/2 rounded-lg bg-frame-panel px-4 py-2 text-center text-frame-panel-text">{note}</p>
	{/if}
</div>

<style>
	/* Also in day mode, like the bars of the player itself */
	#video-player {
		background: #000;
		--primary-color: #fff;
		--secondary-color: #000;
		color: #fff;
	}
	/* The symbol for the filter menu is at its left */
	header {
		position: absolute;
		inset: 0 0 auto;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: max(0.6rem, env(safe-area-inset-top, 0px)) 0.75rem 1.5rem 3.6rem;
		background: linear-gradient(rgb(0 0 0 / 65%), transparent);
		pointer-events: none;
	}
	header button {
		pointer-events: auto;
	}
	.round {
		display: grid;
		flex: none;
		place-items: center;
		border-radius: 50%;
		cursor: pointer;
		background: rgb(0 0 0 / 50%);
		box-shadow: inset 0 0 0 2px rgb(255 255 255 / 50%);
	}
	.round:hover {
		background: rgb(0 0 0 / 80%);
	}
</style>
