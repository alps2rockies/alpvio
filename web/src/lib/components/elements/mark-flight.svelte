<script lang="ts" module>
	export const FLIGHT_MS = 1100;
	const FORM_MS = 220;
	const LEAVE_MS = 740; // until then it stays in the middle, where it splashes
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { backOut } from 'svelte/easing';
	import { scale } from 'svelte/transition';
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

	function fly() {
		const symbol = box.querySelector<HTMLElement>('[data-symbol]')!;
		const to = document.querySelector(`#${button} svg`)?.getBoundingClientRect();
		const { left, top, width, height } = box.getBoundingClientRect();
		const way = to && `${to.left + to.width / 2 - left - width / 2}px ${to.top + to.height / 2 - top - height / 2}px`;
		flight = symbol.animate(
			way
				? [
						{ scale: 1, translate: '0px 0px', easing: 'ease-out' },
						{ scale: 1.12, translate: '0px 0px', offset: 0.2, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
						{ scale: to.width / width, translate: way }
					]
				: [{ opacity: 1 }, { opacity: 0 }],
			{ duration: FLIGHT_MS - LEAVE_MS, fill: 'forwards' }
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
