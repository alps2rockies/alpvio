import type { Point } from '$lib/constants/swipe';

/** How long a large photo takes to go down the trash can, in ms */
export const WHIRLPOOL_MS = 700;
const CELLS = 40; // the photo bends at this many places in each direction
const MAX_PIXELS = 1600; // of the copy that bends, so that older tablets keep up

interface Area {
	left: number;
	top: number;
	width: number;
	height: number;
}

// Each corner of the grid turns around the trash can and comes closer to it. Those that are nearest go first.
const VERTEX = `
	attribute vec2 at;
	uniform vec4 area; // of the photo: left, top, width, height
	uniform vec2 can, screen;
	uniform float time, farthest;
	varying vec2 part;
	varying float seen;
	void main() {
		part = at;
		vec2 way = area.xy + at * area.zw - can;
		float done = clamp(time * 1.8 - 0.8 * length(way) / farthest, 0.0, 1.0);
		float near = pow(done, 1.7);
		float angle = 5.0 * near;
		way = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * way * (1.0 - near);
		way.y *= way.y > 0.0 ? mix(1.0, 0.35, min(1.0, near * 3.0)) : 1.0; // the edge of the screen is close
		seen = 1.0 - smoothstep(0.9, 1.0, done);
		vec2 place = (can + way) / screen * 2.0 - 1.0;
		gl_Position = vec4(place.x, -place.y, 0.0, 1.0);
	}`;
const FRAGMENT = `
	precision mediump float;
	uniform sampler2D photo;
	varying vec2 part;
	varying float seen;
	void main() { gl_FragColor = vec4(texture2D(photo, part).rgb, 1.0) * seen; }`;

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
	const corners: number[] = [];
	for (let y = 0; y < CELLS; y++)
		for (let x = 0; x < CELLS; x++)
			for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) corners.push((x + i) / CELLS, (y + j) / CELLS);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
	const at = gl.getAttribLocation(program, 'at');
	gl.enableVertexAttribArray(at);
	gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	const uniform = Object.fromEntries(
		['area', 'can', 'screen', 'time', 'farthest'].map((name) => [name, gl.getUniformLocation(program, name)])
	);
	return { gl, uniform, count: corners.length / 2 };
}

/** Draws on a canvas that covers the screen, and only shows while something is on its way. */
export function whirlpool(canvas: HTMLCanvasElement) {
	interface Flight {
		texture: WebGLTexture;
		area: Area;
		can: Point;
		start: number;
	}
	let flights: Flight[] = [];
	let tools: ReturnType<typeof prepare> | null; // null when this browser can't do it
	let frame = 0;

	function draw(now: number) {
		window.cancelAnimationFrame(frame);
		const { gl, uniform, count } = tools!;
		for (const old of flights.filter(({ start }) => now - start >= WHIRLPOOL_MS)) remove(old);
		canvas.style.display = flights.length ? '' : 'none';
		if (!flights.length) return;
		const { innerWidth, innerHeight } = window;
		const sharpness = Math.min(1, MAX_PIXELS / Math.max(innerWidth, innerHeight) / window.devicePixelRatio) * window.devicePixelRatio;
		const [width, height] = [Math.round(innerWidth * sharpness), Math.round(innerHeight * sharpness)];
		if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
		gl.viewport(0, 0, width, height);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.uniform2f(uniform.screen, innerWidth, innerHeight);
		for (const { texture, area, can, start } of flights) {
			const { left, top, width: w, height: h } = area;
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.uniform4f(uniform.area, left, top, w, h);
			gl.uniform2f(uniform.can, can.x, can.y);
			gl.uniform1f(uniform.farthest, Math.hypot(Math.max(can.x - left, left + w - can.x), Math.max(can.y - top, top + h - can.y)));
			gl.uniform1f(uniform.time, Math.max(0, now - start) / WHIRLPOOL_MS);
			gl.drawArrays(gl.TRIANGLES, 0, count);
		}
		frame = window.requestAnimationFrame(draw);
	}

	function remove(flight: Flight) {
		if (!flights.includes(flight)) return;
		flights = flights.filter((other) => other !== flight);
		tools!.gl.deleteTexture(flight.texture);
	}

	/** Only what is on screen, and not larger than it shows */
	function copyOf(photo: HTMLImageElement, { left, top, width, height }: Area) {
		const area = { left: Math.max(0, left), top: Math.max(0, top), width: 0, height: 0 };
		area.width = Math.min(window.innerWidth, left + width) - area.left;
		area.height = Math.min(window.innerHeight, top + height) - area.top;
		const scale = Math.min(window.devicePixelRatio, MAX_PIXELS / Math.max(area.width, area.height));
		const copy = document.createElement('canvas');
		[copy.width, copy.height] = [Math.round(area.width * scale), Math.round(area.height * scale)];
		const [x, y] = [photo.naturalWidth / width, photo.naturalHeight / height];
		copy
			.getContext('2d')!
			.drawImage(photo, (area.left - left) * x, (area.top - top) * y, area.width * x, area.height * y, 0, 0, copy.width, copy.height);
		return { copy, area };
	}

	return {
		/** Returns how to stop it */
		add(photo: HTMLImageElement, shown: Area, can: Point) {
			if (tools === undefined) {
				const gl = canvas.getContext('webgl');
				tools = (gl && prepare(gl)) ?? null;
			}
			if (!tools || tools.gl.isContextLost()) return () => {};
			const { gl } = tools;
			const { copy, area } = copyOf(photo, shown);
			const texture = gl.createTexture()!;
			gl.bindTexture(gl.TEXTURE_2D, texture);
			for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, copy);
			const flight = { texture, area, can, start: performance.now() };
			flights = [...flights, flight];
			draw(flight.start); // at once, because the photo itself is already hidden
			return () => remove(flight);
		},
		clear() {
			for (const flight of flights) remove(flight);
		},
		destroy() {
			window.cancelAnimationFrame(frame);
			tools?.gl.getExtension('WEBGL_lose_context')?.loseContext(); // browsers only keep a few
		}
	};
}
