import { describe, expect, it } from 'vitest';
import {
  Replay, ankleCorrelation, cadenceSeries, caption, dbfs, envelope, hipRise, longestStreak,
  paceTrend, quietIntervals, quietShare, rateAt, trackedShare, type AudioRow, type VideoRow,
} from './index.js';
import { loadFixture } from './fixtures.js';

const every = (from: number, to: number, step: number) => {
  const out: number[] = [];
  for (let t = from; t <= to + 1e-9; t += step) out.push(t);
  return out;
};

describe('loudness', () => {
  it('converts to dB full scale', () => {
    expect(dbfs(1)).toBeCloseTo(0, 6);
    expect(dbfs(0.1)).toBeCloseTo(-20, 6);
    expect(dbfs(0)).toBe(-120);
    expect(dbfs(1e-9)).toBe(-120);
  });
  it('finds quiet intervals and ignores short ones', () => {
    // 0-1 s quiet, 1-1.3 s loud, 1.3-1.5 quiet (too short), 1.5-3 s quiet
    const frames: AudioRow[] = every(0, 3, 0.01).map((t) => [
      t, t > 1 && t <= 1.3 ? 0.3 : 0.001,
    ]);
    const q = quietIntervals(frames, -40, 0.5);
    expect(q).toHaveLength(2);
    expect(q[0].start).toBeCloseTo(0, 6);
    expect(q[0].end).toBeCloseTo(1, 1);
    expect(q[1].start).toBeGreaterThan(1.3);
    expect(q[1].end).toBeCloseTo(3, 1);
  });
  it('a quiet room has a high quiet share and a fan-noise room a low one', () => {
    const quiet = loadFixture('audio_single_unders.json').frames as AudioRow[];
    const noisy = loadFixture('audio_fan_noise_only.json').frames as AudioRow[];
    expect(quietShare(quiet)).toBeGreaterThan(0.8);
    expect(quietShare(noisy)).toBeLessThan(0.1);
  });
  it('envelope keeps the loudest value in each slice', () => {
    const frames: AudioRow[] = [[0, 0.01], [0.4, 0.5], [0.6, 0.02], [1, 0.03]];
    const env = envelope(frames, 2);
    expect(env).toHaveLength(2);
    expect(env[0].db).toBeCloseTo(dbfs(0.5), 6);
    expect(env[1].db).toBeCloseTo(dbfs(0.03), 6);
    expect(envelope([], 5)).toEqual([]);
  });
});

describe('pace', () => {
  const steady = Array.from({ length: 40 }, (_, k) => 0.25 + 0.5 * k); // 2 per second
  it('measures events per second over a window', () => {
    expect(rateAt(steady, 10, 5)).toBeCloseTo(2, 6);
    expect(rateAt(steady, 0)).toBe(0);
    expect(rateAt(steady, 2, 5)).toBeCloseTo(2, 6); // shorter window at the start
  });
  it('cadence series has one point per step', () => {
    const s = cadenceSeries(steady, 20, 5, 1);
    expect(s).toHaveLength(20);
    expect(s[9].perSec).toBeCloseTo(2, 6); // the point at t = 10 s
  });
  it('tells steady, slowing and speeding apart', () => {
    const slowing = every(0, 30, 0.35).concat(every(30.6, 60, 0.5)).filter((t) => t <= 60);
    const speeding = every(0, 30, 0.5).concat(every(30.35, 60, 0.35));
    expect(paceTrend(every(0.4, 40, 0.4))).toBe('steady');
    expect(paceTrend(slowing)).toBe('slowing');
    expect(paceTrend(speeding)).toBe('speeding');
    expect(paceTrend([1, 2, 3])).toBe('unknown');
  });
  it('finds the longest streak without a long gap', () => {
    const ev = [...every(0, 5, 0.4), ...every(8, 10, 0.4)]; // 13 jumps, a 3 s rest, 6 jumps
    expect(longestStreak(ev)).toBe(13);
    expect(longestStreak([])).toBe(0);
    expect(longestStreak([1])).toBe(1);
  });
});

describe('body measures', () => {
  const wave = (shift: number): VideoRow[] =>
    every(0, 2, 1 / 30).map((t) => [
      t, 0, Math.sin(2 * Math.PI * 2.5 * t), Math.sin(2 * Math.PI * 2.5 * t + shift),
    ]);
  it('ankle correlation is +1 together, -1 alternating, 0 when still', () => {
    expect(ankleCorrelation(wave(0))).toBeCloseTo(1, 6);
    expect(ankleCorrelation(wave(Math.PI))).toBeCloseTo(-1, 6);
    expect(ankleCorrelation(every(0, 1, 0.1).map((t) => [t, 0, 0.5, 0.5] as VideoRow))).toBe(0);
  });
  it('hip rise is close to the size of the hip wave on made-up data', () => {
    const d = loadFixture('video_jump_steady.json');
    const r = new Replay(d.frames, []);
    const rise = hipRise(d.frames, r.jumpEvents);
    expect(rise).toBeGreaterThan(0.04); // wave is about 0.08 peak to peak
    expect(rise).toBeLessThan(0.12);
    expect(hipRise(d.frames, [])).toBe(0);
  });
  it('tracked share drops when frames are missing', () => {
    const full = loadFixture('video_jump_steady.json').frames;
    const dropped = loadFixture('video_jump_dropped_frames.json').frames;
    expect(trackedShare(full, 30)).toBeGreaterThan(0.97);
    expect(trackedShare(dropped, 30)).toBeLessThan(0.95);
    expect(trackedShare([], 30)).toBe(0);
  });
});

describe('replay of a recording', () => {
  const video = loadFixture('video_jump_steady.json').frames as VideoRow[];
  const single = loadFixture('audio_single_unders.json').frames as AudioRow[];
  const double = loadFixture('audio_double_unders.json').frames as AudioRow[];

  it('final state matches the counters and counts never go backwards', () => {
    const r = new Replay(video, single);
    const end = r.stateAt(r.duration + 5);
    expect(end.jumps).toBe(r.jumpEvents.length);
    expect(end.rotations).toBe(r.rotationEvents.length);
    let prev = 0;
    for (const t of every(0, r.duration, 0.5)) {
      const s = r.stateAt(t);
      expect(s.jumps).toBeGreaterThanOrEqual(prev);
      prev = s.jumps;
    }
  });
  it('shows nothing before the first jump', () => {
    const s = new Replay(video, single).stateAt(0.1);
    expect(s.jumps).toBe(0);
    expect(s.caption).toBe('Waiting for the first jump');
  });
  it('reports pace near 2.5 jumps per second mid-clip', () => {
    expect(new Replay(video, single).stateAt(15).jumpsPerSec).toBeGreaterThan(2.2);
    expect(new Replay(video, single).stateAt(15).jumpsPerSec).toBeLessThan(2.8);
  });
  it('names single and double unders from camera plus microphone', () => {
    expect(new Replay(video, single).stateAt(18).style).toBe('single');
    expect(new Replay(video, double).stateAt(18).style).toBe('double');
    expect(new Replay(video, []).stateAt(18).style).toBe('unknown');
  });
  it('level, quiet flag and hip height come from the nearest earlier frame', () => {
    const s = new Replay(video, single).stateAt(15);
    expect(s.levelDb).not.toBeNull();
    expect(s.hip).not.toBeNull();
    expect(typeof s.quiet).toBe('boolean');
    expect(new Replay([], []).stateAt(3).levelDb).toBeNull();
  });
  it('caption only describes what was measured', () => {
    expect(caption({ style: 'single', jumps: 47, jumpsPerSec: 2.54 }))
      .toBe('Single unders \u00b7 2.5 jumps/s \u00b7 47 jumps');
    expect(caption({ style: 'unknown', jumps: 12, jumpsPerSec: 0 }))
      .toBe('Resting \u00b7 12 jumps');
    expect(caption({ style: 'double', jumps: 3, jumpsPerSec: 2 })).toContain('Double unders');
  });
});
