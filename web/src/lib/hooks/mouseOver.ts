/**
 * Tells when the mouse goes onto a menu and when it leaves it, also when the menu appears under it.
 * Fingers don't count. Returns the function that stops it.
 */
export function watchMouse(isInside: (element: Element) => boolean, onchange: (over: boolean) => void) {
	let over = false;
	const set = (now: boolean) => {
		if (now === over) return;
		over = now;
		onchange(over);
	};
	const onOver = (event: PointerEvent) => {
		if (event.pointerType !== 'touch') set(isInside(event.target as Element));
	};
	// Out of the window
	const onOut = (event: PointerEvent) => {
		if (event.pointerType !== 'touch' && !event.relatedTarget) set(false);
	};
	window.addEventListener('pointerover', onOver, true);
	window.addEventListener('pointerout', onOut, true);
	return () => {
		window.removeEventListener('pointerover', onOver, true);
		window.removeEventListener('pointerout', onOut, true);
	};
}
