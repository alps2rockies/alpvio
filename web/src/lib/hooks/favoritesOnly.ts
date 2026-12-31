import * as api from '$lib/index';
import { configStore } from '$lib/stores/config.store';

/**
 * While only favorites play, calls `drop` with the photos that have lost their heart since they were
 * loaded. Returns a function that stops it.
 */
export function followHearts(loaded: () => string[], drop: (ids: ReadonlySet<string>) => void) {
	let version: number | undefined;
	let stopped = false;
	const stop = configStore.subscribe(async ({ favoritesOnly, favoritesVersion }) => {
		const isNew = version !== undefined && version !== favoritesVersion;
		version = favoritesVersion;
		const ids = loaded();
		if (!isNew || !favoritesOnly || !ids.length) return;
		try {
			const playing = await api.stillPlaying(ids);
			const gone = new Set(ids.filter((id) => !playing.has(id)));
			if (!stopped && gone.size) drop(gone);
		} catch (err) {
			console.warn(err); // they play once more
		}
	});
	return () => {
		stopped = true;
		stop();
	};
}
