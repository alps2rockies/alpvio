<script lang="ts" module>
	export const FLIGHT_MS = 1250;
	const FORM_MS = 220;
	const LEAVE_MS = 740; // until then it stays in the middle, where it splashes
	const STEPS = 24; // of its way, which is a curve
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { backOut } from 'svelte/easing';
	import { scale } from 'svelte/transition';
	import { curve } from '$lib/curve';
	import Mark from './mark.svelte';

	interface Props {
		mark: string;
		/** The id of its button, which it flies into */
		button: string;
		onland: () => void;
	}

	let { mark, button, onland }: Props = $props();

	let box: HTMLElement;
	let flight: Animation | undefined;

	/** Down a little, around, and up into the button, like a check mark with a round corner */
	function sweep(x: number, y: number, size: number): Keyframe[] {
		const dip = 0.2 * window.innerHeight;
		return Array.from({ length: STEPS + 1 }, (_, i) => {
			const part = i / STEPS;
			const at = curve(part, { x: 0, y: 0 }, { x: 0.15 * x, y: dip }, { x: 0.7 * x, y: dip }, { x, y });
			return { translate: `${at.x}px ${at.y}px`, scale: 1 + (size - 1) * part ** 2 };
		});
	}

	function fly() {
		const symbol = box.querySelector<HTMLElement>('[data-symbol]')!;
		const to = document.querySelector(`#${button} svg`)?.getBoundingClientRect();
		const { left, top, width, height } = box.getBoundingClientRect();
		flight = symbol.animate(
			to
				? sweep(to.left + to.width / 2 - left - width / 2, to.top + to.height / 2 - top - height / 2, to.width / width)
				: [{ opacity: 1 }, { opacity: 0 }],
			{ duration: FLIGHT_MS - LEAVE_MS, easing: 'cubic-bezier(0.4, 0.1, 0.75, 0.8)', fill: 'forwards' }
		);
		flight.onfinish = onland;
	}

	onMount(() => {
		const timer = window.setTimeout(fly, LEAVE_MS);
		return () => {
			window.clearTimeout(timer);
			if (flight) flight.onfinish = null;
		};
	});
</script>

<!-- Halfway between the play button and the top -->
<div class="place" aria-hidden="true">
	<div bind:this={box} in:scale|global={{ duration: FORM_MS, start: 0, easing: backOut }}>
		<Mark {mark} size="var(--large)" given large />
	</div>
</div>

<style>
	.place {
		--large: clamp(4.5rem, 16vmin, 7rem);
		position: absolute;
		top: 25%;
		left: 50%;
		color: #fff;
		pointer-events: none;
		translate: -50% -50%;
	}
</style>
