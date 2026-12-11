// What a mod project holds for EDGEmap, read from its own files: the map files kept in its folder,
// and what Add to Project wrote for each map (src/bake/bake.ts names the places). Pure: no VS Code
// imports, so the tests read it from a scratch folder. The Project view (src/projectView.ts) draws it.
import * as fs from "node:fs";
import * as path from "node:path";
import { slug } from "./model";

/** One file Add to Project wrote. */
export interface ProjectFile {
  /** The file's name. */
  label: string;
  /** What it is, in a few words. */
  what: string;
  /** The file, as a full path. */
  file: string;
  /** A text file, which a click opens. */
  text: boolean;
}

/** A map the project knows: by its map file, by what was baked for it, or both. */
export interface ProjectMap {
  id: string;
  name: string;
  /** The map file in the project's folder, when there is one. */
  mapFile?: string;
  /** Add to Project has written this map's game files. */
  baked: boolean;
  meshes: number;
  files: ProjectFile[];
  /**
   * The other map files in the project with this map's id. Add to Project writes a map's game
   * files by its id, so maps that share one overwrite each other's.
   */
  clash?: string[];
}

export interface ProjectContents {
  dir: string;
  name: string;
  maps: ProjectMap[];
  /** What every baked map shares: the game's menu list and the framework's script. */
  shared: ProjectFile[];
}

const MAP_FILE = /\.edgemap\.json$/i;
const SKIP = new Set(["source", "packed", "node_modules"]);

/** The map files in a project's folder, outside source and packed, a few folders deep. */
export function mapFilesIn(dir: string, most = 200): string[] {
  const out: string[] = [];
  const walk = (d: string, depth: number) => {
    if (out.length >= most || depth > 4) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (!SKIP.has(e.name.toLowerCase())) walk(p, depth + 1);
      } else if (MAP_FILE.test(e.name) && out.length < most) out.push(p);
    }
  };
  walk(dir, 0);
  return out.sort((a, b) => a.localeCompare(b));
}

/** A map file's id and name, without checking the rest of it: a faulty file still shows, by its file name. */
export function mapIdentity(file: string): { id: string; name: string } {
  const base = path.basename(file).replace(MAP_FILE, "");
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8")) as { id?: unknown; name?: unknown };
    const name = typeof j.name === "string" && j.name.trim() ? j.name.trim() : base;
    const id = typeof j.id === "string" && j.id.trim() ? j.id.trim() : slug(name);
    return { id, name };
  } catch {
    return { id: slug(base), name: base };
  }
}

function whatIs(name: string, id: string): string {
  const n = name.toLowerCase();
  if (n.endsWith(".mesh")) return "mesh";
  if (n === `${id}_3dmap_view.ent`) return "the map entity";
  if (n === `${id}_world_map.inkwidget`) return "the map screen";
  if (n === `${id}_icons.inkatlas`) return "the icons' atlas";
  if (n === `${id}_icons.xbm`) return "the icons' texture";
  return "";
}

const files = (dir: string): string[] => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name).sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
};

const folders = (dir: string): string[] => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
};

/** What the project at `dir` holds for EDGEmap. */
export function projectContents(dir: string): ProjectContents {
  const archive = path.join(dir, "source", "archive");
  const resources = path.join(dir, "source", "resources");
  const baked = path.join(archive, "mod", "edgemap");
  const scripts = path.join(resources, "r6", "scripts", "EDGEmap");
  const tweaks = path.join(resources, "r6", "tweaks", "EDGEmap");

  const proj = files(dir).find((f) => f.toLowerCase().endsWith(".cpmodproj"));
  const name = proj ? proj.replace(/\.cpmodproj$/i, "") : path.basename(dir);

  // A row for every map file: two files with one id both show, each naming the other.
  const rows: ProjectMap[] = [];
  const byId = new Map<string, ProjectMap[]>();
  for (const file of mapFilesIn(dir)) {
    const { id, name: mapName } = mapIdentity(file);
    const row: ProjectMap = { id, name: mapName, mapFile: file, baked: false, meshes: 0, files: [] };
    rows.push(row);
    byId.set(id, [...(byId.get(id) ?? []), row]);
  }
  for (const id of folders(baked)) {
    if (!byId.has(id)) rows.push({ id, name: id, baked: false, meshes: 0, files: [] });
  }
  for (const same of byId.values()) {
    if (same.length < 2) continue;
    for (const row of same) row.clash = same.filter((o) => o !== row).map((o) => o.mapFile!);
  }

  for (const map of rows) {
    const mapDir = path.join(baked, map.id);
    for (const f of files(mapDir)) map.files.push({ label: f, what: whatIs(f, map.id), file: path.join(mapDir, f), text: false });
    map.meshes = map.files.filter((f) => f.what === "mesh").length;
    const script = path.join(scripts, `EDGEmap.Map_${map.id}.reds`);
    if (fs.existsSync(script)) map.files.push({ label: path.basename(script), what: "the map's script", file: script, text: true });
    const tweak = path.join(tweaks, `${map.id}.yaml`);
    if (fs.existsSync(tweak)) map.files.push({ label: path.basename(tweak), what: "the map camera's settings (TweakXL)", file: tweak, text: true });
    map.baked = map.files.length > 0;
  }

  const shared: ProjectFile[] = [];
  const menu = path.join(archive, "base", "gameplay", "gui", "fullscreen", "menu.inkmenu");
  if (fs.existsSync(menu)) shared.push({ label: "menu.inkmenu", what: "the game's menu list, with an entry for each map", file: menu, text: false });
  const framework = path.join(scripts, "EDGEmap.reds");
  if (fs.existsSync(framework)) shared.push({ label: "EDGEmap.reds", what: "the framework's script, the same for every map", file: framework, text: true });

  const maps = rows.sort((a, b) => a.name.localeCompare(b.name) || (a.mapFile ?? "").localeCompare(b.mapFile ?? ""));
  return { dir, name, maps, shared };
}
