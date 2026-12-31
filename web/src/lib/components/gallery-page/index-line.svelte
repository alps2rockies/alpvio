<script lang="ts">
	import * as api from '$lib/index';
	import { onMount } from 'svelte';

	interface Props {
		/** Whether the controls over the gallery show, and this with them */
		shown: boolean;
		/** Whether there is a line here */
		present: boolean;
	}
	let { shown, present = $bindable() }: Props = $props();

	const PROGRESS_MS = 1000;
	const END_MS = 10000;

	let job: api.Job | undefined = $state.raw(); // while it runs
	let ended = $state('');
	let stopping = $state(false);
	let gone = false;
	let timer: number | undefined;
	$effect(() => {
		present = !!job || !!ended;
	});

	const photos = (number: number) => `${number.toLocaleString()} ${number === 1 ? 'photo' : 'photos'}`;

	function say(text: string) {
		job = undefined;
		ended = text;
		window.clearTimeout(timer);
		timer = window.setTimeout(() => (ended = ''), END_MS);
	}

	/** Shows how far it is until it ends. The server goes on also without this. */
	export async function follow(started: api.Job) {
		let now = started;
		stopping = false;
		ended = '';
		for (let missed = 0; now.running; ) {
			job = now;
			await new Promise((resolve) => window.setTimeout(resolve, PROGRESS_MS));
			if (gone) return;
			try {
				now = await api.getJob('index');
				missed = 0;
			} catch (err) {
				if (++missed >= 10) return say((err as Error).message);
			}
		}
		const { total, done, failed, reason } = now;
		if (now.id !== started.id || gone) return (job = undefined); // the server has started again
		const all = done + failed >= total;
		say(
			[
				all ? `${photos(done)} indexed.` : `Stopped after ${photos(done)}.`,
				all && failed ? `${photos(failed)} could not be read.` : '',
				!all && reason ? `${reason}.` : ''
			].join(' ')
		);
	}

	function stop() {
		stopping = true;
		if (job) api.stopJob(job.id).catch(() => (stopping = false));
	}

	/** Shows one that is still running */
	export async function resume() {
		const now = await api.getJob('index').catch(() => undefined);
		if (now?.running && !job && !gone) follow(now);
	}

	onMount(() => () => {
		gone = true;
		window.clearTimeout(timer);
	});
</script>

{#if job}
	<div id="index-line" data-bar class="line" class:away={!shown} role="status">
		<span>Indexing: {(job.done + job.failed).toLocaleString()} of {photos(job.total)}</span>
		<button type="button" disabled={stopping} onmousedown={(event) => event.preventDefault()} onclick={stop}>
			{stopping ? 'Stopping' : 'Stop'}
		</button>
	</div>
{:else if ended}
	<div id="index-line" data-bar class="line" role="status"><span>{ended}</span></div>
{/if}

<style>
	.line {
		position: absolute;
		bottom: var(--index-line);
		left: 50%;
		display: flex;
		align-items: center;
		gap: 1rem;
		width: max-content;
		max-width: calc(100vw - 2rem);
		padding: 0.25rem 1rem;
		border-radius: 0.5rem;
		background: rgb(0 0 0 / 80%);
		color: #fff;
		transform: translateX(-50%);
		transition:
			opacity 0.2s,
			visibility 0.2s;
	}
	.away {
		opacity: 0;
		visibility: hidden;
	}
	span {
		padding: 0.5rem 0;
	}
	button {
		padding: 0.5rem;
		font-weight: 600;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
</style>
