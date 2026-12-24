// Same idea as lab/skipcount_lab/geometry.py: body landmarks -> heights for the counters.
// Measure in pixels, then divide by ONE steady torso length, never by the current frame's.

export interface Landmark { x: number; y: number; visibility?: number }

const L_SHOULDER = 11, R_SHOULDER = 12, L_HIP = 23, R_HIP = 24, L_ANKLE = 27, R_ANKLE = 28;
const MIN_VISIBILITY = 0.5;

export interface PixelMeasure { hip: number; ankleL: number; ankleR: number; torso: number }

/** Heights in PIXELS, up positive, plus the torso length. null if the body is not clearly seen. */
export function measurePixels(lms: Landmark[], width: number, height: number): PixelMeasure | null {
  for (const i of [L_SHOULDER, R_SHOULDER, L_HIP, R_HIP, L_ANKLE, R_ANKLE]) {
    const v = lms[i]?.visibility;
    if (!lms[i] || (v !== undefined && v < MIN_VISIBILITY)) return null;
  }
  const px = (i: number): [number, number] => [lms[i].x * width, lms[i].y * height];
  const mid = (a: number, b: number): [number, number] => [
    (px(a)[0] + px(b)[0]) / 2,
    (px(a)[1] + px(b)[1]) / 2,
  ];
  const sh = mid(L_SHOULDER, R_SHOULDER);
  const hp = mid(L_HIP, R_HIP);
  const torso = Math.hypot(sh[0] - hp[0], sh[1] - hp[1]);
  if (torso < 10) return null;
  return { hip: -hp[1], ankleL: -px(L_ANKLE)[1], ankleR: -px(R_ANKLE)[1], torso };
}

/** Live use: a slow average of the torso length (time constant in seconds). */
export class TorsoTracker {
  private value = 0;
  private lastT = 0;
  constructor(private readonly tauSec = 2) {}

  update(t: number, torsoPx: number): number {
    if (this.value === 0) {
      this.value = torsoPx;
    } else {
      const a = 1 - Math.exp(-(t - this.lastT) / this.tauSec);
      this.value += a * (torsoPx - this.value);
    }
    this.lastT = t;
    return this.value;
  }
}
