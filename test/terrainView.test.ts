import { test } from "node:test";
import * as assert from "node:assert/strict";
import { applyBrush, type Heights } from "../src/terrain/terrain";
import { drawnAt, drawnCount, drawnGrid, drawnRegion, drawnStep, rangeHolding } from "../src/terrain/view";

const grid = (cols: number, rows: number, f: (c: number, r: number) => number): Heights => {
  const data = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) data[r * cols + c] = f(c, r);
  return { cols, rows, data };
};

test("a small terrain is drawn whole; a big one every few samples, its last column and row always drawn", () => {
  assert.equal(drawnStep(500, 500), 1);
  assert.equal(drawnStep(1024, 10), 1);
  assert.equal(drawnStep(1025, 10), 2, "1025 samples are one more than may be drawn");
  assert.equal(drawnStep(3000, 3000, 1024), 3);
  assert.equal(drawnCount(10, 3), 4);
  assert.deepEqual([0, 1, 2, 3].map((i) => drawnAt(i, 10, 3)), [0, 3, 6, 9]);
  assert.deepEqual([0, 1, 2, 3].map((i) => drawnAt(i, 9, 3)), [0, 3, 6, 8], "the last drawn sample is the side's end");
  const h = grid(9, 5, (c, r) => c + 100 * r);
  const d = drawnGrid(h, 3);
  assert.deepEqual([d.cols, d.rows], [4, 3]);
  assert.deepEqual([...d.data], [0, 3, 6, 8, 300, 303, 306, 308, 400, 403, 406, 408]);
});

test("a change is drawn again only where it touched, read from the grid as it is now", () => {
  const h = grid(9, 9, () => 0);
  const patch = applyBrush(h, { kind: "raise", col: 4, row: 4, radius: 2, strength: 10 })!;
  const whole = drawnRegion(h, 1, patch)!;
  assert.deepEqual([whole.col, whole.row, whole.cols, whole.rows], [patch.col, patch.row, patch.cols, patch.rows]);
  assert.deepEqual([...whole.data], [...patch.after]);
  const every2 = drawnRegion(h, 2, patch)!; // grid places 2..6 hold drawn samples 1..3
  assert.deepEqual([every2.col, every2.row, every2.cols, every2.rows], [1, 1, 3, 3]);
  assert.equal(every2.data[4], h.data[4 * 9 + 4], "the middle drawn sample is grid place (4, 4)");
  // A patch at the far edge reaches the last drawn sample, which stands for the side's end.
  const edge = drawnRegion(h, 3, { col: 7, row: 0, cols: 2, rows: 1 })!;
  assert.deepEqual([edge.col, edge.cols], [3, 1]);
  assert.equal(drawnRegion(h, 3, { col: 4, row: 4, cols: 1, rows: 1 }), undefined, "between drawn samples: nothing to draw");
});

test("a save's range holds every height, widened only on the side a height went past", () => {
  const range = { min: -50, max: 450 };
  assert.equal(rangeHolding(grid(2, 2, () => 10), range), range);
  assert.deepEqual(rangeHolding(grid(2, 2, (c) => (c ? 600.2 : 0)), range), { min: -50, max: 606 });
  assert.deepEqual(rangeHolding(grid(2, 2, (c) => (c ? -80.5 : 0)), range), { min: -86, max: 450 });
});
