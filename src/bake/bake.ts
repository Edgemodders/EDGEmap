// Add to Project: a map baked into a WolvenKit project, ready to pack. It writes, under the
// project's source folder:
//
//   archive\mod\edgemap\<id>\   the map's meshes with the game's map materials, its copy of the
//                               game's map entity and map screen, and its icon atlas
//   archive\base\gameplay\gui\fullscreen\menu.inkmenu   the game's menu list with the map's entry
//   resources\r6\scripts\EDGEmap\   the framework's script and the map's own
//   resources\r6\tweaks\EDGEmap\    the map camera's settings (TweakXL)
//
// The game's own files are read from the modder's game through REDbridge and changed in memory;
// nothing here holds a game file. No VS Code imports: the extension and a plain Node script both
// run this.
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { MapFile } from "../model";
import type { PartKind } from "../kinds";
import { GAME, addMenuEntry, makeAtlas, makeEntity, makeScreen, setMeshLook } from "./gamefiles";
import { MapMeshes, meshFiles } from "./glb";
import { planBake, type BakePlan } from "./plan";
import { bakeFolder } from "./folders";
import { mapScript, tweakYaml } from "./script";

export interface BakeBridge {
  call<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>;
}

export interface BakeInput {
  map: MapFile;
  /** The map file's own path: model files are named from its folder. */
  mapFile: string;
  /** The project's folder, the one holding `source`. */
  project: string;
  bridge: BakeBridge;
  /** framework/scripts/EDGEmap.reds, as text. */
  frameworkScript: string;
  /** The icon sheet as a PNG, drawn by the editor for `plan.parts`; without it the map gets no icons. */
  atlas?: (plan: BakePlan) => Promise<Uint8Array | undefined>;
  progress?: (text: string) => void;
}

export interface BakeResult {
  plan: BakePlan;
  /** Files written, relative to the project. */
  written: string[];
  meshes: { name: string; kind: PartKind; submeshes: number; triangles: number }[];
  warnings: string[];
  seconds: number;
}

export class BakeError extends Error {}

const osPath = (root: string, gamePath: string): string => path.join(root, ...gamePath.split("\\"));

/** The folder with `source` at or above a file: the nearest one holding a .cpmodproj, else a `source\archive`. */
export function findProject(from: string): string | undefined {
  let dir = fs.existsSync(from) && fs.statSync(from).isDirectory() ? from : path.dirname(from);
  for (let i = 0; i < 12; i++) {
    try {
      if (fs.readdirSync(dir).some((f) => f.toLowerCase().endsWith(".cpmodproj")) || fs.existsSync(path.join(dir, "source", "archive"))) return dir;
    } catch {
      // Not readable: go on up.
    }
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return undefined;
}

/** A new, empty project in a folder: WolvenKit's layout, as REDcode's New project makes it. */
export function newProject(dir: string, name: string): void {
  for (const d of ["source/archive", "source/raw", "source/resources", "packed"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
  const safe = name.replace(/[^A-Za-z0-9_]/g, "") || "Map";
  const file = path.join(dir, `${safe}.cpmodproj`);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(
      file,
      `<?xml version="1.0" encoding="utf-8"?>\n<CP77Mod xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">\n  <Name>${safe}</Name>\n  <ModName>${safe}</ModName>\n  <Author />\n  <Email />\n  <Description />\n  <Version>1.0.0</Version>\n</CP77Mod>\n`,
    );
  }
}

export async function bake(input: BakeInput): Promise<BakeResult> {
  const started = Date.now();
  const { map, bridge } = input;
  const say = input.progress ?? (() => undefined);
  const plan = planBake(map);
  const warnings = [...plan.warnings];
  const written: string[] = [];
  const archive = path.join(input.project, "source", "archive");
  const raw = path.join(input.project, "source", "raw");
  const resources = path.join(input.project, "source", "resources");
  const mapDir = osPath(archive, plan.dir);
  const rawDir = osPath(raw, plan.dir);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-bake-"));
  const note = (file: string) => written.push(path.relative(input.project, file));

  // A game file to JSON, changed, and written as a game file.
  const jsonOf = async (method: "cr2w.toJson" | "cr2w.fileToJson", source: string, name: string): Promise<unknown> => {
    const out = path.join(tmp, `${name}.json`);
    await bridge.call(method, method === "cr2w.toJson" ? { path: source, outFile: out } : { file: source, outFile: out });
    return JSON.parse(fs.readFileSync(out, "utf8"));
  };
  const writeGame = async (json: unknown, outFile: string, name: string): Promise<void> => {
    const file = path.join(tmp, `${name}.out.json`);
    fs.writeFileSync(file, JSON.stringify(json));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    await bridge.call("cr2w.fromJson", { outFile, jsonFile: file });
    fs.rmSync(file, { force: true });
    note(outFile);
  };

  try {
    // The map's own folders hold only what a bake writes: start them afresh, so a model taken off
    // the map leaves no mesh behind (and an import never lands on an older mesh's settings). A
    // folder that holds anything a bake did not write is refused, never cleared (src/bake/folders.ts).
    for (const dir of [mapDir, rawDir]) {
      const check = bakeFolder(dir, plan.id);
      if (!check.own) {
        const shown = check.foreign.slice(0, 5).join(", ") + (check.foreign.length > 5 ? `, and ${check.foreign.length - 5} more` : "");
        throw new BakeError(`${dir} holds what Add to Project did not write (${shown}). It starts this map's folder afresh at each bake, so it changed nothing: move those out of the folder, then add the map again.`);
      }
    }
    fs.rmSync(mapDir, { recursive: true, force: true });
    fs.rmSync(rawDir, { recursive: true, force: true });
    fs.mkdirSync(mapDir, { recursive: true });
    fs.mkdirSync(rawDir, { recursive: true });

    // 1. The models: read, placed, sorted by kind, split for the importer.
    say("Reading the models");
    const meshes = new MapMeshes();
    for (const model of map.models) {
      const file = path.isAbsolute(model.file) ? model.file : path.resolve(path.dirname(input.mapFile), model.file);
      let bytes: Uint8Array;
      try {
        bytes = fs.readFileSync(file);
      } catch {
        warnings.push(`Model "${model.id}" is left out: its file was not found (${file}).`);
        continue;
      }
      try {
        meshes.add(bytes, path.basename(file), model);
      } catch (e) {
        warnings.push(`Model "${model.id}" is left out: ${(e as Error).message}.`);
      }
    }
    warnings.push(...meshes.warnings);
    const files = meshFiles(meshes, plan.id);
    const done: BakeResult["meshes"] = [];
    for (const [i, f] of files.entries()) {
      say(`Mesh ${i + 1} of ${files.length}: ${f.name}`);
      const glb = path.join(rawDir, `${f.name}.glb`);
      fs.writeFileSync(glb, f.glb);
      const mesh = path.join(mapDir, `${f.name}.mesh`);
      await bridge.call("project.import", { file: glb, rawDir: raw, archiveDir: archive, keep: true, template: GAME.meshTemplate });
      if (!fs.existsSync(mesh)) throw new BakeError(`REDbridge wrote no mesh for ${f.name}.glb`);
      const json = await jsonOf("cr2w.fileToJson", mesh, f.name);
      const chunks = setMeshLook(json, f.kind, plan.id);
      if (chunks !== f.submeshes) warnings.push(`${f.name}: the importer made ${chunks} submeshes from ${f.submeshes}.`);
      await writeGame(json, mesh, f.name);
      done.push({ name: f.name, kind: f.kind, submeshes: chunks, triangles: f.triangles });
    }

    // 2. The icons: the sheet the editor drew, as a game texture, and its atlas.
    if (plan.parts.length) {
      say("The icons");
      const png = input.atlas ? await input.atlas(plan) : undefined;
      if (!png) {
        warnings.push("The icons were left out: the editor drew no sheet for them.");
        clearIcons(plan);
      } else {
        const sheet = path.join(rawDir, `${plan.id}_icons.png`);
        fs.writeFileSync(sheet, png);
        await bridge.call("project.import", { file: sheet, rawDir: raw, archiveDir: archive, keep: false, texture: "TEXG_Generic_UI" });
        const texture = osPath(archive, plan.atlasTexture);
        if (!fs.existsSync(texture)) throw new BakeError("REDbridge wrote no texture for the icon sheet");
        note(texture);
        const atlas = await jsonOf("cr2w.toJson", GAME.atlas, "atlas");
        makeAtlas(atlas, plan);
        await writeGame(atlas, osPath(archive, plan.atlas), "atlas");
      }
    }

    // 3. The map entity and the map screen, from the game's own.
    say("The map entity");
    const entity = await jsonOf("cr2w.toJson", GAME.entity, "entity");
    makeEntity(entity, plan, done);
    await writeGame(entity, osPath(archive, plan.entity), "entity");

    say("The map screen");
    const screen = await jsonOf("cr2w.toJson", GAME.widget, "screen");
    makeScreen(screen, plan);
    await writeGame(screen, osPath(archive, plan.widget), "screen");

    // 4. The menu list: the project's own when it has one (another map's entry stays), else the game's.
    say("The menu entry");
    const menuFile = osPath(archive, GAME.menu);
    const menu = fs.existsSync(menuFile) ? await jsonOf("cr2w.fileToJson", menuFile, "menu") : await jsonOf("cr2w.toJson", GAME.menu, "menu");
    addMenuEntry(menu, plan);
    await writeGame(menu, menuFile, "menu");

    // 5. The scripts and the camera settings.
    say("The scripts");
    const text = (file: string, content: string): void => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
      note(file);
    };
    text(path.join(resources, "r6", "scripts", "EDGEmap", "EDGEmap.reds"), input.frameworkScript);
    text(path.join(resources, "r6", "scripts", "EDGEmap", `EDGEmap.Map_${plan.id}.reds`), mapScript(map, plan));
    text(path.join(resources, "r6", "tweaks", "EDGEmap", `${plan.id}.yaml`), tweakYaml(map, plan));

    return { plan, written, meshes: done, warnings, seconds: (Date.now() - started) / 1000 };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** A plan with no icons: the scripts then name none. */
function clearIcons(plan: BakePlan): void {
  plan.parts.length = 0;
  for (const d of plan.districts) d.icon = "";
  for (const k of Object.keys(plan.gangIcons)) plan.gangIcons[k] = "";
}
