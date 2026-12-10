// What a bake writes, worked out from the map file alone: names, game paths, which of Night City's
// districts each district borrows, the icon atlas's parts, and what cannot be baked. Pure, so the
// tests read it without REDbridge or the game.
import type { District, MapFile, Vec2, Vec3 } from "../model";
import { groundTag } from "../model";
import { MARKER_TYPES } from "../markerTypes";

/**
 * The engine's district list is fixed, so a map's districts each borrow one of Night City's main
 * districts for the engine's own hover test and outline. Six can be borrowed.
 */
export const DISTRICT_SLOTS = ["CityCenter", "Westbrook", "Watson", "SantoDomingo", "Pacifica", "Heywood"];

/** One cell of the icon atlas: a square of the sheet, the picture drawn inside it. */
export const ATLAS_CELL = 128;
export const ATLAS_COLUMNS = 8;

export interface AtlasPart {
  /** The part's name in the atlas, which scripts ask for. */
  part: string;
  /** The picture file, as the map names it. */
  icon: string;
  column: number;
  row: number;
}

export interface BakePlan {
  id: string;
  name: string;
  /** Game folder of the map's files, with a trailing backslash: `mod\edgemap\<id>\`. */
  dir: string;
  entity: string;
  widget: string;
  /** The entry of the game's menu list. */
  menu: string;
  /** The screen's root widget name. */
  root: string;
  /** The camera settings record (TweakXL). */
  settings: string;
  atlas: string;
  atlasTexture: string;
  origin: Vec3;
  travel: boolean;
  /** The tag of the spawned ground travel waits for, or "" for no check. */
  groundTag: string;
  /** Where the map opens with V elsewhere, in its own coordinates. */
  open: Vec3;
  districts: { district: District; slot: string; outline: Vec2[]; icon: string }[];
  gangIcons: Record<string, string>;
  parts: AtlasPart[];
  sheet: { width: number; height: number };
  warnings: string[];
}

function area(outline: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i], q = outline[(i + 1) % outline.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function pow2(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

export function planBake(map: MapFile): BakePlan {
  const warnings: string[] = [];
  const id = map.id;
  const dir = `mod\\edgemap\\${id}\\`;

  // Districts: those with an outline, the first six.
  const drawn = map.districts.filter((d) => {
    if (d.outline.length >= 3) return true;
    warnings.push(`District "${d.name}" has no outline and is left out.`);
    return false;
  });
  for (const d of drawn.slice(DISTRICT_SLOTS.length)) {
    warnings.push(`District "${d.name}" is left out: the game's map takes at most ${DISTRICT_SLOTS.length} districts.`);
  }
  const parts: AtlasPart[] = [];
  const partOf = (prefix: string, itemId: string, icon: string): string => {
    if (!icon) return "";
    const part = `${prefix}_${itemId}`;
    parts.push({ part, icon, column: parts.length % ATLAS_COLUMNS, row: Math.floor(parts.length / ATLAS_COLUMNS) });
    return part;
  };
  const districts = drawn.slice(0, DISTRICT_SLOTS.length).map((district, i) => ({
    district,
    slot: DISTRICT_SLOTS[i],
    // The game's district areas run counter-clockwise.
    outline: area(district.outline) < 0 ? [...district.outline].reverse() : district.outline,
    icon: partOf("district", district.id, district.icon),
  }));
  const used = new Set(districts.flatMap((d) => d.district.gangs));
  const gangIcons: Record<string, string> = {};
  for (const g of map.gangs) if (used.has(g.id)) gangIcons[g.id] = partOf("gang", g.id, g.icon);

  for (const m of map.markers) {
    if (!MARKER_TYPES.some((t) => t.id === m.type)) warnings.push(`Marker "${m.name || m.id}" has a kind the game may not know (${m.type}).`);
    const [x, y] = m.position;
    if (x < map.bounds.min[0] || x > map.bounds.max[0] || y < map.bounds.min[1] || y > map.bounds.max[1]) {
      warnings.push(`Marker "${m.name || m.id}" lies outside the map's bounds: the game's cursor cannot reach it.`);
    }
  }
  if (!map.models.length) warnings.push("The map has no models: its screen will show an empty map.");

  // Where the map opens: its first fast travel marker, else the middle of its districts' ground,
  // else the middle of its bounds.
  const travelPin = map.markers.find((m) => m.type === "FastTravelVariant");
  const mid: Vec3 = [(map.bounds.min[0] + map.bounds.max[0]) / 2, (map.bounds.min[1] + map.bounds.max[1]) / 2, 0];
  let open: Vec3 = travelPin ? [...travelPin.position] : mid;
  if (!travelPin && districts.length) {
    const pts = districts.flatMap((d) => d.outline);
    const c: Vec2 = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    open = [c[0], c[1], 0];
  }

  const rows = Math.max(1, Math.ceil(parts.length / ATLAS_COLUMNS));
  return {
    id,
    name: map.name,
    dir,
    entity: `${dir}${id}_3dmap_view.ent`,
    widget: `${dir}${id}_world_map.inkwidget`,
    menu: `edgemap_${id}`,
    root: `EDGEmap_${id}`,
    settings: `WorldMap.EDGEmap_${id}`,
    atlas: `${dir}${id}_icons.inkatlas`,
    atlasTexture: `${dir}${id}_icons.xbm`,
    origin: map.origin,
    travel: map.travel,
    groundTag: map.travel && map.spawnedGround ? groundTag(id) : "",
    open,
    districts,
    gangIcons,
    parts,
    sheet: { width: ATLAS_CELL * ATLAS_COLUMNS, height: pow2(rows * ATLAS_CELL) },
    warnings,
  };
}

/** A part's place on the sheet as the atlas file wants it: fractions of the sheet. */
export function partUv(p: AtlasPart, sheet: { width: number; height: number }): { left: number; right: number; top: number; bottom: number } {
  return {
    left: (p.column * ATLAS_CELL) / sheet.width,
    right: ((p.column + 1) * ATLAS_CELL) / sheet.width,
    top: (p.row * ATLAS_CELL) / sheet.height,
    bottom: ((p.row + 1) * ATLAS_CELL) / sheet.height,
  };
}
