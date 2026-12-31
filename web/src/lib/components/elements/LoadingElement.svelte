<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { mdiImageMultipleOutline } from '@mdi/js';
	import Icon from './icon.svelte';
	import { pictureFrame } from '$lib/constants/icons';
	import { endOpening, openOtherView, otherView } from '$lib/opening';
	import { CANVAS_HEIGHT, CANVAS_WIDTH, drawSplash, playSplash } from '$lib/splash';

	let canvas: HTMLCanvasElement;

	onMount(() => {
		playSplash();
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		let next = 0;
		const frame = () => {
			if (drawSplash(ctx)) next = requestAnimationFrame(frame);
		};
		frame();
		return () => cancelAnimationFrame(next);
	});

	onDestroy(() => {
		// Unless another one takes over, the slideshow has started
		window.setTimeout(() => {
			if ($otherView === 'gallery' && !document.getElementById('logo')) endOpening();
		});
	});
</script>

<!-- The photos take the middle half of the canvas, so on phones its empty sides may stick out -->
<div class="pointer-events-none fixed inset-0 grid place-content-center overflow-hidden" style="--width: min(160vmin, max(900px, 45vw))">
	<canvas
		bind:this={canvas}
		id="logo"
		class="w-(--width) max-w-none"
		width={CANVAS_WIDTH}
		height={CANVAS_HEIGHT}
		aria-label="Loading"
	></canvas>
	{#if $otherView}
		<button type="button" id="open-other" onclick={openOtherView}>
			<Icon path={$otherView === 'gallery' ? mdiImageMultipleOutline : pictureFrame} size="1.3rem" ariaHidden />
			{$otherView === 'gallery' ? 'Open gallery' : 'Open slideshow'}
		</button>
	{/if}
</div>

<style>
	/* Above the picture, or over its top where the screen is low */
	#open-other {
		position: absolute;
		left: 50%;
		top: max(0.75rem, calc((50% - var(--width) * 0.28 - 2.6rem) * 2 / 3));
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.6rem 1.1rem;
		border-radius: 0.6rem;
		color: var(--primary-color);
		background: color-mix(in srgb, var(--primary-color) 14%, var(--secondary-color));
		white-space: nowrap;
		cursor: pointer;
		pointer-events: auto;
		translate: -50% 0;
	}
	#open-other:hover {
		background: color-mix(in srgb, var(--primary-color) 26%, var(--secondary-color));
	}
</style>
