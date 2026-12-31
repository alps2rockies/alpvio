#!/usr/bin/env python3
"""Reads one video: writes a line of JSON about it, and then a preview picture as JPEG.

It runs as a program of its own for each video, so that a damaged file can't stop the server.
"""
import io, itertools, json, sys

import av
from PIL import Image, ImageStat

THREADS = 2  # so that the screens still get their photos meanwhile
DARK = 16  # the mean brightness of a picture that shows nothing, such as the start of a fade
NAMES = {"h264": "H.264", "hevc": "HEVC", "av1": "AV1", "vp9": "VP9", "vp8": "VP8", "mpeg4": "MPEG-4", "mpeg2video": "MPEG-2",
         "prores": "ProRes", "mjpeg": "Motion JPEG"}
AUDIO = {"aac": "mp4a.40.2", "mp3": "mp4a.6B", "opus": "opus", "vorbis": "vorbis", "flac": "flac", "ac3": "ac-3", "eac3": "ec-3"}


def codec_text(codec):
    """The name that browsers know it by, such as avc1.640028, or an empty text."""
    data, name = bytes(codec.extradata or b""), codec.name
    if name == "h264":
        if len(data) > 3 and data[0] == 1:
            return "avc1." + data[1:4].hex()
        return "avc1.640028"
    if name == "hevc":
        tag = "hev1" if codec.codec_tag == "hev1" else "hvc1"
        if len(data) < 13 or data[0] != 1:
            return f"{tag}.1.6.L120.90"
        space, high, profile = ("", "A", "B", "C")[data[1] >> 6], data[1] & 0x20, data[1] & 0x1F
        fits = int(f"{int.from_bytes(data[2:6], 'big'):032b}"[::-1], 2)  # in the opposite order of the file
        limits = data[6:12].rstrip(b"\0")
        return ".".join([tag, f"{space}{profile}", f"{fits:X}", f"{'H' if high else 'L'}{data[12]}", *(f"{x:X}" for x in limits)])
    if name in ("av1", "libdav1d"):
        if len(data) < 4 or data[0] != 0x81:
            return "av01.0.08M.08"
        depth = (12 if data[2] & 0x20 else 10) if data[2] & 0x40 else 8
        return f"av01.{data[1] >> 5}.{data[1] & 31:02}{'H' if data[2] & 0x80 else 'M'}.{depth:02}"
    if name.endswith("vp9"):
        ten = "10" in (codec.pix_fmt or "")
        return "vp09.02.10.10" if ten else "vp09.00.10.08"
    if name.endswith("vp8"):
        return "vp8"
    return "mp4v.20.9" if name == "mpeg4" else ""


def picture(file, stream, seconds, most):
    """The picture at that time, or the last one of `most` after the nearest place where decoding can start."""
    if seconds:
        file.seek(int(seconds * av.time_base))
    frame = None
    for frame in itertools.islice(file.decode(stream), most):
        if frame.time is None or frame.time >= seconds:
            break
    return frame


def main(path, size):
    with av.open(path) as file:
        if not file.streams.video:
            raise ValueError("there is no video in it")
        stream = file.streams.video[0]
        codec = stream.codec_context
        codec.thread_type, codec.thread_count = "AUTO", THREADS
        length = file.duration / av.time_base if file.duration else 0
        sound = file.streams.audio[0].codec_context.name if file.streams.audio else ""
        about = {"length": round(length, 1), "codec": codec_text(codec), "name": NAMES.get(codec.name.removeprefix("lib"), codec.name),
                 "sound": sound and AUDIO.get(sound, "?")}
        if codec.name == "libdav1d":
            about["name"] = "AV1"
        best = None
        for part, most in ((0.1, 1), (0.35, 150), (0, 1)):  # quick, unless that is dark
            try:
                frame = picture(file, stream, min(length * part, 60), most)
            except av.FFmpegError:
                frame = None
            if frame is None:
                continue
            scale = min(1, size / max(frame.width, frame.height))
            image = frame.reformat(max(2, int(frame.width * scale)), max(2, int(frame.height * scale)), "rgb24").to_image()
            if frame.rotation % 360:
                image = image.rotate(frame.rotation, expand=True)
            best = best or image
            if ImageStat.Stat(image.convert("L")).mean[0] > DARK:
                best = image
                break
    best = best or Image.new("RGB", (size, size * 9 // 16))
    out = io.BytesIO()
    best.save(out, "JPEG", quality=88)
    sys.stdout.buffer.write(json.dumps(about).encode() + b"\n" + out.getvalue())


if __name__ == "__main__":
    try:
        main(sys.argv[1], int(sys.argv[2]))
    except (av.FFmpegError, ValueError, OSError) as error:
        sys.exit(str(error))
