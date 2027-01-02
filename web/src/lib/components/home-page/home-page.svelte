<script lang="ts">
	import * as api from '$lib/index';
	import ProgressBar from '$lib/components/elements/progress-bar.svelte';
	import { slideshowStore } from '$lib/stores/slideshow.store';
	import { clientIdentifierStore, authSecretStore } from '$lib/stores/persist.store';
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import KeyboardShortcuts from '../elements/keyboard-shortcuts.svelte';
	import WheelSteps from '../elements/wheel-steps.svelte';
	import AssetComponent from '../elements/asset-component.svelte';
	import type AssetComponentInstance from '../elements/asset-component.svelte';
	import { configStore } from '$lib/stores/config.store';
	import { applyBaseFontSize } from '$lib/hooks/useTheme';
	import ErrorElement from '../elements/error-element.svelte';
	import LoadingElement from '../elements/LoadingElement.svelte';
	import { openingDone } from '$lib/opening';
	import CacheMessage from '../elements/cache-message.svelte';
	import Swipes from '../elements/swipes.svelte';
	import ClickControls from '../elements/click-controls.svelte';
	import { followFavorites } from '$lib/hooks/favoriteFilter';
	import { slideshowShown } from '$lib/stores/grid.store';
	import { adminOpen, removedPhotos, showPause, slideshowWaits } from '$lib/stores/viewer.store';
	import { page } from '$app/state';
	import { ProgressBarStatus } from '../elements/progress-bar.types';
	import { photoTime } from '$lib/constants/timing';
	import { isImageAsset, isVideoAsset, isWideAsset } from '$lib/constants/asset-type';

	interface AssetsState {
		assets: [string, api.AssetResponseDto, api.AssetFaceResponseDto[], api.AlbumResponseDto[]][];
		error: boolean;
		loaded: boolean;
		split: boolean;
		hasBday: boolean;
	}

	api.init();

	const PRELOAD_ASSETS = 5;
	const TRANSITION_WATCHDOG_MS = 10000;
	const VIDEO_STALL_MS = 15000;
	const CURSOR_HIDE_MS = 2000;
	const RELOAD_ON_ERROR_MS = 30000;

	let assetHistory: api.AssetResponseDto[][] = $state([]);
	let assetBacklog: api.AssetResponseDto[] = $state([]);

	let displayingAssets: api.AssetResponseDto[] = $state([]);

	const { restartProgress, stopProgress, instantTransition } = slideshowStore;

	let progressBarStatus: ProgressBarStatus = $state(ProgressBarStatus.Playing);
	let progressBar: ProgressBar = $state() as ProgressBar;
	let assetComponent: AssetComponentInstance = $state() as AssetComponentInstance;
	let currentDuration: number = $state(photoTime($configStore));

	let consecutiveErrorSkips = 0;
	let errorSkipScheduled = false;
	let watchdogTimer: number | undefined;
	let videoStallTimeout: number | undefined;
	let timeoutId: number | undefined;

	let userPaused: boolean = $state(false);

	let error: boolean = $state(false);
	let authError: boolean = $state(false);
	let errorMessage: string = $state('');
	let assetsState: AssetsState = $state({
		assets: [],
		error: false,
		loaded: false,
		split: false,
		hasBday: false
	});
	let assetPromisesDict: Record<
		string,
		Promise<[string, api.AssetResponseDto, api.AssetFaceResponseDto[], api.AlbumResponseDto[]]>
	> = {};

	let unsubscribeRestart: () => void;
	let unsubscribeStop: () => void;
	let refreshInterval: number;

	let cursorVisible = $state(true);

	const authsecret = page.url.searchParams.get('authsecret');

	if (authsecret && authsecret != $authSecretStore) {
		authSecretStore.set(authsecret);
		api.init();
	}

	const hideCursor = () => {
		cursorVisible = false;
	};

	const showCursor = () => {
		cursorVisible = true;
		clearTimeout(timeoutId);
		timeoutId = window.setTimeout(hideCursor, CURSOR_HIDE_MS);
	};

	async function updateAssetPromises() {
		for (let asset of displayingAssets) {
			if (!(asset.id in assetPromisesDict)) {
				assetPromisesDict[asset.id] = loadAsset(asset);
			}
		}
		for (let i = 0; i < PRELOAD_ASSETS; i++) {
			if (i >= assetBacklog.length) {
				break;
			}
			if (!(assetBacklog[i].id in assetPromisesDict)) {
				assetPromisesDict[assetBacklog[i].id] = loadAsset(assetBacklog[i]);
			}
		}
		// Collect keys to remove first to avoid modifying dict during async iteration
		const keysToRemove = Object.keys(assetPromisesDict).filter(
			(key) =>
				!displayingAssets.find((item) => item.id === key) &&
				!assetBacklog.find((item) => item.id === key)
		);

		keysToRemove.forEach((key) => {
			const promise = assetPromisesDict[key];
			delete assetPromisesDict[key];
			promise
				.then(([url]) => revokeObjectUrl(url))
				.catch((err) => console.warn('Failed to resolve asset during cleanup:', err));
		});
	}

	async function loadAssets() {
		try {
			let assetRequest = await api.getAssets({ clientIdentifier: $clientIdentifierStore });

			if (assetRequest.status != 200) {
				if (assetRequest.status == 401) {
					authError = true;
				}
				error = true;
				return;
			}

			error = false;
			// Photos still waiting come first, and aren't added twice in a small library
			const waiting = new Set(assetBacklog.map((asset) => asset.id));
			assetBacklog = [
				...assetBacklog,
				...assetRequest.data.filter(
					(asset) => (isImageAsset(asset) || isVideoAsset(asset)) && !waiting.has(asset.id)
				)
			];
		} catch {
			error = true;
		}
	}

	let isHandlingAssetTransition = $state(false);
	let splashEnding = $state(false); // the first photos are ready before the opening animation has ended
	let transitionEpoch = 0;
	let pendingTransition: { previous: boolean; instant: boolean } | null = $state(null);

	const handleDone = async (previous: boolean = false, instant: boolean = false) => {
		if (isHandlingAssetTransition) {
			pendingTransition = { previous, instant };
			return;
		}

		const currentEpoch = ++transitionEpoch;
		isHandlingAssetTransition = true;

		clearTimeout(watchdogTimer);
		clearTimeout(videoStallTimeout);
		// Watchdog: If the transition (fetching/loading assets) hangs, force-release the lock.
		watchdogTimer = window.setTimeout(() => {
			if (currentEpoch === transitionEpoch && isHandlingAssetTransition) {
				console.error('Transition watchdog triggered: Force-resetting lock due to hang');
				isHandlingAssetTransition = false;

				// Bump the epoch so the original (still-awaiting) transition becomes a no-op
				// when/if it eventually resolves, and force a fresh advance.
				transitionEpoch++;
				const next = pendingTransition ?? { previous: false, instant: true };
				pendingTransition = null;
				handleDone(next.previous, next.instant).catch((err) => {
					console.error('handleDone failed:', err);
					isHandlingAssetTransition = false;
				});
			}
		}, TRANSITION_WATCHDOG_MS);

		try {
			userPaused = false;
			progressBar.restart(false);
			$instantTransition = instant;
			if (previous) await getPreviousAssets();
			else await getNextAssets();
			await tick();

			if (currentEpoch !== transitionEpoch) return;

			if ($slideshowWaits) await hold();
			else {
				await assetComponent?.play?.();
				progressBar.play();
			}
			consecutiveErrorSkips = 0;
		} finally {
			if (currentEpoch === transitionEpoch) {
				isHandlingAssetTransition = false;
				clearTimeout(watchdogTimer);

				if (pendingTransition) {
					const next = pendingTransition;
					pendingTransition = null;
					handleDone(next.previous, next.instant).catch((err) => {
						console.error('handleDone failed:', err);
						isHandlingAssetTransition = false;
					});
				}
			}
		}
	};

	async function hold() {
		await assetComponent?.pause?.();
		await progressBar?.pause();
	}

	// Photos that were deleted don't come up again
	$effect(() => {
		const removed = $removedPhotos;
		if (!removed.size) return;
		untrack(() => {
			assetBacklog = assetBacklog.filter(({ id }) => !removed.has(id));
			assetHistory = assetHistory.map((x) => x.filter(({ id }) => !removed.has(id))).filter((x) => x.length);
		});
	});

	onMount(() =>
		followFavorites(
			() => assetBacklog.map(({ id }) => id),
			(gone) => (assetBacklog = assetBacklog.filter(({ id }) => !gone.has(id)))
		)
	);

	// Waits while a photo or the gallery is open over it
	let held = false;
	$effect(() => {
		const viewing = $slideshowWaits;
		untrack(async () => {
			if (viewing === held) return;
			held = viewing;
			if (held) return hold();
			if (displayingAssets.some(({ id }) => $removedPhotos.has(id))) {
				const paused = userPaused;
				await handleDone(false, true);
				if (!paused) return;
				userPaused = true;
				return hold();
			}
			if (userPaused || isHandlingAssetTransition) return; // the transition goes on by itself
			await assetComponent?.play?.();
			await progressBar?.play();
		});
	});

	// For the keyboard and the symbols on screen
	const next = async () => {
		await handleDone(false, true);
	};
	const back = async () => {
		await handleDone(true, true);
	};
	// With a swipe or a key, which have no button that changes
	const pause = () => {
		showPause(progressBarStatus == ProgressBarStatus.Paused ? 'play' : 'pause');
		return togglePause();
	};
	const togglePause = async () => {
		if (progressBarStatus == ProgressBarStatus.Paused) {
			userPaused = false;
			await assetComponent?.play?.();
			await progressBar.play();
		} else {
			userPaused = true;
			await assetComponent?.pause?.();
			await progressBar.pause();
		}
	};

	async function getNextAssets() {
		if (assetBacklog.length < photosToChooseFrom()) {
			await loadAssets();
			if (assetBacklog.length) error = false; // those can still be shown
		}

		if (!error && !assetBacklog.length) {
			error = true;
			errorMessage = 'No assets were found! Check your configuration.';
			return;
		}

		const next = takeNextGroup();

		const seen = displayingAssets.filter(({ id }) => !$removedPhotos.has(id));
		if (seen.length) {
			assetHistory.push(seen);
		}

		if (assetHistory.length > 250) {
			assetHistory = assetHistory.slice(-250);
		}

		displayingAssets = next;
		await updateAssetPromises();
		const epoch = transitionEpoch;
		let picked = await pickAssets(next);
		for (let tries = 0; picked.error && assetBacklog.length && tries < 5 && epoch === transitionEpoch; tries++) {
			displayingAssets = takeNextGroup();
			await updateAssetPromises();
			picked = await pickAssets(displayingAssets);
		}
		splashEnding = true;
		clearTimeout(watchdogTimer); // nothing hangs, however long this takes
		await openingDone();
		splashEnding = false;
		if (epoch === transitionEpoch) assetsState = picked; // otherwise the watchdog has moved on
	}

	async function getPreviousAssets() {
		if (!assetHistory.length) {
			return;
		}

		const next = assetHistory.pop()!;

		if (displayingAssets.length) {
			assetBacklog.unshift(...displayingAssets);
		}

		displayingAssets = next;
		await updateAssetPromises();
		const epoch = transitionEpoch;
		const picked = await pickAssets(next);
		if (epoch === transitionEpoch) assetsState = picked; // otherwise the watchdog has moved on
	}

	const layout = () => $configStore.layout?.trim().toLowerCase();

	// How many photos should be waiting, so that the last ones of a batch don't end up alone
	function photosToChooseFrom() {
		return { splitview: 2, tripleview: 8, quadview: 8 }[layout() ?? ''] ?? 1;
	}

	function takeNextGroup() {
		if (!assetBacklog.length) return [];
		if (layout() === 'quadview') return takePlaces(4);
		if (layout() === 'tripleview') return takePlaces(3);

		// Split view shows the next two photos side by side, whatever their shape
		const size = layout() === 'splitview' ? 2 : 1;
		if (!isImageAsset(assetBacklog[0])) return assetBacklog.splice(0, 1);
		const group = assetBacklog.filter(isImageAsset).slice(0, size);
		assetBacklog = assetBacklog.filter((asset) => !group.includes(asset));
		return group;
	}

	// Three or four places side by side, of which a wide photo takes two. The first photo waiting is
	// always used; the others are the first ones that fit beside it.
	function takePlaces(places: number) {
		if (!isImageAsset(assetBacklog[0])) return assetBacklog.splice(0, 1);
		const images = assetBacklog.filter(isImageAsset);
		const group: api.AssetResponseDto[] = [];
		let taken = 0;
		for (const asset of images) {
			const size = isWideAsset(asset) ? 2 : 1;
			if (taken + size > places) continue;
			group.push(asset);
			taken += size;
		}
		const other = images.find((asset) => isWideAsset(asset) && !group.includes(asset));
		if (taken === places - 1 && other) {
			if (group.length === 1) {
				// Triple view without a narrow photo: two wide ones share the screen in halves
				group.push(other);
			} else if (!group.some(isWideAsset)) {
				// Only narrow ones and one place left: a wide one replaces the last
				group.splice(-1, 1, other);
			}
		}
		assetBacklog = assetBacklog.filter((asset) => !group.includes(asset));
		return group;
	}

	function hasBirthday(assets: api.AssetResponseDto[]) {
		let today = new Date();
		let hasBday: boolean = false;

		for (let asset of assets) {
			for (let person of asset.people ?? []) {
				let birthdate = new Date(person.birthDate ?? '');
				if (birthdate.getDate() === today.getDate() && birthdate.getMonth() === today.getMonth()) {
					hasBday = true;
					break;
				}
			}
			if (hasBday) break;
		}

		return hasBday;
	}

	function updateCurrentDuration(assets: api.AssetResponseDto[]) {
		const durations = assets
			.map((asset) => getAssetDurationSeconds(asset))
			.filter((value) => value > 0);
		const fallback = photoTime($configStore);
		currentDuration = durations.length ? Math.max(...durations) : fallback;
	}

	function getAssetDurationSeconds(asset: api.AssetResponseDto) {
		if (isVideoAsset(asset)) {
			const parsed = parseAssetDuration(asset.duration);
			const fallback = photoTime($configStore);
			return parsed > 0 ? parsed : fallback;
		}
		return photoTime($configStore);
	}

	function parseAssetDuration(duration?: number | null) {
		if (!duration || duration <= 0) {
			return 0;
		}
		return duration / 1000; // milliseconds → seconds
	}

	async function pickAssets(assets: api.AssetResponseDto[]) {
		let newAssets = [];
		try {
			updateCurrentDuration(assets);
			for (let asset of assets) {
				try {
					newAssets.push(await assetPromisesDict[asset.id]);
				} catch (err) {
					console.warn('Skipping photo:', err); // it may have been deleted
				}
			}
			if (!newAssets.length) throw new Error('No photo to show');
			return {
				assets: newAssets,
				error: false,
				loaded: true,
				split: newAssets.length > 1 && assets.every(isImageAsset),
				hasBday: hasBirthday(assets)
			};
		} catch {
			updateCurrentDuration([]);
			return {
				assets: [],
				error: true,
				loaded: false,
				split: false,
				hasBday: false
			};
		}
	}

	async function loadAsset(assetResponse: api.AssetResponseDto) {
		let assetUrl: string;

		if (isVideoAsset(assetResponse)) {
			// Stream videos directly instead of preloading
			assetUrl = api.getAssetStreamUrl(
				assetResponse.id,
				$clientIdentifierStore,
				assetResponse.type
			);
		} else {
			// Preload images as blobs
			const req = await api.downloadPhoto(() =>
				api.getAsset(assetResponse.id, {
					clientIdentifier: $clientIdentifierStore,
					assetType: assetResponse.type
				})
			);
			if (req.status != 200) {
				throw new Error(`Failed to load asset ${assetResponse.id}: status ${req.status}`);
			}
			assetUrl = getObjectUrl(req.data);
		}

		let album: api.AlbumResponseDto[] | null = null;
		if ($configStore.showAlbumName) {
			const albumReq = await api.getAlbumInfo(assetResponse.id, {
				clientIdentifier: $clientIdentifierStore
			});
			album = albumReq.data ?? [];
		}

		// if the people array is already populated, there is no need to call the API again
		if ($configStore.showPeopleDesc && (assetResponse.people ?? []).length == 0) {
			const assetInfoRequest = await api.getAssetInfo(assetResponse.id, {
				clientIdentifier: $clientIdentifierStore
			});
			assetResponse.people = assetInfoRequest.data.people;
		}

		let faces: api.AssetFaceResponseDto[] = [];
		if (!isVideoAsset(assetResponse) && ($configStore.imageZoom || $configStore.imagePan)) {
			const facesRequest = await api.getAssetFaces(assetResponse.id, {
				clientIdentifier: $clientIdentifierStore
			});
			faces = facesRequest.data;
		}

		return [assetUrl, assetResponse, faces, album] as [
			string,
			api.AssetResponseDto,
			api.AssetFaceResponseDto[],
			api.AlbumResponseDto[]
		];
	}

	function getObjectUrl(image: Blob) {
		return URL.createObjectURL(image);
	}

	function revokeObjectUrl(url: string) {
		// Only revoke blob URLs, not streaming URLs
		if (!url.startsWith('blob:')) return;
		try {
			URL.revokeObjectURL(url);
		} catch {
			console.warn('Failed to revoke object URL:', url);
		}
	}

	$effect(() => applyBaseFontSize($configStore.baseFontSize));

	onMount(() => {
		window.addEventListener('mousemove', showCursor);
		window.addEventListener('click', showCursor);

		// 30 second reload on error
		refreshInterval = window.setInterval(() => {
			if (error && !$adminOpen) window.location.reload();
		}, RELOAD_ON_ERROR_MS);

		unsubscribeRestart = restartProgress.subscribe((value) => {
			if (value) {
				progressBar.restart(value);
				assetComponent?.play?.();
			}
		});

		unsubscribeStop = stopProgress.subscribe((value) => {
			if (value) {
				progressBar.restart(false);
				assetComponent?.pause?.();
			}
		});

		// The time of the first photos starts once they are on screen
		isHandlingAssetTransition = true;
		getNextAssets().finally(() => {
			isHandlingAssetTransition = false;
			if ($slideshowWaits) hold();
			else progressBar?.play();
		});

		return () => {
			transitionEpoch++; // an unfinished transition must not touch the closed page
			window.removeEventListener('mousemove', showCursor);
			window.removeEventListener('click', showCursor);
			window.clearInterval(refreshInterval);
			window.clearTimeout(timeoutId);
			window.clearTimeout(videoStallTimeout);
			window.clearTimeout(watchdogTimer);
		};
	});

	$effect(() => {
		if (assetsState.loaded || error) $slideshowShown = true;
	});

	onDestroy(async () => {
		if (unsubscribeRestart) {
			unsubscribeRestart();
		}

		if (unsubscribeStop) {
			unsubscribeStop();
		}

		const revokes = Object.values(assetPromisesDict).map(async (p) => {
			try {
				const [url] = await p;
				revokeObjectUrl(url);
			} catch (err) {
				console.warn('Failed to resolve asset during destroy cleanup:', err);
			}
		});
		await Promise.allSettled(revokes);
		assetPromisesDict = {};
	});
</script>

<section data-slideshow class="fixed grid h-dvh-safe w-screen touch-none bg-frame-secondary" class:cursor-none={!cursorVisible}>
	{#if error}
		<ErrorElement {authError} message={errorMessage} />
	{:else if displayingAssets}
		<div class="absolute h-screen w-screen">
			<AssetComponent
				showLocation={$configStore.showImageLocation}
				interval={currentDuration}
				showImageDesc={$configStore.showImageDesc}
				showPeopleDesc={$configStore.showPeopleDesc}
				showTagsDesc={$configStore.showTagsDesc}
				showAlbumName={$configStore.showAlbumName}
				{...assetsState}
				imageFill={$configStore.imageFill}
				imageZoom={$configStore.imageZoom}
				imagePan={$configStore.imagePan}
				bind:this={assetComponent}
				playAudio={$configStore.playAudio}
				onVideoWaiting={async () => {
					await progressBar.pause();
					clearTimeout(videoStallTimeout);
					if (userPaused) return;

					videoStallTimeout = window.setTimeout(
						() => {
							if (!userPaused) {
								console.warn('Video stalled, skipping...');
								handleDone(false, true);
							}
						},
						Math.max(5000, Math.min(VIDEO_STALL_MS, currentDuration * 1000))
					);
				}}
				onVideoPlaying={async () => {
					consecutiveErrorSkips = 0;
					clearTimeout(videoStallTimeout);
					if (!userPaused) {
						await progressBar.play();
					}
				}}
				onAssetError={async () => {
					if (errorSkipScheduled) return;
					errorSkipScheduled = true;

					consecutiveErrorSkips++;
					if (consecutiveErrorSkips > 10) {
						error = true;
						errorMessage =
							'Too many consecutive asset load failures. Please check your network or server connection.';
						errorSkipScheduled = false;
						return;
					}

					await handleDone(false, true);
					errorSkipScheduled = false;
				}}
			/>
		</div>

		<KeyboardShortcuts {next} {back} {pause} />
		{#if layout() !== 'grid'}
			<WheelSteps {next} {back} busy={isHandlingAssetTransition} />
		{/if}
		{#if assetsState.loaded && !$slideshowWaits}
			<Swipes {next} {back} {pause} />
			<ClickControls {next} {back} pause={togglePause} paused={userPaused} />
		{/if}

		<ProgressBar
			duration={currentDuration}
			bind:this={progressBar}
			bind:status={progressBarStatus}
			onDone={handleDone}
		/>
	{:else}
		<LoadingElement />
	{/if}
	<CacheMessage waiting={isHandlingAssetTransition && !splashEnding} />
</section>
