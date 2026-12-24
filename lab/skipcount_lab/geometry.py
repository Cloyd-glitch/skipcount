"""Turn MediaPipe body landmarks into the heights the counters expect.

Lesson from the first test: do NOT divide each frame's height by that same frame's torso
length. Landmark jitter in the torso would be multiplied by about 2.5 and leak into the
signal. Measure in pixels, then divide by one steady torso length (the clip's median
offline, or a slow average live).
"""
from __future__ import annotations

import math
from statistics import median

L_SHOULDER, R_SHOULDER, L_HIP, R_HIP, L_ANKLE, R_ANKLE = 11, 12, 23, 24, 27, 28
MIN_VISIBILITY = 0.5


def measure_pixels(lms, width: int, height: int):
    """lms: MediaPipe image landmarks (x and y from 0 to 1, y grows DOWNWARD).

    Returns (hip, ankle_l, ankle_r, torso) in PIXELS with UP positive, or None when a needed
    landmark is not clearly visible or the torso is too small to measure.
    """
    for i in (L_SHOULDER, R_SHOULDER, L_HIP, R_HIP, L_ANKLE, R_ANKLE):
        vis = getattr(lms[i], "visibility", None)
        if vis is not None and vis < MIN_VISIBILITY:
            return None

    def px(i):
        return lms[i].x * width, lms[i].y * height

    sh = ((px(L_SHOULDER)[0] + px(R_SHOULDER)[0]) / 2, (px(L_SHOULDER)[1] + px(R_SHOULDER)[1]) / 2)
    hp = ((px(L_HIP)[0] + px(R_HIP)[0]) / 2, (px(L_HIP)[1] + px(R_HIP)[1]) / 2)
    torso = math.dist(sh, hp)
    if torso < 10:
        return None
    return (-hp[1], -px(L_ANKLE)[1], -px(R_ANKLE)[1], torso)


def normalise(rows, torso: float | None = None):
    """rows: [(t, hip_px, ankle_l_px, ankle_r_px, torso_px)] -> [[t, hip, ankle_l, ankle_r]]
    in torso lengths, using one steady torso length (the median of the rows by default)."""
    if not rows:
        return []
    ref = torso if torso is not None else median(r[4] for r in rows)
    return [[r[0], r[1] / ref, r[2] / ref, r[3] / ref] for r in rows]
