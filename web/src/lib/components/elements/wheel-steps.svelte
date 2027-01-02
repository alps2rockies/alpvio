<script lang="ts">
	import { isMouseWheel } from '$lib/constants/pinch';
	import { slideshowWaits, wheelTaken } from '$lib/stores/viewer.store';

	interface Props {
		next: () => void;
		back: () => void;
		/** The photos are still changing */
		busy: boolean;
	}
	let { next, back, busy }: Props = $props();

	const SWIPE = 40; // how far a touchpad scrolls for one step, in pixels
	const SWIPE_END_MS = 200; // it goes on for a while after the fingers are up

	let scrolled = 0;
	let swiped = false;
	let swipeTimer: number | undefined;

	// Only on a touchpad. The wheel of a mouse zooms, see PhotoViewer, and pinching changes the layout.
	function onwheel(event: WheelEvent) {
		if (event.ctrlKey || event.shiftKey || !event.deltaY || $slideshowWaits || $wheelTaken) return;
		if ((event.target as Element | null)?.closest?.('[data-quick-settings]')) return;
		if (isMouseWheel(event)) return;
		window.clearTimeout(swipeTimer);
		swipeTimer = window.setTimeout(() => {
			swiped = false;
			scrolled = 0;
		}, SWIPE_END_MS);
		scrolled += event.deltaY;
		if (swiped || Math.abs(scrolled) < SWIPE) return;
		swiped = true;
		if (busy) return;
		if (scrolled > 0) next();
		else back();
	}
</script>

<svelte:window {onwheel} />
