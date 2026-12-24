import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { JumpCounter, RotationCounter, rmsFrames } from './index.js';
import { loadFixture } from './fixtures.js';

const dir = fileURLToPath(new URL('../../../fixtures/', import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

describe('TypeScript gives the same counts as the Python reference', () => {
  for (const file of files.filter((f) => f.startsWith('video_'))) {
    it(file, () => {
      const d = loadFixture(file);
      const c = new JumpCounter();
      for (const [t, hip, l, r] of d.frames) c.update(t, hip, l, r);
      expect(c.count).toBe(d.python_count);
      expect(c.events).toEqual(d.python_events); // every jump on the same frame
    });
  }
  for (const file of files.filter((f) => f.startsWith('audio_'))) {
    it(file, () => {
      const d = loadFixture(file);
      const c = new RotationCounter();
      for (const [t, rms] of d.frames) c.update(t, rms);
      expect(c.count).toBe(d.python_count);
      expect(c.events).toEqual(d.python_events); // every slap on the same frame
    });
  }
  it('loudness maths matches Python', () => {
    const d = loadFixture('raw_audio_small.json');
    const got = rmsFrames(d.samples, d.sample_rate);
    expect(got.length).toBe(d.rms.length);
    got.forEach(([t, rms], i) => {
      expect(t).toBeCloseTo(d.rms[i][0], 8);
      expect(rms).toBeCloseTo(d.rms[i][1], 8);
    });
  });
});
