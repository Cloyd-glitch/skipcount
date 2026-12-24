import { describe, expect, it } from 'vitest';
import { HUD_GRID, HUD_REGIONS, HUD_THEME, contrast, cssGridArea, type Region } from './index.js';

const own = HUD_REGIONS.filter((r) => !r.overlayOn);
const byId = (id: string) => HUD_REGIONS.find((r) => r.id === id)!;
const cells = (r: Region) => {
  const out: string[] = [];
  for (let y = r.row; y < r.row + r.rows; y++) {
    for (let x = r.col; x < r.col + r.cols; x++) out.push(`${x},${y}`);
  }
  return out;
};

describe('overlay layout', () => {
  it('every region has a unique id and fits inside the grid', () => {
    expect(new Set(HUD_REGIONS.map((r) => r.id)).size).toBe(HUD_REGIONS.length);
    for (const r of HUD_REGIONS) {
      expect(r.col).toBeGreaterThanOrEqual(0);
      expect(r.row).toBeGreaterThanOrEqual(0);
      expect(r.col + r.cols).toBeLessThanOrEqual(HUD_GRID.cols);
      expect(r.row + r.rows).toBeLessThanOrEqual(HUD_GRID.rows);
    }
  });
  it('regions tile the screen exactly: no gaps and no overlaps', () => {
    const all = own.flatMap(cells);
    expect(all).toHaveLength(HUD_GRID.cols * HUD_GRID.rows);
    expect(new Set(all).size).toBe(all.length);
  });
  it('overlays sit inside the region they are drawn on', () => {
    const over = HUD_REGIONS.filter((r) => r.overlayOn);
    expect(over.length).toBeGreaterThan(0);
    for (const o of over) {
      const p = byId(o.overlayOn!);
      expect(o.col).toBeGreaterThanOrEqual(p.col);
      expect(o.row).toBeGreaterThanOrEqual(p.row);
      expect(o.col + o.cols).toBeLessThanOrEqual(p.col + p.cols);
      expect(o.row + o.rows).toBeLessThanOrEqual(p.row + p.rows);
    }
  });
  it('has the reference arrangement', () => {
    const area = (r: Region) => r.cols * r.rows;
    const biggest = [...own].sort((a, b) => area(b) - area(a))[0];
    expect(biggest.id).toBe('video');
    expect(byId('header').cols).toBe(HUD_GRID.cols);
    expect(byId('timeline').cols).toBe(HUD_GRID.cols);
    expect(byId('timeline').row + byId('timeline').rows).toBe(HUD_GRID.rows);
    const cards = own.filter((r) => r.id.startsWith('card-'));
    expect(cards.length).toBe(5);
    const videoEnd = byId('video').col + byId('video').cols;
    for (const c of cards) expect(c.col).toBeGreaterThanOrEqual(videoEnd);
  });
  it('builds a CSS grid-area string', () => {
    expect(cssGridArea(byId('video'))).toBe('2 / 1 / span 9 / span 17');
  });
});

describe('overlay colours', () => {
  it('contrast function matches known values', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 3);
    expect(contrast('#777777', '#777777')).toBeCloseTo(1, 6);
  });
  it('all text colours reach 4.5:1 on the panels and page', () => {
    for (const bg of [HUD_THEME.panel, HUD_THEME.page]) {
      const { text, muted, accent, jump, warn } = HUD_THEME;
      for (const fg of [text, muted, accent, jump, warn]) {
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('borders reach 1.5:1 and graphic marks reach 3:1', () => {
    expect(contrast(HUD_THEME.line, HUD_THEME.panel)).toBeGreaterThanOrEqual(1.5);
    expect(contrast(HUD_THEME.accent, HUD_THEME.panel)).toBeGreaterThanOrEqual(3);
    expect(contrast(HUD_THEME.jump, HUD_THEME.panel)).toBeGreaterThanOrEqual(3);
  });
});
