// The terrain editor's page (T1): the heights as a lit surface, a brush ring that follows the pointer, and the water
// as a sheet at its level. The grid lives in the extension (src/terrainEditor.ts): the page sends each dab of a stroke
// and draws back what changed, so undo and save stay VS Code's. Left drag paints; right drag turns the view, middle
// drag moves it, the wheel zooms. Local places: x = column x spacing (east), z = row x spacing (south), y = height.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { TerrainFile } from "../terrain/types";
import { drawnAt, type DrawnRegion } from "../terrain/view";
import { showHits } from "./hit";
import { TERRAIN_CSS } from "./style";

declare function acquireVsCodeApi(): { postMessage(m: unknown): void; getState(): any; setState(s: unknown): void };
const vscode = acquireVsCodeApi();

type Kind = "raise" | "lower" | "smooth" | "flatten";
const KINDS: { kind: Kind; label: string; title: string }[] = [
  { kind: "raise", label: "Raise", title: "Raise the ground under the brush" },
  { kind: "lower", label: "Lower", title: "Lower the ground under the brush" },
  { kind: "smooth", label: "Smooth", title: "Even out bumps under the brush" },
  { kind: "flatten", label: "Flatten", title: "Bring the ground to the height where the stroke began" },
];

const style = document.createElement("style");
style.textContent = TERRAIN_CSS;
document.head.appendChild(style);
document.body.innerHTML = `
<canvas id="view" tabindex="0"></canvas>
<div id="toolbar">
  ${KINDS.map((k) => `<button type="button" data-kind="${k.kind}" title="${k.title}" aria-pressed="false">${k.label}</button>`).join("")}
  <span class="gap"></span>
  <label title="The brush's radius in metres">Size <input id="radius" type="range" min="4" max="500" step="2" value="40"><output id="radiusOut">40 m</output></label>
  <label title="How much one dab changes">Strength <input id="strength" type="range" min="1" max="100" value="30"><output id="strengthOut">30</output></label>
  <span class="gap"></span>
  <label title="Show a water level"><input id="waterOn" type="checkbox"> Water</label>
  <input id="water" type="number" step="0.5" title="The water's height in metres" disabled>
  <span class="gap"></span>
  <button type="button" id="import" title="Lay a heightmap picture or an SRTM tile over the whole terrain">Import...</button>
  <button type="button" id="fit" title="Show the whole terrain">Fit</button>
</div>
<div id="coords"></div>
<div id="error" hidden></div>`;
showHits();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0608);
const camera = new THREE.PerspectiveCamera(35, 1, 1, 200000);
scene.add(new THREE.HemisphereLight(0xdfe8ef, 0x2a2018, 0.6));
// A low sun from the south-west, the view's own side at the start, so slopes read as light and shade.
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-0.9, 0.8, 0.5);
scene.add(sun);

const controls = new OrbitControls(camera, canvas);
// Left paints, so it turns nothing; right turns the view, middle moves it.
controls.mouseButtons = { LEFT: null as unknown as THREE.MOUSE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
controls.enableDamping = false;
controls.maxPolarAngle = Math.PI * 0.49;
controls.addEventListener("change", () => draw());

let terrain: TerrainFile | undefined;
let step = 1;
let drawnCols = 0, drawnRows = 0;
let surface: THREE.Mesh | undefined;
// Pushed back a little in depth, so ground at the water's own height wins instead of the two flickering in stripes.
const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x1cb3bf, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
water.rotation.x = -Math.PI / 2;
water.visible = false;
scene.add(water);
const ring = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints(Array.from({ length: 64 }, (_, i) => new THREE.Vector3(Math.cos((i / 64) * Math.PI * 2), 0, Math.sin((i / 64) * Math.PI * 2)))),
  new THREE.LineBasicMaterial({ color: 0xfcee0a, depthTest: false }),
);
ring.renderOrder = 2;
ring.visible = false;
scene.add(ring);

let kind: Kind = "raise";
const radiusIn = $<HTMLInputElement>("radius"), strengthIn = $<HTMLInputElement>("strength");
const waterOn = $<HTMLInputElement>("waterOn"), waterIn = $<HTMLInputElement>("water");
function pick(k: Kind): void {
  kind = k;
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-kind]")) {
    b.setAttribute("aria-pressed", String(b.dataset.kind === k));
    b.classList.toggle("on", b.dataset.kind === k);
  }
}
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-kind]")) b.addEventListener("click", () => pick(b.dataset.kind as Kind));
pick("raise");
radiusIn.addEventListener("input", () => { $("radiusOut").textContent = `${radiusIn.value} m`; ring.scale.setScalar(Number(radiusIn.value)); draw(); });
strengthIn.addEventListener("input", () => { $("strengthOut").textContent = strengthIn.value; });
waterOn.addEventListener("change", () => vscode.postMessage({ type: "water", value: waterOn.checked ? Number(waterIn.value) || 0 : null }));
waterIn.addEventListener("change", () => { if (waterOn.checked && Number.isFinite(Number(waterIn.value))) vscode.postMessage({ type: "water", value: Number(waterIn.value) }); });
$("import").addEventListener("click", () => vscode.postMessage({ type: "import" }));
$("fit").addEventListener("click", () => fit());

/** The ground's colour by height: shore sand by the water, grass, rock, then snow high up. */
function tint(h: number, out: THREE.Color): THREE.Color {
  const w = terrain?.water ?? -Infinity;
  if (h < w + 1.5) return out.setRGB(0.72, 0.66, 0.5);
  const t = Math.max(0, Math.min(1, (h - Math.max(w, 0)) / 600));
  if (t < 0.5) return out.setRGB(0.33 + t * 0.3, 0.45 + t * 0.1, 0.27 + t * 0.2);
  return out.setRGB(0.48 + (t - 0.5) * 0.9, 0.5 + (t - 0.5) * 0.8, 0.47 + (t - 0.5) * 0.9);
}

function build(drawn: { cols: number; rows: number; data: Float32Array }): void {
  if (!terrain) return;
  drawnCols = drawn.cols;
  drawnRows = drawn.rows;
  const { cols, rows } = terrain.size;
  const pos = new Float32Array(drawn.cols * drawn.rows * 3);
  const col = new Float32Array(drawn.cols * drawn.rows * 3);
  const c3 = new THREE.Color();
  for (let r = 0; r < drawn.rows; r++) {
    for (let c = 0; c < drawn.cols; c++) {
      const i = r * drawn.cols + c, h = drawn.data[i];
      pos.set([drawnAt(c, cols, step) * terrain.spacing, h, drawnAt(r, rows, step) * terrain.spacing], i * 3);
      tint(h, c3).toArray(col, i * 3);
    }
  }
  const index: number[] = [];
  for (let r = 0; r < drawn.rows - 1; r++) {
    for (let c = 0; c < drawn.cols - 1; c++) {
      const a = r * drawn.cols + c, b = a + 1, d = a + drawn.cols, e = d + 1;
      index.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (surface) {
    surface.geometry.dispose();
    surface.geometry = g;
  } else {
    surface = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    scene.add(surface);
  }
}

let normalsDue = 0;
function region(r: DrawnRegion): void {
  if (!surface) return;
  const pos = surface.geometry.getAttribute("position") as THREE.BufferAttribute;
  const col = surface.geometry.getAttribute("color") as THREE.BufferAttribute;
  const c3 = new THREE.Color();
  for (let y = 0; y < r.rows; y++) {
    for (let x = 0; x < r.cols; x++) {
      const i = (r.row + y) * drawnCols + (r.col + x), h = r.data[y * r.cols + x];
      pos.setY(i, h);
      tint(h, c3);
      col.setXYZ(i, c3.r, c3.g, c3.b);
    }
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
  // Normals for the whole surface at most every 80 ms: enough for the light to follow a stroke.
  if (!normalsDue) normalsDue = window.setTimeout(() => { normalsDue = 0; surface?.geometry.computeVertexNormals(); draw(); }, 80);
  draw();
}

function showWater(): void {
  if (!terrain) return;
  const w = (terrain.size.cols - 1) * terrain.spacing, d = (terrain.size.rows - 1) * terrain.spacing;
  water.visible = terrain.water !== null;
  water.scale.set(w, d, 1);
  water.position.set(w / 2, terrain.water ?? 0, d / 2);
  waterOn.checked = terrain.water !== null;
  waterIn.disabled = terrain.water === null;
  // Always, even while the box has the focus: a level comes back here only after it was set, or by an undo or redo,
  // and the box must then say what the sheet shows (EDGEweb's run of 2026-12-31, step 7).
  if (terrain.water !== null) waterIn.value = String(terrain.water);
}

function fit(): void {
  if (!terrain) return;
  const w = (terrain.size.cols - 1) * terrain.spacing, d = (terrain.size.rows - 1) * terrain.spacing;
  const box = surface ? new THREE.Box3().setFromObject(surface) : new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(w, 1, d));
  const mid = box.getCenter(new THREE.Vector3());
  const span = Math.max(w, d, box.max.y - box.min.y);
  // A view from the south, tilted 50 degrees, far enough back that the whole area shows.
  const dist = (span / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.25;
  controls.target.copy(mid);
  camera.position.set(mid.x, mid.y + dist * Math.sin(THREE.MathUtils.degToRad(50)), mid.z + dist * Math.cos(THREE.MathUtils.degToRad(50)));
  camera.near = Math.max(0.5, dist / 2000);
  camera.far = dist * 20;
  camera.updateProjectionMatrix();
  controls.update();
  draw();
}

let drawQueued = false;
function draw(): void {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => {
    drawQueued = false;
    renderer.render(scene, camera);
  });
}

function resize(): void {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  draw();
}
new ResizeObserver(resize).observe(canvas);

// The brush: where the pointer meets the ground, in grid places.
const ray = new THREE.Raycaster();
function groundAt(e: PointerEvent): THREE.Vector3 | undefined {
  if (!surface) return undefined;
  const rect = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
  return ray.intersectObject(surface, false)[0]?.point;
}

function showPlace(p: THREE.Vector3 | undefined): void {
  ring.visible = !!p;
  if (p) ring.position.set(p.x, p.y + 0.5, p.z);
  const el = $("coords");
  if (!p || !terrain) { el.textContent = ""; return; }
  const north = (terrain.size.rows - 1) * terrain.spacing;
  el.textContent = `x ${(terrain.origin.x + p.x).toFixed(1)}  y ${(terrain.origin.y + north - p.z).toFixed(1)}  height ${p.y.toFixed(1)} m`;
}

let painting = false, lastDab = 0;
function dab(p: THREE.Vector3): void {
  if (!terrain) return;
  const s = Number(strengthIn.value);
  vscode.postMessage({
    type: "dab", kind,
    col: p.x / terrain.spacing, row: p.z / terrain.spacing,
    radius: Number(radiusIn.value) / terrain.spacing,
    // Raise and lower: metres at the middle for one dab (0.2 to 20; at 30, 6 m, so a short drag shows on a 2 km
    // terrain: EDGEweb's run found 1.5 m too little); smooth and flatten: how far toward their goal.
    strength: kind === "raise" || kind === "lower" ? s / 5 : s / 100,
  });
  lastDab = performance.now();
}
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const p = groundAt(e);
  if (!p) return;
  painting = true;
  canvas.setPointerCapture(e.pointerId);
  dab(p);
});
canvas.addEventListener("pointermove", (e) => {
  const p = groundAt(e);
  showPlace(p);
  draw();
  if (painting && p && performance.now() - lastDab > 33) dab(p);
});
const endStroke = () => {
  if (!painting) return;
  painting = false;
  vscode.postMessage({ type: "strokeEnd" });
};
canvas.addEventListener("pointerup", endStroke);
canvas.addEventListener("pointercancel", endStroke);
canvas.addEventListener("pointerleave", () => { if (!painting) { ring.visible = false; draw(); } });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

window.addEventListener("message", (ev) => {
  const m = ev.data;
  if (m?.type === "init") {
    const first = !terrain;
    terrain = m.terrain as TerrainFile;
    step = m.step;
    build(m.drawn);
    showWater();
    ring.scale.setScalar(Number(radiusIn.value));
    $("error").hidden = true;
    if (first) fit();
    else draw();
  } else if (m?.type === "region") region(m.region as DrawnRegion);
  else if (m?.type === "terrain") {
    terrain = m.terrain as TerrainFile;
    showWater();
    draw();
  } else if (m?.type === "error") {
    const el = $("error");
    el.textContent = m.text;
    el.hidden = false;
  }
});
vscode.postMessage({ type: "ready" });
