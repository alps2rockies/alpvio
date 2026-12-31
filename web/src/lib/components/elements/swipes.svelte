<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { mdiPause, mdiPlay } from '@mdi/js';
	import Icon from './icon.svelte';
	import { swipeOf, type Point } from '$lib/constants/swipe';
	import { pauseShown } from '$lib/stores/viewer.store';

	interface Props {
		next?: () => void;
		back?: () => void;
		pause: () => void;
		paused: boolean;
	}
	let { next, back, pause, paused }: Props = $props();

	const SHOW_MS = 800;

	let start: Point | undefined; // of the only finger that is down
	let timer: number | undefined;

	function onpointerdown(event: PointerEvent) {
		start = undefined;
		if (event.pointerType !== 'touch' || !event.isPrimary) return; // two fingers change the layout
		if (document.getElementById('quick-settings') || (event.target as Element).closest('[data-quick-settings]')) return;
		start = { x: event.clientX, y: event.clientY };
	}

	function onpointerup(event: PointerEvent) {
		if (!start || !event.isPrimary) return;
		const swipe = swipeOf(start, event);
		start = undefined;
		if (swipe === 'left') next?.();
		else if (swipe === 'right') back?.();
		else if (swipe) togglePause();
	}

	function togglePause() {
		$pauseShown = paused ? 'play' : 'pause';
		window.clearTimeout(timer);
		timer = window.setTimeout(() => ($pauseShown = undefined), SHOW_MS);
		pause();
	}

	onMount(() => () => {
		window.clearTimeout(timer);
		$pauseShown = undefined;
	});
</script>

<!-- Before the menu closes itself -->
<svelte:window onpointerdowncapture={onpointerdown} {onpointerup} onpointercancel={() => (start = undefined)} />

{#if $pauseShown}
	<!-- What the swipe did -->
	<div
		id="swipe-pause"
		role="status"
		aria-label={$pauseShown === 'pause' ? 'Paused' : 'Playing'}
		class="pointer-events-none fixed top-1/2 left-1/2 z-90 grid size-14 -translate-1/2 place-items-center rounded-full bg-frame-secondary/50 text-frame-primary"
		out:fade={{ duration: 200 }}
	>
		<Icon path={$pauseShown === 'pause' ? mdiPause : mdiPlay} size="2.2rem" ariaHidden />
	</div>
{/if}
