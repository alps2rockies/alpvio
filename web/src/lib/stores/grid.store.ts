import { writable } from 'svelte/store';

// How many photos the grid shows right now
export const gridPhotoCount = writable(0);

// The size that a pinch or the wheel has reached, before it is saved, and the point on screen that it is around
export const gridSizeTried = writable<{ size: number; at: { x: number; y: number } } | undefined>(undefined);

// Whether the slideshow's first photos are all on screen
export const slideshowShown = writable(false);
