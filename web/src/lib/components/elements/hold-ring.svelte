<script lang="ts">
	interface Props {
		/** Where the finger is */
		x: number;
		y: number;
		color: string;
	}

	let { x, y, color }: Props = $props();

	const SIZE = 104; // in pixels, so that it shows around a finger
	const inside = (at: number, size: number) => Math.max(SIZE / 2 + 4, Math.min(size - SIZE / 2 - 4, at));
</script>

<!-- A finger covers the button that it holds down, so this fills around it. See holdButton. -->
<svg
	class="hold-ring"
	width={SIZE}
	height={SIZE}
	viewBox="0 0 52 52"
	fill="none"
	aria-hidden="true"
	style:left="{inside(x, window.innerWidth)}px"
	style:top="{inside(y, window.innerHeight)}px"
>
	<circle cx="26" cy="26" r="22" stroke="rgb(0 0 0 / 45%)" stroke-width="5" />
	<circle class="fills" cx="26" cy="26" r="22" stroke={color} stroke-width="3.5" stroke-linecap="round" pathLength="1" />
</svg>

<style>
	/* A tap is shorter than the wait before it */
	.hold-ring {
		position: fixed;
		z-index: 1200;
		translate: -50% -50%;
		rotate: -90deg;
		pointer-events: none;
		animation: show 0.15s 0.3s both;
	}
	.fills {
		stroke-dasharray: 1;
		animation: fill 1.7s linear 0.3s both;
	}
	@keyframes show {
		from {
			opacity: 0;
		}
	}
	@keyframes fill {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
</style>
