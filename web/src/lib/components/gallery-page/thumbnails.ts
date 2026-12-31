import * as api from '$lib/index';
import type { VideoFormat } from '$lib/constants/video';
import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
import { get } from 'svelte/store';

const DOWNLOADS = 5; // at once. Browsers open 6 connections, and one stays free for the folders.
const KEPT = 600; // small copies in memory, for scrolling back

interface Wanted {
	key: string;
	id: string;
	video: boolean;
	size: number;
	isVisible: () => boolean;
	done: (url: string | undefined, format?: VideoFormat) => void;
}

/**
 * Loads small copies of photos and pictures of videos, those on screen first. One that scrolls away before its turn is not
 * loaded at all. One that has started is, so that the server never has more to do than a few.
 */
export class Thumbnails {
	private queue: Wanted[] = [];
	private urls = new Map<string, string>(); // the ones used longest ago first
	private used = new Map<string, number>();
	private running = 0;
	private ended = false;
	private formats = new Map<string, VideoFormat>(); // of videos

	/** Returns the function that says that it isn't needed anymore */
	want(id: string, video: boolean, size: number, isVisible: () => boolean, done: Wanted['done']) {
		const key = `${id} ${size}`;
		const wanted = { key, id, video, size, isVisible, done };
		this.used.set(key, (this.used.get(key) ?? 0) + 1);
		const url = this.urls.get(key);
		if (url) {
			this.urls.delete(key);
			this.urls.set(key, url);
			done(url, this.formats.get(id));
		} else {
			this.queue.push(wanted);
			queueMicrotask(() => this.next()); // once all new tiles are in the queue
		}
		return () => {
			wanted.done = () => {};
			this.queue = this.queue.filter((x) => x !== wanted);
			const left = this.used.get(key)! - 1;
			if (left) this.used.set(key, left);
			else this.used.delete(key);
		};
	}

	private next() {
		while (this.running < DOWNLOADS && this.queue.length && !this.ended) {
			const visible = this.queue.findIndex((x) => x.isVisible());
			const [wanted] = this.queue.splice(Math.max(0, visible), 1);
			this.running++;
			this.load(wanted).finally(() => {
				this.running--;
				this.next();
			});
		}
	}

	private async load(wanted: Wanted) {
		const { key, id, video, size } = wanted;
		let url = this.urls.get(key);
		if (!url) {
			try {
				const client = get(clientIdentifierStore);
				const address = video
					? `/api/Video/${encodeURIComponent(id)}/Preview?clientIdentifier=${encodeURIComponent(client)}`
					: api.getAssetStreamUrl(id, client);
				const res = await fetch(`${address}&size=${size}`, {
					headers: { Authorization: 'Bearer ' + get(authSecretStore) }
				});
				if (!res.ok) throw new Error(`status ${res.status}`);
				const blob = await res.blob();
				if (this.ended) return;
				const format = res.headers.get('X-Video');
				if (format) this.formats.set(id, JSON.parse(format));
				url = URL.createObjectURL(blob);
				this.urls.set(key, url);
				this.trim();
			} catch (err) {
				console.warn(`${video ? 'Video' : 'Photo'} ${id}:`, err);
			}
		}
		if (!this.ended) wanted.done(url, this.formats.get(id));
	}

	private trim() {
		for (const [key, url] of this.urls) {
			if (this.urls.size <= KEPT) return;
			if (this.used.has(key)) continue;
			URL.revokeObjectURL(url);
			this.urls.delete(key);
		}
	}

	end() {
		this.ended = true;
		this.queue = [];
		// A photo that is opening still uses its copy for a moment
		const urls = [...this.urls.values()];
		window.setTimeout(() => urls.forEach((url) => URL.revokeObjectURL(url)), 1000);
	}
}
