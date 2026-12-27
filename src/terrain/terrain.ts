// A terrain (T1, docs/design.md "Terrain"): a grid of heights over a chosen area at a chosen spacing, kept as
// `<name>.edgeterrain.json` and a 16-bit greyscale `<name>.heights.png` beside it. Pure: no VS Code imports, so the
// tests reach every part. Heights are metres; row 0 is the north edge, column 0 the west edge; x grows east and y
// north, as on EDGEmap's map, with `origin` the world place of the south-west corner.
import { decodeGrey, encodeGrey } from "./png";

export const TERRAIN_FILE = /\.edgeterrain\.json$/i;

/** A new terrain's grid spacing in metres (the owner, 2026-12-26: 4 m to start, finer later where needed). */
export const DEFAULT_SPACING = 4;

/** The most samples one terrain may hold: a 4 m grid over the whole game map is about 9 million. */
export const MAX_SAMPLES = 16_000_000;

export interface TerrainFile {
  format: 1;
  name: string;
  /** The world place of the grid's south-west corner, in metres. */
  origin: { x: number; y: number };
  /** Metres between two samples. */
  spacing: number;
  /** Samples across (west to east) and down (north to south). */
  size: { cols: number; rows: number };
  /** The heights in metres that 0 and 65535 in the PNG stand for. */
  range: { min: number; max: number };
  /** The water's height in metres, or null for none. */
  water: number | null;
  /** The heights picture, relative to this file. */
  heights: string;
}

/** A terrain's heights in memory: cols x rows metres, row by row from the north edge. */
export interface Heights {
  cols: number;
  rows: number;
  data: Float32Array;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Reads a terrain file, or says what is wrong with it. */
export function parseTerrain(text: string): { terrain?: TerrainFile; error?: string } {
  let j: any;
  try {
    j = JSON.parse(text);
  } catch (e) {
    return { error: `not JSON: ${(e as Error).message}` };
  }
  if (!j || typeof j !== "object") return { error: "not a terrain file" };
  if (j.format !== 1) return { error: `format ${String(j.format)} is not read (1 is)` };
  if (typeof j.name !== "string" || !j.name.trim()) return { error: "it has no name" };
  if (!isNum(j.origin?.x) || !isNum(j.origin?.y)) return { error: "its origin needs x and y" };
  if (!isNum(j.spacing) || j.spacing <= 0) return { error: "its spacing must be more than 0" };
  const cols = j.size?.cols, rows = j.size?.rows;
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 2 || rows < 2) return { error: "its size needs whole cols and rows of 2 or more" };
  if (cols * rows > MAX_SAMPLES) return { error: `it holds ${cols * rows} samples, more than ${MAX_SAMPLES}: use a wider spacing or a smaller area` };
  if (!isNum(j.range?.min) || !isNum(j.range?.max) || j.range.max <= j.range.min) return { error: "its range needs a min below its max" };
  if (j.water !== null && !isNum(j.water)) return { error: "its water must be a height or null" };
  if (typeof j.heights !== "string" || !j.heights.trim()) return { error: "it names no heights picture" };
  return {
    terrain: { format: 1, name: j.name.trim(), origin: { x: j.origin.x, y: j.origin.y }, spacing: j.spacing, size: { cols, rows }, range: { min: j.range.min, max: j.range.max }, water: j.water, heights: j.heights },
  };
}

export function serializeTerrain(t: TerrainFile): string {
  return JSON.stringify(t, null, 2) + "\n";
}

/** The heights picture's name for a terrain file's name: `hills.edgeterrain.json` holds `hills.heights.png`. */
export function heightsName(terrainFile: string): string {
  return terrainFile.replace(/^.*[\\/]/, "").replace(TERRAIN_FILE, "") + ".heights.png";
}

/** A flat terrain over `width` x `depth` metres from `origin`, at `spacing` metres. */
export function newTerrain(name: string, origin: { x: number; y: number }, width: number, depth: number, spacing = DEFAULT_SPACING, fileName = name): { terrain: TerrainFile; heights: Heights } {
  if (!(spacing > 0)) throw new Error("the spacing must be more than 0");
  const cols = Math.max(2, Math.round(width / spacing) + 1);
  const rows = Math.max(2, Math.round(depth / spacing) + 1);
  if (cols * rows > MAX_SAMPLES) throw new Error(`${cols} x ${rows} samples is more than ${MAX_SAMPLES}: use a wider spacing or a smaller area`);
  return {
    terrain: { format: 1, name, origin, spacing, size: { cols, rows }, range: { min: -50, max: 450 }, water: 0, heights: heightsName(`${fileName}.edgeterrain.json`) },
    heights: { cols, rows, data: new Float32Array(cols * rows) },
  };
}

/** The area a terrain covers, in world metres. */
export function extent(t: TerrainFile): { minX: number; minY: number; maxX: number; maxY: number } {
  return { minX: t.origin.x, minY: t.origin.y, maxX: t.origin.x + (t.size.cols - 1) * t.spacing, maxY: t.origin.y + (t.size.rows - 1) * t.spacing };
}

/** The heights as their picture: each height mapped into the range, clamped at its ends. */
export function heightsToPng(h: Heights, range: { min: number; max: number }): Buffer {
  const span = range.max - range.min;
  const data = new Uint16Array(h.data.length);
  for (let i = 0; i < h.data.length; i++) data[i] = Math.max(0, Math.min(65535, Math.round(((h.data[i] - range.min) / span) * 65535)));
  return encodeGrey({ width: h.cols, height: h.rows, depth: 16, data });
}

/** The heights from their picture; an 8-bit picture spreads 0 to 255 over the whole range. */
export function heightsFromPng(file: Buffer, range: { min: number; max: number }): Heights {
  const img = decodeGrey(file);
  const top = img.depth === 16 ? 65535 : 255;
  const span = range.max - range.min;
  const data = new Float32Array(img.data.length);
  for (let i = 0; i < data.length; i++) data[i] = range.min + (img.data[i] / top) * span;
  return { cols: img.width, rows: img.height, data };
}

/** A range that holds every height, with a little room above and below, and never narrower than 10 m. */
export function rangeFor(h: Heights): { min: number; max: number } {
  let lo = Infinity, hi = -Infinity;
  for (const v of h.data) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!Number.isFinite(lo)) return { min: -50, max: 450 };
  const room = Math.max(5, (hi - lo) * 0.1);
  return { min: Math.floor(lo - room), max: Math.ceil(Math.max(hi + room, lo - room + 10)) };
}

/** The height at a fractional grid place, by bilinear blending; outside the grid, the nearest edge. */
export function sampleAt(h: Heights, col: number, row: number): number {
  const c = Math.max(0, Math.min(h.cols - 1, col));
  const r = Math.max(0, Math.min(h.rows - 1, row));
  const c0 = Math.floor(c), r0 = Math.floor(r);
  const c1 = Math.min(h.cols - 1, c0 + 1), r1 = Math.min(h.rows - 1, r0 + 1);
  const fc = c - c0, fr = r - r0;
  const at = (cc: number, rr: number) => h.data[rr * h.cols + cc];
  return (at(c0, r0) * (1 - fc) + at(c1, r0) * fc) * (1 - fr) + (at(c0, r1) * (1 - fc) + at(c1, r1) * fc) * fr;
}

/** The heights resampled to another grid size, as an import onto a terrain's own grid does. */
export function resample(h: Heights, cols: number, rows: number): Heights {
  const data = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const sr = rows > 1 ? (r * (h.rows - 1)) / (rows - 1) : 0;
    for (let c = 0; c < cols; c++) data[r * cols + c] = sampleAt(h, cols > 1 ? (c * (h.cols - 1)) / (cols - 1) : 0, sr);
  }
  return { cols, rows, data };
}

/**
 * An SRTM tile (`.hgt`): big-endian 16-bit heights in metres, 1201 x 1201 (3 arc-seconds) or 3601 x 3601 (1
 * arc-second), row 0 at the north edge, as Hong Kong's terrain came from. A void (-32768) takes its nearest filled
 * neighbour along its row, else 0.
 */
export function heightsFromHgt(file: Buffer): Heights {
  const side = Math.round(Math.sqrt(file.length / 2));
  if (side * side * 2 !== file.length || side < 2) throw new Error(`an SRTM tile is a square of 16-bit heights; this file's ${file.length} bytes are not`);
  const data = new Float32Array(side * side);
  for (let r = 0; r < side; r++) {
    let last = NaN;
    for (let c = 0; c < side; c++) {
      const v = file.readInt16BE((r * side + c) * 2);
      if (v === -32768) data[r * side + c] = NaN;
      else data[r * side + c] = last = v;
    }
    // Voids: filled from the nearest height to their west, else to their east, else 0.
    for (let c = 0; c < side; c++) if (Number.isNaN(data[r * side + c])) data[r * side + c] = Number.isNaN(last) ? 0 : nearestInRow(data, r * side, side, c);
  }
  return { cols: side, rows: side, data };
}

function nearestInRow(data: Float32Array, start: number, len: number, c: number): number {
  for (let d = 1; d < len; d++) {
    if (c - d >= 0 && !Number.isNaN(data[start + c - d])) return data[start + c - d];
    if (c + d < len && !Number.isNaN(data[start + c + d])) return data[start + c + d];
  }
  return 0;
}

export type BrushKind = "raise" | "lower" | "smooth" | "flatten";

export interface Brush {
  kind: BrushKind;
  /** The brush's middle, in grid places (fractional). */
  col: number;
  row: number;
  /** Its radius in grid places. */
  radius: number;
  /** Raise and lower: metres at the middle for one dab. Smooth and flatten: how far toward their goal, 0 to 1. */
  strength: number;
  /** Flatten: the height to flatten toward (the height under the middle when the stroke began). */
  target?: number;
}

/** The part of the grid a change touched: what an undo puts back. */
export interface Patch {
  col: number;
  row: number;
  cols: number;
  rows: number;
  before: Float32Array;
  after: Float32Array;
}

/** A soft edge: 1 at the middle, 0 at the radius. */
const falloff = (d: number, radius: number) => {
  if (d >= radius) return 0;
  const t = 1 - d / radius;
  return t * t * (3 - 2 * t);
};

/** One dab of a brush; changes `h` in place and gives back what it changed. */
export function applyBrush(h: Heights, b: Brush): Patch | undefined {
  const c0 = Math.max(0, Math.floor(b.col - b.radius)), c1 = Math.min(h.cols - 1, Math.ceil(b.col + b.radius));
  const r0 = Math.max(0, Math.floor(b.row - b.radius)), r1 = Math.min(h.rows - 1, Math.ceil(b.row + b.radius));
  if (c0 > c1 || r0 > r1 || !(b.radius > 0)) return undefined;
  const w = c1 - c0 + 1, d = r1 - r0 + 1;
  const before = new Float32Array(w * d);
  for (let r = 0; r < d; r++) before.set(h.data.subarray((r0 + r) * h.cols + c0, (r0 + r) * h.cols + c0 + w), r * w);
  const at = (c: number, r: number) => before[(r - r0) * w + (c - c0)];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const f = falloff(Math.hypot(c - b.col, r - b.row), b.radius);
      if (!f) continue;
      const i = r * h.cols + c;
      const v = at(c, r);
      if (b.kind === "raise") h.data[i] = v + b.strength * f;
      else if (b.kind === "lower") h.data[i] = v - b.strength * f;
      else if (b.kind === "flatten") h.data[i] = v + ((b.target ?? v) - v) * Math.min(1, b.strength) * f;
      else {
        // Smooth: toward the mean of the eight neighbours and itself, read from before this dab.
        let sum = 0, n = 0;
        for (let rr = Math.max(r0, r - 1); rr <= Math.min(r1, r + 1); rr++) for (let cc = Math.max(c0, c - 1); cc <= Math.min(c1, c + 1); cc++) (sum += at(cc, rr)), n++;
        h.data[i] = v + (sum / n - v) * Math.min(1, b.strength) * f;
      }
    }
  }
  const after = new Float32Array(w * d);
  for (let r = 0; r < d; r++) after.set(h.data.subarray((r0 + r) * h.cols + c0, (r0 + r) * h.cols + c0 + w), r * w);
  return { col: c0, row: r0, cols: w, rows: d, before, after };
}

/** Puts a patch's `before` (undo) or `after` (redo) back into the grid. */
export function applyPatch(h: Heights, p: Patch, which: "before" | "after"): void {
  const src = p[which];
  for (let r = 0; r < p.rows; r++) h.data.set(src.subarray(r * p.cols, (r + 1) * p.cols), (p.row + r) * h.cols + p.col);
}

/** Joins the patches of one stroke into one, so an undo takes back the whole stroke. */
export function mergePatches(h: Heights, patches: Patch[]): Patch | undefined {
  if (!patches.length) return undefined;
  const c0 = Math.min(...patches.map((p) => p.col)), r0 = Math.min(...patches.map((p) => p.row));
  const c1 = Math.max(...patches.map((p) => p.col + p.cols - 1)), r1 = Math.max(...patches.map((p) => p.row + p.rows - 1));
  const w = c1 - c0 + 1, d = r1 - r0 + 1;
  const after = new Float32Array(w * d);
  for (let r = 0; r < d; r++) after.set(h.data.subarray((r0 + r) * h.cols + c0, (r0 + r) * h.cols + c0 + w), r * w);
  // Before: the grid as it is now, with each patch's before laid back on, the earliest last so it wins.
  const before = after.slice();
  for (const p of [...patches].reverse()) {
    for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) before[(p.row - r0 + r) * w + (p.col - c0 + c)] = p.before[r * p.cols + c];
  }
  return { col: c0, row: r0, cols: w, rows: d, before, after };
}
