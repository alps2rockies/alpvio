import {
	mdiCar,
	mdiCarOutline,
	mdiDiamondStone,
	mdiHeart,
	mdiHeartOutline,
	mdiImageFilterHdr,
	mdiImageFilterHdrOutline,
	mdiPartyPopper,
	mdiShoeSneaker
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

/** The same ones as in server.py and admin.html. The admin page chooses up to four of them. */
const ALL: FavoriteType[] = [
	{ id: 'favorite', name: 'Favorite', icon: mdiHeart, outline: mdiHeartOutline, colors: ['#ff2d46', '#ff7a8a'] },
	{ id: 'auto', name: 'Auto', icon: mdiCar, outline: mdiCarOutline, colors: ['#2f8dff', '#8cc0ff'] },
	{ id: 'landscape', name: 'Landscape', icon: mdiImageFilterHdr, outline: mdiImageFilterHdrOutline, colors: ['#2fb55c', '#8edda8'] },
	{ id: 'jewelry', name: 'Jewelry', icon: mdiDiamondStone, colors: ['#19bfd3', '#93e6ef'] },
	{ id: 'shoes', name: 'Shoes', icon: mdiShoeSneaker, colors: ['#f58a1f', '#ffc585'] },
	{ id: 'party', name: 'Party', icon: mdiPartyPopper, colors: ['#c04df0', '#e2a8fa'] }
];

export const favoriteTypes = (inUse: string[] | undefined) => ALL.filter(({ id }) => (inUse ?? ['favorite']).includes(id));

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
