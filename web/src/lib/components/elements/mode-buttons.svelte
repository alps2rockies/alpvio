<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { mdiCheck } from '@mdi/js';
	import Icon from './icon.svelte';
	import { ONE_BUTTON } from '$lib/constants/modeButtons';
	import { currentMode, modes, openMode, type Mode } from '$lib/modes';

	interface Props {
		shown: boolean;
		fading: boolean;
		listOpen: boolean; // the list of the single button
		onpress: () => void;
	}
	let { shown, fading, listOpen = $bindable(), onpress }: Props = $props();

	const HOLD_MS = 500;
	const HOLD_MOVE = 10; // in pixels
	const NEXT_TAP_MS = 400; // quick taps go on to the next mode without opening those between
	const LIST_MS = 10000; // the list closes without a choice

	const single = new MediaQuery(ONE_BUTTON);

	let chosen: Mode | undefined = $state(); // with the single button, until it opens
	const shownMode = $derived($modes.find(({ mode }) => mode === (chosen ?? $currentMode)) ?? $modes[0]);
	let openTimer: number | undefined;
	let holdTimer: number | undefined;
	let listTimer: number | undefined;
	let heldAt: { x: number; y: number } | undefined;
	let wasHeld = false; // so the click that follows isn't a tap

	function open(mode: Mode) {
		window.clearTimeout(openTimer);
		chosen = undefined;
		listOpen = false;
		onpress();
		openMode(mode);
	}

	function next() {
		const at = $modes.findIndex(({ mode }) => mode === shownMode.mode);
		const { mode } = $modes[(at + 1) % $modes.length];
		onpress();
		chosen = mode;
		window.clearTimeout(openTimer);
		openTimer = window.setTimeout(() => open(mode), NEXT_TAP_MS);
	}

	function onPress(event: PointerEvent) {
		wasHeld = false;
		endHold();
		if (!event.isPrimary || event.button !== 0) return;
		heldAt = { x: event.clientX, y: event.clientY };
		holdTimer = window.setTimeout(openList, HOLD_MS);
	}

	function onMove(event: PointerEvent) {
		if (heldAt && Math.hypot(event.clientX - heldAt.x, event.clientY - heldAt.y) > HOLD_MOVE) endHold();
	}

	function endHold() {
		window.clearTimeout(holdTimer);
		heldAt = undefined;
	}

	function openList() {
		endHold();
		window.clearTimeout(openTimer);
		chosen = undefined;
		wasHeld = true;
		onpress();
		listOpen = true;
		window.clearTimeout(listTimer);
		listTimer = window.setTimeout(() => (listOpen = false), LIST_MS);
	}

	// Android sends this for a long press too, and its own menu must not open
	function onContextMenu(event: Event) {
		event.preventDefault();
		openList();
	}

	function onClick(event: MouseEvent) {
		if (wasHeld && event.detail) return (wasHeld = false);
		next();
	}

	// Only a press that began beside the list closes it, and not the end of the long one that opened it
	let pressedBeside = false;
	function onBeside() {
		if (pressedBeside) listOpen = false;
		pressedBeside = false;
	}

	function onKey(event: KeyboardEvent) {
		if (!listOpen || event.key !== 'Escape') return;
		event.stopImmediatePropagation();
		listOpen = false;
	}
	// Already here, so that it comes before the gallery, which would go up a folder
	window.addEventListener('keydown', onKey, true);

	$effect(() => {
		if (!single.current || !shown) listOpen = false;
	});

	onMount(() => {
		window.addEventListener('pointerup', endHold, true);
		window.addEventListener('pointercancel', endHold, true);
	});

	onDestroy(() => {
		window.removeEventListener('keydown', onKey, true);
		window.removeEventListener('pointerup', endHold, true);
		window.removeEventListener('pointercancel', endHold, true);
		for (const timer of [openTimer, holdTimer, listTimer]) window.clearTimeout(timer);
	});
</script>

{#if shown}
	{#if single.current}
		<button
			type="button"
			id="mode-button"
			class="mode"
			class:fading
			style="right: calc(0.75rem + var(--button-step))"
			aria-label="{shownMode.text}. Press for the next mode, hold for the list"
			aria-haspopup="menu"
			aria-expanded={listOpen}
			onpointerdown={onPress}
			onpointermove={onMove}
			oncontextmenu={onContextMenu}
			onclick={onClick}
		>
			<Icon path={shownMode.icon} size="1.4rem" ariaHidden />
		</button>
	{:else}
		{#each $modes as { mode, text, icon }, i (mode)}
			<button
				type="button"
				id="{mode}-button"
				class="mode"
				class:fading
				class:current={mode === $currentMode}
				style="right: calc(0.75rem + {$modes.length - i} * var(--button-step))"
				aria-label={text}
				title={text}
				aria-current={mode === $currentMode}
				onclick={() => open(mode)}
			>
				<Icon path={icon} size="1.4rem" ariaHidden />
			</button>
		{/each}
	{/if}
{/if}
{#if listOpen}
	<div
		class="fixed inset-0 z-200"
		role="presentation"
		onpointerdown={() => (pressedBeside = true)}
		onclick={onBeside}
		oncontextmenu={(event) => event.preventDefault()}
	></div>
	<div id="mode-list" role="menu" aria-label="Modes">
		{#each $modes as { mode, text, icon } (mode)}
			<button type="button" role="menuitemradio" aria-checked={mode === $currentMode} onclick={() => open(mode)}>
				<Icon path={icon} size="1.4rem" ariaHidden />
				<span>{text}</span>
				{#if mode === $currentMode}<Icon path={mdiCheck} size="1.2rem" ariaHidden />{/if}
			</button>
		{/each}
	</div>
{/if}

<style>
	.mode {
		position: fixed;
		top: 0.75rem;
		z-index: 200;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 0.5rem;
		color: var(--primary-color);
		background: color-mix(in srgb, var(--secondary-color) 50%, transparent);
		cursor: pointer;
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
		touch-action: manipulation;
	}
	/* The invisible edge around it keeps it easy to tap */
	.mode::before {
		content: '';
		position: absolute;
		inset: -0.45rem;
	}
	.mode:hover {
		background: color-mix(in srgb, var(--secondary-color) 80%, transparent);
	}
	.mode.current {
		color: var(--secondary-color);
		background: var(--primary-color);
	}
	.fading {
		opacity: 0;
		transition: opacity 2.25s linear;
	}
	#mode-list {
		position: fixed;
		top: 3.6rem;
		right: 0.75rem;
		z-index: 200;
		min-width: 13rem;
		max-height: calc(100vh - 4.4rem);
		overflow-y: auto;
		padding: 0.4rem;
		border-radius: 0.75rem;
		color: var(--panel-text-color);
		background: var(--panel-color);
		box-shadow: 0 0.5rem 2rem rgb(0 0 0 / 0.5);
		-webkit-user-select: none;
		user-select: none;
	}
	#mode-list button {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		width: 100%;
		padding: 0.7rem 0.8rem;
		border-radius: 0.5rem;
		text-align: left;
		cursor: pointer;
	}
	#mode-list button:hover {
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	#mode-list button[aria-checked='true'] {
		color: var(--panel-accent-color);
	}
	#mode-list span {
		flex: 1;
	}
</style>
