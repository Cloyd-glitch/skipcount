// Camera counter. Same behaviour as lab/skipcount_lab/counter.py (JumpCounter).
// Heights are in torso lengths and point UP.

export interface JumpParams {
  smoothSec: number;       // average the last 0.1 s to calm landmark jitter
  baselineSec: number;     // slow average = where the body rests
  hi: number;              // count when this far above the baseline
  lo: number;              // re-arm when this far below the baseline
  minIntervalSec: number;  // fastest allowed: 5 jumps per second
  requireSync: boolean;    // two-foot jumps; false for alternate-foot skipping
  gateSec: number;         // window for the "both feet move together" check
  gateMinCorr: number;
}

export const defaultJumpParams: JumpParams = {
  smoothSec: 0.1,
  baselineSec: 1.0,
  hi: 0.02,
  lo: -0.01,
  minIntervalSec: 0.2,
  requireSync: true,
  gateSec: 0.8,
  gateMinCorr: 0.5,
};

export class JumpCounter {
  count = 0;
  readonly events: number[] = [];
  private hip: Array<[number, number]> = [];
  private ankles: Array<[number, number, number]> = [];
  private armed = true;
  private last = -1e9;

  constructor(private readonly p: JumpParams = defaultJumpParams) {}

  /** Feed one video frame. Returns true if a jump was counted on it. */
  update(t: number, hip: number, ankleL: number, ankleR: number): boolean {
    const p = this.p;
    this.hip.push([t, hip]);
    while (this.hip[0][0] <= t - p.baselineSec) this.hip.shift();
    this.ankles.push([t, ankleL, ankleR]);
    while (this.ankles[0][0] <= t - p.gateSec) this.ankles.shift();

    let total = 0;
    for (const [, v] of this.hip) total += v;
    const baseline = total / this.hip.length;

    let sTotal = 0;
    let sN = 0;
    for (const [ts, v] of this.hip) {
      if (ts > t - p.smoothSec) {
        sTotal += v;
        sN += 1;
      }
    }
    const d = sTotal / sN - baseline;

    if (d < p.lo) {
      this.armed = true;
      return false;
    }
    if (
      d > p.hi &&
      this.armed &&
      t - this.last >= p.minIntervalSec &&
      (!p.requireSync || this.synced())
    ) {
      this.count += 1;
      this.events.push(t);
      this.last = t;
      this.armed = false;
      return true;
    }
    return false;
  }

  /** Both ankles rise and fall together (a jump), not one after the other (a step). */
  private synced(): boolean {
    const n = this.ankles.length;
    if (n < 6) return false;
    let sl = 0;
    let sr = 0;
    for (const [, l, r] of this.ankles) {
      sl += l;
      sr += r;
    }
    const ml = sl / n;
    const mr = sr / n;
    let cov = 0;
    let vl = 0;
    let vr = 0;
    for (const [, l, r] of this.ankles) {
      const dl = l - ml;
      const dr = r - mr;
      cov += dl * dr;
      vl += dl * dl;
      vr += dr * dr;
    }
    if (vl < 1e-9 || vr < 1e-9) return false;
    return cov / Math.sqrt(vl * vr) >= this.p.gateMinCorr;
  }
}
