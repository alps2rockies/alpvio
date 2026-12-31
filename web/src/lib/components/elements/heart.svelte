<script lang="ts">
	import { mdiHeart, mdiHeartOutline } from '@mdi/js';
	import Icon from './icon.svelte';

	interface Props {
		on: boolean | undefined;
		size: string;
		/** Just given: it fills with red from its center, for as long as RED_MS */
		given?: boolean;
		splash?: boolean;
	}

	let { on, size, given = false, splash = true }: Props = $props();

	const BITS = Array.from({ length: 12 }, (_, i) => ({
		angle: i * 30,
		heart: i % 3 === 0,
		color: i % 2 ? '#ff7a8a' : '#ff2d46'
	}));
</script>

{#if on && given}
	<span class="given" style="font-size: {size}">
		<span class="swell">
			<Icon path={mdiHeartOutline} ariaHidden />
			<span class="fill"><Icon path={mdiHeart} ariaHidden /></span>
			<span class="fill red"><Icon path={mdiHeart} ariaHidden /></span>
		</span>
		{#if splash}
			{#each BITS as { angle, heart, color } (angle)}
				<span class="bit" style="--angle: {angle}deg; color: {color}">
					{#if heart}<Icon path={mdiHeart} size="0.34em" ariaHidden />{:else}<span class="dot"></span>{/if}
				</span>
			{/each}
		{/if}
	</span>
{:else}
	<Icon path={on ? mdiHeart : mdiHeartOutline} {size} ariaHidden />
{/if}

<style>
	.given,
	.swell {
		position: relative;
		display: block;
		width: 1em;
		height: 1em;
		line-height: 0;
	}
	.given {
		pointer-events: none;
	}
	.swell {
		animation: swell 0.5s ease-out;
	}
	.fill {
		position: absolute;
		inset: 0;
		animation: fill 0.3s linear both;
	}
	.red {
		color: #ff2d46;
		animation:
			fill 0.3s linear both,
			usual 0.25s 0.75s forwards;
	}
	.bit {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		opacity: 0;
		animation: splash 0.55s 0.27s ease-out;
	}
	.dot {
		width: 0.14em;
		height: 0.14em;
		border-radius: 50%;
		background: currentColor;
	}
	@keyframes fill {
		from {
			clip-path: circle(0);
		}
		to {
			clip-path: circle(48%);
		}
	}
	@keyframes swell {
		50% {
			transform: scale(1.2);
		}
	}
	@keyframes usual {
		to {
			opacity: 0;
		}
	}
	@keyframes splash {
		from {
			opacity: 1;
			transform: rotate(var(--angle)) translateY(-0.45em) rotate(calc(-1 * var(--angle)));
		}
		40% {
			opacity: 1;
		}
		to {
			opacity: 0;
			transform: rotate(var(--angle)) translateY(-1.25em) rotate(calc(-1 * var(--angle))) scale(0.5);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.swell,
		.fill {
			animation: none;
		}
		.bit {
			display: none;
		}
	}
</style>
