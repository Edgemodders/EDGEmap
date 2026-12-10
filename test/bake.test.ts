import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { addDistrict, addGang, addMarker, newMap, parseMap, serialize, setGangInDistrict, patchItem, type MapModel } from "../src/model";
import { partKind } from "../src/kinds";
import { DISTRICT_SLOTS, partUv, planBake } from "../src/bake/plan";
import { mapScript, redFloat, redString, tweakYaml } from "../src/bake/script";
import { MAX_TRIANGLES, MapMeshes, meshFiles, splitTriangles, writeGlb, type Soup } from "../src/bake/glb";
import { addMenuEntry, makeAtlas, mapMenuEntries } from "../src/bake/gamefiles";

const root = path.resolve(__dirname, "..");
const model = (over: Partial<MapModel> = {}): MapModel => ({ id: "m", file: "m.glb", kind: "auto", position: [0, 0, 0], rotation: 0, scale: 1, ...over });

/** A flat grid of n x n squares on the game's ground, as a soup. */
function grid(n: number, size = 10): Soup {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
    positions.push(x * size, y * size, 0);
    normals.push(0, 0, 1);
  }
  const at = (x: number, y: number) => y * (n + 1) + x;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    indices.push(at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y), at(x + 1, y + 1), at(x, y + 1));
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices) };
}

test("a map file keeps its place in the world, and an older file without one reads as at 0, 0, 0", () => {
  const map = { ...newMap("Hong Kong"), origin: [-12000, 0, 30] as [number, number, number], travel: true };
  assert.deepEqual(parseMap(serialize(map)).map, map);
  const old = parseMap('{"format":1,"name":"Old"}').map!;
  assert.deepEqual(old.origin, [0, 0, 0]);
  assert.equal(old.travel, false);
  assert.match(parseMap('{"format":1,"travel":"yes"}').error ?? "", /travel must be true or false/);
  assert.equal(old.spawnedGround, false);
  assert.equal(parseMap('{"format":1,"travel":true,"spawnedGround":true}').map!.spawnedGround, true);
  assert.match(parseMap('{"format":1,"spawnedGround":1}').error ?? "", /spawnedGround must be true or false/);
  assert.equal(parseMap('{"format":1,"id":"Hong Kong!"}').map!.id, "hong_kong");
  assert.deepEqual(patchItem(map, { kind: "map", id: "" }, { origin: [1, 2, 3] }).origin, [1, 2, 3]);
});

test("a part's kind goes by the model, then the file's name, then the part's own", () => {
  assert.equal(partKind("water", "hk_roads.glb", "Roadways"), "water");
  assert.equal(partKind("auto", "hk_roads.glb", "anything"), "roads");
  assert.equal(partKind("auto", "city.glb", "Walkways_01 footpath"), "paths");
  assert.equal(partKind("auto", "city.glb", "Block 7"), "buildings");
});

test("the plan borrows one of the game's districts for each district, counter-clockwise, and leaves out what cannot be baked", () => {
  let map = newMap("Test City");
  // Clockwise on purpose.
  map = addDistrict(map, [[0, 0], [0, 100], [100, 100], [100, 0]], "Docks").map;
  map = addDistrict(map, [[200, 0], [300, 0], [300, 100]], "Heights").map;
  map = addDistrict(map, [], "No Outline").map;
  for (let i = 0; i < 6; i++) map = addDistrict(map, [[i * 400, 500], [i * 400 + 100, 500], [i * 400, 600]], `Extra ${i}`).map;
  map = addGang(map, "Tyger Claws").map;
  map = addGang(map, "Unused").map;
  map = setGangInDistrict(map, "docks", "tyger_claws", true);
  map = patchItem(map, { kind: "district", id: "docks" }, { icon: "icons/docks.png" });
  map = patchItem(map, { kind: "gang", id: "tyger_claws" }, { icon: "icons/claws.png" });
  map = patchItem(map, { kind: "gang", id: "unused" }, { icon: "icons/unused.png" });
  map = addMarker(map, "FastTravelVariant", [50, 50, 5], "Pier").map;
  map = addMarker(map, "NotAKind", [99999, 0, 0], "Far").map;

  const plan = planBake(map);
  assert.equal(plan.districts.length, DISTRICT_SLOTS.length);
  assert.deepEqual(plan.districts.map((d) => d.slot), DISTRICT_SLOTS);
  assert.deepEqual(plan.districts[0].outline, [[100, 0], [100, 100], [0, 100], [0, 0]]);
  assert.deepEqual(plan.districts[1].outline, [[200, 0], [300, 0], [300, 100]]);
  assert.deepEqual(plan.parts.map((p) => p.part), ["district_docks", "gang_tyger_claws"]);
  assert.equal(plan.gangIcons.unused, undefined);
  assert.deepEqual(plan.open, [50, 50, 5]);
  assert.equal(plan.menu, "edgemap_test_city");
  assert.equal(plan.entity, "mod\\edgemap\\test_city\\test_city_3dmap_view.ent");
  assert.deepEqual(plan.sheet, { width: 1024, height: 128 });
  assert.deepEqual(partUv(plan.parts[1], plan.sheet), { left: 0.125, right: 0.25, top: 0, bottom: 1 });
  const w = plan.warnings.join("\n");
  assert.match(w, /"No Outline" has no outline/);
  assert.match(w, /at most 6 districts/);
  assert.match(w, /"Far" has a kind the game may not know/);
  assert.match(w, /"Far" lies outside the map's bounds/);
  assert.match(w, /no models/);
});

test("script text and numbers cannot break the game's compiler", () => {
  assert.equal(redString('He said "hi"\\ and\nleft\t.'), '"He said \\"hi\\"\\\\ and\\nleft."');
  assert.equal(redFloat(853), "853.0");
  assert.equal(redFloat(-0.00001), "0.0");
  assert.equal(redFloat(1e21 / 1e18), "1000.0");
  assert.equal(redFloat(12.3456), "12.346");
  assert.equal(redFloat(Number.NaN), "0.0");
});

test("a map's script hands the framework its markers, districts and gangs", () => {
  let map = { ...newMap("Hong Kong"), id: "hongkong", origin: [-12000, 0, 30] as [number, number, number], travel: true, bounds: { min: [-3400, -3600] as [number, number], max: [3400, 3600] as [number, number] } };
  map = { ...map, ...addDistrict(map, [[0, 0], [100, 0], [100, 100]], "Central").map };
  map = { ...map, ...addGang(map, 'The "14K"').map };
  map = { ...map, ...setGangInDistrict(map, "central", "the_14k", true) };
  map = { ...map, ...addMarker(map, "FastTravelVariant", [853, -150, 10], "Star Ferry Pier").map };
  const plan = planBake(map);
  const text = mapScript(map, plan);
  assert.match(text, /^module EDGEmap\.Map_hongkong$/m);
  assert.match(text, /public abstract class EDGEmap_hongkong \{/);
  assert.match(text, /map\.root = n"EDGEmap_hongkong";/);
  assert.match(text, /map\.atlas = r"mod\\\\edgemap\\\\hongkong\\\\hongkong_icons\.inkatlas";/);
  assert.match(text, /map\.originX = -12000\.0;/);
  assert.match(text, /map\.travel = true;/);
  assert.doesNotMatch(text, /groundTag/);
  const spawned = { ...map, spawnedGround: true };
  assert.match(mapScript(spawned, planBake(spawned)), /map\.groundTag = n"edgemap_hongkong_ground";/);
  const noTravel = { ...spawned, travel: false };
  assert.doesNotMatch(mapScript(noTravel, planBake(noTravel)), /groundTag/);
  assert.match(text, /pin\.variant = "FastTravelVariant";/);
  assert.match(text, /district\.slot = gamedataDistrict\.CityCenter;/);
  assert.match(text, /gang\.name = "The \\"14K\\"";/);
  assert.match(text, /gang\.icon = n"None";/);
  assert.match(text, /@wrapMethod\(PlayerPuppet\)\nprotected cb func OnGameAttached\(\) -> Bool \{/);
  assert.match(text, /maps\.Add\(EDGEmap_hongkong\.Def\(\)\);/);
  // The camera's bounds are the map's, moved to its place in the world.
  const yaml = tweakYaml(map, plan);
  assert.match(yaml, /^WorldMap\.EDGEmap_hongkong:$/m);
  assert.match(yaml, /cursorBoundaryMin: \{ x: -15400, y: -3600 \}/);
  assert.match(yaml, /cursorBoundaryMax: \{ x: -8600, y: 3600 \}/);
});

test("the framework's script has what a map's script calls", () => {
  const text = fs.readFileSync(path.join(root, "framework", "scripts", "EDGEmap.reds"), "utf8");
  assert.match(text, /^module EDGEmap$/m);
  for (const name of ["class EDGEmapDef", "class EDGEmapPin", "class EDGEmapDistrict", "class EDGEmapGang", "class EDGEmapSystem extends ScriptableSystem", "public final func Add(map: ref<EDGEmapDef>)"]) {
    assert.ok(text.includes(name), name);
  }
  for (const field of ["originX", "minX", "maxY", "openZ", "travel", "root", "menu", "atlas", "variant", "title", "slot"]) {
    assert.match(text, new RegExp(`public let ${field}:`), field);
  }
});

test("triangles are split into parts of the map that fit a game submesh", () => {
  const soup = grid(120); // 28,800 triangles
  const groups = splitTriangles(soup);
  assert.equal(groups.reduce((s, g) => s + g.length, 0), 28800);
  assert.ok(groups.length >= 2);
  assert.ok(groups.every((g) => g.length <= MAX_TRIANGLES));
  // Each triangle is in one group only.
  assert.equal(new Set(groups.flatMap((g) => [...g])).size, 28800);
});

test("a GLB written for the importer reads back in the same place, turned and moved as its model says", () => {
  const soup = grid(2); // 20 m x 20 m at the origin
  const box = { min: [0, 0, 0], max: [20, 20, 0] };
  const glb = writeGlb(soup, splitTriangles(soup), "test", box);
  assert.equal(new DataView(glb.buffer).getUint32(0, true), 0x46546c67);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer).getUint32(12, true))));
  assert.deepEqual(Object.keys(json.meshes[0].primitives[0].attributes).sort(), ["COLOR_0", "NORMAL", "POSITION", "TANGENT", "TEXCOORD_0", "TEXCOORD_1"]);
  assert.equal(json.nodes[0].name, "submesh_00_LOD_1");

  const same = new MapMeshes();
  same.add(glb, "ground.glb", model());
  assert.deepEqual(same.kinds(), ["terrain"]);
  const b = same.bounds()!;
  assert.deepEqual(b.min.map(Math.round), [0, 0, 0]);
  assert.deepEqual(b.max.map(Math.round), [20, 20, 0]);
  const up = same.soup("terrain").normals;
  assert.deepEqual([up[0], up[1], up[2]].map(Math.round), [0, 0, 1]);

  // Twice the size, a quarter turn to the left, moved: x 0..20 becomes y 0..40, y 0..20 becomes x -40..0.
  const moved = new MapMeshes();
  moved.add(glb, "block.glb", model({ kind: "buildings", scale: 2, rotation: 90, position: [1000, 500, 7] }));
  const m = moved.bounds()!;
  assert.deepEqual(m.min.map(Math.round), [960, 500, 7]);
  assert.deepEqual(m.max.map(Math.round), [1000, 540, 7]);

  const files = meshFiles(moved, "test");
  assert.deepEqual(files.map((f) => [f.name, f.kind, f.submeshes, f.triangles]), [["test_buildings_0", "buildings", 1, 8]]);
});

test("a file that is not a GLB is refused with a reason", () => {
  assert.throws(() => new MapMeshes().add(new TextEncoder().encode('{"asset":{}}'), "x.gltf", model()), /not a GLB file/);
});

test("the menu list takes a map's entry once, and the atlas takes its parts", () => {
  const entry = (name: string, widget: string) => ({ name: { $type: "CName", $storage: "string", $value: name }, menuWidget: { DepotPath: { $type: "ResourcePath", $storage: "string", $value: widget }, Flags: "Default" } });
  const menu = { Data: { RootChunk: { menusEntries: [entry("world_map", "base\\world_map.inkwidget"), entry("edgemap_other", "mod\\edgemap\\other\\x.inkwidget")] } } };
  let map = newMap("Test City");
  map = addDistrict(map, [[0, 0], [100, 0], [100, 100]], "Docks").map;
  map = patchItem(map, { kind: "district", id: "docks" }, { icon: "docks.png" });
  const plan = planBake(map);
  assert.equal(addMenuEntry(menu, plan), 3);
  assert.equal(addMenuEntry(menu, plan), 3);
  assert.deepEqual(mapMenuEntries(menu), ["edgemap_other", "edgemap_test_city"]);
  const added = menu.Data.RootChunk.menusEntries[2];
  assert.equal(added.menuWidget.DepotPath.$value, "mod\\edgemap\\test_city\\test_city_world_map.inkwidget");
  // The world map's own entry is left as it was.
  assert.equal(menu.Data.RootChunk.menusEntries[0].menuWidget.DepotPath.$value, "base\\world_map.inkwidget");

  const part = { partName: { $value: "x" }, clippingRectInUVCoords: { $type: "RectF", Left: 0, Right: 1, Top: 0, Bottom: 1 } };
  const slot = (texture: string | number) => ({ parts: [part], texture: { DepotPath: { $type: "ResourcePath", $storage: "string", $value: texture } } });
  const atlas = { Data: { RootChunk: { slots: { Elements: [slot("base\\icons.xbm"), slot("base\\icons_1080p.xbm"), slot("0")] } } } };
  makeAtlas(atlas, plan);
  const slots = atlas.Data.RootChunk.slots.Elements;
  assert.equal(slots[0].texture.DepotPath.$value, "mod\\edgemap\\test_city\\test_city_icons.xbm");
  assert.equal((slots[1].parts[0].partName as { $value: string }).$value, "district_docks");
  assert.equal(slots[1].parts[0].clippingRectInUVCoords.Right, 0.125);
  assert.equal(slots[2].parts.length, 0);
});
