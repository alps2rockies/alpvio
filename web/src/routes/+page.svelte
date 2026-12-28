<script lang="ts">
	import * as api from '$lib/index';
	import { onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import HomePage from '$lib/components/home-page/home-page.svelte';
	import GridPage from '$lib/components/grid-page/grid-page.svelte';
	import TouchScreen from '$lib/components/elements/touch-screen.svelte';
	import QuickSettings from '$lib/components/elements/quick-settings.svelte';
	import { configStore } from '$lib/stores/config.store';
	import { clientIdentifierStore } from '$lib/stores/persist.store';
	import { applyTheme } from '$lib/hooks/useTheme';

	const CONFIG_CHECK_MS = 60000;

	const isGrid = $derived($configStore.layout === 'grid');

	// These apply while the slideshow runs. A change to any other setting starts it over.
	const liveSettings = $derived([
		'theme',
		'background',
		'borderSize',
		'accentColor',
		'fullscreenOnTap',
		'keepAwake',
		'transitionDuration',
		'imageZoom',
		'imagePan',
		'imageFill',
		'gridChangeCount',
		'gridInterval',
		'gridSize',
		'gridShape',
		'gridWideCells',
		...(isGrid ? ['interval'] : [])
	]);
	const restartOn = $derived(
		JSON.stringify(Object.entries($configStore).filter(([key]) => !liveSettings.includes(key)))
	);

	// Followed by the automatic mode, also when it changes during the day
	const deviceIsDark = new MediaQuery('(prefers-color-scheme: dark)');
	$effect(() => applyTheme($configStore, deviceIsDark.current));

	// Picks up changes made on the admin page. Reloading would leave full screen, so that is only
	// done when the server was updated and has other settings than this page knows.
	async function checkConfig() {
		const current = $configStore;
		try {
			const res = await api.getConfig({ clientIdentifier: $clientIdentifierStore });
			// Skip the answer if the quick settings changed something in the meantime
			if (res.status !== 200 || $configStore !== current) return;
			if (Object.keys(res.data).join() !== Object.keys(current).join()) window.location.reload();
			else if (JSON.stringify(res.data) !== JSON.stringify(current)) configStore.ps(res.data);
		} catch {
			// Server unreachable; try again next time
		}
	}

	onMount(() => {
		const timer = window.setInterval(checkConfig, CONFIG_CHECK_MS);
		return () => window.clearInterval(timer);
	});
</script>

<svelte:head>
	<title>Folder to Display</title>
</svelte:head>
{#key restartOn}
	{#if isGrid}
		<GridPage />
	{:else}
		<HomePage />
	{/if}
{/key}
<QuickSettings />
<TouchScreen />
