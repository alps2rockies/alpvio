import { playSplash } from '$lib/splash';
import { galleryOpen, videosOpen } from '$lib/stores/viewer.store';
import { get, writable } from 'svelte/store';

type View = 'slideshow' | 'gallery' | 'videos';

/** The view that a button above the opening animation offers instead, for as long as the opening picture shows */
export const otherView = writable<View | undefined>(undefined);

let willOpenGallery = false;

export function endOpening() {
	willOpenGallery = false;
	otherView.set(undefined);
}

/** Called once, before the page is drawn. The gallery opens after the animation, over the slideshow, which waits. */
export function openView(view: View = 'slideshow') {
	willOpenGallery = view !== 'slideshow';
	otherView.set(willOpenGallery ? 'slideshow' : 'gallery');
	// However it was opened
	galleryOpen.subscribe((open) => open && endOpening());
	// Before the first photos, which wait for the animation too, so that none of them shows for a moment
	if (willOpenGallery)
		playSplash().then(() => {
			if (!willOpenGallery) return;
			videosOpen.set(view === 'videos');
			galleryOpen.set(true);
		});
}

export function openOtherView() {
	const other = get(otherView);
	endOpening();
	if (other === 'gallery') galleryOpen.set(true);
}
