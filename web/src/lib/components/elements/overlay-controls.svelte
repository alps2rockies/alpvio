<script lang="ts">
	import { mdiChevronRight, mdiPlay, mdiPause, mdiChevronLeft } from '@mdi/js';
	import Icon from './icon.svelte';
	import { ProgressBarStatus } from './progress-bar.types';

	interface Props {
		status: ProgressBarStatus;
		overlayVisible: boolean;
		next: () => void;
		back: () => void;
		pause: () => void;
	}

	let {
		status = $bindable(),
		overlayVisible,
		next,
		back,
		pause
	}: Props = $props();

	function shortcuts(node: any, shortcutList: any[]) {
		function handleKeyDown(event: KeyboardEvent) {
			// Arrows and space belong to the sliders and checkboxes there
			if ((event.target as Element | null)?.closest?.('[data-quick-settings]')) return;
			const shortcut = shortcutList.find((s) => s.key === event.key);
			if (shortcut && shortcut.action) {
				event.preventDefault();
				shortcut.action();
			}
		}

		window.addEventListener('keydown', handleKeyDown);

		return {
			destroy() {
				window.removeEventListener('keydown', handleKeyDown);
			}
		};
	}

	// Define your shortcut list
	const shortcutList = $derived([
		{
			key: 'ArrowRight',
			action: next
		},
		{
			key: 'ArrowLeft',
			action: back
		},
		{
			key: ' ',
			action: pause
		}
	]);
</script>

<svelte:window use:shortcuts={shortcutList} />

{#if overlayVisible}
	<div class="inset-0 z-100 grid grid-cols-3 gap-2 [filter:var(--frame-halo)]">
		<div id="overlayback" class="group grid place-items-center">
			<button class="opacity-0 group-hover:opacity-100 text-frame-primary" onclick={back}
				><Icon
					title="Back"
					class="max-h-[min(5rem,16.5vh)] max-w-[min(5rem,16.5vh)] h-[16.5vh] w-[16.5vw]"
					path={mdiChevronLeft}
					size=""
				/></button
			>
		</div>

		<div class="grid grid-rows-3 gap-2">
			<div></div>

			<div id="overlaypause" class="group grid place-items-center">
				<button onclick={pause} class="opacity-0 group-hover:opacity-100 text-frame-primary">
					<Icon
						class="max-h-[min(5rem,16.5vh)] max-w-[min(5rem,16.5vh)] h-[16.5vh] w-[16.5vw]"
						title={status == ProgressBarStatus.Paused ? 'Play' : 'Pause'}
						path={status == ProgressBarStatus.Paused ? mdiPlay : mdiPause}
						size=""
					/>
				</button>
			</div>

			<div></div>
		</div>

		<div id="overlaynext" class="group grid place-items-center">
			<button class="opacity-0 group-hover:opacity-100 text-frame-primary" onclick={next}
				><Icon
					title="Next"
					class="max-h-[min(5rem,16.5vh)] max-w-[min(5rem,16.5vh)] h-[16.5vh] w-[16.5vw]"
					path={mdiChevronRight}
					size=""
				/>
			</button>
		</div>
	</div>
{/if}
