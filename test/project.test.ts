import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { mapFilesIn, mapIdentity, projectContents } from "../src/projectFiles";

/** A scratch project: `files` are paths under it, with their text. */
function project(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-project-"));
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(dir, ...rel.split("/"));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return dir;
}

const baked = (id: string): Record<string, string> => ({
  [`source/archive/mod/edgemap/${id}/${id}_buildings_0.mesh`]: "",
  [`source/archive/mod/edgemap/${id}/${id}_roads_0.mesh`]: "",
  [`source/archive/mod/edgemap/${id}/${id}_3dmap_view.ent`]: "",
  [`source/archive/mod/edgemap/${id}/${id}_world_map.inkwidget`]: "",
  [`source/resources/r6/scripts/EDGEmap/EDGEmap.Map_${id}.reds`]: "",
  [`source/resources/r6/tweaks/EDGEmap/${id}.yaml`]: "",
  "source/archive/base/gameplay/gui/fullscreen/menu.inkmenu": "",
  "source/resources/r6/scripts/EDGEmap/EDGEmap.reds": "",
});

test("the Project view's contents: a baked map with its map file, its files named, and what maps share", () => {
  const dir = project({
    "HongKong.cpmodproj": "<CP77Mod />",
    "hongkong.edgemap.json": JSON.stringify({ id: "hongkong", name: "Hong Kong" }),
    ...baked("hongkong"),
    // Not EDGEmap's: left out.
    "source/archive/base/other/thing.mesh": "",
    "source/resources/r6/scripts/Other/Other.reds": "",
  });
  const c = projectContents(dir);
  assert.equal(c.name, "HongKong");
  assert.equal(c.maps.length, 1);
  const m = c.maps[0];
  assert.equal(m.id, "hongkong");
  assert.equal(m.name, "Hong Kong");
  assert.equal(m.mapFile, path.join(dir, "hongkong.edgemap.json"));
  assert.equal(m.baked, true);
  assert.equal(m.meshes, 2);
  assert.deepEqual(m.files.map((f) => f.label), [
    "hongkong_3dmap_view.ent", "hongkong_buildings_0.mesh", "hongkong_roads_0.mesh", "hongkong_world_map.inkwidget",
    "EDGEmap.Map_hongkong.reds", "hongkong.yaml",
  ]);
  assert.equal(m.files.find((f) => f.label === "hongkong_3dmap_view.ent")?.what, "the map entity");
  assert.equal(m.files.find((f) => f.label === "hongkong_world_map.inkwidget")?.what, "the map screen");
  assert.deepEqual(m.files.filter((f) => f.text).map((f) => f.label), ["EDGEmap.Map_hongkong.reds", "hongkong.yaml"]);
  assert.ok(m.files.every((f) => path.isAbsolute(f.file) && fs.existsSync(f.file)));
  assert.deepEqual(c.shared.map((f) => f.label), ["menu.inkmenu", "EDGEmap.reds"]);
});

test("the Project view's contents: a map not added yet, a baked map with no map file, and an empty project", () => {
  const dir = project({
    "maps/kowloon/kowloon.edgemap.json": JSON.stringify({ id: "kowloon", name: "Kowloon" }),
    ...baked("macau"),
  });
  const c = projectContents(dir);
  assert.equal(c.name, path.basename(dir));
  assert.deepEqual(c.maps.map((m) => [m.id, m.baked, !!m.mapFile]), [["kowloon", false, true], ["macau", true, false]]);
  assert.equal(c.maps[0].files.length, 0);
  assert.equal(c.maps[1].name, "macau");

  const empty = projectContents(project({ "Empty.cpmodproj": "", "source/archive/base/a.mesh": "" }));
  assert.deepEqual(empty.maps, []);
  assert.deepEqual(empty.shared, []);
});

test("map files are found outside source and packed, and a faulty one still shows by its file name", () => {
  const dir = project({
    "a.edgemap.json": "{ not json",
    "maps/b/b.edgemap.json": JSON.stringify({ name: "The B Side" }),
    "source/raw/c.edgemap.json": "{}",
    "packed/d.edgemap.json": "{}",
    ".git/e.edgemap.json": "{}",
  });
  assert.deepEqual(mapFilesIn(dir).map((f) => path.relative(dir, f).replace(/\\/g, "/")), ["a.edgemap.json", "maps/b/b.edgemap.json"]);
  assert.deepEqual(mapIdentity(path.join(dir, "a.edgemap.json")), { id: "a", name: "a" });
  assert.deepEqual(mapIdentity(path.join(dir, "maps", "b", "b.edgemap.json")), { id: "the_b_side", name: "The B Side" });
});

test("the manifest shows the Project view after Maps, with Refresh, Reveal and Copy Path on its rows", () => {
  const root = path.resolve(__dirname, "..");
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const views = pkg.contributes.views.edgemap.map((v: { id: string }) => v.id);
  assert.equal(views.indexOf("edgemap.project"), views.indexOf("edgemap.maps") + 1);
  const menus = pkg.contributes.menus;
  assert.ok(menus["view/title"].some((m: { command: string; when: string }) => m.command === "edgemap.refreshProject" && m.when.includes("edgemap.project")));
  const rows = menus["view/item/context"].filter((m: { when: string }) => m.when.includes("edgemap.project")).map((m: { command: string }) => m.command);
  assert.ok(rows.includes("edgemap.revealFile") && rows.includes("edgemap.copyPath"));
  const reveal = pkg.contributes.commands.find((c: { command: string }) => c.command === "edgemap.revealFile");
  assert.equal(reveal.icon, "$(folder-opened)");
});
