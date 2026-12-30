<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';

	const SHOWN_MS = 2000;

	let visible = $state(true);

	onMount(() => {
		const timer = window.setTimeout(() => (visible = false), SHOWN_MS);
		return () => window.clearTimeout(timer);
	});
</script>

{#if visible}
	<p
		id="token-warning"
		role="alert"
		class="pointer-events-none fixed top-3 left-1/2 z-1200 w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-lg bg-amber-400 px-4 py-2 text-center text-black"
		out:fade={{ duration: 200 }}
	>
		No access token is set. Anyone who can open this address can see your photos.
	</p>
{/if}
