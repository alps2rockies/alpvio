// Hue, saturation and lightness of each accent color. "contrast" is black or white instead.
const ACCENTS: Record<string, [number, number, number]> = {
	red: [0, 0.8, 0.5],
	green: [130, 0.6, 0.4],
	purple: [275, 0.65, 0.5],
	lightgrey: [0, 0, 0.83],
	darkgrey: [0, 0, 0.33]
};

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
