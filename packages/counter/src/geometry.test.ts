import { describe, expect, it } from 'vitest';
import { TorsoTracker, measurePixels, type Landmark } from './index.js';

function body(dy = 0): Landmark[] {
  const lms: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  lms[11] = { x: 0.45, y: 0.3 - dy, visibility: 1 };
  lms[12] = { x: 0.55, y: 0.3 - dy, visibility: 1 };
  lms[23] = { x: 0.46, y: 0.5 - dy, visibility: 1 };
  lms[24] = { x: 0.54, y: 0.5 - dy, visibility: 1 };
  lms[27] = { x: 0.46, y: 0.9 - dy, visibility: 1 };
  lms[28] = { x: 0.54, y: 0.9 - dy, visibility: 1 };
  return lms;
}

describe('geometry', () => {
  it('moving the whole body up raises every height and keeps the torso length', () => {
    const a = measurePixels(body(0), 640, 480)!;
    const b = measurePixels(body(0.01), 640, 480)!; // 1% of the image = 4.8 px
    for (const k of ['hip', 'ankleL', 'ankleR'] as const) expect(b[k] - a[k]).toBeCloseTo(4.8, 6);
    expect(b.torso).toBeCloseTo(a.torso, 6);
  });
  it('gives nothing when a needed body part is hidden', () => {
    const lms = body();
    lms[27] = { x: 0.46, y: 0.9, visibility: 0.2 };
    expect(measurePixels(lms, 640, 480)).toBeNull();
  });
  it('the torso tracker smooths out jitter', () => {
    const tracker = new TorsoTracker(2);
    tracker.update(0, 96); // start from a steady reading
    const out: number[] = [];
    for (let i = 1; i < 90; i++) out.push(tracker.update(i / 30, 96 + (i % 2 ? 2 : -2)));
    expect(Math.max(...out) - Math.min(...out)).toBeLessThan(0.1); // raw jitter is 4
  });
});
