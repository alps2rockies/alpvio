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
	mdiDiamondStone,
	mdiFlower,
	mdiFlowerOutline,
	mdiHeart,
	mdiHeartOutline,
	mdiImageFilterHdr,
	mdiImageFilterHdrOutline,
	mdiPartyPopper,
	mdiPaw,
	mdiPawOutline,
	mdiShoeSneaker,
	mdiSilverwareForkKnife
} from '@mdi/js';

export interface FavoriteType {
	id: string;
	name: string;
	icon: string;
	/** For a photo that isn't one yet. Without it, the lines of the icon are drawn. */
	outline?: string;
	/** Of the splash when a photo gets it */
	colors: [string, string];
}

/** The same ones as in server.py and admin.html. The admin page chooses up to seven of them, and their order. */
const ALL: FavoriteType[] = [
	{ id: 'favorite', name: 'Favorite', icon: mdiHeart, outline: mdiHeartOutline, colors: ['#ff2d46', '#ff7a8a'] },
	{ id: 'architecture', name: 'Architecture', icon: mdiBank, outline: mdiBankOutline, colors: ['#b08a5b', '#dcc3a1'] },
	{ id: 'animals', name: 'Animals', icon: mdiPaw, outline: mdiPawOutline, colors: ['#a8693a', '#d9a67e'] },
	{ id: 'events', name: 'Events', icon: mdiCalendarStar, outline: mdiCalendarStarOutline, colors: ['#4f63f0', '#a5b0fa'] },
	{ id: 'food', name: 'Food & Drink', icon: mdiSilverwareForkKnife, colors: ['#f2b01e', '#ffdb85'] },
	{ id: 'jewelry', name: 'Jewelry', icon: mdiDiamondStone, colors: ['#19bfd3', '#93e6ef'] },
	{ id: 'landscape', name: 'Landscape', icon: mdiImageFilterHdr, outline: mdiImageFilterHdrOutline, colors: ['#2fb55c', '#8edda8'] },
	{ id: 'macro', name: 'Macro', icon: mdiFlower, outline: mdiFlowerOutline, colors: ['#f0559f', '#fab0d2'] },
	{ id: 'party', name: 'Party', icon: mdiPartyPopper, colors: ['#c04df0', '#e2a8fa'] },
	{ id: 'portraits', name: 'Portraits', icon: mdiAccount, outline: mdiAccountOutline, colors: ['#e8745a', '#f7b9aa'] },
	{ id: 'travel', name: 'Travel', icon: mdiBagSuitcase, outline: mdiBagSuitcaseOutline, colors: ['#12a594', '#83dbd0'] },
	{ id: 'transportation', name: 'Transportation', icon: mdiCar, outline: mdiCarOutline, colors: ['#2f8dff', '#8cc0ff'] },
	{ id: 'shoes', name: 'Shoes', icon: mdiShoeSneaker, colors: ['#f58a1f', '#ffc585'] }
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
