<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		id: string;
		title: string;
		oncancel: () => void;
		children: Snippet;
	}
	let { id, title, oncancel, children }: Props = $props();

	let dialog: HTMLDialogElement;
	onMount(() => dialog.showModal());
</script>

<!-- Clicks and keys in here are not for the slideshow -->
<dialog
	bind:this={dialog}
	{id}
	data-quick-settings
	aria-labelledby="question-title"
	oncancel={(event) => {
		event.preventDefault();
		oncancel();
	}}
>
	<h2 id="question-title" class="text-lg font-semibold wrap-anywhere">{title}</h2>
	{@render children()}
</dialog>

<style>
	dialog {
		width: 30rem;
		max-width: calc(100vw - 2rem);
		max-height: 85dvh;
		margin: auto;
		padding: 1.25rem;
		overflow-y: auto;
		border-radius: 0.75rem;
		background: var(--panel-color);
		color: var(--panel-text-color);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 60%);
	}
	dialog :global(p) {
		margin-top: 0.75rem;
	}
	dialog :global(ul) {
		max-height: 11rem;
		margin-top: 0.5rem;
		padding: 0.5rem 0.75rem;
		overflow-y: auto;
		border-radius: 0.5rem;
		background: var(--panel-field-color);
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}
	dialog :global(.buttons) {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 1.25rem;
	}
	dialog :global(button) {
		padding: 0.5rem 1rem;
		border-radius: 0.5rem;
		cursor: pointer;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	dialog :global(.delete) {
		background: #b91c1c;
		color: #fff;
	}
	dialog :global(button:disabled) {
		cursor: default;
		opacity: 0.5;
	}
</style>
