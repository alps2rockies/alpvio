import * as api from '$lib/immichFrameApi';
import { configStore } from '$lib/stores/config.store';
import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
import { shieldPending } from '$lib/stores/shield.store';
import { get } from 'svelte/store';

/** Loads the settings of this screen before the slideshow starts, at each address that shows it. */
export const openScreen = async (url: URL) => {
	const clientParam = url.searchParams.get('client');
	if (clientParam) {
		clientIdentifierStore.set(clientParam);
	}

	const authSecret = url.searchParams.get('authsecret');
	if (authSecret) authSecretStore.set(authSecret);

	const configRequest = await api.getConfig({ clientIdentifier: get(clientIdentifierStore) });

	configStore.ps(configRequest.data);

	// No photos are loaded until the quick settings have saved it
	const wantsShield = /^\/shield\/?$/.test(url.pathname);
	if (wantsShield && !configRequest.data.defaultOnly) shieldPending.set(true);
};
