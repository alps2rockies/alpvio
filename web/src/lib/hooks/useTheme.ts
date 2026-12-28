import type { ClientSettingsDto } from '$lib/immichFrameApi';

export const backgrounds = [
	['blur', 'Blur'],
	['black', 'Black'],
	['offblack', 'Off black'],
	['darkgrey', 'Dark grey'],
	['grey', 'Grey'],
	['lightgrey', 'Light grey'],
	['white', 'White']
] as const;

const lightBackgrounds = ['grey', 'lightgrey', 'white'];

// The looks are defined in app.css. A chosen background color wins over the day or night one, and
// the tone picks captions and buttons that stand out on it.
export function applyTheme({ theme, background }: ClientSettingsDto, deviceIsDark: boolean) {
	const data = document.documentElement.dataset;
	data.theme = theme === 'day' || (theme === 'auto' && !deviceIsDark) ? 'day' : 'night';
	data.background = background ?? 'blur';
	const light =
		data.background === 'blur'
			? data.theme === 'day'
			: lightBackgrounds.includes(data.background);
	data.tone = light ? 'light' : 'dark';
}

// The base font size scales every rem-based size.
export function applyBaseFontSize(fontSize: string | null | undefined) {
	const root = document.documentElement;

	root.style.fontSize = fontSize ?? '';

	return () => {
		root.style.fontSize = '';
	};
}
