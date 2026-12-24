"""Reference counters for SkipCount. Pure Python, standard library only.

Camera signal -> JumpCounter     (one count per jump)
Microphone    -> RotationCounter (one count per rope slap, i.e. per rotation)

Heights are in torso lengths and point UP (a jump is positive), so the counters
do not depend on camera resolution or on how far you stand from the camera.
The TypeScript version in packages/counter must behave exactly the same.
"""
from __future__ import annotations

import math
from collections import deque
from dataclasses import dataclass


@dataclass(frozen=True)
class JumpParams:
    smooth_sec: float = 0.10        # average the last 0.1 s to calm landmark jitter
    baseline_sec: float = 1.0       # slow average = where the body rests
    hi: float = 0.02                # count when this far above the baseline
    lo: float = -0.01               # re-arm when this far below the baseline
    min_interval_sec: float = 0.20  # fastest allowed: 5 jumps per second
    require_sync: bool = True       # two-foot jumps; False for alternate-foot skipping
    gate_sec: float = 0.8           # window for the "both feet move together" check
    gate_min_corr: float = 0.5


class JumpCounter:
    def __init__(self, params: JumpParams = JumpParams()):
        self.p = params
        self.count = 0
        self.events: list[float] = []
        self._hip: deque[tuple[float, float]] = deque()
        self._ankles: deque[tuple[float, float, float]] = deque()
        self._armed = True
        self._last = -1e9

    def update(self, t: float, hip: float, ankle_l: float, ankle_r: float) -> bool:
        """Feed one video frame. Returns True if a jump was counted on it."""
        p = self.p
        self._hip.append((t, hip))
        while self._hip[0][0] <= t - p.baseline_sec:
            self._hip.popleft()
        self._ankles.append((t, ankle_l, ankle_r))
        while self._ankles[0][0] <= t - p.gate_sec:
            self._ankles.popleft()

        total = 0.0
        for _, v in self._hip:
            total += v
        baseline = total / len(self._hip)

        s_total = 0.0
        s_n = 0
        for ts, v in self._hip:
            if ts > t - p.smooth_sec:
                s_total += v
                s_n += 1
        d = s_total / s_n - baseline

        if d < p.lo:
            self._armed = True
            return False
        if (d > p.hi and self._armed and (t - self._last) >= p.min_interval_sec
                and (not p.require_sync or self._synced())):
            self.count += 1
            self.events.append(t)
            self._last = t
            self._armed = False
            return True
        return False

    def _synced(self) -> bool:
        """Both ankles rise and fall together (a jump), not one after the other (a step)."""
        n = len(self._ankles)
        if n < 6:
            return False
        sl = 0.0
        sr = 0.0
        for _, left, right in self._ankles:
            sl += left
            sr += right
        ml, mr = sl / n, sr / n
        cov = vl = vr = 0.0
        for _, left, right in self._ankles:
            dl, dr = left - ml, right - mr
            cov += dl * dr
            vl += dl * dl
            vr += dr * dr
        if vl < 1e-9 or vr < 1e-9:
            return False
        return cov / math.sqrt(vl * vr) >= self.p.gate_min_corr


def rms_frames(samples, sample_rate: int, hop_ms: float = 10, preemph: float = 0.97):
    """Loudness per hop: pre-emphasis (a simple high-pass), then RMS. Returns [(t, rms)]."""
    hop = round(sample_rate * hop_ms / 1000)
    out = []
    prev = 0.0
    for i in range(len(samples) // hop):
        acc = 0.0
        for j in range(i * hop, (i + 1) * hop):
            x = samples[j]
            y = x - preemph * prev
            prev = x
            acc += y * y
        out.append(((i + 1) * hop / sample_rate, math.sqrt(acc / hop)))
    return out


@dataclass(frozen=True)
class RotationParams:
    floor_sec: float = 1.0          # how fast the background level is learned
    ratio: float = 4.0              # a slap is this many times louder than the background
    abs_min: float = 0.02           # ...and at least this loud (full scale = 1.0)
    refractory_sec: float = 0.10    # ignore echoes right after a slap
    above_slowdown: float = 5.0     # learn slowly while loud, so new noise is absorbed


class RotationCounter:
    def __init__(self, params: RotationParams = RotationParams()):
        self.p = params
        self.count = 0
        self.events: list[float] = []
        self._floor: float | None = None
        self._prev_t = 0.0
        self._above = False
        self._last = -1e9

    def update(self, t: float, rms: float) -> bool:
        """Feed one loudness frame. Returns True if a rope slap was counted."""
        p = self.p
        if self._floor is None:
            self._floor = rms
            self._prev_t = t
        thr = max(self._floor * p.ratio, p.abs_min)
        above = rms > thr
        counted = False
        if above and not self._above and (t - self._last) >= p.refractory_sec:
            self.count += 1
            self.events.append(t)
            self._last = t
            counted = True
        dt = t - self._prev_t
        slow = p.above_slowdown if above else 1.0
        alpha = min(1.0, dt / (p.floor_sec * slow))
        self._floor += alpha * (min(rms, thr) - self._floor)
        self._above = above
        self._prev_t = t
        return counted
