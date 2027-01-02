
import { writable } from 'svelte/store';

function persistStore(key: string, defaultValue: string | null) {
    const storedValue = localStorage?.getItem(key);
    const initialValue: string = storedValue ? JSON.parse(storedValue) : defaultValue;

    const store = writable(initialValue);

    store.subscribe((value) => {
        localStorage?.setItem(key, JSON.stringify(value));
    });

    return store;
}

function generateGUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0,
            v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export const clientIdentifierStore = persistStore('clientIdentifier', generateGUID());
export const authSecretStore = persistStore('authSecret', null);

// What was chosen in the menu of the play button on a large photo
export const playTransitionStore = persistStore('playTransition', 'fade');
export const playDelayStore = persistStore('playDelay', '2'); // in seconds
export const filmStripStore = persistStore('filmStrip', 'off'); // or on. At the bottom of a large photo.
export const playKenBurnsStore = persistStore('playKenBurns', 'off'); // or on. Also for a large photo that doesn't play.
