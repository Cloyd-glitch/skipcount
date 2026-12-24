// Camera jumps + microphone rotations tell single unders from double unders.

export type RopeStyle = 'single' | 'double' | 'unknown';

export function styleOf(rotations: number, jumps: number): RopeStyle {
  if (jumps < 5) return 'unknown';
  const ratio = rotations / jumps;
  if (ratio >= 0.8 && ratio <= 1.3) return 'single';
  if (ratio >= 1.7 && ratio <= 2.3) return 'double';
  return 'unknown';
}
