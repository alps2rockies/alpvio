<script lang="ts">
	interface Props {
		next: () => void;
		back: () => void;
		pause: () => void;
	}

	let { next, back, pause }: Props = $props();

	function onkeydown(event: KeyboardEvent) {
		// Arrows belong to the sliders there
		if ((event.target as Element | null)?.closest?.('[data-quick-settings]')) return;
		if (event.key === ' ') {
			if (event.ctrlKey || event.altKey || event.metaKey) return;
			// Space also presses a button, and belongs to the field for the access token
			if ((event.target as Element | null)?.closest?.('input, button:not([data-control])')) return;
		}
		const action = { ArrowRight: next, ArrowLeft: back, ArrowUp: pause, ArrowDown: pause, ' ': pause }[event.key];
		if (!action) return;
		event.preventDefault();
		if (action === pause && event.repeat) return; // held down
		action();
	}
</script>

<svelte:window {onkeydown} />
