// The map editor's page. It draws the map's ground (a plane the size of the game's map), the
// loaded models in the game map's look, the markers and the districts, and sends every change to
// the extension, which writes it into the document. The page keeps no map of its own: what it
// shows is the last `doc` message.
//
// The scene uses the game's axes: x east, y north, z up, in metres.
import * as THREE from "three";
import { DROP_HEIGHT, dropPosition } from "../markerDrop";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import type { District, MapFile, MapModel, Marker, ModelKind, Selection, Vec2, Vec3 } from "../model";
import { districtAt, newMap } from "../model";
import { groupOfType, markerType } from "../markerTypes";
import { partKind } from "../kinds";
import { MAP_CSS } from "./style";
import { showHits } from "./hit";

declare function acquireVsCodeApi(): { postMessage(m: unknown): void; getState(): any; setState(s: unknown): void };
const vscode = acquireVsCodeApi();
const send = (m: unknown) => vscode.postMessage(m);

type Mode = { kind: "idle" } | { kind: "placeMarker"; markerType: string } | { kind: "drawDistrict" };

// ---- the game map's look. The building, road and path colours are the ones the game's own map
// materials carry; terrain, water and the lighting are matched by eye (the game's are in shaders).
const LOOK = {
  background: 0x0b0608,
  buildings: new THREE.Color(0.949, 0.569, 0.612),
  roads: new THREE.Color(28 / 255, 179 / 255, 191 / 255),
  roadsThrough: new THREE.Color(1, 0, 0),
  paths: new THREE.Color(18 / 255, 96 / 255, 108 / 255),
  terrain: new THREE.Color(0x2b1219),
  water: new THREE.Color(0x0a1820),
  ground: new THREE.Color(0x12080b),
  grid: new THREE.Color(0xf2919c),
};

// ---- page

const style = document.createElement("style");
style.textContent = MAP_CSS;
document.head.appendChild(style);
showHits();
document.body.innerHTML = `
<canvas id="view"></canvas>
<div id="overlay"></div>
<div id="toolbar">
  <button data-command="edgemap.addMarker" title="Add a marker: pick its kind, then click the map">Marker</button>
  <button data-command="edgemap.drawDistrict" title="Draw a district's outline, seen from above">District</button>
  <button data-command="edgemap.loadModel" title="Load a GLB model as the map">Load model</button>
  <span class="gap"></span>
  <button id="top" title="Look straight down, north up">Top-down</button>
  <button id="fit" title="Show the whole map">Fit</button>
  <span class="gap"></span>
  <button data-command="edgemap.addToProject" class="main" title="Bake the map into its mod project: its meshes, its screen, its markers, districts and gangs">Add to Project</button>
</div>
<div id="banner" hidden></div>
<div id="error" hidden></div>
<div id="coords"></div>
<div id="notes"></div>`;
const canvas = document.getElementById("view") as HTMLCanvasElement;
const overlay = document.getElementById("overlay")!;
const banner = document.getElementById("banner")!;
const errorBox = document.getElementById("error")!;
const coords = document.getElementById("coords")!;
const notes = document.getElementById("notes")!;
const topButton = document.getElementById("top")!;

for (const b of document.querySelectorAll<HTMLButtonElement>("#toolbar button[data-command]")) {
  b.addEventListener("click", () => send({ type: "command", command: b.dataset.command }));
}

// ---- scene

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(LOOK.background);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(25, 1, 10, 100000);
camera.up.set(0, 0, 1);
const modelsRoot = new THREE.Group();
const districtsRoot = new THREE.Group();
scene.add(modelsRoot, districtsRoot);

const saved = vscode.getState()?.rig;
const rig = { x: 275, y: -1150, dist: 30000, pitch: 55, yaw: 0, top: false, ...(saved ?? {}) };
let needsRender = true;
const lineMaterials = new Set<LineMaterial>();

function applyCamera(): void {
  const p = THREE.MathUtils.degToRad(rig.top ? 89.99 : rig.pitch);
  const yw = THREE.MathUtils.degToRad(rig.top ? 0 : rig.yaw);
  const h = rig.dist * Math.cos(p);
  camera.position.set(rig.x - h * Math.sin(yw), rig.y - h * Math.cos(yw), rig.dist * Math.sin(p));
  camera.lookAt(rig.x, rig.y, 0);
  camera.near = Math.max(1, rig.dist / 500);
  camera.far = rig.dist * 6 + 60000;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  topButton.classList.toggle("on", rig.top);
  vscode.setState({ rig });
  tellView();
  needsRender = true;
}

// The view is kept on this PC for the next time the map is opened: told to the extension a moment
// after the camera rests, and not before the map has arrived (its kept view comes just before it).
let mapArrived = false;
let viewTimer: ReturnType<typeof setTimeout> | undefined;
function tellView(): void {
  if (!mapArrived) return;
  if (viewTimer) clearTimeout(viewTimer);
  viewTimer = setTimeout(() => send({ type: "view", view: { ...rig } }), 400);
}

function resize(): void {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  for (const m of lineMaterials) m.resolution.set(w, h);
  applyCamera();
}
window.addEventListener("resize", resize);

// ---- the ground: an empty plane with a grid, 100 m and 1 km

let ground: THREE.Mesh | undefined;
let border: Line2 | undefined;

function lineMaterial(color: THREE.ColorRepresentation, width: number, opacity = 1): LineMaterial {
  const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthTest: false });
  m.resolution.set(window.innerWidth, window.innerHeight);
  lineMaterials.add(m);
  return m;
}

function loop(points: Vec2[], z: number, close = true): number[] {
  const out: number[] = [];
  for (const p of points) out.push(p[0], p[1], z);
  if (close && points.length) out.push(points[0][0], points[0][1], z);
  return out;
}

function buildGround(map: MapFile): void {
  const [x0, y0] = map.bounds.min, [x1, y1] = map.bounds.max;
  if (ground) {
    scene.remove(ground);
    ground.geometry.dispose();
  }
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uBase: { value: LOOK.ground }, uGrid: { value: LOOK.grid } },
    vertexShader: `varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform vec3 uBase; uniform vec3 uGrid; varying vec2 vP;
      float grid(float step){
        vec2 q = vP / step; vec2 w = fwidth(q);
        vec2 g = abs(fract(q - 0.5) - 0.5) / max(w, vec2(1e-6));
        float fade = clamp(1.0 - max(w.x, w.y) * 3.0, 0.0, 1.0);
        return (1.0 - min(min(g.x, g.y), 1.0)) * fade;
      }
      void main(){
        vec3 c = uBase + uGrid * (grid(100.0) * 0.05 + grid(1000.0) * 0.12);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  ground = new THREE.Mesh(geo, mat);
  ground.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.5);
  scene.add(ground);

  if (border) {
    scene.remove(border);
    border.geometry.dispose();
  }
  const g = new LineGeometry();
  g.setPositions(loop([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0));
  border = new Line2(g, lineMaterial(LOOK.grid, 1.5, 0.55));
  border.renderOrder = 5;
  scene.add(border);
}

// ---- models, in the game map's look

function litMaterial(color: THREE.Color, lit: number, glow: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uLit: { value: lit }, uGlow: { value: glow } },
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uLit; uniform float uGlow; varying vec3 vW;
      void main(){
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        float l = abs(dot(n, normalize(vec3(-0.42, -0.38, 0.82))));
        float shade = mix(1.0, 0.16 + 0.84 * l, uLit);
        gl_FragColor = vec4(uColor * shade + uColor * uGlow, 1.0);
      }`,
  });
}

const MATERIALS: Record<Exclude<ModelKind, "auto">, THREE.Material> = {
  buildings: litMaterial(LOOK.buildings, 1, 0.06),
  terrain: litMaterial(LOOK.terrain, 1, 0.1),
  water: litMaterial(LOOK.water, 0.3, 0),
  roads: new THREE.MeshBasicMaterial({ color: LOOK.roads, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  paths: new THREE.MeshBasicMaterial({ color: LOOK.paths, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
};
// The game draws its roads a second time, faint, red and on top, so they show through buildings.
const ROADS_THROUGH = new THREE.MeshBasicMaterial({
  color: LOOK.roadsThrough, transparent: true, opacity: 70 / 255, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
});

interface Loaded {
  stamp: string;
  name: string;
  root: THREE.Group;
  /** The glTF scene, turned from its y-up to the game's z-up. */
  content: THREE.Object3D;
  meshes: THREE.Mesh[];
}
const loaded = new Map<string, Loaded>();
const gltf = new GLTFLoader();

function styleModel(model: MapModel, l: Loaded): void {
  for (const twin of l.root.children.filter((c) => c.userData.twin)) l.root.remove(twin);
  for (const mesh of l.meshes) {
    const matName = Array.isArray(mesh.userData.sourceMaterial) ? "" : String(mesh.userData.sourceMaterial ?? "");
    const kind = partKind(model.kind, l.name, `${mesh.name} ${matName}`);
    mesh.material = MATERIALS[kind];
    mesh.userData.kind = kind;
  }
  const roads = l.meshes.filter((m) => m.userData.kind === "roads");
  if (roads.length) {
    const twin = new THREE.Group();
    twin.userData.twin = true;
    l.content.updateMatrixWorld(true);
    l.root.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(l.root.matrixWorld).invert();
    for (const r of roads) {
      const t = new THREE.Mesh(r.geometry, ROADS_THROUGH);
      t.matrixAutoUpdate = false;
      t.matrix.multiplyMatrices(inverse, r.matrixWorld);
      t.renderOrder = 4;
      twin.add(t);
    }
    l.root.add(twin);
  }
}

function placeModel(model: MapModel, l: Loaded): void {
  l.root.position.set(...model.position);
  l.root.rotation.set(0, 0, THREE.MathUtils.degToRad(model.rotation));
  l.root.scale.setScalar(model.scale);
  l.root.updateMatrixWorld(true);
}

function syncModels(): void {
  const live = new Set(map.models.map((m) => m.id));
  for (const [id, l] of loaded) {
    if (live.has(id)) continue;
    modelsRoot.remove(l.root);
    for (const m of l.meshes) m.geometry.dispose();
    loaded.delete(id);
    note(id, "");
  }
  for (const m of map.models) {
    const l = loaded.get(m.id);
    if (!l) continue;
    placeModel(m, l);
    styleModel(m, l);
  }
  needsRender = true;
}

function onModel(id: string, stamp: string, name: string, data: Uint8Array): void {
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  gltf.parse(
    buffer,
    "",
    (result) => {
      const old = loaded.get(id);
      if (old) modelsRoot.remove(old.root);
      const root = new THREE.Group();
      const content = result.scene;
      content.rotation.x = Math.PI / 2;
      root.add(content);
      const meshes: THREE.Mesh[] = [];
      content.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const src = mesh.material as THREE.Material | THREE.Material[];
        mesh.userData.sourceMaterial = Array.isArray(src) ? src : src?.name;
        meshes.push(mesh);
      });
      const l: Loaded = { stamp, name, root, content, meshes };
      loaded.set(id, l);
      modelsRoot.add(root);
      const model = map.models.find((m) => m.id === id);
      if (model) {
        placeModel(model, l);
        styleModel(model, l);
      }
      note(id, "");
      if (wantFit) {
        // Asked to show what was loaded: frame again as each file arrives, until all are in.
        fit();
        wantFit = map.models.some((m) => !loaded.has(m.id));
      }
      needsRender = true;
    },
    (err) => note(id, `${name}: could not be read as a GLB (${(err as { message?: string })?.message ?? err})`, true),
  );
}

const noteRows = new Map<string, HTMLElement>();
function note(id: string, text: string, bad = false): void {
  let row = noteRows.get(id);
  if (!text) {
    row?.remove();
    noteRows.delete(id);
    return;
  }
  if (!row) {
    row = document.createElement("div");
    notes.appendChild(row);
    noteRows.set(id, row);
  }
  row.textContent = text;
  row.classList.toggle("bad", bad);
}

// ---- pointing at the map

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

function setRay(clientX: number, clientY: number): void {
  const r = canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
}

/** Where the pointer meets the level `z`. */
function groundAt(clientX: number, clientY: number, z = 0): THREE.Vector3 | undefined {
  setRay(clientX, clientY);
  groundPlane.constant = -z;
  const hit = raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
  return hit ?? undefined;
}

/** Where the pointer meets a model, if it does. */
function modelAt(clientX: number, clientY: number): THREE.Vector3 | undefined {
  setRay(clientX, clientY);
  const meshes: THREE.Mesh[] = [];
  for (const l of loaded.values()) meshes.push(...l.meshes);
  return raycaster.intersectObjects(meshes, false)[0]?.point;
}

/** Where the pointer meets the model, else the ground. */
function surfaceAt(clientX: number, clientY: number): THREE.Vector3 | undefined {
  return modelAt(clientX, clientY) ?? groundAt(clientX, clientY);
}

function toScreen(x: number, y: number, z: number): { x: number; y: number; shown: boolean } {
  const v = new THREE.Vector3(x, y, z).project(camera);
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, shown: v.z > -1 && v.z < 1 };
}

// ---- state from the extension

let map: MapFile = newMap();
let pictures: Record<string, string> = {};
let selection: Selection | null = null;
let hiddenGroups = new Set<string>();
let mode: Mode = { kind: "idle" };
let modeLabel = "";
let wantFit = false;

// ---- markers: icons over the canvas

const markerEls = new Map<string, HTMLElement>();
let dragMarker: { id: string; position: Vec3; moved: boolean; startX: number; startY: number } | undefined;

function markerHtml(m: Marker): string {
  const t = markerType(m.type);
  const g = groupOfType(m.type);
  return `<svg viewBox="0 0 24 24" style="color:${g.color}"><path d="${t.glyph}"/></svg><span class="label"></span>`;
}

function syncMarkers(): void {
  const live = new Set<string>();
  for (const m of map.markers) {
    live.add(m.id);
    let el = markerEls.get(m.id);
    if (!el) {
      el = document.createElement("div");
      el.className = "marker";
      el.dataset.id = m.id;
      el.addEventListener("pointerdown", onMarkerDown);
      overlay.appendChild(el);
      markerEls.set(m.id, el);
    }
    const key = `${m.type}`;
    if (el.dataset.key !== key) {
      el.innerHTML = markerHtml(m);
      el.dataset.key = key;
    }
    el.querySelector(".label")!.textContent = m.name || markerType(m.type).name;
    el.title = `${m.name || markerType(m.type).name}\n${markerType(m.type).name}${m.description ? `\n${m.description}` : ""}`;
    el.classList.toggle("selected", selection?.kind === "marker" && selection.id === m.id);
    el.hidden = hiddenGroups.has(markerType(m.type).group);
  }
  for (const [id, el] of markerEls) {
    if (live.has(id)) continue;
    el.remove();
    markerEls.delete(id);
  }
  needsRender = true;
}

function onMarkerDown(e: PointerEvent): void {
  if (e.button !== 0 || mode.kind !== "idle") return;
  e.stopPropagation();
  const id = (e.currentTarget as HTMLElement).dataset.id!;
  const m = map.markers.find((x) => x.id === id);
  if (!m) return;
  send({ type: "select", selection: { kind: "marker", id } });
  dragMarker = { id, position: [...m.position], moved: false, startX: e.clientX, startY: e.clientY };
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  const el = e.currentTarget as HTMLElement;
  const move = (ev: PointerEvent) => {
    if (!dragMarker) return;
    if (!dragMarker.moved && Math.hypot(ev.clientX - dragMarker.startX, ev.clientY - dragMarker.startY) < 4) return;
    dragMarker.moved = true;
    const p = groundAt(ev.clientX, ev.clientY, dragMarker.position[2]);
    if (p) dragMarker.position = [p.x, p.y, dragMarker.position[2]];
    showCoords(dragMarker.position[0], dragMarker.position[1]);
    needsRender = true;
  };
  const up = (ev: PointerEvent) => {
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    const d = dragMarker;
    dragMarker = undefined;
    if (!d?.moved) return;
    // The height it lands at is markerDrop.ts's rule.
    const position = dropPosition(DROP_HEIGHT, d.position[2], modelAt(ev.clientX, ev.clientY), (z) => groundAt(ev.clientX, ev.clientY, z));
    if (position) send({ type: "moveMarker", id: d.id, position });
    needsRender = true;
  };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
}

// ---- districts: outlines on the ground, a label at the middle, handles when selected

interface DistrictView {
  line: Line2;
  fill: THREE.Mesh;
  label: HTMLElement;
}
const districtViews = new Map<string, DistrictView>();
/** The selected district's outline while a handle is dragged. */
let editing: { id: string; outline: Vec2[] } | undefined;
const handles: HTMLElement[] = [];

function centroid(outline: Vec2[]): Vec2 {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const f = outline[j][0] * outline[i][1] - outline[i][0] * outline[j][1];
    a += f;
    cx += (outline[j][0] + outline[i][0]) * f;
    cy += (outline[j][1] + outline[i][1]) * f;
  }
  if (Math.abs(a) < 1e-6) return outline[0] ?? [0, 0];
  return [cx / (3 * a), cy / (3 * a)];
}

function outlineOf(d: District): Vec2[] {
  return editing?.id === d.id ? editing.outline : d.outline;
}

function drawDistrict(d: District): void {
  const outline = outlineOf(d);
  const isSel = selection?.kind === "district" && selection.id === d.id;
  let v = districtViews.get(d.id);
  if (!v) {
    const line = new Line2(new LineGeometry(), lineMaterial(d.color, 2.5));
    line.renderOrder = 11;
    const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    fill.renderOrder = 10;
    const label = document.createElement("div");
    label.className = "district";
    label.addEventListener("pointerdown", (e) => {
      if (mode.kind !== "idle") return;
      e.stopPropagation();
      send({ type: "select", selection: { kind: "district", id: d.id } });
    });
    overlay.appendChild(label);
    districtsRoot.add(fill, line);
    v = { line, fill, label };
    districtViews.set(d.id, v);
  }
  const lm = v.line.material as LineMaterial;
  lm.color.set(d.color);
  lm.linewidth = isSel ? 4 : 2.5;
  v.line.geometry.dispose();
  v.line.geometry = new LineGeometry();
  v.line.visible = outline.length >= 2;
  if (outline.length >= 2) v.line.geometry.setPositions(loop(outline, 0.5, outline.length >= 3));
  v.fill.geometry.dispose();
  v.fill.visible = outline.length >= 3;
  if (outline.length >= 3) v.fill.geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1]))));
  const fm = v.fill.material as THREE.MeshBasicMaterial;
  fm.color.set(d.color);
  fm.opacity = isSel ? 0.22 : 0.09;
  const icon = pictures[d.icon];
  v.label.innerHTML = `${icon ? `<img src="${icon}">` : ""}<span></span>`;
  v.label.querySelector("span")!.textContent = d.name || d.id;
  v.label.style.color = d.color;
  v.label.classList.toggle("selected", isSel);
  const gangNames = d.gangs.map((g) => map.gangs.find((x) => x.id === g)?.name || g);
  v.label.title = gangNames.length ? `${d.name}\n${gangNames.join(", ")}` : d.name;
}

function syncDistricts(): void {
  const live = new Set(map.districts.map((d) => d.id));
  for (const [id, v] of districtViews) {
    if (live.has(id)) continue;
    districtsRoot.remove(v.line, v.fill);
    v.line.geometry.dispose();
    v.fill.geometry.dispose();
    v.label.remove();
    districtViews.delete(id);
  }
  if (editing && !live.has(editing.id)) editing = undefined;
  for (const d of map.districts) drawDistrict(d);
  syncHandles();
  needsRender = true;
}

function syncHandles(): void {
  for (const h of handles) h.remove();
  handles.length = 0;
  const d = selection?.kind === "district" && mode.kind === "idle" ? map.districts.find((x) => x.id === selection!.id) : undefined;
  if (!d) return;
  const outline = outlineOf(d);
  outline.forEach((_p, i) => {
    const h = document.createElement("div");
    h.className = "handle";
    h.dataset.i = String(i);
    h.title = "Drag to move this corner. Right-click removes it.";
    h.addEventListener("pointerdown", (e) => onHandleDown(e, d, i, false));
    h.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (outline.length <= 3) return;
      send({ type: "outlineChanged", id: d.id, outline: outline.filter((_x, k) => k !== i) });
    });
    overlay.appendChild(h);
    handles.push(h);
  });
  if (outline.length >= 2) {
    outline.forEach((_p, i) => {
      const h = document.createElement("div");
      h.className = "handle mid";
      h.dataset.i = String(i);
      h.title = "Drag to add a corner here.";
      h.addEventListener("pointerdown", (e) => onHandleDown(e, d, i, true));
      overlay.appendChild(h);
      handles.push(h);
    });
  }
}

function onHandleDown(e: PointerEvent, d: District, i: number, insert: boolean): void {
  if (e.button !== 0) return;
  e.stopPropagation();
  e.preventDefault();
  const outline = outlineOf(d).map((p) => [...p] as Vec2);
  let index = i;
  if (insert) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    outline.splice(i + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    index = i + 1;
  }
  editing = { id: d.id, outline };
  let moved = insert;
  const move = (ev: PointerEvent) => {
    const p = groundAt(ev.clientX, ev.clientY);
    if (!p || !editing) return;
    editing.outline[index] = [p.x, p.y];
    moved = true;
    showCoords(p.x, p.y);
    drawDistrict(d);
    if (insert && handles.length !== editing.outline.length * 2) syncHandles();
    needsRender = true;
  };
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    const done = editing;
    if (done && moved) send({ type: "outlineChanged", id: done.id, outline: done.outline });
    else {
      editing = undefined;
      syncDistricts();
    }
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}

// ---- drawing a new district

const draw: { points: Vec2[]; cursor?: Vec2 } = { points: [] };
const drawLine = new Line2(new LineGeometry(), lineMaterial(0xffffff, 2));
drawLine.renderOrder = 12;
drawLine.visible = false;
scene.add(drawLine);
const drawDots: HTMLElement[] = [];

function syncDraw(): void {
  const pts = draw.cursor ? [...draw.points, draw.cursor] : draw.points;
  drawLine.visible = mode.kind === "drawDistrict" && pts.length >= 2;
  if (drawLine.visible) {
    drawLine.geometry.dispose();
    drawLine.geometry = new LineGeometry();
    drawLine.geometry.setPositions(loop(pts, 0.6, false));
  }
  while (drawDots.length > draw.points.length) drawDots.pop()!.remove();
  while (drawDots.length < draw.points.length) {
    const dot = document.createElement("div");
    dot.className = "handle drawn";
    overlay.appendChild(dot);
    drawDots.push(dot);
  }
  drawDots.forEach((dot, i) => dot.classList.toggle("first", i === 0 && draw.points.length >= 3));
  needsRender = true;
}

function finishDraw(): void {
  if (draw.points.length >= 3) send({ type: "districtDrawn", outline: draw.points });
  else send({ type: "cancelMode" });
  draw.points = [];
  draw.cursor = undefined;
  syncDraw();
}

// ---- the mouse on the map

let press: { x: number; y: number; button: number; anchor?: THREE.Vector3; moved: boolean } | undefined;

canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // No such pointer (a made-up event): the drag still works inside the canvas.
  }
  press = { x: e.clientX, y: e.clientY, button: e.button, anchor: groundAt(e.clientX, e.clientY), moved: false };
});
canvas.addEventListener("pointermove", (e) => {
  const g = groundAt(e.clientX, e.clientY);
  if (g) showCoords(g.x, g.y);
  if (mode.kind === "drawDistrict" && g && !press) {
    draw.cursor = [g.x, g.y];
    syncDraw();
  }
  if (!press) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (!press.moved && Math.hypot(dx, dy) < 4) return;
  press.moved = true;
  if (press.button === 0 && press.anchor) {
    // The ground point that was under the pointer stays under it.
    const now = groundAt(e.clientX, e.clientY);
    if (now) {
      rig.x += press.anchor.x - now.x;
      rig.y += press.anchor.y - now.y;
      applyCamera();
    }
  } else if (press.button !== 0 && !rig.top) {
    rig.yaw = (rig.yaw - dx * 0.3) % 360;
    rig.pitch = THREE.MathUtils.clamp(rig.pitch + dy * 0.3, 15, 89);
    press.x = e.clientX;
    press.y = e.clientY;
    applyCamera();
  }
});
canvas.addEventListener("pointerup", (e) => {
  const p = press;
  press = undefined;
  if (!p || p.moved || p.button !== 0) return;
  if (mode.kind === "placeMarker") {
    const at = surfaceAt(e.clientX, e.clientY);
    if (at) send({ type: "placeMarker", markerType: mode.markerType, position: [at.x, at.y, at.z] });
    return;
  }
  if (mode.kind === "drawDistrict") {
    const g = groundAt(e.clientX, e.clientY);
    if (!g) return;
    if (draw.points.length >= 3) {
      const first = toScreen(draw.points[0][0], draw.points[0][1], 0);
      if (Math.hypot(first.x - e.clientX, first.y - e.clientY) < 12) return finishDraw();
    }
    draw.points.push([g.x, g.y]);
    syncDraw();
    return;
  }
  const g = groundAt(e.clientX, e.clientY);
  const d = g ? districtAt(map, g.x, g.y) : undefined;
  send({ type: "select", selection: d ? { kind: "district", id: d.id } : null });
});
canvas.addEventListener("dblclick", () => {
  if (mode.kind === "drawDistrict") finishDraw();
});
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const before = groundAt(e.clientX, e.clientY);
    rig.dist = THREE.MathUtils.clamp(rig.dist * Math.exp(e.deltaY * 0.0012), 60, 120000);
    applyCamera();
    const after = groundAt(e.clientX, e.clientY);
    if (before && after) {
      rig.x += before.x - after.x;
      rig.y += before.y - after.y;
      applyCamera();
    }
  },
  { passive: false },
);

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && mode.kind !== "idle") {
    draw.points = [];
    draw.cursor = undefined;
    syncDraw();
    send({ type: "cancelMode" });
  } else if (mode.kind === "drawDistrict" && e.key === "Enter") finishDraw();
  else if (mode.kind === "drawDistrict" && e.key === "Backspace") {
    draw.points.pop();
    syncDraw();
  } else if (mode.kind === "idle" && e.key === "Delete" && selection && selection.kind !== "map") send({ type: "remove", selection });
});

topButton.addEventListener("click", () => {
  rig.top = !rig.top;
  applyCamera();
});
document.getElementById("fit")!.addEventListener("click", () => fit());

function showCoords(x: number, y: number): void {
  coords.textContent = `X ${x.toFixed(0)}   Y ${y.toFixed(0)}`;
}

/** Frames a box on the ground. */
function frame(x0: number, y0: number, x1: number, y1: number): void {
  rig.x = (x0 + x1) / 2;
  rig.y = (y0 + y1) / 2;
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanH = tanV * camera.aspect;
  // The box's half sizes as the camera sees them: across the view, and along it on the ground.
  const sx = Math.max(x1 - x0, 50) / 2, sy = Math.max(y1 - y0, 50) / 2;
  const yw = THREE.MathUtils.degToRad(rig.top ? 0 : rig.yaw);
  const w = sx * Math.abs(Math.cos(yw)) + sy * Math.abs(Math.sin(yw));
  const d = sx * Math.abs(Math.sin(yw)) + sy * Math.abs(Math.cos(yw));
  // In a tilted view the near edge sits closer to the camera than the middle, so it needs more
  // distance than the box's size alone says: far enough for its height, and for its width there.
  const p = THREE.MathUtils.degToRad(rig.top ? 89.99 : rig.pitch);
  const forNear = d * (Math.sin(p) / tanV + Math.cos(p));
  const forWidth = w / tanH + d * Math.cos(p);
  rig.dist = THREE.MathUtils.clamp(Math.max(forNear, forWidth) * 1.08, 60, 120000);
  applyCamera();
}

/** Shows the models when there are any, else the whole ground. */
function fit(): void {
  wantFit = false;
  const box = new THREE.Box3();
  for (const l of loaded.values()) box.expandByObject(l.root);
  if (box.isEmpty()) frame(map.bounds.min[0], map.bounds.min[1], map.bounds.max[0], map.bounds.max[1]);
  else frame(box.min.x, box.min.y, box.max.x, box.max.y);
}

function focusOn(sel: Selection): void {
  if (sel.kind === "marker") {
    const m = map.markers.find((x) => x.id === sel.id);
    if (!m) return;
    rig.x = m.position[0];
    rig.y = m.position[1];
    applyCamera();
  } else if (sel.kind === "district") {
    const d = map.districts.find((x) => x.id === sel.id);
    if (!d || d.outline.length < 2) return;
    const xs = d.outline.map((p) => p[0]), ys = d.outline.map((p) => p[1]);
    const pad = 0.2 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    frame(Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad);
  } else if (sel.kind === "model") {
    const l = loaded.get(sel.id);
    if (!l) return;
    const box = new THREE.Box3().expandByObject(l.root);
    if (!box.isEmpty()) frame(box.min.x, box.min.y, box.max.x, box.max.y);
  }
}

// ---- messages

let boundsKey = "";
window.addEventListener("message", (e) => {
  const msg = e.data as { type: string; [k: string]: any };
  switch (msg.type) {
    case "view":
      // The view this map was left in. A page that has its own (a tab shown again) keeps that.
      if (!saved && !mapArrived) {
        Object.assign(rig, msg.view);
        applyCamera();
      }
      break;
    case "doc": {
      mapArrived = true;
      map = msg.map as MapFile;
      pictures = msg.pictures ?? {};
      editing = undefined;
      errorBox.hidden = !msg.error;
      errorBox.textContent = msg.error ? `This map's file has a fault, so the last good version is shown: ${msg.error}` : "";
      const key = JSON.stringify(map.bounds);
      if (key !== boundsKey) {
        boundsKey = key;
        buildGround(map);
      }
      syncModels();
      syncMarkers();
      syncDistricts();
      break;
    }
    case "state": {
      selection = msg.selection;
      hiddenGroups = new Set(msg.hiddenGroups as string[]);
      const was = mode.kind;
      mode = msg.mode as Mode;
      modeLabel = msg.modeLabel;
      if (mode.kind === "drawDistrict" && was !== "drawDistrict") {
        draw.points = [];
        rig.top = true;
        applyCamera();
      }
      if (mode.kind !== "drawDistrict") {
        draw.points = [];
        draw.cursor = undefined;
      }
      banner.hidden = mode.kind === "idle";
      banner.textContent =
        mode.kind === "placeMarker" ? `Click the map to place: ${modeLabel}. Esc stops.`
        : mode.kind === "drawDistrict" ? "Click the district's corners in turn. Click the first corner, double-click or press Enter to close it. Backspace takes the last corner back, Esc stops."
        : "";
      document.body.classList.toggle("placing", mode.kind !== "idle");
      syncDraw();
      syncMarkers();
      syncDistricts();
      break;
    }
    case "modelLoading":
      note(msg.id, `Loading ${msg.file}...`);
      break;
    case "modelError":
      note(msg.id, msg.message, true);
      break;
    case "model":
      onModel(msg.id, msg.stamp, msg.name, msg.data as Uint8Array);
      break;
    case "focus":
      focusOn(msg.selection as Selection);
      break;
    case "fit":
      wantFit = true;
      break;
    case "drawAtlas":
      void drawAtlas(msg.sheet, msg.cell, msg.parts).then(
        (dataUrl) => send({ type: "atlas", id: msg.id, dataUrl }),
        () => send({ type: "atlas", id: msg.id, dataUrl: "" }),
      );
      break;
  }
});

// ---- the icon sheet, for Add to Project

/**
 * The map's icons on one sheet: each picture scaled to fit inside its cell, with a margin, on a
 * clear ground. The game's own district badges are about 112 px in such a cell.
 */
async function drawAtlas(sheet: { width: number; height: number }, cell: number, parts: { column: number; row: number; url: string }[]): Promise<string> {
  const c = document.createElement("canvas");
  c.width = sheet.width;
  c.height = sheet.height;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const margin = Math.round(cell / 16);
  const room = cell - margin * 2;
  for (const p of parts) {
    if (!p.url) continue;
    const img = new Image();
    img.src = p.url;
    try {
      await img.decode();
    } catch {
      continue;
    }
    // A picture with no size of its own (some SVGs) fills the room.
    const w = img.naturalWidth || room, h = img.naturalHeight || room;
    const k = Math.min(room / w, room / h);
    const dw = w * k, dh = h * k;
    g.drawImage(img, p.column * cell + (cell - dw) / 2, p.row * cell + (cell - dh) / 2, dw, dh);
  }
  return c.toDataURL("image/png");
}

// ---- drawing each frame

function place(el: HTMLElement, x: number, y: number, z: number): void {
  const s = toScreen(x, y, z);
  el.style.display = s.shown ? "" : "none";
  el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
}

function tick(): void {
  requestAnimationFrame(tick);
  if (!needsRender) return;
  needsRender = false;
  renderer.render(scene, camera);
  for (const m of map.markers) {
    const el = markerEls.get(m.id);
    if (!el || el.hidden) continue;
    const p = dragMarker?.id === m.id ? dragMarker.position : m.position;
    place(el, p[0], p[1], p[2]);
  }
  for (const d of map.districts) {
    const v = districtViews.get(d.id);
    const outline = outlineOf(d);
    if (!v) continue;
    if (outline.length) {
      const c = centroid(outline);
      place(v.label, c[0], c[1], 0);
    } else v.label.style.display = "none";
  }
  const sel = selection?.kind === "district" ? map.districts.find((x) => x.id === selection!.id) : undefined;
  if (sel && handles.length) {
    const outline = outlineOf(sel);
    for (const h of handles) {
      const i = Number(h.dataset.i);
      const a = outline[i];
      if (!a) continue;
      if (h.classList.contains("mid")) {
        const b = outline[(i + 1) % outline.length];
        place(h, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
      } else place(h, a[0], a[1], 0);
    }
  }
  drawDots.forEach((dot, i) => {
    const p = draw.points[i];
    if (p) place(dot, p[0], p[1], 0);
  });
}

buildGround(map);
boundsKey = JSON.stringify(map.bounds);
resize();
if (!saved) fit();
tick();
send({ type: "ready" });
