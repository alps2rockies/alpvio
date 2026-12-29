import { writable } from 'svelte/store';

export interface ViewedPhoto {
	id: string;
	src: string; // the copy that is already on screen
	ratio: number; // width divided by height
	from: { left: number; top: number; width: number; height: number }; // where it is on screen
}

// The photo that is open over the slideshow, which waits meanwhile
export const viewedPhoto = writable<ViewedPhoto | undefined>(undefined);

// Ids of photos deleted here, which the slideshow must not show again
export const removedPhotos = writable<ReadonlySet<string>>(new Set());
