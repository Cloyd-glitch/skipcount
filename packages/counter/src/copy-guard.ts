// The overlay measures jumps, rope and sound. It never judges a person.
// Run every piece of UI text through this in a test.

const WHOLE = ['lie', 'lies', 'lied', 'lying', 'liar', 'liars', 'tired', 'mood'];
const STARTS = [
  'honest', 'deceiv', 'nervous', 'anxi', 'stress', 'emotion', 'calorie', 'health', 'fatigue',
];

export const BANNED_WORDS: readonly string[] = [...WHOLE, ...STARTS.map((s) => `${s}*`)];

/** Returns the banned words found in the texts, as "word in: text". Empty means clean. */
export function findBannedWords(texts: string[]): string[] {
  const hits: string[] = [];
  for (const text of texts) {
    for (const w of WHOLE) {
      if (new RegExp(`\\b${w}\\b`, 'i').test(text)) hits.push(`${w} in: ${text}`);
    }
    for (const s of STARTS) {
      if (new RegExp(`\\b${s}`, 'i').test(text)) hits.push(`${s}* in: ${text}`);
    }
  }
  return hits;
}
