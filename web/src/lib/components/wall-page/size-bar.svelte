<script lang="ts">
	import { MAX_SIZE, MIN_SIZE, placeOfSize, sizeAtPlace } from '$lib/constants/wall';
	import { KEY_STEP } from '$lib/hooks/wallMovement.svelte';

	interface Props {
		id: string;
		size: number;
		least?: number;
		most?: number;
		away?: boolean;
		onsize: (size: number) => void;
		onstep: (by: number) => void;
	}
	let { id, size, least = MIN_SIZE, most = MAX_SIZE, away = false, onsize, onstep }: Props = $props();

	const sizeText = $derived(`${Math.round(size)} px`);
	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

{#snippet step(label: string, text: string, by: number)}
	<button type="button" class="step" aria-label={label} title={label} onmousedown={keepFocus} onclick={() => onstep(by)}>{text}</button>
{/snippet}

<div class="zoom" class:away data-bar>
	{@render step('Smaller pictures', '−', 1 / KEY_STEP)}
	<!-- It gives the focus back, so that the arrow keys stay for the wall -->
	<input
		type="range"
		{id}
		aria-label="Size of the pictures"
		aria-valuetext={sizeText}
		min="0"
		max="1"
		step="0.002"
		value={placeOfSize(size, least, most)}
		oninput={(event) => onsize(sizeAtPlace(event.currentTarget.valueAsNumber, least, most))}
		onpointerup={(event) => event.currentTarget.blur()}
	/>
	{@render step('Larger pictures', '+', KEY_STEP)}
	<output>{sizeText}</output>
</div>

<style>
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
