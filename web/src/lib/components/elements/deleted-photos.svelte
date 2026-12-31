<script lang="ts">
	import * as api from '$lib/index';
	import { onMount, untrack } from 'svelte';
	import { mdiClose, mdiTrashCanOutline } from '@mdi/js';
	import Icon from './icon.svelte';
	import { isNear } from '$lib/constants/near';
	import { watchMouse } from '$lib/hooks/mouseOver';
	import { shieldPending } from '$lib/stores/shield.store';
	import { deletingMany, galleryOpen, menuButtonShown, photoDeleted, removedPhotos, undoLineShown, viewedPhoto } from '$lib/stores/viewer.store';

	interface Props {
		/** Shows a photo that was put back with Undo */
		onundo: (photo: string) => void;
		/** Whether the symbol shows on a large photo. Without it, it depends on the menu button. */
		symbol?: boolean;
		/** How much higher the line with Undo is, because the trash can below it is */
		lift?: string;
	}
	let { onundo, symbol, lift = '0px' }: Props = $props();

	const UNDO_MS = 2000; // on a large photo
	const UNDO_GALLERY_MS = 3000;
	const PROGRESS_MS = 500;
	const ERROR_MS = 6000;
	const COUNT_MS = 5000; // the number is asked for at most this often
	const FADE_AFTER_MS = 3000; // like the quick menu
	const FADE_MS = 2250; // the same as in the style below

	// The line with Undo
	let last: { item: string; photo: string; inGallery?: boolean } | undefined; // the photo that was just deleted
	let line: 'undo' | 'error' | 'job' | undefined = $state();
	let undoText = $state('');
	let undoMs = UNDO_MS;
	let job: api.Job | undefined = $state.raw(); // while many files are deleted or put back
	let stopping = $state(false);
	export const isLineShown = () => !!line;
	let error = $state('');
	let working = $state(false);
	let onLine = false;
	let lineTimer: number | undefined;

	// The symbol at the top left, and its list
	let count = $state(0);
	// In the slideshow, a mouse has to come close to it. A finger or the Tab key shows it with the menu button.
	let mouseAway = $state(!window.matchMedia('(hover: none)').matches);
	const MIDDLE = 1.8; // of the symbol, in rem from both edges
	const symbolVisible = $derived(
		(symbol ?? ($menuButtonShown && ($galleryOpen || !mouseAway))) && count > 0 && $shieldPending === undefined
	);

	function onPointer(event: PointerEvent) {
		if (event.pointerType === 'touch') return (mouseAway = false);
		const middle = MIDDLE * parseFloat(getComputedStyle(document.documentElement).fontSize);
		mouseAway = !isNear(event.clientX - middle, event.clientY - middle);
	}

	function onTab(event: KeyboardEvent) {
		if (event.key === 'Tab') mouseAway = false;
	}
	let countedAt = -Infinity;
	let open = $state(false);
	let items: api.DeletedPhoto[] = $state.raw([]);
	let problem = $state('');
	let fading = $state(false);
	let fadeTimer: number | undefined;
	let root: HTMLElement;

	/** After each delete. `total` is how many can be put back. */
	export function deleted(item: string, photo: string, total: number) {
		last = { item, photo };
		undoText = 'Photo deleted';
		undoMs = UNDO_MS;
		showLine('undo', undoMs);
		count = total;
		if (open) load();
	}

	$effect(() => {
		const now = $photoDeleted;
		if (!now) return;
		untrack(() => {
			$photoDeleted = undefined;
			deleted(now.item, now.photo, now.count);
			last = { item: now.item, photo: now.photo, inGallery: true };
			undoMs = UNDO_GALLERY_MS;
			showLine('undo', undoMs);
		});
	});

	$effect(() => undoLineShown.set(!!line));

	const files = (number: number) => `${number.toLocaleString()} ${number === 1 ? 'file' : 'files'}`;

	/** Shows how far it is until it ends, and returns the end. The server goes on also without this. */
	async function follow(started: api.Job) {
		let now = started;
		stopping = false;
		for (let missed = 0; now.running; ) {
			job = now;
			line = 'job';
			window.clearTimeout(lineTimer);
			await new Promise((resolve) => window.setTimeout(resolve, PROGRESS_MS));
			try {
				now = await api.getJob();
				missed = 0;
			} catch (err) {
				if (++missed < 10) continue;
				job = undefined;
				hideLine();
				throw err;
			}
			if (now.id !== started.id) break; // another screen has started one meanwhile
		}
		job = undefined;
		hideLine();
		count = now.count;
		const ids = new Set(now.id === started.id ? now.photos : []);
		$removedPhotos =
			now.kind === 'delete'
				? new Set([...$removedPhotos, ...ids])
				: new Set([...$removedPhotos].filter((id) => !ids.has(id)));
		if (open) load();
		return now;
	}

	const failures = ({ failed, reason, kind }: api.Job) =>
		failed ? ` ${files(failed)} ${kind === 'delete' ? 'stayed in place' : 'could not be put back'}. ${reason}.`.replace('..', '.') : '';

	$effect(() => {
		const started = $deletingMany;
		if (started) untrack(() => followDelete(started));
	});

	async function followDelete(started: api.Job) {
		$deletingMany = undefined;
		try {
			const ended = await follow(started);
			if (!ended.done) {
				error = ended.reason || 'Nothing was deleted.';
				return showLine('error', ERROR_MS);
			}
			last = { item: ended.item, photo: '' };
			undoText = `${files(ended.done)} deleted.${failures(ended)}`;
			undoMs = UNDO_GALLERY_MS;
			showLine('undo', undoMs);
		} catch (err) {
			error = (err as Error).message;
			showLine('error', ERROR_MS);
		}
	}

	function showLine(what: typeof line, duration: number) {
		line = what;
		window.clearTimeout(lineTimer);
		// It can't disappear just before a click
		if (!onLine) lineTimer = window.setTimeout(() => (line = undefined), duration);
	}

	function onLineHover(event: PointerEvent) {
		onLine = event.type === 'pointerenter' && event.pointerType !== 'touch';
		if (line && line !== 'job') showLine(line, line === 'undo' ? undoMs : ERROR_MS);
	}

	function hideLine() {
		line = undefined;
		onLine = false;
		window.clearTimeout(lineTimer);
	}

	// Another screen or the admin page may have changed it
	$effect(() => {
		if ((symbol || $menuButtonShown) && $shieldPending === undefined) updateCount();
	});

	async function updateCount() {
		if (performance.now() - countedAt < COUNT_MS) return;
		countedAt = performance.now();
		try {
			const total = await api.countDeletedPhotos();
			if (total === undefined) countedAt = Infinity; // not signed in, until the page is loaded again
			if ($shieldPending === undefined) count = total ?? 0;
		} catch (err) {
			console.warn('Could not count the deleted photos:', err);
		}
	}

	async function putBack(item: string) {
		const answer = await api.undeletePhoto(item);
		if ('kind' in answer) {
			const ended = await follow(answer);
			if (ended.failed || ended.done < ended.total)
				throw new Error(`${files(ended.done)} put back.${failures(ended)} The rest is still in the list.`);
			items = items.filter(({ id }) => id !== item);
			return '';
		}
		const { photo, count: total } = answer;
		$removedPhotos = new Set([...$removedPhotos].filter((id) => id !== photo));
		count = total;
		items = items.filter(({ id }) => id !== item);
		if (last?.item === item && line === 'undo') hideLine();
		return photo;
	}

	async function undo() {
		if (!last || working) return;
		const { item, inGallery } = last;
		working = true;
		window.clearTimeout(lineTimer);
		try {
			const photo = await putBack(item);
			if (last.item === item) hideLine();
			if (photo && !inGallery) onundo(photo);
		} catch (err) {
			error = (err as Error).message;
			showLine('error', ERROR_MS);
		} finally {
			working = false;
		}
	}

	async function undelete(item: string) {
		onActivity();
		if (working) return;
		working = true;
		problem = '';
		try {
			await putBack(item);
			if (!items.length) close();
		} catch (err) {
			problem = (err as Error).message;
		} finally {
			working = false;
			onActivity();
		}
	}

	async function load() {
		try {
			items = await api.getDeletedPhotos();
			count = items.length;
		} catch (err) {
			problem = (err as Error).message;
		}
	}

	async function toggle() {
		if (open) return close();
		problem = '';
		await load();
		open = true;
		onActivity();
	}

	function close() {
		open = fading = false;
		window.clearTimeout(fadeTimer);
	}

	function onActivity() {
		fading = false;
		window.clearTimeout(fadeTimer);
		if (!open || mouseOver) return;
		fadeTimer = window.setTimeout(() => {
			fading = true;
			fadeTimer = window.setTimeout(close, FADE_MS);
		}, FADE_AFTER_MS);
	}

	// The list stays while the mouse is on it or on its button
	let mouseOver = false;
	function onMouseOver(over: boolean) {
		mouseOver = over;
		onActivity();
	}

	// Chrome also reports movement when only the photos under the pointer change
	let mouseAt = '';
	function onPointerMove(event: PointerEvent) {
		const at = `${event.screenX},${event.screenY}`;
		if (at !== mouseAt) onActivity();
		mouseAt = at;
	}

	// The previews need the session of the admin page, so they can't be plain addresses. Each loads
	// when it is about to be seen.
	function preview(image: HTMLImageElement, id: string) {
		let url = '';
		let gone = false;
		const observer = new IntersectionObserver(
			async ([entry]) => {
				if (!entry.isIntersecting) return;
				observer.disconnect();
				const blob = await api.getDeletedPreview(id).catch(() => undefined);
				if (!blob || gone) return;
				image.src = url = URL.createObjectURL(blob);
			},
			{ root: image.closest('#deleted-list'), rootMargin: '200px' }
		);
		observer.observe(image);
		return {
			destroy() {
				gone = true;
				observer.disconnect();
				if (url) URL.revokeObjectURL(url);
			}
		};
	}

	// The shield decides what is in the list
	$effect(() => {
		if ($shieldPending === undefined) return;
		if (untrack(() => line) !== 'job') hideLine();
		open = fading = false;
		items = [];
		count = 0;
		countedAt = -Infinity;
	});

	// A press outside of the open list, or on the fading one, does nothing else
	let ignoreClick = false;

	function onPress(event: PointerEvent) {
		ignoreClick = false;
		if (!open || event.button) return;
		if (!root.contains(event.target as Node)) {
			ignoreClick = true;
			close();
		} else if (fading) {
			ignoreClick = true;
			onActivity();
		}
	}

	function onClick(event: MouseEvent) {
		if (ignoreClick) {
			event.preventDefault();
			event.stopPropagation();
		}
		ignoreClick = false;
	}

	function onKey(event: KeyboardEvent) {
		if (!open || event.key !== 'Escape') return;
		event.stopImmediatePropagation(); // the photo behind it stays open
		close();
	}

	onMount(() => {
		window.addEventListener('pointerdown', onPress, true);
		window.addEventListener('click', onClick, true);
		window.addEventListener('keydown', onKey, true);
		const inList = (element: Element) => !!element.closest('#deleted-list, #deleted-photos');
		const stopWatching = watchMouse(inList, onMouseOver);
		return () => {
			stopWatching();
			window.removeEventListener('pointerdown', onPress, true);
			window.removeEventListener('click', onClick, true);
			window.removeEventListener('keydown', onKey, true);
			for (const timer of [lineTimer, fadeTimer]) window.clearTimeout(timer);
		};
	});

	// Buttons don't take the focus, so that the space bar stays for the photos
	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

<svelte:window onpointermovecapture={onPointer} onpointerdowncapture={onPointer} onkeydowncapture={onTab} />

<!-- Clicks and swipes in here are not for the slideshow -->
<div bind:this={root} data-quick-settings data-deleted-photos>
	{#if line}
		<div
			id="undo-line"
			role="status"
			class:in-gallery={$galleryOpen && !$viewedPhoto}
			style:--lift={lift}
			class="fixed left-1/2 z-1150 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-lg px-4 py-1"
			onpointerenter={onLineHover}
			onpointerleave={onLineHover}
		>
			{#if line === 'undo'}
				<span class="py-2">{undoText}</span>
				<button type="button" class="undo" disabled={working} onmousedown={keepFocus} onclick={undo}>Undo</button>
			{:else if line === 'job' && job}
				<span class="py-2">
					{job.kind === 'delete' ? 'Deleting' : 'Putting back'}: {(job.done + job.failed).toLocaleString()} of {files(job.total)}
				</span>
				<button
					type="button"
					class="undo"
					disabled={stopping}
					onmousedown={keepFocus}
					onclick={() => {
						stopping = true;
						if (job) api.stopJob(job.id).catch(() => (stopping = false));
					}}
				>
					{stopping ? 'Stopping' : 'Stop'}
				</button>
			{:else}
				<span class="py-2">{error}</span>
			{/if}
		</div>
	{/if}

	{#if symbolVisible || open}
		<button
			type="button"
			id="deleted-photos"
			class="fixed top-3 left-3 z-1150 grid size-[2.1rem] cursor-pointer place-items-center rounded-lg bg-frame-secondary/50 text-frame-primary before:absolute before:-inset-[0.45rem] hover:bg-frame-secondary/80 pointer-coarse:before:-inset-[0.6rem]"
			aria-label={open ? 'Close the deleted photos' : `Deleted photos: ${count}`}
			aria-expanded={open}
			title="Deleted photos"
			onmousedown={keepFocus}
			onclick={toggle}
		>
			<Icon path={open ? mdiClose : mdiTrashCanOutline} size="1.4rem" ariaHidden />
			{#if !open}<span class="count">{count}</span>{/if}
		</button>
	{/if}

	{#if open}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			id="deleted-list"
			role="dialog"
			aria-label="Deleted photos"
			tabindex="-1"
			class:fading
			class="fixed top-16 left-3 z-1150 max-h-[calc(100dvh-5rem)] w-96 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-xl bg-frame-panel/75 backdrop-blur-[10px] p-4 text-frame-panel-text shadow-2xl"
			onpointermove={onPointerMove}
			onscroll={onActivity}
			onwheel={onActivity}
		>
			<h2 class="text-lg font-semibold">Deleted photos</h2>
			{#if problem}<p role="alert" class="mt-2 text-sm font-semibold">{problem}</p>{/if}
			<ul class="mt-2 flex flex-col gap-2">
				{#each items as { id, name, folder, files: number } (id)}
					<li class="flex items-center gap-3">
						<img class="preview" use:preview={id} alt="" draggable="false" />
						<span class="min-w-0 flex-auto">
							<span class="block truncate" title={name}>{name}</span>
							<span class="block truncate text-sm opacity-75" title={folder}>{number > 1 ? `${files(number)} in ` : ''}{folder}</span>
						</span>
						<button
							type="button"
							class="undelete"
							aria-label="Undelete {name}"
							disabled={working}
							onmousedown={keepFocus}
							onclick={() => undelete(id)}
						>
							Undelete
						</button>
					</li>
				{:else}
					<li>Nothing to put back.</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<style>
	.fading {
		opacity: 0;
		transition: opacity 2.25s linear;
	}
	#deleted-list {
		touch-action: pan-y;
	}
	/* Above the trash can of a large photo, with a gap so that nobody presses the wrong one */
	#undo-line {
		bottom: calc(6.5rem + var(--lift));
		background: rgb(0 0 0 / 80%);
		color: #fff;
		text-shadow: 0 0 3px rgb(0 0 0 / 80%);
	}
	/* Below the controls, which stay usable while many files are deleted */
	#undo-line.in-gallery {
		bottom: 1.5rem;
	}
	.undo {
		padding: 0.5rem;
		font-weight: 600;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.undelete {
		flex: none;
		padding: 0.5rem 0.75rem;
		border-radius: 0.5rem;
		cursor: pointer;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	/* A touch screen would keep it after a tap */
	@media (hover: hover) {
		.undelete:hover {
			background: color-mix(in srgb, currentColor 24%, transparent);
		}
	}
	.preview {
		flex: none;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 0.4rem;
		object-fit: cover;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
	.count {
		position: absolute;
		top: -0.4rem;
		right: -0.4rem;
		min-width: 1.15rem;
		padding: 0 0.25rem;
		border-radius: 1rem;
		background: var(--panel-color);
		color: var(--panel-text-color);
		box-shadow: 0 0 0 1px color-mix(in srgb, currentColor 35%, transparent);
		font-size: 0.7rem;
		line-height: 1.15rem;
		text-align: center;
	}
</style>
