import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { ToolError, bakeMap, describeMap, editMap, findMaps, iconSheet, markerKinds, newMapFile, setIcon, type ToolHost } from "../src/mapTools";
import { parseMap } from "../src/model";

function scratch(): { host: ToolHost; dir: string; done: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-tools-"));
  const host: ToolHost = {
    folder: dir,
    frameworkScript: "// framework",
    openBridge: async () => {
      throw new ToolError("no REDbridge in a unit test");
    },
  };
  return { host, dir, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const FILE = "city.edgemap.json";
const BADGE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#101418" stroke="#5ef6ff" stroke-width="6"/><text x="50" y="60" font-family="Arial" font-size="24" fill="#fff" text-anchor="middle">TST</text></svg>`;
const PNG = (width: number, height: number) => width > 0 && height > 0;

test("a map is made, found and described; a second map_new leaves the first alone", () => {
  const { host, dir, done } = scratch();
  try {
    assert.equal((findMaps(host, {}).data as { maps: unknown[] }).maps.length, 0);
    const made = newMapFile(host, { file: FILE, name: "Test City", origin: [-12000, 0, 30] }).data as { id: string };
    assert.equal(made.id, "test_city");
    assert.throws(() => newMapFile(host, { file: FILE, name: "Again" }), ToolError);
    assert.throws(() => newMapFile(host, { file: "city.json", name: "No" }), /\.edgemap\.json/);
    const found = findMaps(host, {}).data as { maps: { file: string; id: string }[] };
    assert.deepEqual(found.maps.map((m) => m.id), ["test_city"]);
    const d = describeMap(host, { file: FILE }).data as { origin: number[]; project: string | null; travel: boolean };
    assert.deepEqual(d.origin, [-12000, 0, 30]);
    assert.equal(d.project, null);
    assert.equal(fs.existsSync(path.join(dir, FILE)), true);
  } finally {
    done();
  }
});

test("map_edit applies its changes in order, hands out ids, and is all or nothing", () => {
  const { host, dir, done } = scratch();
  try {
    newMapFile(host, { file: FILE, name: "Test City" });
    const r = editMap(host, {
      file: FILE,
      changes: [
        { do: "set", travel: true, spawnedGround: true, name: "Renamed" },
        { do: "addGang", name: "Harbour Boys" },
        { do: "addDistrict", name: "Docks", outline: [[0, 0], [100, 0], [100, 100]], gangs: ["harbour_boys"], color: "#FF9E64" },
        { do: "addGang", name: "Tong", districts: ["docks"] },
        { do: "addMarker", type: "FastTravelVariant", position: [10, 20, 3], name: "Pier", description: "Travel." },
      ],
    }).data as { made: string[] };
    assert.deepEqual(r.made, ["gang harbour_boys", "district docks", "gang tong", "marker m1"]);
    const read = () => parseMap(fs.readFileSync(path.join(dir, FILE), "utf8")).map!;
    let map = read();
    assert.equal(map.name, "Renamed");
    assert.equal(map.spawnedGround, true);
    assert.deepEqual(map.districts[0].gangs, ["harbour_boys", "tong"]);
    assert.equal(map.districts[0].color, "#ff9e64");
    assert.equal(map.markers[0].description, "Travel.");

    const before = fs.readFileSync(path.join(dir, FILE), "utf8");
    assert.throws(() => editMap(host, { file: FILE, changes: [{ do: "addGang", name: "Lost" }, { do: "addMarker", type: "Nope", position: [0, 0, 0] }] }), /not a kind of marker/);
    assert.throws(() => editMap(host, { file: FILE, changes: [{ do: "change", kind: "district", id: "docks", color: "red" }] }), /colour/);
    assert.throws(() => editMap(host, { file: FILE, changes: [{ do: "change", kind: "district", id: "docks", gangs: ["nobody"] }] }), /no gang/);
    assert.throws(() => editMap(host, { file: FILE, changes: [{ do: "remove", kind: "marker", id: "m9" }] }), /no marker/);
    assert.throws(() => editMap(host, { file: FILE, changes: [{ do: "addModel", file: "missing.glb" }] }), /not found/);
    assert.equal(fs.readFileSync(path.join(dir, FILE), "utf8"), before);

    editMap(host, { file: FILE, changes: [{ do: "gangInDistrict", district: "docks", gang: "tong", in: false }, { do: "remove", kind: "gang", id: "harbour_boys" }, { do: "change", kind: "marker", id: "m1", position: [1, 2, 3] }] });
    map = read();
    assert.deepEqual(map.districts[0].gangs, []);
    assert.deepEqual(map.gangs.map((g) => g.id), ["tong"]);
    assert.deepEqual(map.markers[0].position, [1, 2, 3]);
  } finally {
    done();
  }
});

test("a model is named from the map's folder when it lies under it", () => {
  const { host, dir, done } = scratch();
  try {
    newMapFile(host, { file: "maps/a.edgemap.json", name: "A" });
    fs.mkdirSync(path.join(dir, "maps", "models"), { recursive: true });
    fs.writeFileSync(path.join(dir, "maps", "models", "roads.glb"), "x");
    fs.writeFileSync(path.join(dir, "far.glb"), "x");
    editMap(host, { file: "maps/a.edgemap.json", changes: [{ do: "addModel", file: "models/roads.glb", modelKind: "roads" }, { do: "addModel", file: "../far.glb" }] });
    const map = parseMap(fs.readFileSync(path.join(dir, "maps", "a.edgemap.json"), "utf8")).map!;
    assert.equal(map.models[0].file, "models/roads.glb");
    assert.equal(map.models[0].kind, "roads");
    assert.equal(path.isAbsolute(map.models[1].file), true);
  } finally {
    done();
  }
});

test("map_icon saves an SVG beside the map, copies a picture from outside, and answers with a picture", async () => {
  const { host, dir, done } = scratch();
  try {
    newMapFile(host, { file: "maps/a.edgemap.json", name: "A" });
    editMap(host, { file: "maps/a.edgemap.json", changes: [{ do: "addDistrict", name: "Docks", outline: [[0, 0], [1, 0], [1, 1]] }, { do: "addGang", name: "Tong", districts: ["docks"] }] });
    const a = await setIcon(host, { file: "maps/a.edgemap.json", kind: "district", id: "docks", svg: BADGE });
    assert.equal((a.data as { icon: string }).icon, "icons/docks.svg");
    assert.ok(a.image && a.image.subarray(1, 4).toString() === "PNG" && PNG(a.image.readUInt32BE(16), a.image.readUInt32BE(20)));
    assert.equal(a.image!.readUInt32BE(16), 256);

    fs.writeFileSync(path.join(dir, "badge.svg"), BADGE);
    const b = await setIcon(host, { file: "maps/a.edgemap.json", kind: "gang", id: "tong", from: "../badge.svg" });
    assert.equal((b.data as { icon: string }).icon, "icons/gang_tong.svg");
    assert.equal(fs.existsSync(path.join(dir, "maps", "icons", "gang_tong.svg")), true);

    await assert.rejects(setIcon(host, { file: "maps/a.edgemap.json", kind: "gang", id: "tong", svg: "<svg><script>1</script></svg>" }), /script/);
    await assert.rejects(setIcon(host, { file: "maps/a.edgemap.json", kind: "gang", id: "tong", svg: "not svg" }), /whole SVG/);
    await assert.rejects(setIcon(host, { file: "maps/a.edgemap.json", kind: "marker", id: "m1", clear: true }), /district or gang/);
    await assert.rejects(setIcon(host, { file: "maps/a.edgemap.json", kind: "gang", id: "tong", svg: BADGE, clear: true }), /exactly one/);

    const sheet = await iconSheet(host, { file: "maps/a.edgemap.json" });
    assert.equal((sheet.data as { parts: unknown[] }).parts.length, 2);
    assert.equal(sheet.image!.readUInt32BE(16), 1024);
    assert.equal(sheet.image!.readUInt32BE(20), 128);

    await setIcon(host, { file: "maps/a.edgemap.json", kind: "gang", id: "tong", clear: true });
    assert.equal(parseMap(fs.readFileSync(path.join(dir, "maps", "a.edgemap.json"), "utf8")).map!.gangs[0].icon, "");
  } finally {
    done();
  }
});

test("a bake needs a project and every model, and says which is missing", async () => {
  const { host, dir, done } = scratch();
  try {
    newMapFile(host, { file: FILE, name: "A" });
    await assert.rejects(bakeMap(host, { file: FILE }), /not inside a mod project/);
    fs.writeFileSync(path.join(dir, "m.glb"), "x");
    editMap(host, { file: FILE, changes: [{ do: "addModel", file: "m.glb" }] });
    fs.rmSync(path.join(dir, "m.glb"));
    await assert.rejects(bakeMap(host, { file: FILE, project: "proj" }), /models were not found/);
    assert.equal(fs.existsSync(path.join(dir, "proj", "source", "archive")), true);
  } finally {
    done();
  }
});

test("marker kinds come in the game's filter groups", () => {
  const groups = (markerKinds().data as { groups: { group: string; kinds: { type: string }[] }[] }).groups;
  assert.ok(groups.length >= 5);
  assert.ok(groups.some((g) => g.kinds.some((k) => k.type === "FastTravelVariant")));
});
