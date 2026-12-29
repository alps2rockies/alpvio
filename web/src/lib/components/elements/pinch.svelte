<script lang="ts">
	import { onMount } from 'svelte';
	import type { ClientSettingsDto } from '$lib/immichFrameApi';
	import { viewedPhoto } from '$lib/stores/viewer.store';
	import { pinchTarget, stepTarget } from '$lib/constants/pinch';

	interface Props {
		values: ClientSettingsDto;
		/** Saves the changes, and returns what went wrong, or an empty text */
		onchange: (changes: ClientSettingsDto) => Promise<string>;
	}
	let { values, onchange }: Props = $props();

	const MIN_DISTANCE = 60; // in pixels. Fingers that are very close would count for too much.
	const LABEL_MS = 700; // the label stays this long after the fingers are up
	const ERROR_MS = 4000;
	const WHEEL_END_MS = 500; // the layout changes this long after the last turn of the wheel
	const TOUCHPAD_STEP = 150; // in pixels
	const MAC_NOTCH = 4.000244140625; // Chrome on a Mac sends a multiple of this for a mouse

	let label = $state('');
	let labelTimer: number | undefined;

	const fingers = new Map<number, { x: number; y: number }>();
	let startDistance = 0; // 0 while there is no pinch
	let pinched = false; // until all fingers are up
	let target: ReturnType<typeof stepTarget> | undefined;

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
		await apply();
	}

	async function apply() {
		if (!target?.changes) return;
		const error = await onchange(target.changes);
		if (!error) return;
		label = error;
		hideLabel(ERROR_MS);
	}

	// The wheel does the same, one step for each notch. Up is for fewer and larger photos, as on a map.
	let wheelSteps = 0;
	let scrolled = 0; // in pixels, on a touchpad
	let wheelTimer: number | undefined;

	function onWheel(event: WheelEvent) {
		if (event.ctrlKey || event.shiftKey || inMenu(event) || $viewedPhoto || !event.deltaY) return;
		const now = wheelNotches(event);
		window.clearTimeout(wheelTimer);
		wheelTimer = window.setTimeout(onWheelEnd, WHEEL_END_MS);
		if (!now) return;
		const at = (steps: number) => stepTarget(values, steps, window.innerWidth, window.innerHeight);
		target = at(wheelSteps);
		for (let i = 0; i < Math.abs(now); i++) {
			const next = at(wheelSteps + Math.sign(now));
			if (next.text === target.text) break; // the last one, so that turning back works at once
			wheelSteps += Math.sign(now);
			target = next;
		}
		window.clearTimeout(labelTimer);
		label = target.text;
	}

	// A mouse sends large steps, and a touchpad many small ones
	function wheelNotches(event: WheelEvent) {
		const units = (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0;
		const isMouse =
			event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
			(units !== 0 && units % 120 === 0 && Math.abs(event.deltaY) >= 30) ||
			event.deltaY % MAC_NOTCH === 0;
		if (isMouse) {
			scrolled = 0;
			return Math.sign(event.deltaY) * Math.max(1, Math.round(Math.abs(units) / 120));
		}
		if (scrolled * event.deltaY < 0) scrolled = 0;
		scrolled += event.deltaY;
		const steps = Math.trunc(scrolled / TOUCHPAD_STEP);
		scrolled -= steps * TOUCHPAD_STEP;
		return steps;
	}

	function onWheelEnd() {
		scrolled = 0;
		if (label) hideLabel(LABEL_MS);
		if (!wheelSteps) return;
		wheelSteps = 0;
		if (!$viewedPhoto) apply();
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
		window.addEventListener('wheel', onWheel, { capture: true, passive: true });
		for (const name of gestures) document.addEventListener(name, onGesture, { passive: false });
		return () => {
			for (const [name, handler] of pointers) window.removeEventListener(name, handler, true);
			for (const name of ['touchstart', 'touchmove'] as const)
				window.removeEventListener(name, onTouch, true);
			for (const name of gestures) document.removeEventListener(name, onGesture);
			window.removeEventListener('wheel', onWheel, true);
			window.clearTimeout(labelTimer);
			window.clearTimeout(wheelTimer);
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
