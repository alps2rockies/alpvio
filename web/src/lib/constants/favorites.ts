import {
	mdiAccount,
	mdiAccountOutline,
	mdiBagSuitcase,
	mdiBagSuitcaseOutline,
	mdiBank,
	mdiBankOutline,
	mdiCalendarStar,
	mdiCalendarStarOutline,
	mdiCar,
	mdiCarOutline,
	mdiFlower,
	mdiFlowerOutline,
	mdiHeart,
	mdiHeartOutline,
	mdiImageFilterHdr,
	mdiImageFilterHdrOutline,
	mdiPaw,
	mdiPawOutline,
	mdiRing,
	mdiSilverwareForkKnife
} from '@mdi/js';

// Drawn for this app
const highHeel =
	'M4.6 2.6C3 3.7 2 5.3 2 7.2C2 9.6 2.9 11.6 3 14.5L3.3 21H4.3L4.6 13.4C4.7 11.9 5.9 11.6 7 12.7C8.6 14.3 9 16.5 10.2 18.6C11.2 20.4 12.5 21 14.5 21C17 21 19.8 20.8 21.9 20.3C22.9 20 22.8 18.9 21.8 18.5L16.6 16.2C15.6 17.4 13.2 17.4 12.1 15.8C9.9 12.4 8.6 6.4 4.6 2.6Z';
const partyPopper =
	'M8.1 7.6L5.5 13.2C6.6 15.4 8.7 17.5 10.8 18.5L16.4 15.9C15.5 12.3 11.7 8.5 8.1 7.6ZM4.7 14.9L2.1 20.5C1.8 21.3 2.7 22.2 3.5 21.9L9.1 19.3C7.3 18.2 5.7 16.6 4.7 14.9ZM10.6 2L12.2 1.6C13.2 4 13 6.3 11.7 8.4L10.3 7.5C11.3 5.8 11.4 4 10.6 2ZM13 10L18.8 4.2L20 5.4L14.2 11.2ZM15.6 12.4C17.7 11 20 10.8 22.4 11.8L22 13.4C20 12.6 18.2 12.7 16.5 13.8ZM16 1.8A1.2 1.2 0 1 0 16 4.2A1.2 1.2 0 1 0 16 1.8ZM21 7.2A1.2 1.2 0 1 0 21 9.6A1.2 1.2 0 1 0 21 7.2ZM6.2 2.8A1.2 1.2 0 1 0 6.2 5.2A1.2 1.2 0 1 0 6.2 2.8ZM20 16.4A1.2 1.2 0 1 0 20 18.8A1.2 1.2 0 1 0 20 16.4Z';

export interface FavoriteType {
	id: string;
	name: string;
	icon: string;
	/** For a photo that isn't one yet. Without it, the lines of the icon are drawn. */
	outline?: string;
	/** Marks a large photo with it */
	key?: string;
	/** Of the splash when a photo gets it */
	colors: [string, string];
}

/** The same ones as in server.py and admin.html. The admin page chooses up to seven of them, and their order. */
const ALL: FavoriteType[] = [
	{ id: 'favorite', name: 'Favorite', icon: mdiHeart, outline: mdiHeartOutline, key: 'f', colors: ['#ff2d46', '#ff7a8a'] },
	{ id: 'architecture', name: 'Architecture', icon: mdiBank, outline: mdiBankOutline, colors: ['#b08a5b', '#dcc3a1'] },
	{ id: 'animals', name: 'Animals', icon: mdiPaw, outline: mdiPawOutline, colors: ['#a8693a', '#d9a67e'] },
	{ id: 'events', name: 'Events', icon: mdiCalendarStar, outline: mdiCalendarStarOutline, colors: ['#4f63f0', '#a5b0fa'] },
	{ id: 'food', name: 'Food & Drink', icon: mdiSilverwareForkKnife, colors: ['#f2b01e', '#ffdb85'] },
	{ id: 'jewelry', name: 'Jewelry', icon: mdiRing, key: 'j', colors: ['#19bfd3', '#93e6ef'] },
	{ id: 'landscape', name: 'Landscape', icon: mdiImageFilterHdr, outline: mdiImageFilterHdrOutline, colors: ['#2fb55c', '#8edda8'] },
	{ id: 'macro', name: 'Macro', icon: mdiFlower, outline: mdiFlowerOutline, colors: ['#f0559f', '#fab0d2'] },
	{ id: 'party', name: 'Party', icon: partyPopper, key: 'p', colors: ['#c04df0', '#e2a8fa'] },
	{ id: 'portraits', name: 'Portraits', icon: mdiAccount, outline: mdiAccountOutline, colors: ['#e8745a', '#f7b9aa'] },
	{ id: 'travel', name: 'Travel', icon: mdiBagSuitcase, outline: mdiBagSuitcaseOutline, colors: ['#12a594', '#83dbd0'] },
	{ id: 'transportation', name: 'Transportation', icon: mdiCar, outline: mdiCarOutline, colors: ['#2f8dff', '#8cc0ff'] },
	{ id: 'shoes', name: 'Fashion', icon: highHeel, key: 's', colors: ['#f58a1f', '#ffc585'] }
];

/** Those in use, in the order that was chosen */
export const favoriteTypes = (inUse: string[] | undefined) =>
	(inUse ?? ['favorite']).flatMap((id) => ALL.find((x) => x.id === id) ?? []);

/**
 * The part of the filter that counts on the favorites page. Everything there is a favorite, so that type isn't
 * one of its switches. Without any other one on, it shows all types.
 */
export const pageFilter = (filter: string[] | undefined) => (filter ?? []).filter((id) => id !== 'favorite');

export const favoriteType = (id: string | undefined) => ALL.find((x) => x.id === id);

export const HOLD_TO_MARK = 'Hold for 2 seconds to mark its folder.';

/** What holding the symbol makes of the folder: the type that it shows, which is the first one if there is none */
export const shownType = (mark: string, inUse: string[] | undefined) => favoriteType(mark) ?? favoriteTypes(inUse)[0];

export const typeOfKey = (key: string) => ALL.find((x) => x.key === key.toLowerCase());

/** What a click makes of a photo: the first type, then the others, and after the last one none */
export function nextMark(mark: string, inUse: string[] | undefined) {
	const ids = favoriteTypes(inUse).map(({ id }) => id);
	return ids[ids.indexOf(mark) + 1] ?? '';
}

/** Says what it is now and what a click does */
export function markLabel(mark: string, inUse: string[] | undefined, of = '') {
	const next = favoriteType(nextMark(mark, inUse))?.name;
	const now = favoriteType(mark)?.name;
	return `${of ? `${of}: ` : ''}${now ? `${now}. ` : ''}${next ? `Mark as ${next}` : 'Remove the mark'}`;
}
