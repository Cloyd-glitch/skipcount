import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function loadFixture<T = any>(file: string): T {
  const url = new URL(`../../../fixtures/${file}`, import.meta.url);
  return JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as T;
}
