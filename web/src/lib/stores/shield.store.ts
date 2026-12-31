import { writable } from 'svelte/store';

// Whether this screen should show only the default source, while the server doesn't know yet.
// No photos are shown until it does.
export const shieldPending = writable<boolean | undefined>(undefined);

// Set by the button in the filter menu. The quick settings, which have everything else about the shield, take it from here.
export const shieldPressed = writable(false);

// Why it could not be changed
export const shieldProblem = writable('');
