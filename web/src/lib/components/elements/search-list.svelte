<script lang="ts">
	import * as api from '$lib/index';
	import { untrack } from 'svelte';
	import { mdiFilmstrip, mdiFolderOutline, mdiImageOutline } from '@mdi/js';
	import Icon from './icon.svelte';
	import type { Found } from '$lib/stores/viewer.store';

	// The first names that a search finds, for where the gallery with all of them would cover what is playing
	interface Props {
		/** The id of the search, see searchId */
		search: string;
		onchoose: (found: Found) => void;
		onall: () => void;
	}
	let { search, onchoose, onall }: Props = $props();

	const SHOWN = 7; // below each heading

	interface Group {
		title: string;
		icon: string;
		items: (Found & { where: string })[];
	}
	let groups: Group[] = $state.raw([]);
	let total = $state(0);
	let message = $state('');
	let request = 0;

	$effect(() => {
		const wanted = search;
		untrack(() => load(wanted));
	});

	// The names from before stay until the new ones are there
	async function load(wanted: string) {
		const current = ++request;
		try {
			const answers = await Promise.all([false, true].map((video) => api.getGalleryFolder(wanted, video, SHOWN)));
			if (current !== request) return;
			const found = (kind: 'folders' | 'photos') =>
				answers.map((answer, i) =>
					answer[kind].map(({ id, name, where = '' }) => ({
						id,
						name,
						video: i === 1,
						folder: kind === 'folders',
						where: where.split('/').slice(0, -1).join(' / ')
					}))
				);
			const [folders, files] = [found('folders'), found('photos')];
			groups = [
				{ title: 'Photo Folders', icon: mdiFolderOutline, items: folders[0] },
				{ title: 'Video Folders', icon: mdiFolderOutline, items: folders[1] },
				{ title: 'Photos', icon: mdiImageOutline, items: files[0] },
				{ title: 'Videos', icon: mdiFilmstrip, items: files[1] }
			].filter((x) => x.items.length);
			total = answers.reduce((sum, x) => sum + (x.total ?? 0) + (x.totalFolders ?? 0), 0);
			message = total ? '' : `Nothing was found for “${api.searchText(wanted)}”.${answers.some((x) => x.filtered) ? ' “Show only” is on.' : ''}`;
		} catch (err) {
			if (current !== request) return;
			groups = [];
			total = 0;
			message = (err as Error).message;
		}
	}

	const keepFocus = (event: MouseEvent) => event.preventDefault();
</script>

{#each groups as { title, icon, items } (title)}
	<h2>{title}</h2>
	<ul>
		{#each items as item (item.id)}
			<li>
				<button type="button" data-found={item.id} title={item.name} onmousedown={keepFocus} onclick={() => onchoose(item)}>
					<Icon path={icon} size="1.2rem" class="flex-none" ariaHidden />
					<span class="min-w-0 flex-auto">
						<span class="block truncate">{item.name}</span>
						{#if item.where}<span class="where block truncate">{item.where}</span>{/if}
					</span>
				</button>
			</li>
		{/each}
	</ul>
{/each}
{#if message}<p role="status">{message}</p>{/if}
{#if total}
	<button type="button" id="show-all-found" onmousedown={keepFocus} onclick={onall}>
		{total === 1 ? 'Show the result in the gallery' : `Show all ${total.toLocaleString()} results`}
	</button>
{/if}

<style>
	h2 {
		padding: 0.5rem 0.5rem 0.2rem;
		font-size: 0.85rem;
		opacity: 0.8;
	}
	button {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		width: 100%;
		min-height: 2.75rem;
		padding: 0.25rem 0.5rem;
		border-radius: 0.5rem;
		line-height: 1.25;
		text-align: left;
		cursor: pointer;
	}
	/* A touch screen would keep it after a tap */
	@media (hover: hover) {
		button:hover {
			background: color-mix(in srgb, currentColor 14%, transparent);
		}
	}
	.where {
		font-size: 0.75rem;
		opacity: 0.7;
	}
	p {
		padding: 0.5rem;
	}
	#show-all-found {
		justify-content: center;
		margin-top: 0.5rem;
		background: color-mix(in srgb, currentColor 14%, transparent);
	}
</style>
