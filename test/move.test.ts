import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { isInside, moveMapFile } from "../src/moveMap";
import { parseMap } from "../src/model";
import { projectContents } from "../src/projectFiles";

const scratch = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-move-"));

const model = (id: string, file: string) => ({ id, file, kind: "auto", position: [0, 0, 0], rotation: 0, scale: 1 });

test("a map moved into its project keeps its models and takes its icons with it", () => {
  const old = scratch();
  const project = path.join(scratch(), "MyMod");
  fs.mkdirSync(path.join(project, "source", "archive"), { recursive: true });
  fs.mkdirSync(path.join(old, "models"));
  fs.mkdirSync(path.join(old, "icons"));
  fs.writeFileSync(path.join(old, "models", "city.glb"), "glb");
  fs.writeFileSync(path.join(old, "icons", "central.png"), "png");
  const far = path.join(scratch(), "roads.glb");
  fs.writeFileSync(far, "glb");
  const from = path.join(old, "town.edgemap.json");
  const map = {
    format: 1,
    id: "town",
    name: "Town",
    bounds: { min: [-100, -100], max: [100, 100] },
    origin: [0, 0, 0],
    travel: false,
    spawnedGround: false,
    models: [model("city", "models/city.glb"), model("roads", far)],
    markers: [],
    districts: [{ id: "central", name: "Central", color: "#ff3355", outline: [[0, 0], [10, 0], [10, 10]], icon: "icons/central.png", gangs: ["lost"] }],
    gangs: [{ id: "lost", name: "Lost", icon: "icons/gone.png" }],
  };
  fs.writeFileSync(from, JSON.stringify(map, null, 2) + "\n");

  assert.equal(isInside(project, from), false);
  const to = moveMapFile(from, project);
  assert.equal(to, path.join(project, "town.edgemap.json"));
  assert.equal(fs.existsSync(from), false);
  assert.equal(isInside(project, to), true);

  const read = parseMap(fs.readFileSync(to, "utf8"));
  assert.equal(read.error, undefined);
  const moved = read.map!;
  // A model that lay beside the old file is named by its full path now; one named in full stays.
  assert.equal(moved.models[0].file, path.join(old, "models", "city.glb"));
  assert.equal(moved.models[1].file, far);
  // The icon's picture came with the map; a picture that is gone keeps its path as written.
  assert.equal(moved.districts[0].icon, "icons/central.png");
  assert.equal(fs.readFileSync(path.join(project, "icons", "central.png"), "utf8"), "png");
  assert.equal(moved.gangs[0].icon, "icons/gone.png");

  // The project lists the map by its file now.
  const row = projectContents(project).maps.find((m) => m.id === "town");
  assert.equal(row?.mapFile, to);
});

test("a map is not moved over a file of its name", () => {
  const old = scratch();
  const project = scratch();
  const from = path.join(old, "town.edgemap.json");
  fs.writeFileSync(from, "{}\n");
  fs.writeFileSync(path.join(project, "town.edgemap.json"), "kept");
  assert.throws(() => moveMapFile(from, project), /already/);
  assert.equal(fs.readFileSync(from, "utf8"), "{}\n");
  assert.equal(fs.readFileSync(path.join(project, "town.edgemap.json"), "utf8"), "kept");
});
