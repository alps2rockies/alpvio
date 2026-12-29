<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		id: string;
		name: string;
		/** The values the slider can have, in order. A value between two of them is kept until it is changed. */
		steps: number[];
		value: number;
		valueText: string;
		onchange: (value: number) => void;
		children: Snippet;
	}
	let { id, name, steps, value, valueText, onchange, children }: Props = $props();

	const position = $derived.by(() => {
		const distances = steps.map((x) => Math.abs(x - value));
		return distances.indexOf(Math.min(...distances));
	});
	const lower = $derived(steps.findLast((x) => x < value));
	const higher = $derived(steps.find((x) => x > value));
</script>

{#snippet button(text: string, label: string, next: number | undefined)}
	<button
		type="button"
		class="step"
		aria-label="{name}: {label}"
		disabled={next === undefined}
		onclick={() => next !== undefined && onchange(next)}>{text}</button
	>
{/snippet}

<!-- The buttons are outside the label, which would pass clicks on its text on to the first one -->
<div>
	<label for={id}>{@render children()}</label>
	<div class="flex items-center gap-3">
		{@render button('−', 'less', lower)}
		<input
			{id}
			class="min-w-0 flex-1"
			type="range"
			min="0"
			max={steps.length - 1}
			value={position}
			aria-valuetext={valueText}
			oninput={(event) => onchange(steps[event.currentTarget.valueAsNumber])}
		/>
		{@render button('+', 'more', higher)}
	</div>
</div>

<style>
	.step {
		flex: none;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 0.5rem;
		font-size: 1.3rem;
		line-height: 1;
		cursor: pointer;
		touch-action: manipulation;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	.step:hover:enabled {
		background: color-mix(in srgb, currentColor 24%, transparent);
	}
	.step:disabled {
		opacity: 0.4;
		cursor: default;
	}
	@media (pointer: coarse) {
		.step {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
</style>
