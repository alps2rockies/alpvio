import type { ClientSettingsDto } from '$lib/immichFrameApi';
import { accentOn } from './accent';

export const backgrounds = [
	['blur', 'Blur'],
	['black', 'Black'],
	['offblack', 'Off black'],
	['darkgrey', 'Dark grey'],
	['grey', 'Grey'],
	['lightgrey', 'Light grey'],
	['white', 'White']
] as const;

/** The gallery has nothing to blur, so it is black instead */
export const inGallery = (background: ClientSettingsDto['background']) =>
	(background ?? 'blur') === 'blur' ? 'black' : background;

const lightBackgrounds = ['grey', 'lightgrey', 'white'];
// The same colors as in app.css
export const backgroundColors: Record<string, string> = {
	black: '#000000',
	offblack: '#141414',
	darkgrey: '#333333',
	grey: '#808080',
	lightgrey: '#d3d3d3',
	white: '#ffffff'
};

// The looks are defined in app.css. A chosen background color wins over the day or night one, and
// the tone picks captions and buttons that stand out on it.
export function applyTheme({ theme, background, accent = 'contrast' }: ClientSettingsDto, deviceIsDark: boolean) {
	const data = document.documentElement.dataset;
	data.theme = theme === 'day' || (theme === 'auto' && !deviceIsDark) ? 'day' : 'night';
	data.background = background ?? 'blur';
	const light =
		data.background === 'blur'
			? data.theme === 'day'
			: lightBackgrounds.includes(data.background);
	data.tone = light ? 'light' : 'dark';

	const day = data.theme === 'day';
	const style = document.documentElement.style;
	style.setProperty('--panel-accent-color', accentOn(accent, day ? '#ffffff' : '#171717'));
	const behind = backgroundColors[data.background] ?? (day ? '#f7f5f0' : '#000000');
	style.setProperty('--primary-color', accentOn(accent, behind));
	style.setProperty('--video-accent-color', accentOn(accent, '#000000')); // videos are on black in each theme
}

// The base font size scales every rem-based size.
export function applyBaseFontSize(fontSize: string | null | undefined) {
	const root = document.documentElement;

	root.style.fontSize = fontSize ?? '';

	return () => {
		root.style.fontSize = '';
	};
}
