// place files you want to import through the `$lib` alias in this folder.
import { defaults, type AssetTypeEnum, type ClientSettingsDto } from './immichFrameApi.js';
import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
import { get } from 'svelte/store';

export * from './immichFrameApi.js';

let isAuthListenerRegistered = false;

export const init = () => {
	setBearer();
	sendAuthSecretToServiceWorker();
};

const sendMessage = () => {
	if (navigator.serviceWorker.controller) {
		navigator.serviceWorker.controller.postMessage({
			type: 'SET_AUTH_SECRET',
			authSecret: get(authSecretStore)
		});
	}
};

export const sendAuthSecretToServiceWorker = () => {
	if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

	// Send immediately if controller is ready
	sendMessage();

	// Also send when service worker becomes ready (for initial page load)
	navigator.serviceWorker.ready.then(sendMessage);

	// Listen for auth secret requests from service worker (register only once)
	if (!isAuthListenerRegistered) {
		isAuthListenerRegistered = true;
		navigator.serviceWorker.addEventListener('message', (event) => {
			if (event.data && event.data.type === 'REQUEST_AUTH_SECRET') {
				sendMessage();
			}
		});
	}
};

export const getBaseUrl = () => defaults.baseUrl;

export const setBaseUrl = (baseUrl: string) => {
	defaults.baseUrl = baseUrl;
};

export const setBearer = () => {
	defaults.headers = defaults.headers || {};
	defaults.headers['Authorization'] = 'Bearer ' + get(authSecretStore);
};

const deviceRequest = async (body?: string, path = '/api/Device') => {
	const client = encodeURIComponent(get(clientIdentifierStore));
	const res = await fetch(`${path}?clientIdentifier=${client}`, {
		method: body ? 'POST' : 'GET',
		headers: { Authorization: 'Bearer ' + get(authSecretStore), 'Content-Type': 'application/json' },
		body
	});
	if (res.status === 401) throw new Error('This screen needs the access token.');
	if (!res.ok) throw new Error(await res.text());
	return res.json();
};

export const getDevice = (): Promise<{ name: string }> => deviceRequest();

// Saves settings for this screen only. Returns the settings it should now use.
export const saveDeviceSettings = (changes: ClientSettingsDto): Promise<ClientSettingsDto> =>
	deviceRequest(JSON.stringify(changes));

// Tells the admin page what this screen shows
export const reportScreen = (view: Record<string, unknown>): Promise<unknown> =>
	deviceRequest(JSON.stringify(view), '/api/Screen');

// Browsers open 6 connections to a server at most. Photos leave one free, because everything else
// would wait for them, such as the question whether the server is still resizing.
const MAX_DOWNLOADS = 5;
let downloads = 0;
const queued: (() => void)[] = [];

export async function downloadPhoto<T>(download: () => Promise<T>): Promise<T> {
	if (downloads < MAX_DOWNLOADS) downloads++;
	else await new Promise<void>((resolve) => queued.push(resolve)); // takes over the place of a finished one
	try {
		return await download();
	} finally {
		const next = queued.shift();
		if (next) next();
		else downloads--;
	}
}

// Whether the server is making resized copies at the moment, for any screen
export const getCacheStatus = (): Promise<{ resizing: number }> =>
	deviceRequest(undefined, '/api/Cache');

// What has to be changed in the setup before there can be photos, or an empty text
// `looking` is true while the server counts the photos after its start.
export const getProblem = (): Promise<{ problem: string; looking: boolean }> =>
	deviceRequest(undefined, '/api/Problem');

export const getAssetStreamUrl = (
	id: string,
	clientIdentifier?: string,
	assetType?: AssetTypeEnum
) => {
	const params = new URLSearchParams();
	if (clientIdentifier) params.set('clientIdentifier', clientIdentifier);
	if (assetType !== undefined) params.set('assetType', String(assetType));
	const query = params.toString();
	return `/api/Asset/${encodeURIComponent(id)}/Asset${query ? '?' + query : ''}`;
};
