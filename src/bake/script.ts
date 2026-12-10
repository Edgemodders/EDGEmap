// The text files of a bake: the map's own script (it adds the map to the framework's list), and
// the camera settings for TweakXL. The framework's script, the same for every map, is
// framework/scripts/EDGEmap.reds.
import type { MapFile } from "../model";
import type { BakePlan } from "./plan";

/** A redscript text literal. One wrong character here would stop every script in the game. */
export function redString(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r" || code < 0x20 || code === 0x7f) out += "";
    else out += ch;
  }
  return `"${out}"`;
}

/** A redscript Float literal: always with a decimal point, never an exponent. */
export function redFloat(v: number): string {
  const n = Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0;
  const s = n.toFixed(3).replace(/0+$/, "").replace(/\.$/, ".0");
  return s === "-0.0" ? "0.0" : s;
}

const resRef = (path: string): string => `r"${path.replace(/\\/g, "\\\\")}"`;
const cname = (name: string): string => (name ? `n"${name}"` : `n"None"`);

export function mapScript(map: MapFile, plan: BakePlan): string {
  const L: string[] = [];
  L.push(`// Written by EDGEmap's Add to Project from ${map.id}.edgemap.json. Do not edit by hand:`);
  L.push("// the next Add to Project writes it again.");
  L.push("");
  L.push(`module EDGEmap.Map_${map.id}`);
  L.push("");
  L.push("import EDGEmap.*");
  L.push("");
  L.push(`public abstract class EDGEmap_${map.id} {`);
  L.push("  public static func Def() -> ref<EDGEmapDef> {");
  L.push("  let map = new EDGEmapDef();");
  L.push(`  map.id = ${redString(map.id)};`);
  L.push(`  map.name = ${redString(map.name)};`);
  L.push(`  map.root = ${cname(plan.root)};`);
  L.push(`  map.menu = ${cname(plan.menu)};`);
  L.push(`  map.atlas = ${resRef(plan.atlas)};`);
  L.push(`  map.originX = ${redFloat(plan.origin[0])};`);
  L.push(`  map.originY = ${redFloat(plan.origin[1])};`);
  L.push(`  map.originZ = ${redFloat(plan.origin[2])};`);
  L.push(`  map.minX = ${redFloat(map.bounds.min[0])};`);
  L.push(`  map.minY = ${redFloat(map.bounds.min[1])};`);
  L.push(`  map.maxX = ${redFloat(map.bounds.max[0])};`);
  L.push(`  map.maxY = ${redFloat(map.bounds.max[1])};`);
  L.push(`  map.openX = ${redFloat(plan.open[0])};`);
  L.push(`  map.openY = ${redFloat(plan.open[1])};`);
  L.push(`  map.openZ = ${redFloat(plan.open[2])};`);
  L.push(`  map.travel = ${plan.travel ? "true" : "false"};`);
  if (plan.groundTag) L.push(`  map.groundTag = n"${plan.groundTag}";`);
  if (map.markers.length) {
    L.push("  let pin: ref<EDGEmapPin>;");
    for (const m of map.markers) {
      L.push("  pin = new EDGEmapPin();");
      L.push(`  pin.variant = ${redString(m.type.replace(/[^A-Za-z0-9_]/g, ""))};`);
      L.push(`  pin.x = ${redFloat(m.position[0])};`);
      L.push(`  pin.y = ${redFloat(m.position[1])};`);
      L.push(`  pin.z = ${redFloat(m.position[2])};`);
      L.push(`  pin.title = ${redString(m.name)};`);
      L.push(`  pin.text = ${redString(m.description)};`);
      L.push("  ArrayPush(map.pins, pin);");
    }
  }
  if (plan.districts.length) {
    L.push("  let district: ref<EDGEmapDistrict>;");
    if (plan.districts.some((d) => d.district.gangs.length)) L.push("  let gang: ref<EDGEmapGang>;");
    for (const d of plan.districts) {
      L.push("  district = new EDGEmapDistrict();");
      L.push(`  district.slot = gamedataDistrict.${d.slot};`);
      L.push(`  district.name = ${redString(d.district.name)};`);
      L.push(`  district.icon = ${cname(d.icon)};`);
      for (const gid of d.district.gangs) {
        const g = map.gangs.find((x) => x.id === gid);
        if (!g) continue;
        L.push("  gang = new EDGEmapGang();");
        L.push(`  gang.name = ${redString(g.name)};`);
        L.push("  gang.atlas = map.atlas;");
        L.push(`  gang.icon = ${cname(plan.gangIcons[gid] ?? "")};`);
        L.push("  ArrayPush(district.gangs, gang);");
      }
      L.push("  ArrayPush(map.districts, district);");
    }
  }
  L.push("  return map;");
  L.push("  }");
  L.push("}");
  L.push("");
  L.push("// The map joins the framework's list as the player enters the game: at every start and load.");
  L.push("@wrapMethod(PlayerPuppet)");
  L.push("protected cb func OnGameAttached() -> Bool {");
  L.push("  let result = wrappedMethod();");
  L.push("  let maps = EDGEmapSystem.Get();");
  L.push("  if IsDefined(maps) {");
  L.push(`    maps.Add(EDGEmap_${map.id}.Def());`);
  L.push("  };");
  L.push("  return result;");
  L.push("}");
  L.push("");
  return L.join("\n");
}

/** The map camera's settings: the game's own, with the cursor's bounds round the map's place. */
export function tweakYaml(map: MapFile, plan: BakePlan): string {
  const n = (v: number) => String(Math.round(v));
  const [ox, oy] = plan.origin;
  return [
    `# Written by EDGEmap's Add to Project: the map camera's settings for "${map.name.replace(/[\r\n]/g, " ")}" (TweakXL).`,
    "# The game's own settings with the cursor's bounds round the map's place in the world.",
    `${plan.settings}:`,
    "  $base: WorldMap.DefaultSettings",
    `  cursorBoundaryMin: { x: ${n(map.bounds.min[0] + ox)}, y: ${n(map.bounds.min[1] + oy)} }`,
    `  cursorBoundaryMax: { x: ${n(map.bounds.max[0] + ox)}, y: ${n(map.bounds.max[1] + oy)} }`,
    "",
  ].join("\n");
}
