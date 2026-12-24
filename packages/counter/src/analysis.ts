// Numbers for the analysis overlay. Pure functions: no drawing, no camera, no browser.
// Everything here MEASURES jumps, rope and sound. Nothing here judges a person.
import { JumpCounter } from './jump-counter.js';
import { RotationCounter } from './rotation-counter.js';
import { styleOf, type RopeStyle } from './fusion.js';

export type VideoRow = [t: number, hip: number, ankleL: number, ankleR: number];
export type AudioRow = [t: number, rms: number];
export interface Interval { start: number; end: number }

/** Loudness in dB relative to full scale: 1.0 is 0 dBFS. Silence is clamped to -120. */
export function dbfs(rms: number): number {
  return rms > 1e-6 ? Math.max(-120, 20 * Math.log10(rms)) : -120;
}

/** Stretches where the room is quiet (below `belowDb`) for at least `minSec`. */
export function quietIntervals(frames: AudioRow[], belowDb = -40, minSec = 0.5): Interval[] {
  const out: Interval[] = [];
  let start: number | null = null;
  let last = 0;
  const close = () => {
    if (start !== null && last - start >= minSec) out.push({ start, end: last });
    start = null;
  };
  for (const [t, rms] of frames) {
    if (dbfs(rms) < belowDb) {
      if (start === null) start = t;
      last = t;
    } else {
      close();
    }
  }
  close();
  return out;
}

/** Share of frames below `belowDb` (0 to 1). A low share means a noisy room. */
export function quietShare(frames: AudioRow[], belowDb = -40): number {
  if (frames.length === 0) return 0;
  return frames.filter(([, rms]) => dbfs(rms) < belowDb).length / frames.length;
}

/** Loudest dB in each of `bins` equal slices of time: what the timeline waveform draws. */
export function envelope(frames: AudioRow[], bins: number): Array<{ t: number; db: number }> {
  if (frames.length === 0 || bins < 1) return [];
  const t0 = frames[0][0];
  const span = Math.max(frames[frames.length - 1][0] - t0, 1e-9);
  const out = Array.from({ length: bins }, (_, i) => ({
    t: t0 + ((i + 0.5) * span) / bins,
    db: -120,
  }));
  for (const [t, rms] of frames) {
    const i = Math.min(bins - 1, Math.floor(((t - t0) / span) * bins));
    out[i].db = Math.max(out[i].db, dbfs(rms));
  }
  return out;
}

function countIn(events: number[], after: number, upTo: number): number {
  let n = 0;
  for (const e of events) if (e > after && e <= upTo) n++;
  return n;
}

/** Events per second over the last `windowSec` (shorter at the very start). */
export function rateAt(events: number[], t: number, windowSec = 5): number {
  if (t <= 0) return 0;
  return countIn(events, t - windowSec, t) / Math.min(windowSec, t);
}

/** Pace over time: one point per `stepSec`. */
export function cadenceSeries(events: number[], endSec: number, windowSec = 5, stepSec = 1) {
  const out: Array<{ t: number; perSec: number }> = [];
  for (let k = 1; k * stepSec <= endSec; k++) {
    const t = k * stepSec;
    out.push({ t, perSec: rateAt(events, t, windowSec) });
  }
  return out;
}

export type PaceTrend = 'steady' | 'slowing' | 'speeding' | 'unknown';

/** Compares the first and last third of one continuous set. Not a fitness or health score. */
export function paceTrend(events: number[], minJumps = 20): PaceTrend {
  if (events.length < minJumps) return 'unknown';
  const first = events[0];
  const last = events[events.length - 1];
  const third = (last - first) / 3;
  if (third <= 0) return 'unknown';
  const early = countIn(events, first - 1e-9, first + third);
  const late = countIn(events, last - third - 1e-9, last);
  if (early === 0) return 'unknown';
  const ratio = late / early;
  return ratio > 1.08 ? 'speeding' : ratio < 0.92 ? 'slowing' : 'steady';
}

/** Longest run of jumps with no gap longer than `maxGapSec`. */
export function longestStreak(events: number[], maxGapSec = 0.6): number {
  let best = 0;
  let run = 0;
  for (let i = 0; i < events.length; i++) {
    run = i > 0 && events[i] - events[i - 1] <= maxGapSec ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Do both ankles move together (+1) or one after the other (-1)? 0 if an ankle is still. */
export function ankleCorrelation(rows: VideoRow[]): number {
  const n = rows.length;
  if (n < 2) return 0;
  let sl = 0;
  let sr = 0;
  for (const r of rows) {
    sl += r[2];
    sr += r[3];
  }
  const ml = sl / n;
  const mr = sr / n;
  let cov = 0;
  let vl = 0;
  let vr = 0;
  for (const r of rows) {
    const dl = r[2] - ml;
    const dr = r[3] - mr;
    cov += dl * dr;
    vl += dl * dl;
    vr += dr * dr;
  }
  if (vl < 1e-9 || vr < 1e-9) return 0;
  return cov / Math.sqrt(vl * vr);
}

/** Typical rise and fall of the hip around each jump, in torso lengths. Not a true jump height. */
export function hipRise(rows: VideoRow[], events: number[], halfWindowSec = 0.25): number {
  const spans: number[] = [];
  for (const e of events) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const r of rows) {
      if (r[0] >= e - halfWindowSec && r[0] <= e + halfWindowSec) {
        lo = Math.min(lo, r[1]);
        hi = Math.max(hi, r[1]);
      }
    }
    if (hi > lo) spans.push(hi - lo);
  }
  if (spans.length === 0) return 0;
  spans.sort((a, b) => a - b);
  const mid = Math.floor(spans.length / 2);
  return spans.length % 2 ? spans[mid] : (spans[mid - 1] + spans[mid]) / 2;
}

/** Share of expected frames that were actually tracked (0 to 1). */
export function trackedShare(rows: VideoRow[], fps: number): number {
  if (rows.length < 2) return 0;
  const expected = (rows[rows.length - 1][0] - rows[0][0]) * fps + 1;
  return Math.min(1, rows.length / expected);
}

export interface HudState {
  t: number;
  jumps: number;
  rotations: number;
  jumpsPerSec: number;     // last 5 s
  style: RopeStyle;        // from the last 10 s
  levelDb: number | null;  // loudness at t
  quiet: boolean;
  hip: number | null;      // hip height at t, torso lengths
  caption: string;
}

/** Plain-words line for the caption strip. Only describes what was measured. */
export function caption(s: Pick<HudState, 'style' | 'jumps' | 'jumpsPerSec'>): string {
  if (s.jumps === 0) return 'Waiting for the first jump';
  if (s.jumpsPerSec < 0.2) return `Resting \u00b7 ${s.jumps} jumps`;
  const names = { single: 'Single unders', double: 'Double unders', unknown: 'Jumping' };
  const kind = names[s.style];
  return `${kind} \u00b7 ${s.jumpsPerSec.toFixed(1)} jumps/s \u00b7 ${s.jumps} jumps`;
}

function lastAtOrBefore<T extends number[]>(rows: T[], t: number): T | null {
  let lo = 0;
  let hi = rows.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][0] <= t) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found < 0 ? null : rows[found];
}

/** Runs both counters over a recording once, then answers "what did the screen show at t?". */
export class Replay {
  readonly jumpEvents: number[];
  readonly rotationEvents: number[];
  readonly duration: number;

  constructor(private readonly video: VideoRow[], private readonly audio: AudioRow[]) {
    const j = new JumpCounter();
    for (const [t, hip, l, r] of video) j.update(t, hip, l, r);
    const r = new RotationCounter();
    for (const [t, rms] of audio) r.update(t, rms);
    this.jumpEvents = j.events;
    this.rotationEvents = r.events;
    this.duration = Math.max(video.at(-1)?.[0] ?? 0, audio.at(-1)?.[0] ?? 0);
  }

  stateAt(t: number): HudState {
    const jumps = countIn(this.jumpEvents, -Infinity, t);
    const rotations = countIn(this.rotationEvents, -Infinity, t);
    const jumpsPerSec = rateAt(this.jumpEvents, t, 5);
    const style = styleOf(
      countIn(this.rotationEvents, t - 10, t),
      countIn(this.jumpEvents, t - 10, t),
    );
    const level = lastAtOrBefore(this.audio, t);
    const hipRow = lastAtOrBefore(this.video, t);
    const levelDb = level ? dbfs(level[1]) : null;
    const state = {
      t, jumps, rotations, jumpsPerSec, style, levelDb,
      quiet: levelDb !== null && levelDb < -40,
      hip: hipRow ? hipRow[1] : null,
    };
    return { ...state, caption: caption(state) };
  }
}
