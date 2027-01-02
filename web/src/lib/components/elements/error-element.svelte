<script lang="ts">
	import { onMount } from 'svelte';
	import * as api from '$lib/index';
	import { adminOpen } from '$lib/stores/viewer.store';
	import { authSecretStore } from '$lib/stores/persist.store';

	const LOOKING_MS = 2000;

	interface Props {
		message?: string;
		authError?: boolean;
	}

	let authSecret: string = $state('');
	function Authenticate() {
		if (!authSecret) return;
		authSecretStore.set(authSecret);
		location.reload();
	}

	let { message = '', authError: authError = false }: Props = $props();

	// The server knows more if its photo folders aren't set up
	let problem = $state('');
	let looking = $state(false); // for photos, after its start
	onMount(() => {
		if (authError) return;
		let timer: number | undefined;
		const check = async () => {
			const before = looking;
			try {
				({ problem, looking } = await api.getProblem());
			} catch {
				return; // the page reloads later anyway
			}
			if (before && (!looking || !problem)) return $adminOpen ? undefined : location.reload(); // there are photos now, or never will be
			if (looking) timer = window.setTimeout(check, LOOKING_MS);
		};
		check();
		return () => window.clearTimeout(timer);
	});
	let retryMessage = $derived(
		!authError
			? 'The page will automatically refresh every 30 seconds until a connection is re-established.'
			: ''
	);
</script>

<div
	class="place-self-center container flex flex-col items-center justify-center px-5 mx-auto my-8 space-y-8 text-center sm:max-w-md"
>
	{#if !looking}
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="w-40 h-40 text-frame-primary">
		<path
			fill="currentColor"
			d="M256,16C123.452,16,16,123.452,16,256S123.452,496,256,496,496,388.548,496,256,388.548,16,256,16ZM403.078,403.078a207.253,207.253,0,1,1,44.589-66.125A207.332,207.332,0,0,1,403.078,403.078Z"
		></path>
		<rect width="176" height="32" x="168" y="320" fill="currentColor"></rect>
		<polygon
			fill="currentColor"
			points="210.63 228.042 186.588 206.671 207.958 182.63 184.042 161.37 162.671 185.412 138.63 164.042 117.37 187.958 141.412 209.329 120.042 233.37 143.958 254.63 165.329 230.588 189.37 251.958 210.63 228.042"
		></polygon>
		<polygon
			fill="currentColor"
			points="383.958 182.63 360.042 161.37 338.671 185.412 314.63 164.042 293.37 187.958 317.412 209.329 296.042 233.37 319.958 254.63 341.329 230.588 365.37 251.958 386.63 228.042 362.588 206.671 383.958 182.63"
		></polygon>
	</svg>
	{/if}
	<div class="text-3xl text-frame-primary">
		{#if authError}
			<p>Could not authenticate client</p>
			<br />
			<input
				type="text"
				class="text-center bg-transparent border-frame-primary border-2"
				placeholder="add secret..."
				bind:value={authSecret}
			/>
			<button class="text-xl border-frame-primary border-2 rounded-md p-2 m-2" onclick={Authenticate}
				>Authenticate</button
			>
		{:else if problem || message}
			<p class={looking ? 'animate-pulse' : ''}>
				{problem || message}
			</p>
		{:else}
			<p>
				{message ||
					'Cannot reach the Alpvio server. Check the container logs.'}
			</p>

			<p class="text-lg mt-6 opacity-60 animate-pulse">
				{retryMessage}
			</p>
		{/if}
	</div>
</div>
