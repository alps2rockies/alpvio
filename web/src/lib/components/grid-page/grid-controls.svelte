<script lang="ts">
	import { mdiPause } from '@mdi/js';
	import Icon from '../elements/icon.svelte';

	interface Props {
		next: () => void;
		back: () => void;
		paused: boolean;
	}
	let { next, back, paused }: Props = $props();

	const SWIPE_MIN = 50; // in pixels

	let start: { x: number; y: number } | undefined; // of the only finger that is down

	function onpointerdown(event: PointerEvent) {
		start = undefined;
		if (event.pointerType !== 'touch' || !event.isPrimary) return; // two fingers change the layout
		if (document.getElementById('quick-settings') || (event.target as Element).closest('[data-quick-settings]')) return;
		start = { x: event.clientX, y: event.clientY };
	}

	function onpointerup(event: PointerEvent) {
		if (!start || !event.isPrimary) return;
		const x = event.clientX - start.x;
		const y = event.clientY - start.y;
		start = undefined;
		if (Math.abs(x) > SWIPE_MIN && Math.abs(x) > 2 * Math.abs(y)) (x < 0 ? next : back)();
	}
</script>

<!-- Before the menu closes itself -->
<svelte:window onpointerdowncapture={onpointerdown} {onpointerup} onpointercancel={() => (start = undefined)} />

{#if paused}
	<!-- Only a sign, or the grid would seem to have stopped working -->
	<div
		id="grid-paused"
		role="img"
		aria-label="Paused"
		class="pointer-events-none fixed top-1/2 left-1/2 z-90 grid size-14 -translate-1/2 scale-75 place-items-center rounded-full bg-frame-secondary/50 text-frame-primary opacity-50"
	>
		<Icon path={mdiPause} size="2.2rem" ariaHidden />
	</div>
{/if}
