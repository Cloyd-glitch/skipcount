// Colours for the dark overlay, with a contrast check so the text stays readable.

export const HUD_THEME = {
  page: '#08171B',
  panel: '#0E2A31',
  line: '#1F4D58',
  text: '#E6F1F2',
  muted: '#93B4BB',
  accent: '#5EEAD4',   // rope slaps, live values
  jump: '#A5B4FC',     // jump ticks (a different shape AND colour from slaps)
  warn: '#FBBF24',     // noisy room, low tracking
} as const;

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = channel((n >> 16) & 255);
  const g = channel((n >> 8) & 255);
  const b = channel(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
