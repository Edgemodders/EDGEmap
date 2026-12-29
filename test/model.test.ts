import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  GAME_MAP_BOUNDS, addDistrict, addGang, addMarker, addModel, districtAt, freeId, newMap, parseMap, patchItem, removeItem, serialize,
  setGangInDistrict, slug,
} from "../src/model";
import { MARKER_GROUPS, MARKER_TYPES, groupOfType, markerType } from "../src/markerTypes";

const root = path.resolve(__dirname, "..");

test("a new map is the size of the game's map and reads back as written", () => {
  const map = newMap("Hong Kong");
  assert.equal(map.id, "hong_kong");
  assert.deepEqual(map.bounds, GAME_MAP_BOUNDS);
  assert.deepEqual(parseMap(serialize(map)).map, map);
});

test("empty text is a new map, so an untitled editor opens on the empty plane", () => {
  const { map, error } = parseMap("  \n");
  assert.equal(error, undefined);
  assert.equal(map?.markers.length, 0);
  assert.deepEqual(map?.bounds, GAME_MAP_BOUNDS);
});

test("a faulty file says what is wrong", () => {
  assert.match(parseMap("{").error ?? "", /Not JSON/);
  assert.match(parseMap('{"format":2}').error ?? "", /format 2/);
  assert.match(parseMap('{"format":1,"markers":[{"id":"a","type":"X","position":[1,2]}]}').error ?? "", /markers\[0\]\.position must be 3 numbers/);
  assert.match(parseMap('{"format":1,"markers":[{"id":"a","type":"X","position":[1,2,3]},{"id":"a","type":"X","position":[1,2,3]}]}').error ?? "", /used twice/);
  assert.match(parseMap('{"format":1,"districts":[{"id":"d","gangs":["nobody"]}]}').error ?? "", /names a gang "nobody"/);
  assert.match(parseMap('{"format":1,"bounds":{"min":[0,0],"max":[0,5]}}').error ?? "", /bounds\.max must be past/);
  assert.match(parseMap('{"format":1,"districts":[{"id":"d","color":"red"}]}').error ?? "", /colour like/);
});

test("ids: a slug, and the next free one", () => {
  assert.equal(slug("Tsim Sha Tsui!"), "tsim_sha_tsui");
  assert.equal(slug("***"), "map");
  assert.equal(freeId(["a", "a_2"], "a"), "a_3");
  assert.equal(freeId([], "a"), "a");
});

test("markers: add, change, remove; an id never changes", () => {
  let map = newMap();
  const a = addMarker(map, "FastTravelVariant", [853.123456, -150, 10], "Star Ferry Pier");
  map = a.map;
  assert.deepEqual(map.markers[0], { id: "m1", type: "FastTravelVariant", name: "Star Ferry Pier", description: "", position: [853.12, -150, 10] });
  map = addMarker(map, "DefaultQuestVariant", [0, 0, 0], "Job").map;
  map = patchItem(map, { kind: "marker", id: "m1" }, { name: "Pier", id: "other" });
  assert.equal(map.markers[0].name, "Pier");
  assert.equal(map.markers[0].id, "m1");
  map = removeItem(map, { kind: "marker", id: "m1" });
  assert.deepEqual(map.markers.map((m) => m.id), ["m2"]);
  // A new marker never takes an id still in use.
  assert.equal(addMarker(map, "FastTravelVariant", [0, 0, 0], "x").id, "m2_2");
});

test("districts and gangs: a removed gang leaves every district", () => {
  let map = newMap();
  const d = addDistrict(map, [[0, 0], [100, 0], [100, 100], [0, 100]], "Central");
  map = d.map;
  const g = addGang(map, "14K");
  map = setGangInDistrict(g.map, d.id, g.id, true);
  assert.deepEqual(map.districts[0].gangs, ["14k"]);
  assert.equal(setGangInDistrict(map, d.id, "nobody", true), map);
  assert.equal(districtAt(map, 50, 50)?.id, "central");
  assert.equal(districtAt(map, 150, 50), undefined);
  map = removeItem(map, { kind: "gang", id: g.id });
  assert.deepEqual(map.districts[0].gangs, []);
  assert.equal(parseMap(serialize(map)).error, undefined);
});

test("the map's own fields: its id is kept a slug, bounds change one corner at a time", () => {
  let map = newMap("Hong Kong");
  map = patchItem(map, { kind: "map", id: "" }, { id: "Hong Kong 2", "bounds.min": [-100, -200] });
  assert.equal(map.id, "hong_kong_2");
  assert.deepEqual(map.bounds, { min: [-100, -200], max: GAME_MAP_BOUNDS.max });
  // The lists are not a field to patch.
  assert.equal(patchItem(map, { kind: "map", id: "" }, { markers: "x" }).markers.length, 0);
});

test("models: named after their file", () => {
  let map = newMap();
  map = addModel(map, "models/HK Roads.glb").map;
  map = addModel(map, "C:\\other\\hk roads.glb").map;
  assert.deepEqual(map.models.map((m) => m.id), ["hk_roads", "hk_roads_2"]);
  assert.equal(map.models[0].kind, "auto");
});

test("every marker type is in a group, with a glyph, and no id twice", () => {
  const groups = new Set(MARKER_GROUPS.map((g) => g.id));
  const ids = new Set<string>();
  for (const t of MARKER_TYPES) {
    assert.ok(groups.has(t.group), `${t.id}: group ${t.group}`);
    assert.match(t.glyph, /^M/);
    assert.ok(!ids.has(t.id), `${t.id} twice`);
    ids.add(t.id);
  }
  assert.equal(markerType("NoSuchVariant").group, "places");
  assert.equal(groupOfType("FastTravelVariant").id, "travel");
});

test("the manifest names every command the code registers, and the views it fills", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const source = fs.readFileSync(path.join(root, "src", "extension.ts"), "utf8");
  // Filter and its Clear on every tree view, Search on Markers only: registered in a loop, from the views' keys.
  const trees = pkg.contributes.views.edgemap.filter((v: { type?: string }) => v.type !== "webview").map((v: { id: string }) => v.id);
  const narrowing = [...trees.flatMap((id: string) => [`${id}.filter`, `${id}.filterChange`, `${id}.clearFilter`]), "edgemap.markers.search", "edgemap.markers.searchChange", "edgemap.markers.clearSearch"];
  const registered = [...[...source.matchAll(/register\("(edgemap\.[A-Za-z]+)"/g)].map((m) => m[1]), ...narrowing].sort();
  const declared = pkg.contributes.commands.map((c: { command: string }) => c.command).sort();
  assert.deepEqual(registered, declared);
  assert.ok(source.includes("register(`edgemap.${n.key}.filter`") && source.includes("{ n: markers.narrow, tree: markersTree, p: markers, search: true }"));
  for (const v of pkg.contributes.views.edgemap) assert.ok(source.includes(`"${v.id}"`), v.id);
  // One Clear button a view, one icon (the owner's yes, 2026-12-23): every Clear wears $(clear-all), and the search's
  // Clear shares the filter's slot, showing only when no filter is on.
  const clears = pkg.contributes.commands.filter((c: { command: string }) => /\.clear(Filter|Search)$/.test(c.command));
  for (const c of clears) assert.equal(c.icon, "$(clear-all)", c.command);
  const title = pkg.contributes.menus["view/title"];
  const slot = (cmd: string) => title.find((m: { command: string }) => m.command === cmd);
  assert.equal(slot("edgemap.markers.clearSearch").group, slot("edgemap.markers.clearFilter").group);
  assert.match(slot("edgemap.markers.clearSearch").when, /!edgemap\.markers\.filtered/);
  // The magnifier is filled while a search is on (the owner's word, 2026-12-28), from EDGEweb's icon font, which the
  // VSIX must carry: two commands in one slot, one at a time.
  const icon = pkg.contributes.icons["edgemap-search-filled"];
  assert.equal(icon.default.fontPath, "./media/edge-search-filled.ttf");
  assert.ok(fs.existsSync(path.join(root, "media", "edge-search-filled.ttf")), "the font is in the repo");
  assert.match(fs.readFileSync(path.join(root, ".vscodeignore"), "utf8"), /^!media\/edge-search-filled\.ttf$/m, "and in the VSIX");
  const cmd = (id: string) => pkg.contributes.commands.find((c: { command: string }) => c.command === id);
  assert.equal(cmd("edgemap.markers.searchChange").icon, "$(edgemap-search-filled)");
  assert.equal(cmd("edgemap.markers.searchChange").title, cmd("edgemap.markers.search").title);
  assert.equal(slot("edgemap.markers.search").group, slot("edgemap.markers.searchChange").group);
  assert.match(slot("edgemap.markers.search").when, /!edgemap\.markers\.searched/);
  assert.match(slot("edgemap.markers.searchChange").when, /&& edgemap\.markers\.searched/);
  // The funnel is filled while a filter is on (the EDGE norm of 2026-12-25): two commands in one slot, one at a time.
  for (const id of trees) {
    const plain = pkg.contributes.commands.find((c: { command: string }) => c.command === `${id}.filter`);
    const filled = pkg.contributes.commands.find((c: { command: string }) => c.command === `${id}.filterChange`);
    assert.equal(plain.icon, "$(filter)", id);
    assert.equal(filled.icon, "$(filter-filled)", id);
    assert.equal(filled.title, plain.title, id);
    assert.equal(slot(`${id}.filter`).group, slot(`${id}.filterChange`).group, id);
    assert.match(slot(`${id}.filter`).when, new RegExp(`!${id.replace(/\./g, "\\.")}\\.filtered`), id);
    assert.match(slot(`${id}.filterChange`).when, new RegExp(`&& ${id.replace(/\./g, "\\.")}\\.filtered`), id);
  }
  assert.equal(pkg.contributes.customEditors[0].viewType, "edgemap.editor");
});
