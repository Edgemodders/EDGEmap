// What an assistant can do with a map, as plain functions: find and read map files, make one,
// change it, give districts and gangs their icons, look at the icon sheet, and Add to Project.
// The MCP server (packages/edgemap-mcp) is a thin shell round these; no VS Code and no MCP imports
// here, so the tests run them as they are.
//
// Every change goes through the editor's own functions (src/model.ts) and the file is read back
// through `parseMap` before it is written, so a tool can never leave a map file the editor refuses.
import * as fs from "node:fs";
import * as path from "node:path";
import { drawPicture, drawSheet, isPicture } from "./atlas";
import { bake, findProject, newProject, type BakeBridge } from "./bake/bake";
import { ATLAS_CELL, planBake } from "./bake/plan";
import { MARKER_GROUPS, MARKER_TYPES } from "./markerTypes";
import {
  MODEL_KINDS, addDistrict, addGang, addMarker, addModel, groundTag, newMap, parseMap, patchItem, removeItem, serialize, setGangInDistrict,
  type MapFile, type Selection, type Vec2, type Vec3,
} from "./model";
import { mapFilesIn, mapIdentity } from "./projectFiles";

/** A fault the assistant can act on: its message says what to do instead. */
export class ToolError extends Error {}

export interface ToolHost {
  /** Where relative paths start, and where map_find looks when no folder is given. */
  folder: string;
  /** framework/scripts/EDGEmap.reds, as text. */
  frameworkScript: string;
  /** Starts REDbridge for one bake. Throws a ToolError when the game or REDbridge is not found. */
  openBridge: () => Promise<{ bridge: BakeBridge; version: string; close: () => void }>;
}

export interface ToolAnswer {
  /** A line or two in words. */
  text: string;
  data?: unknown;
  /** A PNG to show the assistant. */
  image?: Buffer;
}

const MAP_FILE = /\.edgemap\.json$/i;
const KINDS = ["model", "marker", "district", "gang"] as const;
type ItemKind = (typeof KINDS)[number];

// ---- files ---------------------------------------------------------------------------------------

function mapPath(host: ToolHost, file: unknown): string {
  if (typeof file !== "string" || !file.trim()) throw new ToolError("file is needed: a map file's path (*.edgemap.json), as map_find lists them");
  const full = path.resolve(host.folder, file.trim());
  if (!MAP_FILE.test(full)) throw new ToolError(`not a map file (its name must end with .edgemap.json): ${full}`);
  return full;
}

function load(file: string): MapFile {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    throw new ToolError(`the map file was not found: ${file}. map_find lists the map files; map_new makes one`);
  }
  const { map, error } = parseMap(text);
  if (!map) throw new ToolError(`the map file has a fault, so nothing was changed: ${error}`);
  return map;
}

function save(file: string, map: MapFile): MapFile {
  const text = serialize(map);
  const { map: checked, error } = parseMap(text);
  if (!checked) throw new ToolError(`that would leave a faulty map, so nothing was written: ${error}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, serialize(checked));
  return checked;
}

const resolveFrom = (mapFile: string, named: string) => (path.isAbsolute(named) ? named : path.join(path.dirname(mapFile), named));

/** How a file is written into the map: relative, with forward slashes, when it lies under the map's folder. */
function stored(mapFile: string, full: string): string {
  const rel = path.relative(path.dirname(mapFile), full);
  return rel.startsWith("..") || path.isAbsolute(rel) ? full.replace(/\\/g, "/") : rel.replace(/\\/g, "/");
}

// ---- reading -------------------------------------------------------------------------------------

export function findMaps(host: ToolHost, args: { folder?: string }): ToolAnswer {
  const folder = path.resolve(host.folder, args.folder?.trim() || ".");
  if (!fs.existsSync(folder)) throw new ToolError(`the folder was not found: ${folder}`);
  const maps = mapFilesIn(folder).map((file) => {
    const { id, name } = mapIdentity(file);
    const { map, error } = parseMap(fs.readFileSync(file, "utf8"));
    return map
      ? { file, id, name, models: map.models.length, markers: map.markers.length, districts: map.districts.length, gangs: map.gangs.length }
      : { file, id, name, fault: error };
  });
  return { text: maps.length ? `${maps.length} map file(s) under ${folder}` : `no map file (*.edgemap.json) under ${folder}; map_new makes one`, data: { folder, maps } };
}

export function describeMap(host: ToolHost, args: { file: string }): ToolAnswer {
  const file = mapPath(host, args.file);
  const map = load(file);
  const plan = planBake(map);
  const there = (named: string) => fs.existsSync(resolveFrom(file, named));
  const project = findProject(file);
  const data = {
    file,
    id: map.id,
    name: map.name,
    bounds: map.bounds,
    origin: map.origin,
    travel: map.travel,
    spawnedGround: map.spawnedGround,
    groundTag: map.travel && map.spawnedGround ? groundTag(map.id) : undefined,
    models: map.models.map((m) => ({ ...m, found: there(m.file) })),
    markers: map.markers,
    districts: map.districts.map((d) => ({ ...d, iconFound: d.icon ? there(d.icon) : undefined, slot: plan.districts.find((p) => p.district.id === d.id)?.slot })),
    gangs: map.gangs.map((g) => ({ ...g, iconFound: g.icon ? there(g.icon) : undefined, districts: map.districts.filter((d) => d.gangs.includes(g.id)).map((d) => d.id) })),
    opensAt: plan.open,
    project: project ?? null,
    warnings: plan.warnings,
  };
  const missing = [...data.models.filter((m) => !m.found).map((m) => m.file), ...[...data.districts, ...data.gangs].filter((x) => x.iconFound === false).map((x) => x.icon)];
  return {
    text:
      `${map.name} (${map.id}): ${map.models.length} model(s), ${map.markers.length} marker(s), ${map.districts.length} district(s), ${map.gangs.length} gang(s)` +
      (missing.length ? `. Missing files: ${missing.join(", ")}` : "") +
      (plan.warnings.length ? `. ${plan.warnings.length} thing(s) Add to Project would warn about` : "") +
      (project ? "" : ". Not inside a mod project yet"),
    data,
  };
}

export function markerKinds(): ToolAnswer {
  const groups = MARKER_GROUPS.map((g) => ({ group: g.name, kinds: MARKER_TYPES.filter((t) => t.group === g.id).map((t) => ({ type: t.id, name: t.name })) }));
  return { text: `${MARKER_TYPES.length} kinds of marker in ${groups.length} groups, as the game's map filter has them. Pass a kind's type to map_edit's addMarker`, data: { groups, modelKinds: MODEL_KINDS } };
}

// ---- changing ------------------------------------------------------------------------------------

export function newMapFile(host: ToolHost, args: { file: string; name: string; bounds?: { min: Vec2; max: Vec2 }; origin?: Vec3 }): ToolAnswer {
  const file = mapPath(host, args.file);
  if (fs.existsSync(file)) throw new ToolError(`a map file is there already, and was left alone: ${file}`);
  if (!args.name?.trim()) throw new ToolError("name is needed: the map's name, as the game will show it");
  let map = newMap(args.name.trim());
  if (args.bounds) map = { ...map, bounds: args.bounds };
  if (args.origin) map = { ...map, origin: args.origin };
  map = save(file, map);
  return { text: `made ${file}: "${map.name}" (${map.id}), an empty map. Add models, markers, districts and gangs with map_edit`, data: { file, id: map.id, name: map.name, bounds: map.bounds, origin: map.origin } };
}

export interface Change {
  do: "set" | "addModel" | "addMarker" | "addDistrict" | "addGang" | "change" | "remove" | "gangInDistrict";
  kind?: string;
  id?: string;
  name?: string;
  mapId?: string;
  bounds?: { min: Vec2; max: Vec2 };
  origin?: Vec3;
  travel?: boolean;
  spawnedGround?: boolean;
  file?: string;
  modelKind?: string;
  position?: Vec3;
  rotation?: number;
  scale?: number;
  type?: string;
  description?: string;
  outline?: Vec2[];
  color?: string;
  gangs?: string[];
  districts?: string[];
  district?: string;
  gang?: string;
  in?: boolean;
}

const has = <T>(v: T | undefined): v is T => v !== undefined;

function itemKind(c: Change, n: number): ItemKind {
  if (!KINDS.includes(c.kind as ItemKind)) throw new ToolError(`change ${n}: kind must be one of ${KINDS.join(", ")}`);
  return c.kind as ItemKind;
}

function mustHave(map: MapFile, sel: Selection, n: number): void {
  const items = sel.kind === "model" ? map.models : sel.kind === "marker" ? map.markers : sel.kind === "district" ? map.districts : map.gangs;
  if (!items.some((x) => x.id === sel.id)) throw new ToolError(`change ${n}: the map has no ${sel.kind} with the id "${sel.id}" (it has: ${items.map((x) => x.id).join(", ") || "none"})`);
}

function markerTypeOf(type: string | undefined, n: number): string {
  if (!type || !MARKER_TYPES.some((t) => t.id === type)) throw new ToolError(`change ${n}: "${type ?? ""}" is not a kind of marker; map_marker_kinds lists them (such as FastTravelVariant)`);
  return type;
}

function gangsOf(map: MapFile, gangs: string[], n: number): string[] {
  for (const g of gangs) if (!map.gangs.some((x) => x.id === g)) throw new ToolError(`change ${n}: the map has no gang with the id "${g}"; add it first with addGang`);
  return [...new Set(gangs)];
}

function applyChange(mapFile: string, map: MapFile, c: Change, n: number, made: string[]): MapFile {
  switch (c.do) {
    case "set": {
      const patch: Record<string, unknown> = {};
      if (has(c.name)) patch.name = c.name;
      if (has(c.mapId)) patch.id = c.mapId;
      if (has(c.bounds)) patch.bounds = c.bounds;
      if (has(c.origin)) patch.origin = c.origin;
      if (has(c.travel)) patch.travel = c.travel;
      if (has(c.spawnedGround)) patch.spawnedGround = c.spawnedGround;
      if (!Object.keys(patch).length) throw new ToolError(`change ${n}: set needs at least one of name, mapId, bounds, origin, travel, spawnedGround`);
      return patchItem(map, { kind: "map", id: "" }, patch);
    }
    case "addModel": {
      if (!c.file) throw new ToolError(`change ${n}: addModel needs file, a GLB model's path`);
      const full = path.resolve(path.dirname(mapFile), c.file);
      if (!/\.(glb|gltf)$/i.test(full)) throw new ToolError(`change ${n}: a model is a .glb or .gltf file: ${full}`);
      if (!fs.existsSync(full)) throw new ToolError(`change ${n}: the model was not found: ${full}`);
      if (has(c.modelKind) && !MODEL_KINDS.includes(c.modelKind as never)) throw new ToolError(`change ${n}: modelKind must be one of ${MODEL_KINDS.join(", ")}`);
      const r = addModel(map, stored(mapFile, full));
      made.push(`model ${r.id}`);
      const patch: Record<string, unknown> = {};
      if (has(c.modelKind)) patch.kind = c.modelKind;
      if (has(c.position)) patch.position = c.position;
      if (has(c.rotation)) patch.rotation = c.rotation;
      if (has(c.scale)) patch.scale = c.scale;
      return Object.keys(patch).length ? patchItem(r.map, { kind: "model", id: r.id }, patch) : r.map;
    }
    case "addMarker": {
      if (!c.position) throw new ToolError(`change ${n}: addMarker needs position, [x, y, z] in the map's own metres`);
      const r = addMarker(map, markerTypeOf(c.type, n), c.position, c.name ?? "");
      made.push(`marker ${r.id}`);
      return has(c.description) ? patchItem(r.map, { kind: "marker", id: r.id }, { description: c.description }) : r.map;
    }
    case "addDistrict": {
      if (!c.name?.trim()) throw new ToolError(`change ${n}: addDistrict needs name`);
      if (!c.outline || c.outline.length < 3) throw new ToolError(`change ${n}: addDistrict needs outline, at least three [x, y] corners seen from above`);
      const r = addDistrict(map, c.outline, c.name.trim());
      made.push(`district ${r.id}`);
      const patch: Record<string, unknown> = {};
      if (has(c.color)) patch.color = c.color;
      if (has(c.gangs)) patch.gangs = gangsOf(r.map, c.gangs, n);
      return Object.keys(patch).length ? patchItem(r.map, { kind: "district", id: r.id }, patch) : r.map;
    }
    case "addGang": {
      if (!c.name?.trim()) throw new ToolError(`change ${n}: addGang needs name`);
      const r = addGang(map, c.name.trim());
      made.push(`gang ${r.id}`);
      let next = r.map;
      for (const d of c.districts ?? []) {
        mustHave(next, { kind: "district", id: d }, n);
        next = setGangInDistrict(next, d, r.id, true);
      }
      return next;
    }
    case "change": {
      const kind = itemKind(c, n);
      const sel: Selection = { kind, id: c.id ?? "" };
      mustHave(map, sel, n);
      const patch: Record<string, unknown> = {};
      const take = (field: keyof Change, as: string = field) => {
        if (has(c[field])) patch[as] = c[field];
      };
      if (kind === "model") {
        if (has(c.modelKind) && !MODEL_KINDS.includes(c.modelKind as never)) throw new ToolError(`change ${n}: modelKind must be one of ${MODEL_KINDS.join(", ")}`);
        take("modelKind", "kind");
        take("position");
        take("rotation");
        take("scale");
      } else if (kind === "marker") {
        if (has(c.type)) patch.type = markerTypeOf(c.type, n);
        take("name");
        take("description");
        take("position");
      } else if (kind === "district") {
        take("name");
        take("color");
        if (has(c.outline)) {
          if (c.outline.length < 3) throw new ToolError(`change ${n}: an outline has at least three corners`);
          patch.outline = c.outline;
        }
        if (has(c.gangs)) patch.gangs = gangsOf(map, c.gangs, n);
      } else {
        take("name");
      }
      if (!Object.keys(patch).length) throw new ToolError(`change ${n}: nothing to change on this ${kind}; icons are set with map_icon`);
      return patchItem(map, sel, patch);
    }
    case "remove": {
      const sel: Selection = { kind: itemKind(c, n), id: c.id ?? "" };
      mustHave(map, sel, n);
      return removeItem(map, sel);
    }
    case "gangInDistrict": {
      mustHave(map, { kind: "district", id: c.district ?? "" }, n);
      mustHave(map, { kind: "gang", id: c.gang ?? "" }, n);
      return setGangInDistrict(map, c.district!, c.gang!, c.in !== false);
    }
    default:
      throw new ToolError(`change ${n}: "${(c as { do: string }).do}" is not a change; use set, addModel, addMarker, addDistrict, addGang, change, remove or gangInDistrict`);
  }
}

/** Applies every change in order, or none: one faulty change leaves the file as it was. */
export function editMap(host: ToolHost, args: { file: string; changes: Change[] }): ToolAnswer {
  const file = mapPath(host, args.file);
  if (!args.changes?.length) throw new ToolError("changes is needed: a list of changes, applied in order");
  let map = load(file);
  const made: string[] = [];
  args.changes.forEach((c, i) => {
    map = applyChange(file, map, c, i + 1, made);
  });
  map = save(file, map);
  return {
    text: `${args.changes.length} change(s) written to ${path.basename(file)}` + (made.length ? `; made ${made.join(", ")}` : "") + ". An open editor shows them at once. The game sees them after map_bake",
    data: { file, made, models: map.models.length, markers: map.markers.length, districts: map.districts.length, gangs: map.gangs.length },
  };
}

// ---- icons ---------------------------------------------------------------------------------------

const MAX_SVG = 512 * 1024;

/**
 * Gives a district or a gang its icon: SVG the assistant wrote (saved beside the map, in icons/),
 * a picture file (copied into icons/ when it lies outside the map's folder), or none.
 */
export async function setIcon(host: ToolHost, args: { file: string; kind: string; id: string; svg?: string; from?: string; clear?: boolean }): Promise<ToolAnswer> {
  const file = mapPath(host, args.file);
  const map = load(file);
  if (args.kind !== "district" && args.kind !== "gang") throw new ToolError("kind must be district or gang: only they have icons");
  const sel: Selection = { kind: args.kind, id: args.id ?? "" };
  mustHave(map, sel, 1);
  const given = [args.svg, args.from, args.clear ? "clear" : undefined].filter(has).length;
  if (given !== 1) throw new ToolError("give exactly one of svg (the icon as SVG text), from (a picture file) or clear");

  if (args.clear) {
    save(file, patchItem(map, sel, { icon: "" }));
    return { text: `the ${args.kind} ${args.id} has no icon now (its picture file was left where it is)`, data: { file, kind: args.kind, id: args.id, icon: "" } };
  }
  const icons = path.join(path.dirname(file), "icons");
  let target: string;
  if (has(args.svg)) {
    const svg = args.svg.trim();
    if (svg.length > MAX_SVG) throw new ToolError("the SVG is larger than 512 KB; an icon is drawn at 112 px, so keep it simple");
    if (!/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(svg) || !/<\/svg>\s*$/i.test(svg)) throw new ToolError("svg must be one whole SVG document, from <svg ...> to </svg>");
    if (/<script[\s>]/i.test(svg)) throw new ToolError("an icon's SVG must hold no script");
    target = path.join(icons, `${args.kind === "gang" ? "gang_" : ""}${args.id}.svg`);
    fs.mkdirSync(icons, { recursive: true });
    fs.writeFileSync(target, svg + "\n");
  } else {
    const from = path.resolve(path.dirname(file), args.from!);
    if (!fs.existsSync(from)) throw new ToolError(`the picture was not found: ${from}`);
    if (!isPicture(from)) throw new ToolError("an icon is a .png, .jpg, .jpeg, .webp, .gif or .svg file");
    if (stored(file, from) === from.replace(/\\/g, "/")) {
      // Outside the map's folder: the map keeps its own copy, so the project can be moved or shared.
      target = path.join(icons, `${args.kind === "gang" ? "gang_" : ""}${args.id}${path.extname(from).toLowerCase()}`);
      fs.mkdirSync(icons, { recursive: true });
      fs.copyFileSync(from, target);
    } else {
      target = from;
    }
  }
  const image = await drawPicture(target, 256);
  if (!image) throw new ToolError(`the picture could not be drawn, so the icon was not set: ${target}`);
  save(file, patchItem(map, sel, { icon: stored(file, target) }));
  return {
    text: `the ${args.kind} ${args.id} has the icon ${stored(file, target)} (shown here as the game will draw it, on a clear ground). The game sees it after map_bake`,
    data: { file, kind: args.kind, id: args.id, icon: stored(file, target) },
    image,
  };
}

/** The map's icons on one sheet, as Add to Project bakes them: to look at them together. */
export async function iconSheet(host: ToolHost, args: { file: string }): Promise<ToolAnswer> {
  const file = mapPath(host, args.file);
  const map = load(file);
  const plan = planBake(map);
  if (!plan.parts.length) return { text: "no district or gang of this map has an icon yet; map_icon sets one", data: { file, parts: [] } };
  const { png, skipped } = await drawSheet(plan.sheet, ATLAS_CELL, plan.parts.map((p) => ({ column: p.column, row: p.row, file: resolveFrom(file, p.icon) })));
  return {
    text: `${plan.parts.length} icon(s), left to right then down: ${plan.parts.map((p) => p.part).join(", ")}` + (skipped.length ? `. Not drawn (missing or not a picture): ${skipped.join(", ")}` : ""),
    data: { file, sheet: plan.sheet, cell: ATLAS_CELL, parts: plan.parts, notDrawn: skipped },
    image: png,
  };
}

// ---- Add to Project ------------------------------------------------------------------------------

export async function bakeMap(host: ToolHost, args: { file: string; project?: string }): Promise<ToolAnswer> {
  const file = mapPath(host, args.file);
  const map = load(file);
  const project = args.project?.trim() ? path.resolve(host.folder, args.project.trim()) : findProject(file);
  if (!project) throw new ToolError("the map is not inside a mod project: pass project, a folder (a new WolvenKit project is made there when it holds none)");
  if (!fs.existsSync(path.join(project, "source"))) newProject(project, map.id);
  const missing = map.models.filter((m) => !fs.existsSync(resolveFrom(file, m.file))).map((m) => m.file);
  if (missing.length) throw new ToolError(`these models were not found, so nothing was baked: ${missing.join(", ")}`);

  const opened = await host.openBridge();
  const notDrawn: string[] = [];
  try {
    const result = await bake({
      map,
      mapFile: file,
      project,
      bridge: opened.bridge,
      frameworkScript: host.frameworkScript,
      atlas: async (plan) => {
        if (!plan.parts.length) return undefined;
        const { png, skipped } = await drawSheet(plan.sheet, ATLAS_CELL, plan.parts.map((p) => ({ column: p.column, row: p.row, file: resolveFrom(file, p.icon) })));
        notDrawn.push(...skipped);
        return png;
      },
    });
    const warnings = [...result.warnings, ...notDrawn.map((f) => `an icon was not drawn (missing or not a picture): ${f}`)];
    return {
      text:
        `baked "${map.name}" into ${project} in ${result.seconds.toFixed(0)} s with REDbridge ${opened.version}: ${result.meshes.length} mesh(es), ${result.written.length} file(s) written` +
        (warnings.length ? `, ${warnings.length} warning(s)` : "") +
        ". Next: pack the project (REDcode's Pack, or its project_pack tool on source/archive) and install it (EDGEdeck). In the game it needs redscript, Codeware and TweakXL",
      data: { file, project, meshes: result.meshes, written: result.written, warnings, seconds: result.seconds, groundTag: result.plan.groundTag || undefined },
    };
  } finally {
    opened.close();
  }
}
