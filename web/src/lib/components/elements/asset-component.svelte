<script lang="ts">
	import type { AssetResponseDto } from '$lib/immichFrameApi';
	import * as api from '$lib/index';
	import ErrorElement from './error-element.svelte';
	import Asset from './asset.svelte';
	import type AssetComponent from './asset.svelte';
	import LoadingElement from './LoadingElement.svelte';
	import { fade } from 'svelte/transition';
	import { configStore } from '$lib/stores/config.store';
	import { slideFade } from '$lib/constants/timing';
	import { isWideAsset } from '$lib/constants/asset-type';
	import { Confetti } from 'svelte-confetti';
	import { slideshowStore } from '$lib/stores/slideshow.store';

	api.init();

	interface Props {
		assets: [string, AssetResponseDto, api.AssetFaceResponseDto[], api.AlbumResponseDto[]][];
		interval?: number;
		error?: boolean;
		loaded?: boolean;
		split?: boolean;
		hasBday?: boolean;
		showLocation?: boolean;
		showPhotoDate?: boolean;
		showImageDesc?: boolean;
		showPeopleDesc?: boolean;
		showTagsDesc?: boolean;
		showAlbumName?: boolean;
		imageFill?: boolean;
		imageZoom?: boolean;
		imagePan?: boolean;
		playAudio?: boolean;
		onVideoWaiting?: () => void;
		onVideoPlaying?: () => void;
		onAssetError?: () => void;
	}

	let {
		assets,
		interval = 20,
		error = false,
		loaded = false,
		split = false,
		hasBday = false,
		showLocation = true,
		showPhotoDate = true,
		showImageDesc = true,
		showPeopleDesc = true,
		showTagsDesc = true,
		showAlbumName = true,
		imageFill = false,
		imageZoom = false,
		imagePan = false,
		playAudio = false,
		onVideoWaiting = () => {},
		onVideoPlaying = () => {},
		onAssetError = () => {}
	}: Props = $props();
	let instantTransition = slideshowStore.instantTransition;
	let transitionDuration = $derived(
		$instantTransition ? 0 : slideFade($configStore) * 1000
	);
	let transitionDelay = $derived($instantTransition ? 0 : transitionDuration / 2 + 25);

	// Triple and quad view give wide photos two places; split view has equal halves
	const cells = (asset: AssetResponseDto) =>
		$configStore.layout !== 'splitview' && isWideAsset(asset) ? 2 : 1;
	const cellCount = $derived(assets.reduce((sum, item) => sum + cells(item[1]), 0));

	// One entry per photo on screen
	let assetComponents = $state<(AssetComponent | undefined)[]>([]);

	export const pause = async () => {
		for (const component of assetComponents) await component?.pause?.();
	};

	export const play = async () => {
		for (const component of assetComponents) await component?.play?.();
	};
</script>

{#if hasBday}
	<div
		class="z-1000 top-[-50px] fixed l-0 h-dvh-safe w-screen flex justify-center overflow-hidden pointer-events-none"
	>
		<Confetti
			x={[-5, 5]}
			y={[0, 0.1]}
			delay={[500, 2000]}
			infinite
			duration={5000}
			amount={200}
			fallDistance="100vh"
		/>
	</div>
{/if}

{#if error}
	<ErrorElement />
{:else if loaded}
	{#key assets}
		<div
			class="grid absolute h-dvh-safe w-screen"
			out:fade={{ duration: transitionDuration / 2 }}
			in:fade={{ duration: transitionDuration / 2, delay: transitionDelay }}
		>
			{#if split}
				<div
					class="grid"
					style="column-gap: {$configStore.borderSize ?? 2}px;
						grid-template-columns: repeat({cellCount}, minmax(0, 1fr));"
				>
					{#each assets as item, i (item[1].id)}
						<div
							id="image_portrait_{i + 1}"
							class="relative grid h-dvh-safe overflow-hidden"
							style="grid-column: span {cells(item[1])};"
						>
						<Asset
							asset={item}
							{interval}
							{showLocation}
							{showPhotoDate}
							{showImageDesc}
							{showPeopleDesc}
							{showTagsDesc}
							{showAlbumName}
							{imageFill}
							{imageZoom}
							{imagePan}
							{split}
							{playAudio}
							{onVideoWaiting}
							{onVideoPlaying}
							{onAssetError}
							bind:this={assetComponents[i]}
						/>
						</div>
					{/each}
				</div>
			{:else}
				<div id="image_default" class="relative grid h-dvh-safe w-screen">
						<Asset
							asset={assets[0]}
							{interval}
							{showLocation}
							{showPhotoDate}
							{showImageDesc}
							{showPeopleDesc}
							{showTagsDesc}
							{showAlbumName}
							{imageFill}
							{imageZoom}
							{imagePan}
							{split}
							{playAudio}
							{onVideoWaiting}
							{onVideoPlaying}
							{onAssetError}
							bind:this={assetComponents[0]}
						/>
				</div>
			{/if}
		</div>
	{/key}
{:else}
	<div class="grid absolute h-dvh-safe w-screen">
		<LoadingElement />
	</div>
{/if}
