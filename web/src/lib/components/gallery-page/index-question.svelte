<script lang="ts">
	import Question from './question.svelte';

	interface Props {
		/** How many photos are in what is selected */
		photos: number;
		/** Why it can't start */
		problem?: string;
		oncancel: () => void;
		onstart: (large: boolean) => Promise<void>;
	}
	let { photos, problem, oncancel, onstart }: Props = $props();

	let started = $state(false);

	async function start(large: boolean) {
		started = true;
		await onstart(large);
		started = false;
	}

	// What copies of common photos need, in MB
	function space(from: number, to: number) {
		const large = photos * to >= 1000;
		const some = (each: number) =>
			Number(((photos * each) / (large ? 1000 : 1)).toPrecision(1)).toLocaleString();
		return photos * to < 10 ? 'less than 10 MB' : `roughly ${some(from)} to ${some(to)} ${large ? 'GB' : 'MB'}`;
	}
</script>

<Question id="index-question" title="Index {photos.toLocaleString()} {photos === 1 ? 'photo' : 'photos'}?" {oncancel}>
	{#if problem}<p role="alert" class="font-semibold">{problem}</p>{/if}
	<p>
		The server makes the resized copies now, so that these photos show at once later. Copies that are already there are
		skipped. It goes on if you close this page.
	</p>
	<button type="button" id="index-small" class="choice" disabled={started} onclick={() => start(false)}>
		<strong>Small copies</strong>
		<span>For the gallery and grids. Needs {space(0.1, 0.2)}.</span>
	</button>
	<button type="button" id="index-large" class="choice" disabled={started} onclick={() => start(true)}>
		<strong>Small and large copies</strong>
		<span>Also for the slideshow and for opening a photo. Takes longer and needs {space(0.4, 1)}.</span>
	</button>
	<div class="buttons">
		<!-- svelte-ignore a11y_autofocus -->
		<button type="button" id="cancel-index" autofocus onclick={oncancel}>Cancel</button>
	</div>
</Question>

<style>
	.choice {
		display: grid;
		width: 100%;
		margin-top: 0.75rem;
		text-align: left;
	}
	.choice span {
		font-size: 0.85rem;
		opacity: 0.85;
	}
</style>
