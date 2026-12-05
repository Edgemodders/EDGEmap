// The game's own files, changed for a map. Each function takes a file as WolvenKit's JSON (read
// through REDbridge from the modder's own game) and changes it in place: the repo holds no game
// file, only what to change in one.
//
// Every step here was first done by hand for the Hong Kong map and proven in the game (REDnode's
// docs/maps.md, spikes MP1, MP5, MD1 to MD3).
import type { PartKind } from "../kinds";
import type { BakePlan } from "./plan";
import { partUv } from "./plan";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

export class GameFileError extends Error {}

const val = (v: Json): Json => (v && typeof v === "object" && "$value" in v ? v.$value : v);
const cname = (v: string): Json => ({ $type: "CName", $storage: "string", $value: v });
const resPath = (p: string): Json => ({ $type: "ResourcePath", $storage: "string", $value: p });
const ref = (p: string, flags = "Default"): Json => ({ DepotPath: resPath(p), Flags: flags });
const color = (r: number, g: number, b: number, a: number): Json => ({ $type: "Color", Color: { $type: "Color", Alpha: a, Blue: b, Green: g, Red: r } });
const float = (k: string, v: number): Json => ({ $type: "Float", [k]: v });
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function rootOf(file: Json, what: string): Json {
  const r = file?.Data?.RootChunk;
  if (!r) throw new GameFileError(`${what} is not a game file's JSON`);
  return r;
}

// ---- game paths

export const GAME = {
  entity: "base\\entities\\cameras\\3dmap\\3dmap_view.ent",
  widget: "base\\gameplay\\gui\\fullscreen\\world_map\\world_map.inkwidget",
  menu: "base\\gameplay\\gui\\fullscreen\\menu.inkmenu",
  atlas: "base\\gameplay\\gui\\common\\icons\\district_icons.inkatlas",
  /** A small mesh of the game's map, the starting point of each new mesh. */
  meshTemplate: "base\\entities\\cameras\\3dmap\\3dmap_obelisk.mesh",
};

// ---- meshes: the game's map materials

const SOLID = "base\\materials\\3d_map_solid.mt";

function instance(base: string, values: Json[] = []): Json {
  return {
    $type: "CMaterialInstance",
    audioTag: cname("None"),
    baseMaterial: ref(base),
    cookingPlatform: "PLATFORM_None",
    enableMask: 0,
    metadata: null,
    resourceVersion: 4,
    values,
  };
}

/** A kind's materials (name, instance) and appearances (name to material). */
function look(kind: PartKind, id: string): { mats: [string, Json][]; apps: Record<string, string> } {
  const n = `${id}_${kind}`;
  switch (kind) {
    case "terrain":
      return { mats: [[n, instance("base\\entities\\cameras\\3dmap\\3dmap_terrain.mi")]], apps: { default: n } };
    case "water":
      return { mats: [[n, instance("base\\entities\\cameras\\3dmap\\3dmap_water.mi")]], apps: { default: n } };
    case "roads":
      // The game draws its roads twice: flat cyan, and again see-through on top.
      return {
        mats: [
          [n, instance(SOLID, [color(28, 179, 191, 255)])],
          [`${n}_seethrough`, instance(SOLID, [float("AdditiveAlphaBlend", 1), float("RenderOnTop", 1), color(255, 0, 0, 70)])],
        ],
        apps: { default: n, SeeThrough: `${n}_seethrough` },
      };
    case "paths":
      return { mats: [[n, instance(SOLID, [color(18, 96, 108, 255)])]], apps: { default: n } };
    case "buildings":
      // The material of the game's own landmarks. (The flat pink one read too bright in the game.)
      return { mats: [[n, instance("base\\entities\\cameras\\3dmap\\3dmap_mesh_static.mi")]], apps: { default: n } };
  }
}

/** Gives a freshly imported mesh the game's map materials for its kind. Answers its submesh count. */
export function setMeshLook(file: Json, kind: PartKind, id: string): number {
  const r = rootOf(file, "The mesh");
  const chunks: number = r.renderResourceBlob?.Data?.header?.renderChunkInfos?.length ?? 0;
  if (!chunks) throw new GameFileError("the imported mesh has no submeshes");
  const plan = look(kind, id);
  r.materialEntries = plan.mats.map(([name], i) => ({ $type: "CMeshMaterialEntry", index: i, isLocalInstance: 1, name: cname(name) }));
  r.localMaterialBuffer.materials = plan.mats.map(([, m]) => m);
  r.localMaterialBuffer.rawData.Data.Files = plan.mats.map(([, m]) => ({ Version: 195, BuildVersion: 0, RootChunk: m, EmbeddedFiles: [] }));
  r.localMaterialBuffer.rawDataHeaders = [];
  // The template's own collision body has no place here.
  r.parameters = [];
  r.appearances = [];
  // Handle ids must stay unique in the file: number the appearances past every id still in it.
  let top = -1;
  JSON.stringify(r, (k, v) => {
    if (k === "HandleId") top = Math.max(top, Number(v));
    return v;
  });
  r.appearances = Object.entries(plan.apps).map(([app, mat], i) => ({
    HandleId: String(top + 1 + i),
    Data: { $type: "meshMeshAppearance", chunkMaterials: Array.from({ length: chunks }, () => cname(mat)), name: cname(app), tags: [] },
  }));
  return chunks;
}

// ---- the map entity

/** How far each kind is lifted, in metres, so flat layers do not fight the terrain for depth. */
const LIFT: Record<PartKind, number> = { terrain: 0, water: 1, paths: 1.5, roads: 2, buildings: 0 };

const bits = (m: number): Json => ({ $type: "FixedPoint", Bits: Math.round(m * 131072) });

/**
 * The game's map entity, made the map's: Night City's visible meshes hidden, its district areas
 * lowered out of the cursor's reach, the map's meshes added at its place in the world, and its
 * districts' areas tied to the districts they borrow.
 */
export function makeEntity(file: Json, plan: BakePlan, meshes: { name: string; kind: PartKind }[]): void {
  const r = rootOf(file, "The map entity");
  const [ox, oy, oz] = plan.origin;
  // Kept visible: the 3D pin bulb and the game's own workaround box.
  const keep = new Set(["mappin_geo", "HACK_CYB-554585"]);
  let template: Json;
  for (const c of r.components) {
    if (c.$type !== "entMeshComponent") continue;
    if (val(c.name) === "obelisk") template = c;
    if (!keep.has(val(c.name))) c.chunkMask = "0";
  }
  if (!template) throw new GameFileError("the game's map entity has no obelisk part to copy: this game version's map is laid out differently");

  // Night City's district areas hang from this transform. Lowered 15 km, the cursor never enters
  // them, so no Night City district is named over the map. (A FixedPoint holds about 16 km.)
  const lowered = r.components.filter((c: Json) => val(c.name) === "Transform5641");
  if (lowered.length !== 1) throw new GameFileError("the game's map entity has no Transform5641: this game version's map is laid out differently");
  lowered[0].localTransform.Position.z = bits(-15000);

  const parts: [string, string, string, number][] = [];
  for (const m of meshes) {
    parts.push([m.name, m.name, "default", LIFT[m.kind]]);
    if (m.kind === "roads") parts.push([`${m.name}_seethrough`, m.name, "SeeThrough", LIFT.roads]);
  }
  parts.forEach(([name, mesh, appearance, lift], i) => {
    const c = clone(template);
    c.name = cname(name);
    c.id = String(4200000000000000000n + BigInt(i + 1) * 1000000007n);
    c.parentTransform = null;
    c.localTransform = {
      $type: "WorldTransform",
      Orientation: { $type: "Quaternion", i: 0, j: 0, k: 0, r: 1 },
      Position: { $type: "WorldPosition", x: bits(ox), y: bits(oy), z: bits(oz + lift) },
    };
    c.mesh = ref(`${plan.dir}${mesh}.mesh`);
    c.meshAppearance = cname(appearance);
    c.forceLODLevel = -1;
    c.castShadows = "Never";
    c.castLocalShadows = "Never";
    c.castRayTracedGlobalShadows = "Never";
    c.chunkMask = "18446744073709551615";
    c.visualScale = { $type: "Vector3", X: 1, Y: 1, Z: 1 };
    r.components.push(c);
  });
  for (const m of meshes) r.resolvedDependencies.push(ref(`${plan.dir}${m.name}.mesh`, "Soft"));

  const trigger = r.components.find((c: Json) => val(c.name) === "city_center_trigger");
  if (plan.districts.length && !trigger) throw new GameFileError("the game's map entity has no city_center_trigger: this game version's map is laid out differently");
  // Handle ids must be unique across the file: the districts' outlines start past every one in it.
  let top = 499;
  JSON.stringify(r, (k, v) => {
    if (k === "HandleId") top = Math.max(top, Number(v));
    return v;
  });
  const districts: Json[] = [];
  plan.districts.forEach((d, i) => {
    const t = clone(trigger);
    const name = `edgemap_${plan.id}_${d.district.id}_trigger`;
    t.name = cname(name);
    t.id = String(4300000000000000000n + BigInt(i + 1) * 1000000007n);
    t.parentTransform = null;
    t.outline = {
      HandleId: String(top + 1 + i),
      Data: {
        $type: "AreaShapeOutline",
        buffer: "",
        height: 1300,
        points: d.outline.map(([x, y]) => ({ $type: "Vector3", X: x + ox, Y: y + oy, Z: -100 + oz })),
      },
    };
    r.components.push(t);
    districts.push({ $type: "gameuiDistrictTriggerData", district: d.slot, triggerName: cname(name) });
  });
  // The game object's list ties each district to its area: only the map's now. It is stored in
  // the entity and again in the compiled data.
  r.entity.Data.districts = districts;
  r.compiledData.Data.Chunks[0].districts = clone(districts);

  const ids: string[] = [];
  JSON.stringify(r.components, (k, v) => {
    if (k === "HandleId") ids.push(v);
    return v;
  });
  if (new Set(ids).size !== ids.length) throw new GameFileError("the map entity came out with a handle id used twice");
}

// ---- the map screen and its menu entry

/**
 * The game's map screen, made the map's: its preview spawns the map's entity, its camera reads
 * the map's settings, its root widget carries the map's name (scripts tell the screen by it), and
 * the GPS lines are hidden (the game draws them along Night City's roads).
 */
export function makeScreen(file: Json, plan: BakePlan): void {
  const r = rootOf(file, "The map screen");
  const hide = new Set(["GPSPathContainer"]);
  const counts = { view: 0, root: 0, settings: 0, hidden: 0 };
  const walk = (v: Json): void => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      for (const x of v) walk(x);
      return;
    }
    if (v.$type === "gameuiWorldMapMenuGameController" && v.settingsRecordID) {
      v.settingsRecordID = { $type: "TweakDBID", $storage: "string", $value: plan.settings };
      counts.settings++;
    }
    if (v.$type === "gameuiWorldMapPreviewGameController" && v.viewTemplate) {
      v.viewTemplate.DepotPath = resPath(plan.entity);
      counts.view++;
    }
    if (typeof v.$type === "string" && /^ink.*Widget$/.test(v.$type) && v.name) {
      const name = val(v.name);
      if (hide.has(name)) {
        v.visible = 0;
        counts.hidden++;
      }
      if (name === "WorldMapRoot") {
        v.name = cname(plan.root);
        counts.root++;
      }
    }
    for (const k of Object.keys(v)) walk(v[k]);
  };
  const item = (name: string): Json => {
    const found = r.libraryItems?.find((i: Json) => val(i.name) === name);
    if (!found) throw new GameFileError(`the game's map screen has no ${name} item: this game version's screen is laid out differently`);
    return found;
  };
  // Each library item is stored twice (package and packageData): both are changed alike.
  for (const it of [item("Root"), item("EntityPreview")]) {
    walk(it.package);
    walk(it.packageData);
  }
  if (counts.view !== 2 || counts.root !== 2 || counts.hidden !== 2 || counts.settings < 1) {
    throw new GameFileError(`the game's map screen is not shaped as expected (${JSON.stringify(counts)}): this game version's screen is laid out differently`);
  }
}

/** The game's menu list with the map's entry: a copy of the world map's, naming the map's screen. An entry already there is replaced. */
export function addMenuEntry(file: Json, plan: BakePlan): number {
  const r = rootOf(file, "The menu list");
  const world = r.menusEntries?.find((e: Json) => val(e.name) === "world_map");
  if (!world) throw new GameFileError("the game's menu list has no world_map entry");
  r.menusEntries = r.menusEntries.filter((e: Json) => val(e.name) !== plan.menu);
  const entry = clone(world);
  entry.name = cname(plan.menu);
  entry.menuWidget.DepotPath = resPath(plan.widget);
  r.menusEntries.push(entry);
  return r.menusEntries.length;
}

/** The entries of a menu list that EDGEmap made: their names. */
export function mapMenuEntries(file: Json): string[] {
  const r = rootOf(file, "The menu list");
  return (r.menusEntries ?? []).map((e: Json) => String(val(e.name))).filter((n: string) => n.startsWith("edgemap_"));
}

// ---- the icon atlas

/** The game's district icon atlas, made the map's: every slot names the map's texture and holds its parts. */
export function makeAtlas(file: Json, plan: BakePlan): void {
  const r = rootOf(file, "The icon atlas");
  const sample = r.slots?.Elements?.[0]?.parts?.[0];
  if (!sample) throw new GameFileError("the game's district icon atlas has no part to copy");
  const made = plan.parts.map((p) => {
    const part = clone(sample);
    const uv = partUv(p, plan.sheet);
    part.partName = cname(p.part);
    part.clippingRectInUVCoords = { ...part.clippingRectInUVCoords, Left: uv.left, Right: uv.right, Top: uv.top, Bottom: uv.bottom };
    return part;
  });
  for (const slot of r.slots.Elements) {
    // A slot with no texture stays empty, as in the game's file.
    const path = val(slot.texture?.DepotPath);
    const has = path !== "0" && path !== 0 && path !== undefined && path !== "";
    slot.parts = has ? clone(made) : [];
    if (has) slot.texture.DepotPath = resPath(plan.atlasTexture);
  }
}
