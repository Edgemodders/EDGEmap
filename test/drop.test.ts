import { test } from "node:test";
import * as assert from "node:assert/strict";
import { DROP_HEIGHT, dropPosition } from "../src/markerDrop";

// The pointer's ray, as a stand-in: it meets the level z at x = 100 + z, y = 200 (a tilted view
// meets a higher level at another place).
const atLevel = (z: number) => ({ x: 100 + z, y: 200 });
const roof = { x: 90, y: 195, z: 46 };

test("the editor's rule: a model's height on a model, the marker's own off it", () => {
  assert.equal(DROP_HEIGHT, "surfaceElseKeep");
  assert.deepEqual(dropPosition(DROP_HEIGHT, 12, roof, atLevel), [90, 195, 46]);
  assert.deepEqual(dropPosition(DROP_HEIGHT, 12, undefined, atLevel), [112, 200, 12]);
});

test("off any model a marker at 0 stays at 0", () => {
  assert.deepEqual(dropPosition("surfaceElseKeep", 0, undefined, atLevel), [100, 200, 0]);
});

test("the surface rule drops to 0 off a model", () => {
  assert.deepEqual(dropPosition("surface", 12, roof, atLevel), [90, 195, 46]);
  assert.deepEqual(dropPosition("surface", 12, undefined, atLevel), [100, 200, 0]);
});

test("the keep rule never changes the height", () => {
  assert.deepEqual(dropPosition("keep", 12, roof, atLevel), [112, 200, 12]);
  assert.deepEqual(dropPosition("keep", 12, undefined, atLevel), [112, 200, 12]);
});

test("a pointer that meets nothing moves nothing", () => {
  for (const rule of ["surface", "keep", "surfaceElseKeep"] as const) {
    assert.equal(dropPosition(rule, 12, undefined, () => undefined), undefined);
  }
});
