<script lang="ts">
	import { mdiPause } from '@mdi/js';
	import Icon from '../elements/icon.svelte';
	import ClickControls from '../elements/click-controls.svelte';
	import Swipes from '../elements/swipes.svelte';
	import { pauseShown } from '$lib/stores/viewer.store';

	interface Props {
		next: () => void;
		back: () => void;
		pause: () => void; // with a swipe
		togglePause: () => void; // with the button
		paused: boolean;
	}
	let { next, back, pause, togglePause, paused }: Props = $props();

	const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
</script>

<Swipes {next} {back} {pause} />

{#if !isTouchDevice}
	<ClickControls {next} {back} pause={togglePause} {paused} mouseOnly />
{:else if paused && !$pauseShown}
	<!-- Only a sign, or the grid would seem to have stopped working -->
	<div
		id="grid-paused"
		role="img"
		aria-label="Paused"
		class="pointer-events-none fixed top-1/2 left-1/2 z-90 small-on-phones grid size-14 -translate-1/2 scale-75 place-items-center rounded-full bg-frame-secondary/50 text-frame-primary opacity-50"
	>
		<Icon path={mdiPause} size="2.2rem" ariaHidden />
	</div>
{/if}
