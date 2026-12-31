// A terrain's shapes (T1), apart from terrain.ts so the editor's page (DOM types, no Node) can use them too.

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

/** The part of the grid a change touched: what an undo puts back. */
export interface Patch {
  col: number;
  row: number;
  cols: number;
  rows: number;
  before: Float32Array;
  after: Float32Array;
}
