<script lang="ts">
	import HomePage from '$lib/components/home-page/home-page.svelte';
	import GridPage from '$lib/components/grid-page/grid-page.svelte';
	import { configStore } from '$lib/stores/config.store';
</script>

<svelte:head>
	<title>Folder to Display</title>
</svelte:head>
{#if $configStore.layout === 'grid'}
	<GridPage />
{:else}
	<HomePage />
{/if}
