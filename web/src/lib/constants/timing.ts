import type { ClientSettingsDto } from '$lib/immichFrameApi';

// All timing follows from one setting: how long a photo stays on screen. All times are in seconds.
// The same numbers are in admin.html.
const CHANGE_GAP = 2; // the grid changes more photos at once instead of changing more often than this
const MAX_PER_SECOND = 10; // new grid photos that a small server and a slow network can keep up with
const MAX_FADE = 2;

// A fade always ends before the next change starts
function fadeFor(settings: ClientSettingsDto, gap: number) {
	const automatic = Math.min(MAX_FADE, Math.max(gap / 20, Math.min(1, gap / 2)));
	return Math.min(settings.fadeTime ?? automatic, gap * 0.8);
}

export const photoTime = (settings: ClientSettingsDto) => settings.photoTime ?? 20;

export const slideFade = (settings: ClientSettingsDto) => fadeFor(settings, photoTime(settings));

/** For a grid showing this many photos: how many change together, how often, and how fast. */
export function gridTiming(settings: ClientSettingsDto, photos: number) {
	const shown = Math.max(1, photos);
	const time = Math.max(photoTime(settings), shown / MAX_PER_SECOND);
	const automatic = Math.ceil((shown * CHANGE_GAP) / time - 1e-9);
	const count = Math.min(shown, Math.max(1, settings.photosAtOnce ?? automatic));
	const gap = (time * count) / shown;
	return { time, count, gap, fade: fadeFor(settings, gap) };
}
