import type { Job } from '$lib/index';
import { derived, writable } from 'svelte/store';

export interface ViewedPhoto {
	id: string;
	src: string; // the copy that is already on screen
	ratio: number; // width divided by height
	from: { left: number; top: number; width: number; height: number }; // where it is on screen
}

// The photo that is open over the slideshow, which waits meanwhile
export const viewedPhoto = writable<ViewedPhoto | undefined>(undefined);

// The play button on the large photo was pressed, so it goes on to the next one by itself
export const playingPhotos = writable(false);

// Whether the gallery is open over the slideshow
export const galleryOpen = writable(false);

export const slideshowWaits = derived([viewedPhoto, galleryOpen], ([photo, gallery]) => !!photo || gallery);

// Whether it shows the videos, which have folders of their own
export const videosOpen = writable(false);

// The video that is open over the gallery, and whether it plays at the moment
export const viewedVideo = writable<{ id: string; name: string } | undefined>(undefined);
export const videoPlaying = writable(false);

// Whether the controls over that video show. On touch screens, the symbol for the filter menu shows with them.
export const videoControls = writable(false);

// Whether the controls over the gallery show
export const galleryBars = writable(true);

// Whether the gallery shows the favorites, so that the large view goes through those
export const inFavorites = writable(false);

// The id of the search whose results the gallery shows, or empty. The large view goes through those then.
export const searchOpen = writable('');

// One of the names that a search has found
export interface Found {
	id: string;
	name: string;
	video: boolean; // or a folder of videos
	folder: boolean;
}

// A text from the box in the filter menu, which the gallery then looks for, and what it opens from the results.
// An empty text ends the search.
export const searchWanted = writable<{ text: string; open?: Found } | undefined>(undefined);

// The id of a photo that the large view then opens, without a place on screen that it comes from
export const photoWanted = writable('');

// A photo that was made another type of favorite in the large view, or none
export const markChanged = writable<{ photo: string; mark: string } | undefined>(undefined);

// The line at the bottom of the gallery with Undo or the progress is there
export const undoLineShown = writable(false);

// A photo that was just deleted with the trash can on its tile
export const photoDeleted = writable<{ item: string; photo: string; count: number } | undefined>(undefined);

// Whether the quick settings button shows. The symbol for the filter menu shows with it.
export const menuButtonShown = writable(false);

// Set when many files begin to be deleted. The line at the top then shows how far it is.
export const deletingMany = writable<Job | undefined>(undefined);

// While that goes on, or many files are put back
export const fileJobRunning = writable(false);

// Why something couldn't be deleted, for the line at the bottom
export const deleteProblem = writable('');

// Ids of videos that are being deleted or wait for that, and of those that are gone. See deleteVideos.
export const videosLeaving = writable<ReadonlySet<string>>(new Set());

// Ids of photos deleted here, which the slideshow must not show again
export const removedPhotos = writable<ReadonlySet<string>>(new Set());

// Full screen was ended with its button in the menu, so a tap doesn't bring it back
export const leftFullscreen = writable(false);

// Escape has nothing to close or to go up to in the gallery, or only from the favorites, so two quick presses turn on the shield
export const galleryAtTop = writable(false);

// The first of those presses has left the favorites, so the gallery opens them again with the shield on
export const favoritesAgain = writable(false);

// Two fingers are held to turn off the shield, so they don't pinch until they are up
export const holdingShield = writable(false);

// The symbol that shows for a moment after a swipe or a key has paused the slideshow or let it go on
export const pauseShown = writable<'pause' | 'play' | undefined>(undefined);
const PAUSE_SHOWN_MS = 800;
let pauseTimer: number | undefined;

export function showPause(symbol: 'pause' | 'play') {
	pauseShown.set(symbol);
	window.clearTimeout(pauseTimer);
	pauseTimer = window.setTimeout(() => pauseShown.set(undefined), PAUSE_SHOWN_MS);
}

// The right mouse button is held on the large photo, which shows the names of its folders meanwhile
export const namesHeld = writable(false);

// The accent and background color from the quick settings, until they are saved
export const colorsTried = writable<{ accent?: string; background?: string }>({});

// While the wheel that has closed a large photo still turns, which is not for the gallery or the grid behind it
export const wheelTaken = writable(false);
