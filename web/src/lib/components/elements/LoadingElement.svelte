<script lang="ts">
	import { onMount } from 'svelte';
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
</script>

<!-- The photos take the middle half of the canvas, so on phones its empty sides may stick out -->
<div class="pointer-events-none fixed inset-0 grid place-content-center overflow-hidden">
	<canvas
		bind:this={canvas}
		id="logo"
		class="w-[min(160vmin,max(900px,45vw))] max-w-none"
		width={CANVAS_WIDTH}
		height={CANVAS_HEIGHT}
		aria-label="Loading"
	></canvas>
</div>
