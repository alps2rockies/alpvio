<script lang="ts">
	import { playDelays, playTransitions } from '$lib/constants/play';

	interface Props {
		transition: string;
		delay: number; // in seconds
		kenBurns: boolean;
		ontransition: (transition: string) => void;
		ondelay: (delay: number) => void;
		onkenburns: (on: boolean) => void;
	}
	let { transition, delay, kenBurns, ontransition, ondelay, onkenburns }: Props = $props();
	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

{#snippet choice(text: string, chosen: boolean, choose: () => void, label = text)}
	<button type="button" tabindex="-1" role="radio" aria-checked={chosen} aria-label={label} onmousedown={keepFocus} onclick={choose}>
		{text}
	</button>
{/snippet}

<div class="menu bg-frame-panel text-frame-panel-text">
	<div class="row" role="radiogroup" aria-label="Transition">
		{#each playTransitions as [id, name] (id)}{@render choice(name, id === transition, () => ontransition(id))}{/each}
	</div>
	<div class="row" role="radiogroup" aria-label="Delay">
		{#each playDelays as seconds (seconds)}
			{@render choice(`${seconds} s`, seconds === delay, () => ondelay(seconds), `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`)}
		{/each}
	</div>
	<div class="row">
		<button type="button" tabindex="-1" role="switch" aria-checked={kenBurns} aria-label="Ken Burns" onmousedown={keepFocus} onclick={() => onkenburns(!kenBurns)}>
			Ken Burns {kenBurns ? 'on' : 'off'}
		</button>
	</div>
</div>

<style>
	.menu {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		width: max-content;
		max-width: calc(100vw - 2rem);
		padding: 0.4rem;
		border-radius: 0.75rem;
		box-shadow: 0 8px 24px rgb(0 0 0 / 40%);
		font-size: 1rem;
	}
	.row {
		display: flex;
		gap: 0.25rem;
	}
	button {
		flex: 1;
		min-height: 2.75rem;
		padding: 0 0.8rem;
		border-radius: 0.5rem;
		cursor: pointer;
	}
	/* So that all of them fit beside each other on a small phone */
	@media (max-width: 26rem) {
		button {
			padding: 0 0.5rem;
		}
	}
	@media (max-width: 22rem) {
		.menu {
			font-size: 0.9rem;
		}
		button {
			padding: 0 0.3rem;
		}
	}
	button:hover {
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	button[aria-checked='true'] {
		background: var(--panel-accent-color);
		color: var(--panel-color);
	}
</style>
