<script lang="ts">
	import HomePage from '$lib/components/home-page/home-page.svelte';
	import GridPage from '$lib/components/grid-page/grid-page.svelte';
	import QuickSettings from '$lib/components/elements/quick-settings.svelte';
	import { configStore } from '$lib/stores/config.store';
	import { applyTheme } from '$lib/hooks/useTheme';

	// Settings that need the slideshow to start over. The others apply while it runs.
	const restartOn = $derived(
		$configStore.layout === 'grid'
			? `grid ${$configStore.gridColumns} ${$configStore.gridRows}`
			: `${$configStore.layout} ${$configStore.interval}`
	);

	$effect(() => applyTheme($configStore.theme));
</script>

<svelte:head>
	<title>Folder to Display</title>
</svelte:head>
{#key restartOn}
	{#if $configStore.layout === 'grid'}
		<GridPage />
	{:else}
		<HomePage />
	{/if}
{/key}
<QuickSettings />
