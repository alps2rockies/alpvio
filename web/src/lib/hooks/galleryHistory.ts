import { pushState, replaceState } from '$app/navigation';
import { page } from '$app/state';
import { galleryOpen, videosOpen, viewedPhoto, viewedVideo } from '$lib/stores/viewer.store';
import { derived, get } from 'svelte/store';

/*
 * Each folder of the gallery on the way to the one that is open has an entry in the history of the
 * browser, and so does a photo that is open there. So all ways to go back lead one step up: the button
 * of the browser, the one on a mouse, and the gesture on Android. At the top, they stay there.
 */
export interface Step {
	id: string;
	name: string;
}

export interface GalleryState {
	gallery?: number; // entries that belong to the gallery, up to this one
	folder?: string;
	start?: string; // the favorite folder, or the one that a search has found, that the way to it begins with
	trail?: Step[]; // the way to that search, which is the last one of them
	photo?: boolean; // or a video
}

export const galleryState = () => page.state as GalleryState;

const POP_MS = 500; // the longest wait for the browser
let steps: Promise<unknown> = Promise.resolve(); // one at a time, because the browser goes back a little later

const inTurn = (step: () => unknown) => (steps = steps.then(step));

export const push = (state: GalleryState) =>
	inTurn(() => pushState('', { gallery: (galleryState().gallery ?? 0) + 1, ...state } as App.PageState));

const pop = (entries: number) => (entries < 1 ? undefined : travel(-entries));

function travel(entries: number) {
	return new Promise((resolve) => {
		window.addEventListener('popstate', () => window.setTimeout(resolve), { once: true });
		window.setTimeout(resolve, POP_MS);
		history.go(entries);
	});
}

/** Once all steps so far are done, such as the one back from a video that was closed */
export const settled = () => inTurn(() => {});

/** Makes this the entry with that number, in place of the one that has it and those after it */
export const putAt = (entry: number, state: GalleryState) =>
	inTurn(async () => {
		const before = (galleryState().gallery ?? 0) - entry;
		const next = { gallery: entry, ...state } as App.PageState;
		if (!before) return replaceState('', next);
		await pop(before + 1);
		pushState('', next);
	});

export const goBackTo = (entry: number) => inTurn(() => pop((galleryState().gallery ?? 0) - entry));

/** Undoes a step back that has left the first entry of the gallery. A new entry could be skipped by the browser. */
export const stayInGallery = () => inTurn(() => (galleryState().gallery ? undefined : travel(1)));

/** Calls it after each step back or forward, once the new state is known */
export function onStep(action: () => void) {
	const listener = () => window.setTimeout(action);
	window.addEventListener('popstate', listener);
	return () => window.removeEventListener('popstate', listener);
}

/** Keeps the history right however the gallery or a photo in it was opened or closed */
export function followGallery() {
	let wasOpen = false;
	let hadPhoto = false;
	const stops = [
		galleryOpen.subscribe((open) => {
			if (!open) goBackTo(0);
			if (!open && wasOpen) videosOpen.set(false); // it opens with the photos again
			wasOpen = open;
		}),
		derived([viewedPhoto, viewedVideo], ([photo, video]) => photo ?? video).subscribe((photo) => {
			if (!!photo === hadPhoto) return;
			hadPhoto = !!photo;
			if (photo && get(galleryOpen)) {
				const { folder, start, trail } = galleryState();
				push({ folder, start, trail, photo: true });
			}
			else if (!photo) inTurn(() => (galleryState().photo ? pop(1) : undefined));
		})
	];
	return () => stops.forEach((stop) => stop());
}
