// Hue, saturation and lightness of each accent color. "contrast" is black or white instead.
const ACCENTS: Record<string, [number, number, number]> = {
	blue: [215, 0.8, 0.5],
	teal: [178, 0.6, 0.48],
	green: [143, 0.51, 0.5],
	yellow: [48, 0.95, 0.55],
	orange: [28, 0.91, 0.57],
	red: [4, 0.85, 0.6],
	pink: [330, 0.87, 0.69],
	purple: [275, 0.65, 0.5],
	lightgrey: [0, 0, 0.83],
	darkgrey: [0, 0, 0.33]
};

/** In the order of the slider in the quick settings */
export const accentNames = [
	['contrast', 'White or black'],
	['lightgrey', 'Light grey'],
	['darkgrey', 'Dark grey'],
	['red', 'Red'],
	['orange', 'Orange'],
	['yellow', 'Yellow'],
	['green', 'Green'],
	['teal', 'Teal'],
	['blue', 'Blue'],
	['purple', 'Purple'],
	['pink', 'Pink']
] as const;

/** Equal blocks of all of them for its track. Black or white depends on the background. */
export function accentTrack() {
	const blocks = accentNames.map(([name], i) => {
		const [hue, saturation, light] = ACCENTS[name] ?? [];
		const color = name in ACCENTS ? `hsl(${hue} ${saturation * 100}% ${light * 100}%)` : 'var(--contrast-color)';
		const at = (step: number) => `${(step / accentNames.length) * 100}%`;
		return `${color} ${at(i)} ${at(i + 1)}`;
	});
	return `linear-gradient(to right, ${blocks.join(', ')})`;
}

function rgb(hue: number, saturation: number, lightness: number) {
	const spread = saturation * Math.min(lightness, 1 - lightness);
	return [0, 8, 4].map((n) => {
		const k = (n + hue / 30) % 12;
		return lightness - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1));
	});
}

function luminance(color: number[]) {
	const [r, g, b] = color.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * An accent color, made lighter or darker as far as needed to be readable on a background such as
 * `#333333`. "contrast" is white on dark backgrounds, as in night mode, and black on light ones.
 * The admin page has the same function.
 */
export function accentOn(name: string, background: string) {
	const channels = [1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16) / 255);
	const behind = luminance(channels) + 0.05;
	const onDark = behind < 0.23;
	if (name in ACCENTS) {
		const [hue, saturation, start] = ACCENTS[name];
		for (let light = Math.round(start * 100); light > 0 && light < 100; light += onDark ? 1 : -1) {
			const color = luminance(rgb(hue, saturation, light / 100)) + 0.05;
			if (Math.max(color, behind) / Math.min(color, behind) >= 4.5) {
				return `hsl(${hue} ${saturation * 100}% ${light}%)`;
			}
		}
	}
	return onDark ? '#ffffff' : '#000000';
}
