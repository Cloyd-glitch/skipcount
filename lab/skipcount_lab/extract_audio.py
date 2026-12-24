"""WAV file -> loudness trace JSON. Standard library only.

    ffmpeg -i data/clips/clip01.mp4 -ac 1 -ar 16000 data/clips/clip01.wav
    python -m skipcount_lab.extract_audio data/clips/clip01.wav data/traces/clip01.audio.json
"""
from __future__ import annotations

import array
import json
import sys
import wave
from pathlib import Path

from .counter import rms_frames


def read_wav_mono16(path):
    with wave.open(str(path), "rb") as w:
        if w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise ValueError(
                "Need a mono 16-bit WAV. Convert with: ffmpeg -i in -ac 1 -ar 16000 out.wav")
        rate = w.getframerate()
        raw = w.readframes(w.getnframes())
    a = array.array("h")
    a.frombytes(raw)
    if sys.byteorder == "big":
        a.byteswap()
    return [v / 32768 for v in a], rate


def extract(wav_path, out_path) -> dict:
    samples, rate = read_wav_mono16(wav_path)
    frames = [[round(t, 6), round(r, 6)] for t, r in rms_frames(samples, rate)]
    data = {"sample_rate": rate, "frames": frames}
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    Path(out_path).write_text(json.dumps(data))
    return data


if __name__ == "__main__":
    d = extract(sys.argv[1], sys.argv[2])
    print(f"{len(d['frames'])} loudness frames")
