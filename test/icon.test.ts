import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { keepIcon, relativeIn } from "../src/iconFile";
import { projectContents } from "../src/projectFiles";

const scratch = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-icon-"));

test("an icon under the map's folder is stored relative, and nothing is copied", () => {
  const folder = scratch();
  fs.mkdirSync(path.join(folder, "art"));
  const pic = path.join(folder, "art", "central.png");
  fs.writeFileSync(pic, "one");
  assert.equal(keepIcon(folder, pic), "art/central.png");
  assert.equal(fs.existsSync(path.join(folder, "icons")), false);
  assert.equal(relativeIn(folder, path.join(folder, "..", "x.png")), undefined);
});

test("an icon from outside the map's folder is copied into icons and stored relative", () => {
  const folder = scratch();
  const outside = scratch();
  const pic = path.join(outside, "badge.png");
  fs.writeFileSync(pic, "one");
  assert.equal(keepIcon(folder, pic), "icons/badge.png");
  assert.equal(fs.readFileSync(path.join(folder, "icons", "badge.png"), "utf8"), "one");
  // The same picture again: the copy already there is used.
  assert.equal(keepIcon(folder, pic), "icons/badge.png");
  assert.deepEqual(fs.readdirSync(path.join(folder, "icons")), ["badge.png"]);
  // Another picture of the same name keeps the first and gets a number.
  const other = path.join(scratch(), "badge.png");
  fs.writeFileSync(other, "two");
  assert.equal(keepIcon(folder, other), "icons/badge_2.png");
  assert.equal(fs.readFileSync(path.join(folder, "icons", "badge.png"), "utf8"), "one");
  assert.equal(fs.readFileSync(path.join(folder, "icons", "badge_2.png"), "utf8"), "two");
});

test("two map files with the same id both show in the project, each naming the other", () => {
  const dir = scratch();
  const write = (rel: string, text: string) => {
    const file = path.join(dir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return file;
  };
  const a = write("a/city.edgemap.json", JSON.stringify({ id: "city", name: "City" }));
  const b = write("b/city.edgemap.json", JSON.stringify({ id: "city", name: "City, second" }));
  write("c/other.edgemap.json", JSON.stringify({ id: "other", name: "Other" }));
  write("source/archive/mod/edgemap/city/city_roads_0.mesh", "");
  const c = projectContents(dir);
  assert.deepEqual(c.maps.map((m) => [m.id, m.mapFile]), [["city", a], ["city", b], ["other", path.join(dir, "c", "other.edgemap.json")]]);
  assert.deepEqual(c.maps[0].clash, [b]);
  assert.deepEqual(c.maps[1].clash, [a]);
  assert.equal(c.maps[2].clash, undefined);
  // What was baked under the id shows on both rows: it is the files they would both write.
  assert.deepEqual(c.maps.map((m) => m.baked), [true, true, false]);
});
