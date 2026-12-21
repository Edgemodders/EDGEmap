// The Properties view's page: the sheet of the selected item. A field is sent as a patch when it
// is left or Enter is pressed (a colour as it is picked), so one change is one step of undo.
import type { District, Gang, MapFile, MapModel, Marker, Selection } from "../model";
import type { MarkerGroup, MarkerType } from "../markerTypes";
import { PROPS_CSS } from "./style";
import { keepHits, showHits } from "./hit";

declare function acquireVsCodeApi(): { postMessage(m: unknown): void };
const vscode = acquireVsCodeApi();
const send = (m: unknown) => vscode.postMessage(m);

interface Show {
  selection: Selection | null;
  item: unknown;
  map: MapFile | null;
  error: string | null;
  pictures: Record<string, string>;
  markerTypes: MarkerType[];
  markerGroups: MarkerGroup[];
  modelKinds: string[];
}

const style = document.createElement("style");
style.textContent = PROPS_CSS;
document.head.appendChild(style);
showHits();
const root = document.createElement("div");
document.body.appendChild(root);

let shownKey = "";
let state: Show | undefined;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) e.className = cls;
  Object.assign(e, rest);
  for (const c of children) e.append(c);
  return e;
}

function patch(change: Record<string, unknown>): void {
  if (state?.selection) send({ type: "patch", selection: state.selection, patch: change });
}

function text(label: string, field: string, value: string, opts: { area?: boolean; hint?: string } = {}): HTMLElement {
  const input = opts.area ? el("textarea", { value }) : el("input", { type: "text", value });
  input.dataset.field = field;
  input.addEventListener("change", () => patch({ [field]: input.value }));
  if (!opts.area) input.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") input.blur(); });
  return el("div", {}, el("label", {}, label), input, ...(opts.hint ? [el("div", { class: "hint" }, opts.hint)] : []));
}

function numbers(label: string, field: string, values: number[], names: string[]): HTMLElement {
  const row = el("div", { class: "row" });
  const inputs: HTMLInputElement[] = [];
  values.forEach((v, i) => {
    const input = el("input", { type: "number", value: String(v), step: "any" });
    input.dataset.field = `${field}.${i}`;
    input.addEventListener("change", () => {
      const next = inputs.map((x) => Number(x.value));
      if (next.every((n) => Number.isFinite(n))) patch({ [field]: values.length === 1 ? next[0] : next });
    });
    inputs.push(input);
    row.append(el("div", { class: "axis" }, el("span", {}, names[i]), input));
  });
  return el("div", {}, el("label", {}, label), row);
}

function iconRow(icon: string, pictures: Record<string, string>): HTMLElement {
  const pic = el("div", { class: "pic" });
  if (pictures[icon]) pic.append(el("img", { src: pictures[icon] }));
  const sel = state!.selection;
  const choose = el("button", {}, icon ? "Change..." : "Choose...");
  choose.addEventListener("click", () => send({ type: "command", command: "edgemap.pickIcon", args: [sel] }));
  const buttons = el("div", { class: "buttons" }, choose);
  if (icon) {
    const clear = el("button", {}, "Remove");
    clear.addEventListener("click", () => send({ type: "command", command: "edgemap.clearIcon", args: [sel] }));
    buttons.append(clear);
  }
  const missing = icon && !pictures[icon];
  return el("div", {}, el("label", {}, "Icon"), el("div", { class: "icon" }, pic, el("div", {}, el("div", { class: missing ? "path bad" : "path" }, icon ? (missing ? `Not found or not a picture: ${icon}` : icon) : "None"), buttons)));
}

function removeButton(label: string): HTMLElement {
  const b = el("button", { class: "danger" }, label);
  b.addEventListener("click", () => send({ type: "command", command: "edgemap.remove", args: [state!.selection] }));
  return b;
}

function travelRow(travel: boolean): HTMLElement {
  const box = el("input", { type: "checkbox", checked: travel });
  box.addEventListener("change", () => patch({ travel: box.checked }));
  return el("div", {},
    el("div", { class: "checks" }, el("label", {}, box, "V can stand in this place")),
    el("div", { class: "hint" }, "On: V's own marker shows on this map while V is there, and a click on one of its fast travel markers takes V to it. Leave it off for a map with no ground to stand on."),
  );
}

function groundRow(map: MapFile): HTMLElement {
  const box = el("input", { type: "checkbox", checked: map.spawnedGround, disabled: !map.travel });
  box.addEventListener("change", () => patch({ spawnedGround: box.checked }));
  return el("div", {},
    el("div", { class: "checks" }, el("label", {}, box, "The ground is spawned by a mod")),
    el("div", { class: "hint" }, `On: a fast travel marker takes V in only once the ground is in the world, and shows a message otherwise, so V never falls through an empty place. The mod that spawns the ground gives it the tag edgemap_${map.id}_ground. Leave it off when the ground is part of the game world itself.`),
  );
}

function addToProject(): HTMLElement {
  const b = el("button", { class: "main" }, "Add to Project");
  b.addEventListener("click", () => send({ type: "command", command: "edgemap.addToProject", args: [] }));
  return el("div", { class: "buttons" }, b);
}

function mapSheet(map: MapFile): HTMLElement[] {
  return [
    el("h2", {}, "Map"),
    text("Name", "name", map.name, { hint: "As the game's Maps list will show it." }),
    text("Id", "id", map.id, { hint: "Names the map's files in the mod: lowercase letters, digits and _." }),
    numbers("Ground, south-west corner", "bounds.min", map.bounds.min, ["X", "Y"]),
    numbers("Ground, north-east corner", "bounds.max", map.bounds.max, ["X", "Y"]),
    el("h3", {}, "In the game"),
    numbers("Place in the world", "origin", map.origin, ["X", "Y", "Z"]),
    el("div", { class: "hint" }, "Where the map's own 0, 0, 0 sits in the game world. Add to Project moves the whole map by it. 0, 0, 0 lays the map over Night City's place."),
    travelRow(map.travel),
    groundRow(map),
    addToProject(),
    el("div", { class: "hint" }, `${map.models.length} model(s), ${map.markers.length} marker(s), ${map.districts.length} district(s), ${map.gangs.length} gang(s).`),
  ];
}

function modelSheet(m: MapModel, s: Show): HTMLElement[] {
  const kind = el("select");
  for (const k of s.modelKinds) kind.append(el("option", { value: k, selected: k === m.kind }, k === "auto" ? "By its name" : k[0].toUpperCase() + k.slice(1)));
  kind.addEventListener("change", () => patch({ kind: kind.value }));
  return [
    el("h2", {}, "Model"),
    el("label", {}, "File"),
    el("div", { class: "hint" }, m.file),
    el("label", {}, "Drawn as"),
    kind,
    numbers("Position", "position", m.position, ["X", "Y", "Z"]),
    numbers("Turned, degrees", "rotation", [m.rotation], [""]),
    numbers("Scale", "scale", [m.scale], [""]),
    removeButton("Remove from the map"),
  ];
}

function markerSheet(m: Marker, s: Show): HTMLElement[] {
  const type = el("select");
  for (const g of s.markerGroups) {
    const group = el("optgroup", { label: g.name });
    for (const t of s.markerTypes) if (t.group === g.id) group.append(el("option", { value: t.id, selected: t.id === m.type }, t.name));
    type.append(group);
  }
  if (!s.markerTypes.some((t) => t.id === m.type)) type.append(el("option", { value: m.type, selected: true }, m.type));
  type.addEventListener("change", () => patch({ type: type.value }));
  return [
    el("h2", {}, "Marker"),
    text("Name", "name", m.name),
    el("label", {}, "Kind"),
    type,
    text("Description", "description", m.description, { area: true }),
    numbers("Position", "position", m.position, ["X", "Y", "Z"]),
    removeButton("Remove the marker"),
  ];
}

function districtSheet(d: District, s: Show): HTMLElement[] {
  const color = el("input", { type: "color", value: d.color });
  color.addEventListener("change", () => patch({ color: color.value }));
  const checks = el("div", { class: "checks" });
  for (const g of s.map?.gangs ?? []) {
    const box = el("input", { type: "checkbox", checked: d.gangs.includes(g.id) });
    box.addEventListener("change", () => send({ type: "gangInDistrict", district: d.id, gang: g.id, inIt: box.checked }));
    checks.append(el("label", {}, box, g.name || g.id));
  }
  if (!s.map?.gangs.length) checks.append(el("div", { class: "hint" }, "The map has no gangs yet."));
  const add = el("button", {}, "Add a gang...");
  add.addEventListener("click", () => send({ type: "command", command: "edgemap.addGangToDistrict", args: [s.selection] }));
  return [
    el("h2", {}, "District"),
    text("Name", "name", d.name),
    el("label", {}, "Outline colour"),
    el("div", { class: "row" }, color, el("div", { class: "hint" }, d.outline.length >= 3 ? `${d.outline.length} corners. Drag them on the map; right-click one to remove it.` : "No outline yet.")),
    iconRow(d.icon, s.pictures),
    el("h3", {}, "Gangs and factions here"),
    checks,
    el("div", { class: "buttons" }, add),
    removeButton("Remove the district"),
  ];
}

function gangSheet(g: Gang, s: Show): HTMLElement[] {
  const where = (s.map?.districts ?? []).filter((d) => d.gangs.includes(g.id)).map((d) => d.name || d.id);
  return [
    el("h2", {}, "Gang or faction"),
    text("Name", "name", g.name),
    iconRow(g.icon, s.pictures),
    el("div", { class: "hint" }, where.length ? `Operates in: ${where.join(", ")}.` : "In no district yet: tick it in a district's sheet."),
    removeButton("Remove from the map"),
  ];
}

function render(s: Show): void {
  state = s;
  // The same item again (a change of ours came back): keep the field being typed in.
  const key = s.selection ? `${s.selection.kind}:${s.selection.id}` : "";
  const active = document.activeElement as HTMLElement | null;
  const field = key === shownKey ? active?.dataset?.field : undefined;
  shownKey = key;
  root.replaceChildren();
  if (s.error) root.append(el("div", { class: "hint bad" }, `The map's file has a fault: ${s.error}`));
  if (!s.map || !s.selection) {
    root.append(el("div", { class: "hint" }, "Open a map to see its properties here."));
    return;
  }
  if (!s.item) {
    root.append(el("div", { class: "hint" }, "Nothing selected."));
    return;
  }
  let nodes: HTMLElement[];
  switch (s.selection.kind) {
    case "map": {
      // bounds.min and bounds.max are written together, as one `bounds` field.
      nodes = mapSheet(s.item as MapFile);
      break;
    }
    case "model": nodes = modelSheet(s.item as MapModel, s); break;
    case "marker": nodes = markerSheet(s.item as Marker, s); break;
    case "district": nodes = districtSheet(s.item as District, s); break;
    case "gang": nodes = gangSheet(s.item as Gang, s); break;
  }
  root.append(...nodes);
  // A click's change comes back as a new sheet: the button clicked keeps its flash.
  keepHits(root);
  if (field) (root.querySelector(`[data-field="${field}"]`) as HTMLElement | null)?.focus();
}

window.addEventListener("message", (e) => {
  if (e.data?.type === "show") render(e.data as Show);
});
send({ type: "ready" });
