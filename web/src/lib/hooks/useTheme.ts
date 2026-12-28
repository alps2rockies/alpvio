// The day and night looks are defined in app.css. Night is the default.
export function applyTheme(theme: string | null | undefined) {
	document.documentElement.dataset.theme = theme === 'day' ? 'day' : 'night';
}

// The base font size scales every rem-based size.
export function applyBaseFontSize(fontSize: string | null | undefined) {
	const root = document.documentElement;

	root.style.fontSize = fontSize ?? '';

	return () => {
		root.style.fontSize = '';
	};
}
