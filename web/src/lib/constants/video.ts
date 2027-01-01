/** What the server knows about a video. It is empty if it can't read it. */
export interface VideoFormat {
	length?: number; // in seconds
	codec?: string; // as browsers name it, such as avc1.640028, or empty for one that they don't have
	name?: string; // the same for people, such as HEVC
	sound?: string; // like the codec, ? for one that browsers don't have, or empty without sound
}

let tester: HTMLVideoElement | undefined;
const answers = new Map<string, boolean>();

/** Whether this browser says that it can play it. The same file can play on one device and not on another. */
function supports(codec: string) {
	let answer = answers.get(codec);
	if (answer === undefined) {
		tester ??= document.createElement('video');
		answer = ['mp4', 'webm'].some((type) => !!tester!.canPlayType(`video/${type}; codecs="${codec}"`));
		answers.set(codec, answer);
	}
	return answer;
}

/** Those that the server can't read may still play */
export const canPlay = ({ codec }: VideoFormat) => codec === undefined || (!!codec && supports(codec));

export const canHear = ({ sound }: VideoFormat) => !sound || (sound !== '?' && supports(sound));

let volumeTest: Promise<boolean> | undefined;

/** An iPhone leaves the volume to its own buttons. It takes a new one, and puts the old one back a moment later. */
export const canSetVolume = () =>
	(volumeTest ??= new Promise((resolve) => {
		const video = document.createElement('video');
		video.volume = 0.5;
		window.setTimeout(() => resolve(video.volume === 0.5), 200);
	}));

/** Such as 0:05, 12:30 or 1:02:03 */
export function lengthText(seconds: number) {
	const all = Math.max(1, Math.round(seconds));
	const [hours, minutes] = [Math.floor(all / 3600), Math.floor(all / 60) % 60];
	const rest = String(all % 60).padStart(2, '0');
	return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
