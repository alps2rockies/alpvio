// The opening animation: the rear photo slides in, the front one follows, and a light sweeps across.
// It plays once per visit. All loading elements share it, so it goes on where the last one stopped.

const DURATION_MS = 2000;
const MAX_WAIT_MS = 5000; // the slideshow doesn't wait longer, for example when the picture is missing

export const CANVAS_WIDTH = 1920;
export const CANVAS_HEIGHT = 1080;

// The outline of the front photo is in these coordinates, for the whole picture
const W = 911;
const H = 768;

const image = new Image();
let startedAt: number | undefined; // once the picture is loaded
let playing: Promise<void> | undefined;

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** Starts the animation if it hasn't been played yet. Resolves when it has ended. */
export function playSplash() {
	playing ??= Promise.race([start(), sleep(MAX_WAIT_MS)]);
	return playing;
}

async function start() {
	try {
		image.src = '/splash.webp';
		await image.decode();
	} catch {
		return;
	}
	const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	startedAt = performance.now() - (still ? DURATION_MS : 0);
	if (!still) await sleep(DURATION_MS);
}

/** Draws the current moment. Returns false after the last one. */
export function drawSplash(ctx: CanvasRenderingContext2D) {
	if (startedAt === undefined) return true;
	const ms = Math.min(performance.now() - startedAt, DURATION_MS);
	draw(ctx, ms);
	return ms < DURATION_MS;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - Math.pow(1 - clamp(n), 4);
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
// Goes a little too far, and back
const backEase = (n: number) => 1 + 2.4 * (clamp(n) - 1) ** 3 + 1.4 * (clamp(n) - 1) ** 2;

function frontPath(ctx: CanvasRenderingContext2D) {
	ctx.beginPath();
	ctx.moveTo(180, 128);
	ctx.lineTo(795, 169);
	ctx.quadraticCurveTo(818, 170, 816, 194);
	ctx.lineTo(813, 645);
	ctx.quadraticCurveTo(813, 667, 791, 665);
	ctx.lineTo(124, 639);
	ctx.quadraticCurveTo(104, 638, 108, 616);
	ctx.lineTo(161, 148);
	ctx.quadraticCurveTo(163, 127, 180, 128);
	ctx.closePath();
}

// The front photo cut out of the picture, with a shadow. It serves as the rear one too.
function photo(ctx: CanvasRenderingContext2D) {
	ctx.save();
	ctx.shadowColor = 'rgba(0,0,0,.30)';
	ctx.shadowBlur = 24;
	ctx.shadowOffsetY = 13;
	ctx.fillStyle = '#edf0f7';
	frontPath(ctx);
	ctx.fill();
	ctx.restore();

	ctx.save();
	frontPath(ctx);
	ctx.clip();
	ctx.drawImage(image, 0, 0, W, H);
	ctx.restore();
}

function draw(ctx: CanvasRenderingContext2D, ms: number) {
	ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

	const rear = ease(ms / 620);
	const front = backEase((ms - 270) / 850);
	const visible = smooth((ms - 270) / 260);
	const original = smooth((ms - 1080) / 280); // the two photos blend into the whole picture
	const settle = 1 + 0.012 * Math.sin(Math.PI * clamp((ms - 1050) / 800));

	ctx.save();
	ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
	ctx.scale(1.27 * settle, 1.27 * settle);

	if (original < 1) {
		ctx.save();
		ctx.globalAlpha = smooth(ms / 240) * (1 - original);
		ctx.translate(-32 - 355 * (1 - rear), -31 + 90 * (1 - rear));
		ctx.rotate(((-8 - 18 * (1 - rear)) * Math.PI) / 180);
		ctx.scale(0.95, 0.95);
		ctx.translate(-W / 2, -H / 2);
		photo(ctx);
		ctx.restore();
	}

	if (original > 0) {
		ctx.save();
		ctx.globalAlpha = original;
		ctx.drawImage(image, -W / 2, -H / 2, W, H);
		ctx.restore();
	}

	ctx.save();
	ctx.translate(430 * (1 - front), 125 * (1 - front));
	ctx.rotate((17 * (1 - front) * Math.PI) / 180);
	ctx.scale(0.82 + 0.18 * front, 0.82 + 0.18 * front);
	ctx.translate(-W / 2, -H / 2);

	if (original < 1) {
		ctx.globalAlpha = visible * (1 - original);
		photo(ctx);
	}

	// The light, only on the front photo
	if (ms > 1100 && ms < 1730) {
		ctx.globalAlpha = 1;
		frontPath(ctx);
		ctx.clip();
		const x = -350 + 1650 * smooth((ms - 1100) / 630);
		const light = ctx.createLinearGradient(x - 140, 0, x + 140, 85);
		light.addColorStop(0, 'rgba(255,255,255,0)');
		light.addColorStop(0.36, 'rgba(255,255,255,.035)');
		light.addColorStop(0.5, 'rgba(255,255,255,.25)');
		light.addColorStop(0.64, 'rgba(255,255,255,.035)');
		light.addColorStop(1, 'rgba(255,255,255,0)');
		ctx.fillStyle = light;
		ctx.fillRect(0, 0, W, H);
	}

	ctx.restore();
	ctx.restore();
}
