// The screen layout of the analysis overlay, on a 24 x 14 grid:
//   header strip on top, the big video on the left, a column of cards on the right,
//   and a full-width sound timeline underneath. Captions sit on the bottom of the video.

export interface Region {
  id: string;
  col: number;
  row: number;
  cols: number;
  rows: number;
  overlayOn?: string; // drawn on top of another region instead of taking its own space
}

export const HUD_GRID = { cols: 24, rows: 14 } as const;

export const HUD_REGIONS: Region[] = [
  { id: 'header', col: 0, row: 0, cols: 24, rows: 1 },
  { id: 'video', col: 0, row: 1, cols: 17, rows: 9 },
  { id: 'captions', col: 0, row: 9, cols: 17, rows: 1, overlayOn: 'video' },
  { id: 'card-session', col: 17, row: 1, cols: 7, rows: 2 },
  { id: 'card-hip', col: 17, row: 3, cols: 4, rows: 2 },
  { id: 'card-audio', col: 21, row: 3, cols: 3, rows: 2 },
  { id: 'card-body', col: 17, row: 5, cols: 7, rows: 3 },
  { id: 'card-streak', col: 17, row: 8, cols: 7, rows: 2 },
  { id: 'timeline', col: 0, row: 10, cols: 24, rows: 4 },
];

/** CSS `grid-area` value: row-start / column-start / row-span / column-span. */
export function cssGridArea(r: Region): string {
  return `${r.row + 1} / ${r.col + 1} / span ${r.rows} / span ${r.cols}`;
}
