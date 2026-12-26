import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { bakeFolder } from "../src/bake/folders";

// A script never clears a folder it did not make (the owner's rule, 2026-12-26): the bake clears a map's folder only
// when it holds nothing but files a bake of that map writes.
const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-folders-"));

test("a missing or empty folder is the bake's to start", () => {
  const dir = scratch();
  assert.deepEqual(bakeFolder(path.join(dir, "none"), "hongkong"), { own: true, foreign: [] });
  assert.deepEqual(bakeFolder(dir, "hongkong"), { own: true, foreign: [] });
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a folder of the map's own files is the bake's", () => {
  const dir = scratch();
  for (const f of ["hongkong_buildings_0.mesh", "hongkong_3dmap_view.ent", "HongKong_icons.xbm"]) fs.writeFileSync(path.join(dir, f), "");
  assert.deepEqual(bakeFolder(dir, "hongkong"), { own: true, foreign: [] });
  fs.rmSync(dir, { recursive: true, force: true });
});

test("anything else in it, or a folder inside, and the bake refuses", () => {
  const dir = scratch();
  fs.writeFileSync(path.join(dir, "hongkong_roads_0.mesh"), "");
  fs.writeFileSync(path.join(dir, "notes.txt"), "");
  fs.mkdirSync(path.join(dir, "hongkong_old"));
  const check = bakeFolder(dir, "hongkong");
  assert.equal(check.own, false);
  assert.deepEqual(check.foreign.sort(), ["hongkong_old\\", "notes.txt"]);
  // Another map's files are not this map's.
  assert.equal(bakeFolder(dir, "kowloon").own, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a map id that would name a wider folder is refused", () => {
  const dir = scratch();
  assert.equal(bakeFolder(dir, "").own, false);
  assert.equal(bakeFolder(dir, "a/b").own, false);
  fs.rmSync(dir, { recursive: true, force: true });
});
