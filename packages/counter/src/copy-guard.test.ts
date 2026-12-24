import { describe, expect, it } from 'vitest';
import { Replay, caption, findBannedWords, type AudioRow, type VideoRow } from './index.js';
import { loadFixture } from './fixtures.js';

describe('copy guard', () => {
  it('flags text that judges a person', () => {
    expect(findBannedWords(['He is lying'])).toHaveLength(1);
    expect(findBannedWords(['You look nervous', 'Stressed?'])).toHaveLength(2);
    expect(findBannedWords(['Honest effort'])).toHaveLength(1);
    expect(findBannedWords(['Burned 120 calories'])).toHaveLength(1);
  });
  it('does not flag harmless words that contain the same letters', () => {
    const clean = ['Belief', 'Relies on the floor', 'Single unders', 'Lieutenant'];
    expect(findBannedWords(clean)).toEqual([]);
  });
  it('every caption the overlay can produce is clean', () => {
    const video = loadFixture('video_jump_with_rests.json').frames as VideoRow[];
    const audio = loadFixture('audio_single_with_rests.json').frames as AudioRow[];
    const replay = new Replay(video, audio);
    const texts: string[] = [];
    for (let t = 0; t <= replay.duration; t += 0.5) texts.push(replay.stateAt(t).caption);
    texts.push(caption({ style: 'double', jumps: 9, jumpsPerSec: 3 }));
    expect(new Set(texts).size).toBeGreaterThan(3);
    expect(findBannedWords(texts)).toEqual([]);
  });
});
