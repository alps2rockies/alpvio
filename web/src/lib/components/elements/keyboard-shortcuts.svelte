<script lang="ts">
	interface Props {
		next: () => void;
		back: () => void;
		pause: () => void;
	}

	let { next, back, pause }: Props = $props();

	function onkeydown(event: KeyboardEvent) {
		// Arrows and space belong to the sliders and checkboxes there
		if ((event.target as Element | null)?.closest?.('[data-quick-settings]')) return;
		const action = { ArrowRight: next, ArrowLeft: back, ' ': pause }[event.key];
		if (!action) return;
		event.preventDefault();
		action();
	}
</script>

<svelte:window {onkeydown} />
