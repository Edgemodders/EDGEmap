import { test } from "node:test";
import * as assert from "node:assert/strict";
import { decodeGrey, encodeGrey } from "../src/terrain/png";
import {
  applyBrush, applyPatch, extent, heightsFromHgt, heightsFromPng, heightsName, heightsToPng, mergePatches, newTerrain,
  parseTerrain, rangeFor, resample, sampleAt, serializeTerrain, type Heights,
} from "../src/terrain/terrain";

const grid = (cols: number, rows: number, f: (c: number, r: number) => number): Heights => {
  const data = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) data[r * cols + c] = f(c, r);
  return { cols, rows, data };
};

test("a 16-bit grey PNG comes back as it was written, and an 8-bit one too", () => {
  const data = new Uint16Array([0, 1, 65535, 300, 40000, 12, 7, 65534, 2]);
  const back = decodeGrey(encodeGrey({ width: 3, height: 3, depth: 16, data }));
  assert.deepEqual([back.width, back.height, back.depth], [3, 3, 16]);
  assert.deepEqual([...back.data], [...data]);
  const eight = decodeGrey(encodeGrey({ width: 2, height: 2, depth: 8, data: new Uint16Array([0, 128, 255, 9]) }));
  assert.deepEqual([eight.depth, ...eight.data], [8, 0, 128, 255, 9]);
});

test("a PNG that is not one, or uses a palette, is refused with why", () => {
  assert.throws(() => decodeGrey(Buffer.from("not a png")), /not a PNG/);
  const png = encodeGrey({ width: 1, height: 1, depth: 8, data: new Uint16Array([5]) });
  png[8 + 8 + 9] = 3; // IHDR's colour type: palette (its CRC is not checked)
  assert.throws(() => decodeGrey(png), /palette/);
});

test("a terrain file is read, checked and written back", () => {
  const { terrain, heights } = newTerrain("Kowloon hills", { x: -12000, y: 0 }, 400, 200, 4, "kowloon");
  assert.deepEqual([terrain.size.cols, terrain.size.rows, heights.data.length], [101, 51, 101 * 51]);
  assert.equal(terrain.heights, "kowloon.heights.png");
  assert.deepEqual(extent(terrain), { minX: -12000, minY: 0, maxX: -11600, maxY: 200 });
  const back = parseTerrain(serializeTerrain(terrain));
  assert.deepEqual(back.terrain, terrain);
  assert.match(parseTerrain("{}").error!, /format/);
  assert.match(parseTerrain(JSON.stringify({ ...terrain, spacing: 0 })).error!, /spacing/);
  assert.match(parseTerrain(JSON.stringify({ ...terrain, range: { min: 5, max: 5 } })).error!, /range/);
  assert.match(parseTerrain(JSON.stringify({ ...terrain, size: { cols: 5000, rows: 5000 } })).error!, /more than/);
  assert.equal(heightsName("E:\\maps\\hills.edgeterrain.json"), "hills.heights.png");
  assert.throws(() => newTerrain("all", { x: 0, y: 0 }, 20000, 20000, 1), /more than/);
});

test("heights go into their picture and come back within one step of the range", () => {
  const h = grid(4, 3, (c, r) => -20 + c * 31.7 + r * 5.25);
  const range = rangeFor(h);
  assert.ok(range.min <= -20 && range.max >= -20 + 3 * 31.7 + 2 * 5.25);
  const back = heightsFromPng(heightsToPng(h, range), range);
  const step = (range.max - range.min) / 65535;
  for (let i = 0; i < h.data.length; i++) assert.ok(Math.abs(back.data[i] - h.data[i]) <= step, `sample ${i}`);
  // An 8-bit heightmap made elsewhere spreads 0 to 255 over the whole range.
  const eight = heightsFromPng(encodeGrey({ width: 2, height: 1, depth: 8, data: new Uint16Array([0, 255]) }), { min: 0, max: 100 });
  assert.deepEqual([...eight.data], [0, 100]);
});

test("an SRTM tile is read north row first, its voids filled from a neighbour", () => {
  const side = 3;
  const buf = Buffer.alloc(side * side * 2);
  const values = [10, 20, 30, -32768, 50, 60, -32768, -32768, -32768];
  values.forEach((v, i) => buf.writeInt16BE(v, i * 2));
  const h = heightsFromHgt(buf);
  assert.deepEqual([h.cols, h.rows], [3, 3]);
  assert.deepEqual([...h.data], [10, 20, 30, 50, 50, 60, 0, 0, 0]);
  assert.throws(() => heightsFromHgt(Buffer.alloc(10)), /square/);
});

test("sampling blends between samples, and resampling keeps the corners", () => {
  const h = grid(2, 2, (c, r) => c * 10 + r * 100);
  assert.equal(sampleAt(h, 0.5, 0.5), 55);
  assert.equal(sampleAt(h, -3, 9), 100, "outside: the nearest edge");
  const big = resample(h, 5, 5);
  assert.deepEqual([big.data[0], big.data[4], big.data[20], big.data[24]], [0, 10, 100, 110]);
  assert.equal(big.data[12], 55);
});

test("raise and lower dab a soft hill or hollow; smooth evens a spike; flatten pulls toward its height", () => {
  const flat = grid(21, 21, () => 0);
  const p = applyBrush(flat, { kind: "raise", col: 10, row: 10, radius: 5, strength: 2 })!;
  assert.equal(flat.data[10 * 21 + 10], 2, "full strength at the middle");
  assert.ok(flat.data[10 * 21 + 13] > 0 && flat.data[10 * 21 + 13] < 2, "softer away from it");
  assert.equal(flat.data[10 * 21 + 16], 0, "nothing past the radius");
  applyPatch(flat, p, "before");
  assert.ok(flat.data.every((v) => v === 0), "undo puts it back");
  applyPatch(flat, p, "after");
  assert.equal(flat.data[10 * 21 + 10], 2, "and redo again");

  const spike = grid(9, 9, (c, r) => (c === 4 && r === 4 ? 9 : 0));
  applyBrush(spike, { kind: "smooth", col: 4, row: 4, radius: 3, strength: 1 });
  assert.ok(spike.data[4 * 9 + 4] < 9 && spike.data[4 * 9 + 4] > 0);

  const slope = grid(9, 9, (c) => c);
  applyBrush(slope, { kind: "flatten", col: 4, row: 4, radius: 3, strength: 1, target: 4 });
  // One step from the middle of a radius-3 brush the soft edge is smoothstep(2/3) = 20/27.
  const f = (2 / 3) ** 2 * (3 - 2 * (2 / 3));
  assert.ok(Math.abs(slope.data[4 * 9 + 5] - (5 + (4 - 5) * f)) < 1e-5, "toward 4, by the soft edge at one step");
  assert.equal(slope.data[4 * 9 + 4], 4, "the middle reaches it");
});

test("a stroke's dabs merge into one patch that undoes the whole stroke", () => {
  const h = grid(30, 10, () => 1);
  const dabs = [5, 9, 13].map((c) => applyBrush(h, { kind: "raise", col: c, row: 5, radius: 3, strength: 1 })!);
  const stroke = mergePatches(h, dabs)!;
  applyPatch(h, stroke, "before");
  assert.ok(h.data.every((v) => v === 1), "every dab taken back");
  applyPatch(h, stroke, "after");
  assert.ok(h.data[5 * 30 + 9] > 1);
});
