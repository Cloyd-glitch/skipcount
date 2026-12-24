"""Made-up (synthetic) camera and microphone data with known answers.

Real clips come later. These let you test the counters before you have any, and
test the weak spots on purpose: rests, walking, fast jumping, dropped frames.
"""
from __future__ import annotations

import math
import numpy as np

TAU = 2 * math.pi


def _phase(tau: float, freq: float) -> float:
    """Jump phase after tau seconds. A slow 5% speed wobble makes it less perfect."""
    return freq * (tau + 0.05 / (TAU * 0.3) * (1 - math.cos(TAU * 0.3 * tau)))


def _envelope(tau: float, dur: float, ramp: float = 0.3) -> float:
    return max(0.0, min(1.0, tau / ramp, (dur - tau) / ramp))


def video_trace(segments, fps=30.0, seed=1, drop=0.0, amp=0.04, noise=0.004):
    """segments: ("jump", seconds, jumps_per_second) | ("rest", seconds) | ("walk", seconds).

    Returns (frames, expected_jumps). frames = [[t, hip, ankle_l, ankle_r], ...]
    """
    rng = np.random.default_rng(seed)
    bounds, start = [], 0.0
    for seg in segments:
        bounds.append((start, start + seg[1], seg))
        start += seg[1]
    total = start
    expected = 0
    for _, _, seg in bounds:
        if seg[0] == "jump":
            expected += math.floor(_phase(seg[1], seg[2]) + 0.75)

    grid = np.arange(0.0, total, 1.0 / fps)
    ts = grid + rng.uniform(-0.003, 0.003, int(total * fps) + 1)[: len(grid)]
    ts = np.sort(np.clip(ts, 0.0, total))
    frames = []
    for i, t in enumerate(ts):
        t = float(t)
        hip = 0.01 * math.sin(TAU * 0.05 * t + 0.7)          # slow drift of the whole body
        al = ar = 0.0
        for s, e, seg in bounds:
            if not (s <= t < e):
                continue
            tau = t - s
            if seg[0] == "jump":
                w = _envelope(tau, seg[1]) * (1 + 0.15 * math.sin(TAU * 0.17 * t))
                osc = amp * w * math.sin(TAU * _phase(tau, seg[2]))
                hip += osc
                al += 1.4 * osc
                ar += 1.4 * osc
            elif seg[0] == "walk":
                w = _envelope(tau, seg[1])
                hip += 0.025 * w * math.sin(TAU * 1.8 * tau)
                al += 0.06 * w * math.sin(TAU * 0.9 * tau)
                ar += 0.06 * w * math.sin(TAU * 0.9 * tau + math.pi)
        n = rng.normal(0.0, noise, 3)
        if i == 0 or rng.random() >= drop:
            frames.append([round(t, 6), round(hip + n[0], 6),
                           round(al + n[1], 6), round(ar + n[2], 6)])
    return frames, expected


def audio_samples(segments, sample_rate=16000, seed=2, style="single", noise=0.004, hum=0.03):
    """Rope slaps as short noise bursts. style "double" = two slaps per jump.

    Returns (samples, expected_rotations).
    """
    rng = np.random.default_rng(seed)
    total = sum(seg[1] for seg in segments)
    n = int(total * sample_rate)
    x = rng.normal(0.0, noise, n) + hum * np.sin(TAU * 50 * np.arange(n) / sample_rate)
    slaps, start = [], 0.0
    offsets = (0.3, 0.8) if style == "double" else (0.5,)
    for seg in segments:
        if seg[0] == "jump":
            for k in range(math.ceil(_phase(seg[1], seg[2])) + 1):
                for off in offsets:
                    when = _find_time(seg[2], k + off, seg[1])
                    if when is not None:
                        slaps.append(start + when)
        start += seg[1]
    slaps = sorted(slaps)
    burst = int(0.06 * sample_rate)
    env = np.exp(-np.arange(burst) / sample_rate / 0.008)
    for s in slaps:
        i = int((s + rng.normal(0.0, 0.008)) * sample_rate)
        if i < 0 or i + burst > n:
            continue
        x[i:i + burst] += rng.uniform(0.25, 0.5) * env * rng.normal(0.0, 1.0, burst)
    return np.clip(x, -1, 1), len(slaps)


def _find_time(freq, target_phase, dur):
    """Seconds into a segment when the jump phase reaches target_phase (None if never)."""
    if target_phase > _phase(dur, freq) or target_phase < 0:
        return None
    lo, hi = 0.0, dur
    for _ in range(50):
        mid = (lo + hi) / 2
        if _phase(mid, freq) < target_phase:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2
