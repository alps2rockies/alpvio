<script lang="ts">
	interface Props {
		size: string;
		/** Something is on its way into it */
		open?: boolean;
	}

	let { size, open = false }: Props = $props();

	let used = $state(false); // so that the lid doesn't bounce when it just appears
	$effect.pre(() => {
		if (open) used = true;
	});
</script>

<!-- The same as the icon mdiTrashCanOutline, in two parts -->
<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" overflow="visible" aria-hidden="true" class:open class:shut={used && !open}>
	<path d="M5,5.5V19A2,2 0 0,0 7,21H17A2,2 0 0,0 19,19V5.5H17V19H7V5.5ZM9,8V17H11V8ZM13,8V17H15V8Z" />
	<path class="lid" d="M9,3V4H4V6H20V4H15V3Z" />
</svg>

<style>
	.lid {
		transform-origin: 20px 6px;
		transition: transform 0.08s ease-in;
	}
	.open .lid {
		transform: translate(1px, -1px) rotate(65deg);
		transition: transform 0.2s ease-out;
	}
	.shut {
		transform-origin: 50% 90%;
		animation: bounce 0.25s 0.07s ease-out;
	}
	@keyframes bounce {
		30% {
			transform: scale(1.12, 0.84);
		}
		65% {
			transform: scale(0.95, 1.08);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.lid,
		.open .lid {
			transition: none;
		}
		.shut {
			animation: none;
		}
	}
</style>
