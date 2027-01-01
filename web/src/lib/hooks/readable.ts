import type { Action } from 'svelte/action';

// Keeps text without a background readable over a photo or a video: white over what is dark and nearly black over
// what is bright. A soft edge in the opposite color helps where both are behind it.

const CHECK_MS = 500; // a video or Ken Burns may have moved
const MIDDLE = 140; // of 255
const CLEARLY = 15; // as much brighter or darker than that before it changes, or it would flicker
const [WIDTH, HEIGHT] = [24, 6]; // of the tiny copy of what is behind the text

interface Behind {
	/** Another one is measured right away */
	id: string | undefined;
	/** What is on screen now. Both are asked for again each time. */
	picture: () => HTMLImageElement | HTMLVideoElement | undefined;
	/** How bright it is beside the picture, from 0 to 255 */
	beside: () => number;
	/** How much of the light gets through what is between the text and the picture, from 0 to 1 */
	light?: () => number;
}

/** Where the picture itself is. Its element can have empty space at the sides. */
function placeOf(picture: HTMLImageElement | HTMLVideoElement) {
	const { left, top, width, height } = picture.getBoundingClientRect();
	if (!(picture instanceof HTMLVideoElement)) return { left, top, width, height };
	const scale = Math.min(width / picture.videoWidth, height / picture.videoHeight);
	const [w, h] = [picture.videoWidth * scale, picture.videoHeight * scale];
	return { left: left + (width - w) / 2, top: top + (height - h) / 2, width: w, height: h };
}

const isReady = (picture: HTMLImageElement | HTMLVideoElement) =>
	picture instanceof HTMLVideoElement ? picture.readyState >= 2 && picture.videoWidth > 0 : picture.complete && picture.naturalWidth > 0;

export const readable: Action<HTMLElement, Behind> = (node, behind) => {
	const canvas = document.createElement('canvas');
	[canvas.width, canvas.height] = [WIDTH, HEIGHT];
	const context = canvas.getContext('2d', { willReadFrequently: true });
	let dark: boolean | undefined; // the text

	function brightness() {
		const { picture, beside, light } = behind;
		const shown = picture();
		const text = node.getBoundingClientRect();
		const around = beside();
		if (!context || !shown || !isReady(shown) || !text.width) return around;
		context.fillStyle = `rgb(${around} ${around} ${around})`;
		context.fillRect(0, 0, WIDTH, HEIGHT);
		const place = placeOf(shown);
		const [x, y] = [WIDTH / text.width, HEIGHT / text.height];
		context.drawImage(shown, (place.left - text.left) * x, (place.top - text.top) * y, place.width * x, place.height * y);
		const { data } = context.getImageData(0, 0, WIDTH, HEIGHT);
		let sum = 0;
		for (let i = 0; i < data.length; i += 4) sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
		return (sum / (WIDTH * HEIGHT)) * (light?.() ?? 1);
	}

	function check() {
		if (document.hidden) return;
		let bright = 0;
		try {
			bright = brightness();
		} catch (err) {
			console.warn('White text, because the picture could not be measured:', err);
		}
		dark = bright > MIDDLE + (dark === undefined ? 0 : dark ? -CLEARLY : CLEARLY);
		// Each time, because the component can replace the whole style, such as in a window of another size
		const edge = dark ? 'rgb(255 255 255 / 0.9)' : 'rgb(0 0 0 / 0.9)';
		node.style.color = dark ? '#111' : '#fff';
		node.style.transition = 'color 0.3s, text-shadow 0.3s';
		node.style.textShadow = [0.05, 0.05, 0.1, 0.1, 0.2].map((size) => `0 0 ${size}em ${edge}`).join();
	}

	check();
	const timer = window.setInterval(check, CHECK_MS);
	return {
		update(other) {
			behind = other;
			requestAnimationFrame(check);
		},
		destroy: () => window.clearInterval(timer)
	};
};
