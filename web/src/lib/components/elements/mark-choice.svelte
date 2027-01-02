<script lang="ts">
	import { onMount } from 'svelte';
	import { favoriteTypes } from '$lib/constants/favorites';
	import { configStore } from '$lib/stores/config.store';
	import { folderToMark, markChoice, type MarkChoice } from '$lib/stores/viewer.store';
	import MarkMenu from '../gallery-page/mark-menu.svelte';

	// The list of types that holding the symbol for favorites opens

	let { at, mark, photo, video, onchoose }: MarkChoice = $props();

	const GAP = 8; // in pixels, around it
	let dialog: HTMLDialogElement;
	let place = $state('');

	const close = () => ($markChoice = undefined);

	onMount(() => {
		dialog.showModal();
		const { offsetWidth: width, offsetHeight: height } = dialog;
		const { innerWidth, innerHeight } = window;
		// Below the symbol, or above it if there is no room, or else where it fits
		const below = at.bottom + GAP;
		const above = at.top - GAP - height;
		const top = below + height + GAP <= innerHeight ? below : above >= GAP ? above : Math.max(GAP, innerHeight - height - GAP);
		const left = Math.max(GAP, Math.min(innerWidth - width - GAP, at.left + at.width / 2 - width / 2));
		place = `left: ${left}px; top: ${top}px`;
	});
</script>

<svelte:window onresize={close} />

<!-- A click beside it only closes it -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	id="mark-choice"
	data-quick-settings
	aria-label="Types of favorites"
	style={place}
	onclick={(event) => event.target === dialog && close()}
	oncancel={(event) => {
		event.preventDefault();
		close();
	}}
>
	<MarkMenu
		types={favoriteTypes($configStore.favoriteTypes)}
		current={mark}
		alone
		onchoose={(type) => {
			const choose = type !== mark && onchoose; // closing takes these away
			close();
			if (choose) choose(type);
		}}
		onhold={photo
			? (type) => {
					$folderToMark = { photo: photo!, type, video };
					close();
				}
			: undefined}
	/>
</dialog>

<style>
	dialog {
		position: fixed;
		margin: 0;
		padding: 0;
		max-width: calc(100vw - 1rem);
		max-height: calc(100dvh - 1rem);
		overflow: visible;
		border-radius: 0.75rem;
		background: none;
	}
	dialog::backdrop {
		background: none;
	}
</style>
