<script lang="ts">
	import { mdiClose } from '@mdi/js';
	import type { FavoriteType } from '$lib/constants/favorites';
	import Icon from '../elements/icon.svelte';

	interface Props {
		types: FavoriteType[];
		/** The type that all selected ones are */
		current: string;
		onchoose: (type: string) => void;
	}
	let { types, current, onchoose }: Props = $props();
	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

{#snippet row(id: string, name: string, icon: string)}
	<button type="button" data-mark={id} aria-pressed={!!id && id === current} onmousedown={keepFocus} onclick={() => onchoose(id)}>
		<Icon path={icon} size="1.3rem" ariaHidden />
		{name}
	</button>
{/snippet}

<div id="mark-menu" role="group" aria-label="Types of favorites" class="bg-frame-panel text-frame-panel-text">
	{#each types as { id, name, icon } (id)}{@render row(id, name, icon)}{/each}
	{@render row('', 'None', mdiClose)}
</div>

<style>
	#mark-menu {
		position: absolute;
		z-index: 1;
		top: calc(100% + 0.5rem);
		left: 0;
		display: flex;
		flex-direction: column;
		min-width: 10rem;
		max-height: calc(100dvh - 5rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.4rem;
		border-radius: 0.75rem;
		box-shadow: 0 8px 24px rgb(0 0 0 / 40%);
		font-size: 1rem;
	}
	button {
		display: flex;
		align-items: center;
		flex: none;
		gap: 0.75rem;
		min-height: 2.75rem;
		padding: 0 0.6rem;
		border-radius: 0.5rem;
		cursor: pointer;
	}
	button:hover,
	button[aria-pressed='true'] {
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
</style>
