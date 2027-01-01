import { playSplash } from '$lib/splash';
import { galleryOpen, videosOpen, wallOpen } from '$lib/stores/viewer.store';
import { get, writable } from 'svelte/store';

type View = 'slideshow' | 'gallery' | 'videos' | 'wall';

/** The view that a button above the opening animation offers instead, for as long as the opening picture shows */
export const otherView = writable<View | undefined>(undefined);

let willOpenOther = false;

export function endOpening() {
	willOpenOther = false;
	otherView.set(undefined);
}

/** Called once, before the page is drawn. The gallery and the picture wall open after the animation, over the slideshow, which waits. */
export function openView(view: View = 'slideshow') {
	willOpenOther = view !== 'slideshow';
	otherView.set(willOpenOther ? 'slideshow' : 'gallery');
	// However it was opened
	galleryOpen.subscribe((open) => open && endOpening());
	wallOpen.subscribe((open) => open && endOpening());
	// Before the first photos, which wait for the animation too, so that none of them shows for a moment
	if (willOpenOther)
		playSplash().then(() => {
			if (!willOpenOther) return;
			if (view === 'wall') return wallOpen.set(true);
			videosOpen.set(view === 'videos');
			galleryOpen.set(true);
		});
}

export function openOtherView() {
	const other = get(otherView);
	endOpening();
	if (other === 'gallery') galleryOpen.set(true);
}
