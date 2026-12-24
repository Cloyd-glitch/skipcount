// Microphone counter. Same behaviour as lab/skipcount_lab/counter.py.

/** Loudness per hop: pre-emphasis (a simple high-pass), then RMS. Returns [t, rms] pairs. */
export function rmsFrames(
  samples: ArrayLike<number>,
  sampleRate: number,
  hopMs = 10,
  preemph = 0.97,
): Array<[number, number]> {
  const hop = Math.round((sampleRate * hopMs) / 1000);
  const out: Array<[number, number]> = [];
  let prev = 0;
  for (let i = 0; i < Math.floor(samples.length / hop); i++) {
    let acc = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) {
      const x = samples[j];
      const y = x - preemph * prev;
      prev = x;
      acc += y * y;
    }
    out.push([((i + 1) * hop) / sampleRate, Math.sqrt(acc / hop)]);
  }
  return out;
}

export interface RotationParams {
  floorSec: number;       // how fast the background level is learned
  ratio: number;          // a slap is this many times louder than the background
  absMin: number;         // ...and at least this loud (full scale = 1.0)
  refractorySec: number;  // ignore echoes right after a slap
  aboveSlowdown: number;  // learn slowly while loud, so new noise is absorbed
}

export const defaultRotationParams: RotationParams = {
  floorSec: 1.0,
  ratio: 4.0,
  absMin: 0.02,
  refractorySec: 0.1,
  aboveSlowdown: 5.0,
};

export class RotationCounter {
  count = 0;
  readonly events: number[] = [];
  private floor: number | null = null;
  private prevT = 0;
  private above = false;
  private last = -1e9;

  constructor(private readonly p: RotationParams = defaultRotationParams) {}

  /** Feed one loudness frame. Returns true if a rope slap was counted. */
  update(t: number, rms: number): boolean {
    const p = this.p;
    if (this.floor === null) {
      this.floor = rms;
      this.prevT = t;
    }
    const thr = Math.max(this.floor * p.ratio, p.absMin);
    const above = rms > thr;
    let counted = false;
    if (above && !this.above && t - this.last >= p.refractorySec) {
      this.count += 1;
      this.events.push(t);
      this.last = t;
      counted = true;
    }
    const dt = t - this.prevT;
    const slow = above ? p.aboveSlowdown : 1.0;
    const alpha = Math.min(1.0, dt / (p.floorSec * slow));
    this.floor += alpha * (Math.min(rms, thr) - this.floor);
    this.above = above;
    this.prevT = t;
    return counted;
  }
}
