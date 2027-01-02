<script lang="ts">
	import { onMount } from 'svelte';
	import { configStore } from '$lib/stores/config.store';

	// For phones and tablets: a screen that doesn't go to sleep
	const RETRY_MS = 30000;

	// True where a finger is the main way to point, so not on computers and TVs
	const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
	const keepAwake = $derived(isTouchDevice && $configStore.keepAwake === true);

	let lock: WakeLockSentinel | undefined;
	let requesting = false;

	// Browsers offer this over HTTPS only. They end it when the page is hidden, and may refuse it
	// before the first tap or when the battery is low, so it is asked for again.
	async function stayAwake() {
		if (!keepAwake || lock || requesting || document.hidden || !('wakeLock' in navigator)) return;
		requesting = true;
		try {
			const granted = await navigator.wakeLock.request('screen');
			lock = granted;
			granted.addEventListener('release', () => {
				if (lock === granted) lock = undefined;
			});
			if (!keepAwake) letSleep(); // turned off meanwhile
		} catch (err) {
			console.warn('The screen may go to sleep:', err);
		} finally {
			requesting = false;
		}
	}

	function letSleep() {
		lock?.release();
		lock = undefined;
	}

	$effect(() => {
		if (keepAwake) stayAwake();
		else letSleep();
	});

	onMount(() => {
		window.addEventListener('click', stayAwake, true);
		document.addEventListener('visibilitychange', stayAwake);
		const retry = window.setInterval(stayAwake, RETRY_MS);
		return () => {
			window.removeEventListener('click', stayAwake, true);
			document.removeEventListener('visibilitychange', stayAwake);
			window.clearInterval(retry);
			letSleep();
		};
	});
</script>
