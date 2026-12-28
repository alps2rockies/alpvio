<script lang="ts">
	import * as api from '$lib/index';
	import { onMount } from 'svelte';
	import { mdiClose, mdiMenu, mdiWeatherNight, mdiWhiteBalanceSunny } from '@mdi/js';
	import Icon from './icon.svelte';
	import { configStore } from '$lib/stores/config.store';

	const SAVE_DELAY_MS = 300;
	const BUTTON_HIDE_MS = 2000;
	const MENU_HIDE_MS = 60000;

	const layouts = [
		['splitview', 'Split view'],
		['tripleview', 'Triple view'],
		['grid', 'Grid'],
		['single', 'Single']
	];
	const sliders = [
		['gridColumns', 'Vertical Photos'],
		['gridRows', 'Horizontal Photos']
	] as const;
	const checkboxes = [
		['imageZoom', 'Zoom'],
		['imagePan', 'Pan'],
		['imageFill', 'Crop/Fill Space']
	] as const;

	let root: HTMLElement;
	let open = $state(false);
	let buttonVisible = $state(false);
	let screenName = $state('');
	let message = $state('');
	let unsaved: api.ClientSettingsDto = $state({});
	let values = $derived({ ...$configStore, ...unsaved });
	const isDay = $derived(values.theme === 'day');
	const isGrid = $derived(values.layout === 'grid');

	let hideTimer: number | undefined;
	let saveTimer: number | undefined;
	let saving = Promise.resolve();

	function onActivity() {
		buttonVisible = true;
		window.clearTimeout(hideTimer);
		hideTimer = window.setTimeout(
			() => {
				buttonVisible = false;
				if (open) close();
			},
			open ? MENU_HIDE_MS : BUTTON_HIDE_MS
		);
	}

	async function toggle() {
		if (open) return close();
		open = true;
		message = '';
		onActivity();
		try {
			screenName = (await api.getDevice()).name;
		} catch (err) {
			message = (err as Error).message;
		}
	}

	function close() {
		// Moving the focus away also commits a number that is still being typed
		(document.activeElement as HTMLElement | null)?.blur();
		open = false;
		onActivity();
	}

	function change(changes: api.ClientSettingsDto) {
		unsaved = { ...unsaved, ...changes };
		window.clearTimeout(saveTimer);
		saveTimer = window.setTimeout(save, SAVE_DELAY_MS);
	}

	function changeNumber(event: Event, key: 'interval' | 'transitionDuration') {
		const input = event.currentTarget as HTMLInputElement;
		if (input.value && input.validity.valid) {
			message = '';
			change({ [key]: input.valueAsNumber });
		} else {
			message = `Enter a number from ${input.min} to ${input.max}.`;
			input.value = String(values[key]);
		}
	}

	// One request at a time, so that an older reply can't undo a newer change
	function save() {
		window.clearTimeout(saveTimer);
		saving = saving.then(async () => {
			const changes = $state.snapshot(unsaved);
			if (!Object.keys(changes).length) return;
			try {
				const config = await api.saveDeviceSettings(changes);
				message = '';
				configStore.ps(config);
			} catch (err) {
				message = `Not saved. ${(err as Error).message}`;
			}
			// Keep anything that was changed again in the meantime
			unsaved = Object.fromEntries(
				Object.entries(unsaved).filter(
					([key, value]) => value !== changes[key as keyof api.ClientSettingsDto]
				)
			);
		});
		return saving;
	}

	async function openAdmin(event: MouseEvent) {
		event.preventDefault();
		await save();
		window.location.href = '/admin#this-screen';
	}

	onMount(() => {
		const onPointerDown = (event: PointerEvent) => {
			if (open && !root.contains(event.target as Node)) close();
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (open && event.key === 'Escape') close();
		};
		const activity = ['mousemove', 'click', 'keydown', 'input'];
		activity.forEach((name) => window.addEventListener(name, onActivity));
		window.addEventListener('pointerdown', onPointerDown);
		window.addEventListener('keydown', onKeyDown);
		return () => {
			activity.forEach((name) => window.removeEventListener(name, onActivity));
			window.removeEventListener('pointerdown', onPointerDown);
			window.removeEventListener('keydown', onKeyDown);
			window.clearTimeout(hideTimer);
			window.clearTimeout(saveTimer);
		};
	});
</script>

<div bind:this={root} data-quick-settings>
	{#if buttonVisible || open}
		<button
			class="fixed top-3 right-3 z-200 grid size-12 cursor-pointer place-items-center rounded-lg bg-frame-secondary/50 text-frame-primary hover:bg-frame-secondary/80"
			aria-label={open ? 'Close quick settings' : 'Quick settings'}
			aria-expanded={open}
			onclick={toggle}
		>
			<Icon path={open ? mdiClose : mdiMenu} size="2rem" ariaHidden />
		</button>
	{/if}

	{#if open}
		<div
			id="quick-settings"
			role="dialog"
			aria-label="Quick settings"
			class="fixed top-18 right-3 z-200 flex max-h-[calc(100vh-5.5rem)] w-80 max-w-[calc(100vw-1.5rem)] flex-col gap-3 overflow-y-auto rounded-xl bg-frame-panel/95 p-4 text-base text-frame-panel-text shadow-2xl"
		>
			<div>
				<h2 class="text-lg font-semibold">{screenName || 'This screen'}</h2>
				<p class="text-sm opacity-75">Changes apply to this screen only.</p>
			</div>

			<button
				type="button"
				class="action flex items-center justify-center gap-2"
				onclick={() => change({ theme: isDay ? 'night' : 'day' })}
			>
				<Icon path={isDay ? mdiWeatherNight : mdiWhiteBalanceSunny} size="1.3rem" ariaHidden />
				{isDay ? 'Switch to Night mode' : 'Switch to Day mode'}
			</button>

			<label class="row" class:unused={isGrid}>
				Seconds per photo (not grid)
				<input
					type="number"
					min="3"
					max="3600"
					step="any"
					disabled={isGrid}
					value={values.interval}
					onchange={(event) => changeNumber(event, 'interval')}
				/>
			</label>
			<label class="row">
				Transition seconds (0-5)
				<input
					type="number"
					min="0"
					max="5"
					step="0.1"
					value={values.transitionDuration}
					onchange={(event) => changeNumber(event, 'transitionDuration')}
				/>
			</label>
			<label class="row">
				Layout
				<select
					value={values.layout}
					onchange={(event) => change({ layout: event.currentTarget.value })}
				>
					{#each layouts as [value, text] (value)}
						<option {value}>{text}</option>
					{/each}
				</select>
			</label>

			{#each sliders as [key, text] (key)}
				<label class="block" class:unused={!isGrid}>
					<span class="flex justify-between">{text}<output>{values[key]}</output></span>
					<input
						class="w-full"
						type="range"
						min="1"
						max="16"
						disabled={!isGrid}
						value={values[key]}
						oninput={(event) => change({ [key]: event.currentTarget.valueAsNumber })}
					/>
				</label>
			{/each}
			{#if !isGrid}
				<p class="-mt-2 text-sm opacity-75">The two sliders work in the Grid layout.</p>
			{/if}

			{#each checkboxes as [key, text] (key)}
				{@const unused = isGrid && key !== 'imageFill'}
				<label class="flex items-center gap-3" class:unused>
					<input
						class="size-5"
						type="checkbox"
						disabled={unused}
						checked={values[key]}
						onchange={(event) => change({ [key]: event.currentTarget.checked })}
					/>
					{text}
				</label>
			{/each}

			<p role="status" class="text-sm font-semibold empty:hidden">{message}</p>
			<a
				class="action"
				href="/admin#this-screen"
				onclick={openAdmin}>All settings</a
			>
		</div>
	{/if}
</div>

<style>
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.row input,
	select {
		width: 7.5rem;
		flex: none;
		padding: 0.35rem 0.5rem;
		border: 1px solid #777;
		border-radius: 0.4rem;
		background: var(--panel-field-color);
		color: inherit;
	}
	.action {
		padding: 0.5rem;
		border-radius: 0.5rem;
		text-align: center;
		cursor: pointer;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	.action:hover {
		background: color-mix(in srgb, currentColor 24%, transparent);
	}
	#quick-settings {
		color-scheme: dark;
	}
	:global([data-theme='day']) #quick-settings {
		color-scheme: light;
	}
	.unused {
		opacity: 0.45;
	}
</style>
