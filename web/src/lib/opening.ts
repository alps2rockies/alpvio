import { openMode, type Mode } from '$lib/modes';
import { playSplash } from '$lib/splash';
import { galleryOpen, wallOpen } from '$lib/stores/viewer.store';
import { get, writable } from 'svelte/store';

/** The mode that opens by itself after the opening animation. The buttons above it can choose another one until then. */
export const opening = writable<Mode | undefined>(undefined);

/** Whether those buttons show, so that the ones at the top right don't */
export const openingShown = writable(false);

export const endOpening = () => opening.set(undefined);

/** Called once, before the page is drawn. All but the slideshow open after the animation, over the slideshow, which waits. */
export function openView(view: Mode = 'slideshow') {
	opening.set(view);
	// However it was opened
	galleryOpen.subscribe((open) => open && endOpening());
	wallOpen.subscribe((open) => open && endOpening());
	// Before the first photos, which wait for the animation too, so that none of them shows for a moment
	if (view !== 'slideshow')
		playSplash().then(() => {
			const mode = get(opening);
			if (mode && mode !== 'slideshow') openMode(mode);
		});
}

/** Goes directly to one of them. The slideshow starts as soon as its first photos are there. */
export function chooseOpening(mode: Mode) {
	if (mode === 'slideshow') opening.set(mode);
	else openMode(mode);
}
