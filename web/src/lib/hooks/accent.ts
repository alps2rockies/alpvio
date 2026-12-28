const TAN_HUE = 39;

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
 * The accent color for a slider position (0 is tan, each step is 10 degrees further around the
 * color wheel), light or dark enough to be readable on a background such as `#333333`.
 * The admin page has the same function.
 */
export function accentOn(position: number, background: string) {
	const channels = [1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16) / 255);
	const behind = luminance(channels) + 0.05;
	const onDark = behind < 0.23;
	if (!position && onDark) return '#f5deb3';
	const hue = (TAN_HUE + position * 10) % 360;
	for (let light = onDark ? 80 : 45; light > 0 && light < 100; light += onDark ? 1 : -1) {
		const color = luminance(rgb(hue, 0.8, light / 100)) + 0.05;
		if (Math.max(color, behind) / Math.min(color, behind) >= 4.5) {
			return `hsl(${hue} 80% ${light}%)`;
		}
	}
	return onDark ? '#ffffff' : '#000000';
}
