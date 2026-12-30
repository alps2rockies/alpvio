import { writable } from 'svelte/store';

// Whether this screen should show only the default source, while the server doesn't know yet.
// No photos are shown until it does.
export const shieldPending = writable<boolean | undefined>(undefined);
