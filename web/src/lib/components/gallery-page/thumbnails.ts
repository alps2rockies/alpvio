import * as api from '$lib/index';
import { authSecretStore, clientIdentifierStore } from '$lib/stores/persist.store';
import { get } from 'svelte/store';

const DOWNLOADS = 5; // at once. Browsers open 6 connections, and one stays free for the folders.
const KEPT = 600; // small copies in memory, for scrolling back

interface Wanted {
	key: string;
	id: string;
	size: number;
	isVisible: () => boolean;
	done: (url: string | undefined) => void;
}

/**
 * Loads small copies of photos, those on screen first. One that scrolls away before its turn is not
 * loaded at all. One that has started is, so that the server never has more to do than a few.
 */
export class Thumbnails {
	private queue: Wanted[] = [];
	private urls = new Map<string, string>(); // the ones used longest ago first
	private used = new Map<string, number>();
	private running = 0;
	private ended = false;

	constructor(private onwaiting: (waiting: boolean) => void) {}

	/** Returns the function that says that it isn't needed anymore */
	want(id: string, size: number, isVisible: () => boolean, done: Wanted['done']) {
		const key = `${id} ${size}`;
		const wanted = { key, id, size, isVisible, done };
		this.used.set(key, (this.used.get(key) ?? 0) + 1);
		const url = this.urls.get(key);
		if (url) {
			this.urls.delete(key);
			this.urls.set(key, url);
			done(url);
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
			this.tell();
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
		this.tell();
	}

	private async load(wanted: Wanted) {
		const { key, id, size } = wanted;
		let url = this.urls.get(key);
		if (!url) {
			try {
				const res = await fetch(`${api.getAssetStreamUrl(id, get(clientIdentifierStore))}&size=${size}`, {
					headers: { Authorization: 'Bearer ' + get(authSecretStore) }
				});
				if (!res.ok) throw new Error(`status ${res.status}`);
				const blob = await res.blob();
				if (this.ended) return;
				url = URL.createObjectURL(blob);
				this.urls.set(key, url);
				this.trim();
			} catch (err) {
				console.warn(`Photo ${id}:`, err);
			}
		}
		if (!this.ended) wanted.done(url);
	}

	private trim() {
		for (const [key, url] of this.urls) {
			if (this.urls.size <= KEPT) return;
			if (this.used.has(key)) continue;
			URL.revokeObjectURL(url);
			this.urls.delete(key);
		}
	}

	private tell() {
		if (!this.ended) this.onwaiting(this.running + this.queue.length > 0);
	}

	end() {
		this.ended = true;
		this.queue = [];
		// A photo that is opening still uses its copy for a moment
		const urls = [...this.urls.values()];
		window.setTimeout(() => urls.forEach((url) => URL.revokeObjectURL(url)), 1000);
	}
}
