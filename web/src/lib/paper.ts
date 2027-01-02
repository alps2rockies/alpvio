import type { Point } from '$lib/constants/swipe';

/** How long a deleted photo takes to become a paper ball and land in the trash can, in ms */
export const PAPER_MS = 900;
const CARD_AT = 0.26; // when it has become a small card,
const CRUMPLE_FROM = 0.2; // starts to crumple,
const TOSS_FROM = 0.58; // and is thrown. Parts of the whole time.
const CELLS = 18; // the paper bends at this many places in each direction
const MAX_SCREEN = 1600; // pixels of the canvas, so that older tablets keep up
const MAX_COPY = 1024; // pixels of the copy of the photo
const SLOW_MS = 50; // for one frame
const LIGHT = [-0.45, -0.55, 0.7];

export interface Area {
	left: number;
	top: number;
	width: number;
	height: number;
}

interface Corner {
	flat: [number, number]; // from -0.5 to 0.5
	ball: [number, number, number]; // on a rough ball with a radius of 1
	bump: number;
	late: number; // the edges fold first
}

interface Flight {
	texture: WebGLTexture;
	area: Area;
	mouth: () => Point; // of the trash can
	corners: Corner[];
	white: boolean[]; // for each triangle, whether the back of the paper shows there in the end
	start: number;
	turn: number;
}

const VERTEX = `
	attribute vec3 at;
	attribute vec4 look; // where it is in the photo, its light, and how white it is
	uniform vec2 screen;
	varying vec4 seen;
	varying float y;
	void main() {
		seen = look;
		y = at.y;
		gl_Position = vec4(at.x / screen.x * 2.0 - 1.0, 1.0 - at.y / screen.y * 2.0, -at.z / 4000.0, 1.0);
	}`;
const FRAGMENT = `
	precision mediump float;
	uniform sampler2D photo;
	uniform float rim; // what is below it is in the trash can
	varying vec4 seen;
	varying float y;
	void main() {
		if (y > rim) discard;
		gl_FragColor = vec4(mix(texture2D(photo, seen.xy).rgb, vec3(0.95, 0.94, 0.91), seen.w) * seen.z, 1.0);
	}`;

const FLOATS = 7; // for each corner of a triangle
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const mix = (a: number, b: number, part: number) => a + (b - a) * part;

let canvas: HTMLCanvasElement | undefined;
let tools: ReturnType<typeof prepare>;
let flights: Flight[] = [];
let frame = 0;
let usable = true; // until this browser can't do it, or is too slow for it

function prepare(gl: WebGLRenderingContext) {
	const program = gl.createProgram()!;
	for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
	gl.useProgram(program);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	for (const [name, size, from] of [['at', 3, 0], ['look', 4, 3]] as const) {
		const place = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(place);
		gl.vertexAttribPointer(place, size, gl.FLOAT, false, 4 * FLOATS, 4 * from);
	}
	gl.enable(gl.DEPTH_TEST);
	return { gl, screen: gl.getUniformLocation(program, 'screen'), rim: gl.getUniformLocation(program, 'rim') };
}

function getTools() {
	if (tools && !tools.gl.isContextLost()) return tools;
	canvas?.remove();
	canvas = document.createElement('canvas');
	canvas.id = 'paper';
	canvas.ariaHidden = 'true';
	canvas.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; z-index: 1200; pointer-events: none; display: none';
	const gl = canvas.getContext('webgl');
	tools = gl ? prepare(gl) : undefined;
	if (tools) document.body.append(canvas);
	else usable = false;
	return tools;
}

/** Each sheet crumples in its own way */
function crumpled() {
	const corners: Corner[] = [];
	const row = CELLS + 1;
	const coarse = Array.from({ length: 49 }, () => Math.random());
	for (let y = 0; y < row; y++) {
		for (let x = 0; x < row; x++) {
			const inside = x > 0 && y > 0 && x < CELLS && y < CELLS;
			const [u, v] = [x, y].map((at) => (at + (inside ? (Math.random() - 0.5) * 0.7 : 0)) / CELLS - 0.5);
			// The middle of the paper is in front, and its edges meet behind it
			const out = 2 * Math.max(Math.abs(u), Math.abs(v));
			const way = Math.atan2(v, u);
			const around = out * Math.PI * 0.95;
			// Large dents, and small ones in them
			const dent = coarse[Math.round((u + 0.5) * 6) * 7 + Math.round((v + 0.5) * 6)];
			const radius = 0.7 + 0.28 * dent + 0.09 * Math.random();
			corners.push({
				flat: [u, v],
				ball: [radius * Math.sin(around) * Math.cos(way), radius * Math.sin(around) * Math.sin(way), radius * Math.cos(around)],
				bump: dent + 0.25 * Math.random() - 0.62,
				late: 0.35 * (1 - out)
			});
		}
	}
	return corners;
}

/** Some larger folds, and a few small ones */
function whiteParts() {
	const folds = Array.from({ length: 36 }, () => Math.random() < 0.22);
	return Array.from({ length: CELLS * CELLS * 2 }, (_, i) => {
		const [x, y] = [(i >> 1) % CELLS, Math.floor((i >> 1) / CELLS)];
		const fold = Math.floor(((x + (i % 2)) * 6) / (CELLS + 1)) * 6 + Math.floor((y * 6) / CELLS);
		return Math.random() < (folds[fold] ? 0.8 : 0.05);
	});
}

/** The corners of its triangles, in pixels on the screen */
function shapeOf({ area, mouth, corners, white, turn }: Flight, done: number) {
	const { innerWidth, innerHeight } = window;
	const card = smooth(clamp(done / CARD_AT));
	const crumple = clamp((done - CRUMPLE_FROM) / (TOSS_FROM - CRUMPLE_FROM));
	const toss = clamp((done - TOSS_FROM) / (1 - TOSS_FROM));
	const small = Math.min(1, Math.min(360, 0.45 * Math.min(innerWidth, innerHeight)) / Math.max(area.width, area.height));
	const sheet = mix(1, small, card);
	const [w, h] = [area.width * sheet, area.height * sheet];
	const { x: canX, y: rim } = mouth();
	const from = { x: mix(area.left + area.width / 2, innerWidth / 2, card), y: mix(area.top + area.height / 2, innerHeight / 2, card) };
	// It falls in from a little above the trash can, until nothing of it is above the rim
	const last = Math.min(8, 0.06 * innerWidth);
	const radius = mix(0.15 * small * (area.width + area.height), last, Math.pow(toss, 0.7));
	const over = rim - 0.35 * (from.y - rim);
	const t = toss * mix(0.75, 1, toss); // faster at the end
	const back = 1 - t;
	const x = back * back * from.x + 2 * back * t * mix(from.x, canX, 0.92) + t * t * canX;
	const y = back * back * from.y + 2 * back * t * over + t * t * (rim + 1.2 * last);
	const roll = turn * (0.35 * crumple + 5 * toss);
	const [cos, sin] = [Math.cos(roll), Math.sin(roll)];
	const [cosX, sinX] = [Math.cos(0.6 * roll), Math.sin(0.6 * roll)];
	const places = corners.map(({ flat, ball, bump, late }) => {
		const part = smooth(clamp((crumple * 1.35 - late) / 1));
		const bent = Math.sin(Math.PI * Math.min(0.5, crumple)) * bump * 0.3 * Math.min(w, h);
		let [px, py, pz] = [
			mix(flat[0] * w, ball[0] * radius, part),
			mix(flat[1] * h, ball[1] * radius, part),
			mix(bent, ball[2] * radius, part)
		];
		[px, py] = [px * cos - py * sin, px * sin + py * cos];
		[py, pz] = [py * cosX - pz * sinX, py * sinX + pz * cosX];
		return [x + px, y + py, pz];
	});
	const data = new Float32Array(CELLS * CELLS * 6 * FLOATS);
	const lit = clamp(crumple * 3);
	let at = 0;
	for (let i = 0; i < CELLS * CELLS * 2; i++) {
		const cell = i >> 1;
		const first = Math.floor(cell / CELLS) * (CELLS + 1) + (cell % CELLS);
		const three = i % 2 ? [first + 1, first + CELLS + 2, first + CELLS + 1] : [first, first + 1, first + CELLS + 1];
		const [a, b, c] = three.map((corner) => places[corner]);
		const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
		const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
		const length = Math.hypot(...normal) || 1;
		const sun = Math.max(0, normal.reduce((sum, value, k) => sum + (value / length) * LIGHT[k], 0));
		const light = mix(1, 0.42 + 0.68 * sun, lit);
		const pale = white[i] ? smooth(clamp(crumple * 2 - 0.6)) : 0;
		for (const corner of three) {
			const { flat } = corners[corner];
			data.set([...places[corner], flat[0] + 0.5, flat[1] + 0.5, light, pale], at);
			at += FLOATS;
		}
	}
	return { data, rim: Math.abs(canX - x) < 1.5 * last ? rim : 1e5 };
}

let drawnAt = 0;
let waits: number[] = []; // between the frames

function draw(now: number) {
	window.cancelAnimationFrame(frame);
	if (!tools || !canvas) return;
	const { gl, screen, rim } = tools;
	for (const old of flights.filter(({ start }) => now - start >= PAPER_MS)) remove(old);
	canvas.style.display = flights.length ? '' : 'none';
	if (!flights.length || gl.isContextLost()) {
		if (waits.length > 5 && waits.sort((a, b) => a - b)[waits.length >> 1] > SLOW_MS) usable = false;
		drawnAt = 0;
		waits = [];
		return;
	}
	if (drawnAt) waits.push(now - drawnAt);
	drawnAt = now;
	const { innerWidth, innerHeight, devicePixelRatio } = window;
	const sharpness = Math.min(devicePixelRatio, MAX_SCREEN / Math.max(innerWidth, innerHeight));
	const [width, height] = [Math.round(innerWidth * sharpness), Math.round(innerHeight * sharpness)];
	if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
	gl.viewport(0, 0, width, height);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform2f(screen, innerWidth, innerHeight);
	for (const flight of flights) {
		const shape = shapeOf(flight, clamp((now - flight.start) / PAPER_MS));
		gl.clear(gl.DEPTH_BUFFER_BIT); // the newest one is in front
		gl.bindTexture(gl.TEXTURE_2D, flight.texture);
		gl.uniform1f(rim, shape.rim);
		gl.bufferData(gl.ARRAY_BUFFER, shape.data, gl.DYNAMIC_DRAW);
		gl.drawArrays(gl.TRIANGLES, 0, shape.data.length / FLOATS);
	}
	frame = window.requestAnimationFrame(draw);
}

function remove(flight: Flight) {
	if (!flights.includes(flight)) return;
	flights = flights.filter((other) => other !== flight);
	tools?.gl.deleteTexture(flight.texture);
}

export type Picture = HTMLImageElement | HTMLVideoElement;

/** Only what is on screen, and not larger than it shows */
export function copyOf(picture: Picture, { left, top, width, height }: Area) {
	const area = { left: Math.max(0, left), top: Math.max(0, top), width: 0, height: 0 };
	area.width = Math.min(window.innerWidth, left + width) - area.left;
	area.height = Math.min(window.innerHeight, top + height) - area.top;
	const scale = Math.min(window.devicePixelRatio, MAX_COPY / Math.max(area.width, area.height));
	const copy = document.createElement('canvas');
	[copy.width, copy.height] = [Math.round(area.width * scale), Math.round(area.height * scale)];
	const [w, h] = 'videoWidth' in picture ? [picture.videoWidth, picture.videoHeight] : [picture.naturalWidth, picture.naturalHeight];
	const [x, y] = [w / width, h / height];
	copy
		.getContext('2d')!
		.drawImage(picture, (area.left - left) * x, (area.top - top) * y, area.width * x, area.height * y, 0, 0, copy.width, copy.height);
	return { copy, area };
}

/** Returns how to stop it, or nothing if this device can't do it */
export function crumple(copy: HTMLCanvasElement, area: Area, mouth: () => Point) {
	const ready = usable && getTools();
	if (!ready) return undefined;
	const { gl } = ready;
	const texture = gl.createTexture()!;
	gl.bindTexture(gl.TEXTURE_2D, texture);
	for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, copy);
	const flight: Flight = {
		texture,
		area,
		mouth,
		corners: crumpled(),
		white: whiteParts(),
		start: performance.now(),
		turn: Math.random() < 0.5 ? -1 : 1
	};
	flights = [...flights, flight];
	draw(flight.start); // at once, because the photo itself is already hidden
	return () => remove(flight);
}
