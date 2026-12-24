// Writes the numbers for the layout mock picture. Run after `pnpm build`:
//   node scripts/dump-hud.mjs ../../fixtures /tmp/hud_mock.json
import { readFileSync, writeFileSync } from 'node:fs';
import {
  HUD_GRID, HUD_REGIONS, HUD_THEME, Replay, ankleCorrelation, envelope, hipRise,
  longestStreak, paceTrend, quietIntervals, quietShare, trackedShare,
} from '../dist/index.js';

const [fixtures, out] = process.argv.slice(2);
const load = (f) => JSON.parse(readFileSync(`${fixtures}/${f}`, 'utf8'));
const video = load('video_jump_steady.json').frames;
const audio = load('audio_single_unders.json').frames;
const t = 19;
const replay = new Replay(video, audio);
const near = video.filter((r) => r[0] > t - 1 && r[0] <= t);
const state = replay.stateAt(t);
const window10 = (ev) => ev.filter((e) => e > t - 10 && e <= t).length;
writeFileSync(out, JSON.stringify({
  grid: HUD_GRID, regions: HUD_REGIONS, theme: HUD_THEME, t, state,
  duration: replay.duration,
  hipSeries: video.filter((r) => r[0] > t - 3 && r[0] <= t).map((r) => [r[0], r[1]]),
  envelope: envelope(audio, 300),
  quiet: quietIntervals(audio),
  quietShare: quietShare(audio),
  jumpEvents: replay.jumpEvents,
  rotationEvents: replay.rotationEvents,
  ankleSync: ankleCorrelation(near),
  hipRise: hipRise(video, replay.jumpEvents),
  tracked: trackedShare(video, 30),
  streak: longestStreak(replay.jumpEvents.filter((e) => e <= t)),
  trend: paceTrend(replay.jumpEvents),
  rotationsPerJump: window10(replay.rotationEvents) / window10(replay.jumpEvents),
}));
console.log('wrote', out);
