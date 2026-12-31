// What the terrain editor's page draws (T1): the heights at every `step`-th sample, so a big grid stays light in the
// page, and the part of that drawing a change touched. Pure, as terrain.ts: the editor and the tests share it. The
// last column and row are always drawn, so the drawing covers the whole terrain.
import type { Heights, Patch } from "./types";

/** The most samples the page draws across or down. */
export const DRAWN_MAX = 1024;

/** Every how many samples the page draws one: 1 up to DRAWN_MAX across and down. */
export function drawnStep(cols: number, rows: number, max = DRAWN_MAX): number {
  return Math.max(1, Math.ceil((Math.max(cols, rows) - 1) / (max - 1)));
}

/** How many samples are drawn along a side of `n` samples. */
export const drawnCount = (n: number, step: number): number => Math.ceil((n - 1) / step) + 1;

/** The grid place a drawn sample stands for: every `step`-th, the last one the side's end. */
export const drawnAt = (i: number, n: number, step: number): number => Math.min(i * step, n - 1);

/** The drawn heights, row by row from the north edge. */
export function drawnGrid(h: Heights, step: number): Heights {
  const cols = drawnCount(h.cols, step), rows = drawnCount(h.rows, step);
  const data = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const src = drawnAt(r, h.rows, step) * h.cols;
    for (let c = 0; c < cols; c++) data[r * cols + c] = h.data[src + drawnAt(c, h.cols, step)];
  }
  return { cols, rows, data };
}

/** A part of the drawing: `cols` x `rows` drawn samples from drawn place (`col`, `row`). */
export interface DrawnRegion {
  col: number;
  row: number;
  cols: number;
  rows: number;
  data: Float32Array;
}

/** The drawn samples a patch of the grid touched, read from the grid as it is now. */
export function drawnRegion(h: Heights, step: number, p: Pick<Patch, "col" | "row" | "cols" | "rows">): DrawnRegion | undefined {
  const dc = drawnCount(h.cols, step), dr = drawnCount(h.rows, step);
  // A drawn sample at grid place g is touched when g lies in the patch.
  const first = (start: number) => Math.ceil(start / step);
  const last = (end: number, count: number, n: number) => (end >= n - 1 ? count - 1 : Math.floor(end / step));
  const c0 = first(p.col), c1 = Math.min(dc - 1, last(p.col + p.cols - 1, dc, h.cols));
  const r0 = first(p.row), r1 = Math.min(dr - 1, last(p.row + p.rows - 1, dr, h.rows));
  if (c0 > c1 || r0 > r1) return undefined;
  const cols = c1 - c0 + 1, rows = r1 - r0 + 1;
  const data = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const src = drawnAt(r0 + r, h.rows, step) * h.cols;
    for (let c = 0; c < cols; c++) data[r * cols + c] = h.data[src + drawnAt(c0 + c, h.cols, step)];
  }
  return { col: c0, row: r0, cols, rows, data };
}

/** A range that holds every height and the one given: what a save writes, so no height is clamped in the picture. */
export function rangeHolding(h: Heights, range: { min: number; max: number }): { min: number; max: number } {
  let lo = range.min, hi = range.max;
  for (const v of h.data) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (lo === range.min && hi === range.max) return range;
  return { min: lo < range.min ? Math.floor(lo - 5) : range.min, max: hi > range.max ? Math.ceil(hi + 5) : range.max };
}
