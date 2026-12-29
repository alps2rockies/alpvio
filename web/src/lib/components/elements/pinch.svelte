<script lang="ts">
	import { onMount } from 'svelte';
	import type { ClientSettingsDto } from '$lib/immichFrameApi';
	import { viewedPhoto } from '$lib/stores/viewer.store';
	import { pinchTarget } from '$lib/constants/pinch';

	interface Props {
		values: ClientSettingsDto;
		/** Saves the changes, and returns what went wrong, or an empty text */
		onchange: (changes: ClientSettingsDto) => Promise<string>;
	}
	let { values, onchange }: Props = $props();

	const MIN_DISTANCE = 60; // in pixels. Fingers that are very close would count for too much.
	const LABEL_MS = 700; // the label stays this long after the fingers are up
	const ERROR_MS = 4000;

	let label = $state('');
	let labelTimer: number | undefined;

	const fingers = new Map<number, { x: number; y: number }>();
	let startDistance = 0; // 0 while there is no pinch
	let pinched = false; // until all fingers are up
	let target: ReturnType<typeof pinchTarget> | undefined;

	const inMenu = (event: Event) => !!(event.target as Element | null)?.closest?.('[data-quick-settings]');

	function distance() {
		const [a, b] = [...fingers.values()];
		return Math.max(MIN_DISTANCE, Math.hypot(a.x - b.x, a.y - b.y));
	}

	function onDown(event: PointerEvent) {
		if (event.pointerType !== 'touch') return;
		if (event.isPrimary) fingers.clear(); // no other finger is down, even if its end was missed
		if (inMenu(event) || $viewedPhoto) return;
		fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (fingers.size === 2) {
			startDistance = distance();
			pinched = true;
			target = undefined;
		} else if (fingers.size > 2) cancel();
		else pinched = false;
	}

	function onMove(event: PointerEvent) {
		if (!fingers.has(event.pointerId)) return;
		fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (!startDistance) return;
		target = pinchTarget(values, distance() / startDistance, window.innerWidth, window.innerHeight);
		window.clearTimeout(labelTimer);
		label = target.text;
	}

	async function onUp(event: PointerEvent) {
		if (!fingers.delete(event.pointerId)) return;
		if (pinched) event.stopPropagation(); // isn't a tap that shows the symbols
		if (!startDistance) return;
		startDistance = 0;
		hideLabel(LABEL_MS);
		if (!target?.changes) return;
		const error = await onchange(target.changes);
		if (!error) return;
		label = error;
		hideLabel(ERROR_MS);
	}

	function onCancel(event: PointerEvent) {
		if (fingers.delete(event.pointerId)) cancel();
	}

	function cancel() {
		startDistance = 0;
		target = undefined;
		hideLabel(0);
	}

	function hideLabel(delay: number) {
		window.clearTimeout(labelTimer);
		labelTimer = window.setTimeout(() => (label = ''), delay);
	}

	// Otherwise the browser may scroll or zoom, which ends the pinch
	function onTouch(event: TouchEvent) {
		if (event.touches.length > 1 && !inMenu(event) && event.cancelable) event.preventDefault();
	}

	// Safari on iPhones and iPads zooms whatever the page says, unless these are stopped
	const onGesture = (event: Event) => event.preventDefault();

	onMount(() => {
		const pointers = [
			['pointerdown', onDown],
			['pointermove', onMove],
			['pointerup', onUp],
			['pointercancel', onCancel]
		] as const;
		const gestures = ['gesturestart', 'gesturechange'];
		for (const [name, handler] of pointers) window.addEventListener(name, handler, true);
		for (const name of ['touchstart', 'touchmove'] as const)
			window.addEventListener(name, onTouch, { capture: true, passive: false });
		for (const name of gestures) document.addEventListener(name, onGesture, { passive: false });
		return () => {
			for (const [name, handler] of pointers) window.removeEventListener(name, handler, true);
			for (const name of ['touchstart', 'touchmove'] as const)
				window.removeEventListener(name, onTouch, true);
			for (const name of gestures) document.removeEventListener(name, onGesture);
			window.clearTimeout(labelTimer);
		};
	});
</script>

{#if label}
	<p
		id="pinch-label"
		role="status"
		class="pointer-events-none fixed top-1/2 left-1/2 z-200 w-max max-w-[90vw] -translate-1/2 rounded-xl bg-frame-panel/90 px-5 py-3 text-center text-2xl text-frame-panel-text"
	>
		{label}
	</p>
{/if}
