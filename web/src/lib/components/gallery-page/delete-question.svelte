<script lang="ts">
	import type { DeletePlan } from '$lib/index';
	import { onMount } from 'svelte';

	interface Props {
		title: string;
		/** What would be deleted, once the server has looked */
		plan?: DeletePlan;
		/** Why it can't be deleted */
		problem?: string;
		oncancel: () => void;
		ondelete: (plan: string) => void;
	}
	let { title, plan, problem, oncancel, ondelete }: Props = $props();

	let dialog: HTMLDialogElement;
	let started = $state(false);
	$effect(() => {
		if (problem) started = false;
	});

	const some = (number: number, name: string) => `${number.toLocaleString()} ${name}${number === 1 ? '' : 's'}`;

	onMount(() => dialog.showModal());
</script>

<!-- Clicks and keys in here are not for the slideshow -->
<dialog
	bind:this={dialog}
	id="delete-question"
	data-quick-settings
	aria-labelledby="delete-title"
	oncancel={(event) => {
		event.preventDefault();
		oncancel();
	}}
>
	<h2 id="delete-title" class="text-lg font-semibold wrap-anywhere">{title}</h2>
	{#if problem}
		<p role="alert">{problem}</p>
	{:else if !plan}
		<p role="status">Looking what is in there</p>
	{:else}
		<p>
			{some(plan.photos, 'photo')}{plan.folders ? `, also from ${some(plan.folders, 'folder')} inside,` : ''}
			{plan.photos === 1 ? 'moves' : 'move'} to your folder for deleted photos.
		</p>
		{#if plan.others}
			<p class="font-semibold">
				There {plan.others === 1 ? 'is' : 'are'} also {some(plan.others, 'other file')} in there, which the app doesn't show:
			</p>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<ul id="other-files" tabindex="0">
				{#each plan.names as name (name)}<li>{name}</li>{/each}
				{#if plan.others > plan.names.length}<li>and {(plan.others - plan.names.length).toLocaleString()} more</li>{/if}
			</ul>
			<p>Do you want to delete everything anyway?</p>
		{/if}
	{/if}
	<div class="buttons">
		<!-- svelte-ignore a11y_autofocus -->
		<button type="button" id="cancel-delete" autofocus onclick={oncancel}>{problem ? 'Close' : 'Cancel'}</button>
		{#if !problem}
			<button
				type="button"
				id="confirm-delete"
				class="delete"
				disabled={!plan || started}
				onclick={() => {
					started = true;
					ondelete(plan!.id);
				}}
			>
				{plan?.others ? 'Delete anyway' : 'Delete'}
			</button>
		{/if}
	</div>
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
	p {
		margin-top: 0.75rem;
	}
	ul {
		max-height: 11rem;
		margin-top: 0.5rem;
		padding: 0.5rem 0.75rem;
		overflow-y: auto;
		border-radius: 0.5rem;
		background: var(--panel-field-color);
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}
	.buttons {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 1.25rem;
	}
	button {
		padding: 0.5rem 1rem;
		border-radius: 0.5rem;
		cursor: pointer;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	.delete {
		background: #b91c1c;
		color: #fff;
	}
	button:disabled {
		cursor: default;
		opacity: 0.5;
	}
</style>
