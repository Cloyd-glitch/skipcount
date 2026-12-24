import { describe, expect, it } from 'vitest';
import { JumpCounter, RotationCounter, defaultJumpParams, styleOf } from './index.js';
import { loadFixture } from './fixtures.js';

function jumps(name: string, counter = new JumpCounter()) {
  const { frames } = loadFixture(`video_${name}.json`);
  for (const [t, hip, l, r] of frames) counter.update(t, hip, l, r);
  return counter;
}

describe('jump counter', () => {
  for (const name of [
    'jump_steady', 'jump_with_rests', 'jump_fast', 'jump_low_fps', 'jump_dropped_frames',
  ]) {
    it(`${name} is close to the truth`, () => {
      const d = loadFixture(`video_${name}.json`);
      const allowed = d.segments + 0.03 * d.expected; // each start/stop may lose one jump
      expect(Math.abs(jumps(name).count - d.expected)).toBeLessThanOrEqual(allowed);
    });
  }
  it('counts nothing while standing or walking in place', () => {
    expect(jumps('stand_still').count).toBe(0);
    expect(jumps('walk_in_place').count).toBe(0);
  });
  it('walking is counted when the foot check is off, proving the check does the work', () => {
    const off = new JumpCounter({ ...defaultJumpParams, requireSync: false });
    expect(jumps('walk_in_place', off).count).toBeGreaterThan(10);
  });
  it('never counts two jumps closer than the minimum interval', () => {
    const ev = jumps('jump_fast').events;
    ev.slice(1).forEach((t, i) => expect(t - ev[i]).toBeGreaterThanOrEqual(0.2));
  });
  // Known weakness, same as Python: fixed thresholds miss small jumps.
  it.fails('counts small jumps (make thresholds adaptive in Phase 3)', () => {
    const d = loadFixture('video_jump_small.json');
    expect(Math.abs(jumps('jump_small').count - d.expected)).toBeLessThanOrEqual(0.05 * d.expected);
  });
});

describe('rotation counter', () => {
  for (const name of [
    'single_unders', 'double_unders', 'single_with_rests', 'fan_noise_only', 'noisy_room',
    'fast_double_unders',
  ]) {
    it(`${name} matches the truth`, () => {
      const d = loadFixture(`audio_${name}.json`);
      const c = new RotationCounter();
      for (const [t, rms] of d.frames) c.update(t, rms);
      expect(Math.abs(c.count - d.expected)).toBeLessThanOrEqual(Math.max(1, 0.02 * d.expected));
    });
  }
});

describe('fusion', () => {
  it('tells single from double unders', () => {
    expect(styleOf(75, 74)).toBe('single');
    expect(styleOf(100, 50)).toBe('double');
    expect(styleOf(75, 50)).toBe('unknown');
    expect(styleOf(4, 2)).toBe('unknown');
  });
});
