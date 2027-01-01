<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import Icon from './icon.svelte';
	import { modes } from '$lib/modes';
	import { chooseOpening, endOpening, holdOpening, leaveOpening, opening, openingShown } from '$lib/opening';
	import { CANVAS_HEIGHT, CANVAS_WIDTH, drawSplash, playSplash } from '$lib/splash';

	let canvas: HTMLCanvasElement;

	onMount(() => {
		$openingShown = true;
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

	// Browsers also report a mouse that was already there, or under which something appears, so only its movement counts
	let mouseAt = '';
	function onMove(event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		const at = `${event.screenX},${event.screenY}`;
		if (at === mouseAt) return;
		const moved = !!mouseAt;
		mouseAt = at;
		if (!(event.target as Element).closest('#opening-modes')) leaveOpening();
		else if (moved) holdOpening();
	}

	onDestroy(() => {
		// Unless another one takes over, the slideshow has started
		window.setTimeout(() => {
			if (document.getElementById('logo')) return;
			$openingShown = false;
			if ($opening === 'slideshow') endOpening();
		});
	});
</script>

<svelte:window onpointermove={onMove} />
<svelte:document onmouseleave={leaveOpening} />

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
	{#if $opening}
		<div id="opening-modes" role="group" aria-label="Open">
			{#each $modes as { mode, text, icon } (mode)}
				<button
					type="button"
					class:current={mode === $opening}
					aria-label={text}
					title={text}
					aria-current={mode === $opening}
					onclick={() => chooseOpening(mode)}
				>
					<Icon path={icon} size="1.7rem" ariaHidden />
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	/* At the top of the screen, below the camera of a phone */
	#opening-modes {
		position: absolute;
		left: 50%;
		top: max(0.75rem, env(safe-area-inset-top, 0px) + 0.5rem);
		z-index: 1;
		display: flex;
		gap: 0.5rem;
		pointer-events: auto;
		translate: -50% 0;
	}
	#opening-modes button {
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 0.6rem;
		color: var(--primary-color);
		background: color-mix(in srgb, var(--primary-color) 14%, var(--secondary-color));
		cursor: pointer;
	}
	#opening-modes button:hover {
		background: color-mix(in srgb, var(--primary-color) 26%, var(--secondary-color));
	}
	#opening-modes button.current {
		color: var(--secondary-color);
		background: var(--primary-color);
	}
</style>
