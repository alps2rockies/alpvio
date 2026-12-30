<script lang="ts">
	// Times how long photos stay. It shows nothing.
	import { onMount, untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { ProgressBarStatus } from './progress-bar.types';

	interface Props {
		autoplay?: boolean;
		status?: ProgressBarStatus;
		duration?: number;
		onDone: () => void | Promise<void>;
		onPlaying?: () => void;
		onPaused?: () => void;
	}

	let {
		autoplay = false,
		status = $bindable(ProgressBarStatus.Paused),
		duration = 5,
		onDone,
		onPlaying = () => {},
		onPaused = () => {}
	}: Props = $props();

	const progress = new Tween<number>(0, {
		duration: (from: number, to: number) => {
			if (to === 0) return 0;
			return duration * 1000 * (to - from);
		}
	});

	let completed = false;
	$effect(() => {
		if (progress.current >= 1 && !completed) {
			completed = true;
			const result = untrack(() => onDone());
			void Promise.resolve(result).catch((err) => {
				console.error('ProgressBar onDone failed:', err);
			});
		} else if (progress.current < 1) {
			completed = false;
		}
	});

	onMount(async () => {
		if (autoplay) {
			await play();
		}
	});

	export const play = async () => {
		status = ProgressBarStatus.Playing;
		onPlaying();
		await progress.set(1);
	};

	export const pause = async () => {
		status = ProgressBarStatus.Paused;
		onPaused();
		// Freeze in place: targeting the current value with duration(to-from≈0) ≈ 0 halts motion.
		await progress.set(progress.current);
	};

	export const restart = async (autoplay: boolean) => {
		await progress.set(0);

		if (autoplay) {
			await play();
		}
	};

	export const reset = async () => {
		status = ProgressBarStatus.Paused;
		await progress.set(0);
	};
</script>
