"""Write the shared test files to ../fixtures. Run: python -m skipcount_lab.make_fixtures"""
from __future__ import annotations

import json
from pathlib import Path

from .counter import JumpCounter, RotationCounter, rms_frames
from .scenarios import AUDIO, VIDEO
from .synth import audio_samples, video_trace

OUT = Path(__file__).resolve().parents[2] / "fixtures"


def run_jumps(frames) -> JumpCounter:
    c = JumpCounter()
    for t, hip, al, ar in frames:
        c.update(t, hip, al, ar)
    return c


def run_rotations(frames) -> RotationCounter:
    c = RotationCounter()
    for t, rms in frames:
        c.update(t, rms)
    return c


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for name, (segs, kw) in VIDEO.items():
        frames, expected = video_trace(segs, **kw)
        c = run_jumps(frames)
        data = {"kind": "video", "name": name, "segments": len(
            [s for s in segs if s[0] == "jump"]), "expected": expected,
            "python_count": c.count, "python_events": c.events, "frames": frames}
        (OUT / f"video_{name}.json").write_text(json.dumps(data))
    for name, (segs, kw) in AUDIO.items():
        x, expected = audio_samples(segs, **kw)
        frames = [[round(t, 6), round(r, 6)] for t, r in rms_frames(x.tolist(), 16000)]
        c = run_rotations(frames)
        data = {"kind": "audio", "name": name, "expected": expected,
                "python_count": c.count, "python_events": c.events, "frames": frames}
        (OUT / f"audio_{name}.json").write_text(json.dumps(data))
    # one short raw clip so TypeScript can prove its loudness maths matches Python
    x, _ = audio_samples([("jump", 1, 2.5)], sample_rate=8000, seed=5)
    samples = [round(float(v), 6) for v in x[:4000]]
    rms = [[round(t, 9), round(r, 9)] for t, r in rms_frames(samples, 8000)]
    (OUT / "raw_audio_small.json").write_text(json.dumps(
        {"kind": "raw", "sample_rate": 8000, "samples": samples, "rms": rms}))
    print(f"wrote {len(list(OUT.glob('*.json')))} files to {OUT}")


if __name__ == "__main__":
    main()
