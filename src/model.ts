// A map as EDGEmap keeps it on disk: one JSON file, `<name>.edgemap.json` (format 1). Pure
// functions only: reading, checking and changing a map, with no VS Code in sight, so the tests and
// the bake can use them as they are.
//
// Coordinates are the game's: x east, y north, z up, in metres.

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type ModelKind = "auto" | "buildings" | "roads" | "paths" | "terrain" | "water";
export const MODEL_KINDS: ModelKind[] = ["auto", "buildings", "roads", "paths", "terrain", "water"];

/** A model file (GLB) drawn as part of the map. */
export interface MapModel {
  id: string;
  /** Relative to the map file when it lies under its folder, else a full path. */
  file: string;
  /** What the game look draws it as; `auto` goes by the file's and its parts' names. */
  kind: ModelKind;
  position: Vec3;
  /** Degrees about the up axis. */
  rotation: number;
  scale: number;
}

export interface Marker {
  id: string;
  /** A marker type's id (markerTypes.ts). */
  type: string;
  name: string;
  description: string;
  position: Vec3;
}

export interface Gang {
  id: string;
  name: string;
  /** A picture file, relative to the map file when under its folder; empty for none. */
  icon: string;
}

export interface District {
  id: string;
  name: string;
  /** #rrggbb */
  color: string;
  icon: string;
  /** The outline seen from above, at least three points when drawn. */
  outline: Vec2[];
  /** Ids of the gangs that operate in it. */
  gangs: string[];
}

export interface MapFile {
  format: 1;
  id: string;
  name: string;
  /** The ground the map covers. */
  bounds: { min: Vec2; max: Vec2 };
  /**
   * Where the map's own origin sits in the game world. Everything else in the file is in the map's
   * own coordinates; the bake moves it all by this. [0, 0, 0] lays the map over Night City's place.
   */
  origin: Vec3;
  /** True when V can stand in the place the map shows: V's marker shows there, and fast travel markers take V in. */
  travel: boolean;
  /**
   * True when the ground V stands on is spawned by a mod while the game runs (not baked into the
   * world): a fast travel marker then takes V in only once something tagged `groundTag(id)` is in
   * the world, and says so otherwise, so V never falls through an empty place.
   */
  spawnedGround: boolean;
  models: MapModel[];
  markers: Marker[];
  districts: District[];
  gangs: Gang[];
}

export type ItemKind = "map" | "model" | "marker" | "district" | "gang";
export interface Selection {
  kind: ItemKind;
  id: string;
}

/** The ground Night City's own map covers: the cursor's bounds in the game's map settings. */
export const GAME_MAP_BOUNDS: { min: Vec2; max: Vec2 } = { min: [-5500, -7300], max: [6050, 5000] };

export const DISTRICT_COLORS = ["#5ef6ff", "#ffd740", "#ff6b6b", "#7dffb0", "#c792ea", "#ff9e64", "#f2919c", "#82aaff"];

export function slug(text: string): string {
  const s = text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return s || "map";
}

export function newMap(name = "New Map"): MapFile {
  return {
    format: 1,
    id: slug(name),
    name,
    bounds: { min: [...GAME_MAP_BOUNDS.min], max: [...GAME_MAP_BOUNDS.max] },
    origin: [0, 0, 0],
    travel: false,
    spawnedGround: false,
    models: [],
    markers: [],
    districts: [],
    gangs: [],
  };
}

/**
 * The tag a mod gives the ground it spawns for a map (through Codeware's dynamic entity system),
 * which the map's travel looks for when the map file says `spawnedGround`.
 */
export function groundTag(id: string): string {
  return `edgemap_${id}_ground`;
}

export function serialize(map: MapFile): string {
  return JSON.stringify(map, null, 2) + "\n";
}

class Bad extends Error {}

function num(v: unknown, what: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Bad(`${what} must be a number`);
  return v;
}
function str(v: unknown, what: string, fallback?: string): string {
  if (v === undefined && fallback !== undefined) return fallback;
  if (typeof v !== "string") throw new Bad(`${what} must be text`);
  return v;
}
function vec(v: unknown, n: number, what: string): number[] {
  if (!Array.isArray(v) || v.length !== n) throw new Bad(`${what} must be ${n} numbers`);
  return v.map((x, i) => num(x, `${what}[${i}]`));
}
function list(v: unknown, what: string): unknown[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Bad(`${what} must be a list`);
  return v;
}
function obj(v: unknown, what: string): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Bad(`${what} must be an object`);
  return v as Record<string, unknown>;
}
function color(v: unknown, what: string): string {
  const s = str(v, what, DISTRICT_COLORS[0]);
  if (!/^#[0-9a-fA-F]{6}$/.test(s)) throw new Bad(`${what} must be a colour like #5ef6ff`);
  return s.toLowerCase();
}
function unique(ids: string[], what: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (!id) throw new Bad(`${what}: an id is empty`);
    if (seen.has(id)) throw new Bad(`${what}: the id "${id}" is used twice`);
    seen.add(id);
  }
}

/**
 * Reads a map file's text. Empty text is a new map (an untitled editor starts that way). The answer
 * has either the map or what is wrong with the text.
 */
export function parseMap(text: string): { map?: MapFile; error?: string } {
  if (!text.trim()) return { map: newMap() };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { error: `Not JSON: ${(e as Error).message}` };
  }
  try {
    const r = obj(raw, "The file");
    if (r.format !== 1) throw new Bad(`format ${JSON.stringify(r.format)} is not one this EDGEmap reads (1)`);
    const name = str(r.name, "name", "New Map");
    const b = r.bounds === undefined ? GAME_MAP_BOUNDS : obj(r.bounds, "bounds");
    const min = vec(b.min, 2, "bounds.min") as Vec2;
    const max = vec(b.max, 2, "bounds.max") as Vec2;
    if (max[0] <= min[0] || max[1] <= min[1]) throw new Bad("bounds.max must be past bounds.min");
    const origin = (r.origin === undefined ? [0, 0, 0] : vec(r.origin, 3, "origin")) as Vec3;
    if (r.travel !== undefined && typeof r.travel !== "boolean") throw new Bad("travel must be true or false");
    const travel = r.travel === true;
    if (r.spawnedGround !== undefined && typeof r.spawnedGround !== "boolean") throw new Bad("spawnedGround must be true or false");
    const spawnedGround = r.spawnedGround === true;
    const models = list(r.models, "models").map((v, i) => {
      const m = obj(v, `models[${i}]`);
      const kind = str(m.kind, `models[${i}].kind`, "auto") as ModelKind;
      if (!MODEL_KINDS.includes(kind)) throw new Bad(`models[${i}].kind "${kind}" is not one of ${MODEL_KINDS.join(", ")}`);
      const scale = m.scale === undefined ? 1 : num(m.scale, `models[${i}].scale`);
      if (scale <= 0) throw new Bad(`models[${i}].scale must be above 0`);
      return {
        id: str(m.id, `models[${i}].id`),
        file: str(m.file, `models[${i}].file`),
        kind,
        position: (m.position === undefined ? [0, 0, 0] : vec(m.position, 3, `models[${i}].position`)) as Vec3,
        rotation: m.rotation === undefined ? 0 : num(m.rotation, `models[${i}].rotation`),
        scale,
      };
    });
    const markers = list(r.markers, "markers").map((v, i) => {
      const m = obj(v, `markers[${i}]`);
      return {
        id: str(m.id, `markers[${i}].id`),
        type: str(m.type, `markers[${i}].type`),
        name: str(m.name, `markers[${i}].name`, ""),
        description: str(m.description, `markers[${i}].description`, ""),
        position: vec(m.position, 3, `markers[${i}].position`) as Vec3,
      };
    });
    const gangs = list(r.gangs, "gangs").map((v, i) => {
      const g = obj(v, `gangs[${i}]`);
      return { id: str(g.id, `gangs[${i}].id`), name: str(g.name, `gangs[${i}].name`, ""), icon: str(g.icon, `gangs[${i}].icon`, "") };
    });
    const gangIds = new Set(gangs.map((g) => g.id));
    const districts = list(r.districts, "districts").map((v, i) => {
      const d = obj(v, `districts[${i}]`);
      const id = str(d.id, `districts[${i}].id`);
      return {
        id,
        name: str(d.name, `districts[${i}].name`, ""),
        color: color(d.color, `districts[${i}].color`),
        icon: str(d.icon, `districts[${i}].icon`, ""),
        outline: list(d.outline, `districts[${i}].outline`).map((p, k) => vec(p, 2, `districts[${i}].outline[${k}]`) as Vec2),
        gangs: list(d.gangs, `districts[${i}].gangs`).map((g, k) => {
          const gid = str(g, `districts[${i}].gangs[${k}]`);
          if (!gangIds.has(gid)) throw new Bad(`district "${id}" names a gang "${gid}" the map does not have`);
          return gid;
        }),
      };
    });
    unique(models.map((m) => m.id), "models");
    unique(markers.map((m) => m.id), "markers");
    unique(gangs.map((g) => g.id), "gangs");
    unique(districts.map((d) => d.id), "districts");
    return {
      map: { format: 1, id: slug(str(r.id, "id", slug(name))), name, bounds: { min, max }, origin, travel, spawnedGround, models, markers, districts, gangs },
    };
  } catch (e) {
    if (e instanceof Bad) return { error: e.message };
    throw e;
  }
}

/** A free id: `base`, else `base_2`, `base_3`... */
export function freeId(taken: Iterable<string>, base: string): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}_${n}`)) return `${base}_${n}`;
}

function round(v: number, places = 2): number {
  const k = 10 ** places;
  return Math.round(v * k) / k;
}

// Every change answers a new map and leaves the old one as it was.

export function addModel(map: MapFile, file: string): { map: MapFile; id: string } {
  const base = slug(file.replace(/\\/g, "/").split("/").pop()!.replace(/\.[^.]+$/, ""));
  const id = freeId(map.models.map((m) => m.id), base);
  return { map: { ...map, models: [...map.models, { id, file, kind: "auto", position: [0, 0, 0], rotation: 0, scale: 1 }] }, id };
}

export function addMarker(map: MapFile, type: string, position: Vec3, name: string): { map: MapFile; id: string } {
  const id = freeId(map.markers.map((m) => m.id), `m${map.markers.length + 1}`);
  const marker: Marker = { id, type, name, description: "", position: position.map((v) => round(v)) as Vec3 };
  return { map: { ...map, markers: [...map.markers, marker] }, id };
}

export function addDistrict(map: MapFile, outline: Vec2[], name?: string): { map: MapFile; id: string } {
  const label = name ?? `District ${map.districts.length + 1}`;
  const id = freeId(map.districts.map((d) => d.id), slug(label));
  const district: District = {
    id,
    name: label,
    color: DISTRICT_COLORS[map.districts.length % DISTRICT_COLORS.length],
    icon: "",
    outline: outline.map((p) => [round(p[0], 1), round(p[1], 1)] as Vec2),
    gangs: [],
  };
  return { map: { ...map, districts: [...map.districts, district] }, id };
}

export function addGang(map: MapFile, name: string): { map: MapFile; id: string } {
  const id = freeId(map.gangs.map((g) => g.id), slug(name));
  return { map: { ...map, gangs: [...map.gangs, { id, name, icon: "" }] }, id };
}

/** `{ "bounds.min": v }` on an item becomes `{ bounds: { ...item.bounds, min: v } }`. */
function expand(item: unknown, patch: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    const dot = key.indexOf(".");
    if (dot < 0) {
      out[key] = value;
      continue;
    }
    const head = key.slice(0, dot), tail = key.slice(dot + 1);
    const base = (out[head] ?? (item as Record<string, unknown> | undefined)?.[head] ?? {}) as Record<string, unknown>;
    out[head] = { ...base, [tail]: value };
  }
  return out;
}

/**
 * Changes fields of one item. An item's id never changes, since other parts of the map name it;
 * the map's own id may (it names the mod's files, nothing inside the map).
 */
export function patchItem(map: MapFile, sel: Selection, patch: Record<string, unknown>): MapFile {
  if (sel.kind === "map") {
    const { format: _f, models: _m, markers: _k, districts: _d, gangs: _g, ...fields } = expand(map, patch);
    if (typeof fields.id === "string") fields.id = slug(fields.id);
    return { ...map, ...fields } as MapFile;
  }
  const { id: _id, ...rest } = expand(findItem(map, sel), patch);
  const on = <T extends { id: string }>(items: T[]): T[] => items.map((it) => (it.id === sel.id ? { ...it, ...rest } : it));
  switch (sel.kind) {
    case "model":
      return { ...map, models: on(map.models) };
    case "marker":
      return { ...map, markers: on(map.markers) };
    case "district":
      return { ...map, districts: on(map.districts) };
    case "gang":
      return { ...map, gangs: on(map.gangs) };
  }
}

/** Removes one item. A removed gang also leaves every district's list. */
export function removeItem(map: MapFile, sel: Selection): MapFile {
  const off = <T extends { id: string }>(items: T[]): T[] => items.filter((it) => it.id !== sel.id);
  switch (sel.kind) {
    case "map":
      return map;
    case "model":
      return { ...map, models: off(map.models) };
    case "marker":
      return { ...map, markers: off(map.markers) };
    case "district":
      return { ...map, districts: off(map.districts) };
    case "gang":
      return {
        ...map,
        gangs: off(map.gangs),
        districts: map.districts.map((d) => (d.gangs.includes(sel.id) ? { ...d, gangs: d.gangs.filter((g) => g !== sel.id) } : d)),
      };
  }
}

/** Puts a gang into a district's list, or takes it out. */
export function setGangInDistrict(map: MapFile, districtId: string, gangId: string, inIt: boolean): MapFile {
  if (!map.gangs.some((g) => g.id === gangId)) return map;
  return {
    ...map,
    districts: map.districts.map((d) => {
      if (d.id !== districtId) return d;
      const has = d.gangs.includes(gangId);
      if (inIt === has) return d;
      return { ...d, gangs: inIt ? [...d.gangs, gangId] : d.gangs.filter((g) => g !== gangId) };
    }),
  };
}

export function findItem(map: MapFile, sel: Selection): unknown {
  switch (sel.kind) {
    case "map":
      return map;
    case "model":
      return map.models.find((m) => m.id === sel.id);
    case "marker":
      return map.markers.find((m) => m.id === sel.id);
    case "district":
      return map.districts.find((d) => d.id === sel.id);
    case "gang":
      return map.gangs.find((g) => g.id === sel.id);
  }
}

/** Is the point inside the outline (seen from above)? */
export function insideOutline(outline: Vec2[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The district a point lies in: the first whose outline holds it. */
export function districtAt(map: MapFile, x: number, y: number): District | undefined {
  return map.districts.find((d) => d.outline.length >= 3 && insideOutline(d.outline, x, y));
}
