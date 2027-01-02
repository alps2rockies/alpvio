const TEXT = 'textarea, [contenteditable], input:not([type="range"], [type="checkbox"], [type="radio"], [type="button"])';

/**
 * A long touch doesn't open the browser's own menu, and selects no text. Fields for text keep it, for pasting, and so does
 * the mouse. While the last press was a touch, the page has `data-touch`, see app.css.
 */
export function noTouchMenu() {
	const { dataset } = document.documentElement;
	const setTouch = (on: boolean) => (on ? (dataset.touch = '') : delete dataset.touch);

	const onDown = (event: PointerEvent) => setTouch(event.pointerType !== 'mouse');
	const onMenu = (event: MouseEvent) => {
		if (dataset.touch !== undefined && !(event.target as Element | null)?.closest?.(TEXT)) event.preventDefault();
	};

	setTouch(window.matchMedia('(pointer: coarse)').matches);
	window.addEventListener('pointerdown', onDown, true);
	window.addEventListener('contextmenu', onMenu, true);
	return () => {
		window.removeEventListener('pointerdown', onDown, true);
		window.removeEventListener('contextmenu', onMenu, true);
	};
}
