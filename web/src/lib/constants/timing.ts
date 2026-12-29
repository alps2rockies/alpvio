import type { ClientSettingsDto } from '$lib/immichFrameApi';

// Three settings: how long a photo stays, how many change at once, and how long the fade takes.
// All times are in seconds. The same numbers are in admin.html.
const MAX_PER_SECOND = 50; // new grid photos that a server and a network can keep up with
const FADE_LIMIT = 0.7; // a photo has faded in before it is replaced, which can be a little early

export const photoTime = (settings: ClientSettingsDto) => settings.photoTime ?? 20;

const fadeFor = (settings: ClientSettingsDto, time: number) =>
	Math.min(settings.fadeTime ?? 1, time * FADE_LIMIT);

export const slideFade = (settings: ClientSettingsDto) => fadeFor(settings, photoTime(settings));

/**
 * For a grid showing this many photos: how long they stay, how many change together, and how often.
 * Fades of different photos may overlap.
 */
export function gridTiming(settings: ClientSettingsDto, photos: number) {
	const shown = Math.max(1, photos);
	const time = Math.max(photoTime(settings), shown / MAX_PER_SECOND);
	const count = Math.min(shown, settings.photosAtOnce ?? 1);
	return { time, count, gap: (time * count) / shown, fade: fadeFor(settings, time) };
}
