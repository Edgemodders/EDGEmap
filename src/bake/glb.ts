// A map's models, made ready for the game's mesh importer. The modder's GLB files are read, put
// in their place on the map (each model's position, turn and scale), sorted by what they are
// drawn as, and written out again as GLB files the importer takes:
//
//  - submeshes of at most 20,000 triangles (a game submesh indexes its vertices with 16 bits),
//    each one a part of the map, so the game can cull what the camera does not see;
//  - at most 8 submeshes a file;
//  - with normals, tangents, a vertex colour and two UV sets: WolvenKit's importer writes nothing
//    for a GLB without tangents and a vertex colour (seen with the Hong Kong map, 2026-11-28).
//
// No three.js here: this runs in the extension, on plain typed arrays.
import type { MapModel } from "../model";
import { partKind, type PartKind } from "../kinds";

export const MAX_TRIANGLES = 20000;
export const MAX_SUBMESHES = 8;

type Mat4 = Float64Array; // column-major, as glTF writes it

function identity(): Mat4 {
  const m = new Float64Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  }
  return o;
}

function fromTrs(t: number[] | undefined, q: number[] | undefined, s: number[] | undefined): Mat4 {
  const [x, y, z, w] = q ?? [0, 0, 0, 1];
  const [sx, sy, sz] = s ?? [1, 1, 1];
  const m = identity();
  m[0] = (1 - 2 * (y * y + z * z)) * sx;
  m[1] = 2 * (x * y + z * w) * sx;
  m[2] = 2 * (x * z - y * w) * sx;
  m[4] = 2 * (x * y - z * w) * sy;
  m[5] = (1 - 2 * (x * x + z * z)) * sy;
  m[6] = 2 * (y * z + x * w) * sy;
  m[8] = 2 * (x * z + y * w) * sz;
  m[9] = 2 * (y * z - x * w) * sz;
  m[10] = (1 - 2 * (x * x + y * y)) * sz;
  if (t) {
    m[12] = t[0];
    m[13] = t[1];
    m[14] = t[2];
  }
  return m;
}

/** glTF's y-up to the game's z-up: (x, y, z) becomes (x, -z, y). */
function yUpToGame(): Mat4 {
  const m = new Float64Array(16);
  m[0] = 1;
  m[6] = 1; // y goes to z
  m[9] = -1; // z goes to -y
  m[15] = 1;
  return m;
}

/** A model's place on the map: scale, then a turn about the up axis, then its position. */
export function modelMatrix(model: Pick<MapModel, "position" | "rotation" | "scale">): Mat4 {
  const a = (model.rotation * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a), k = model.scale;
  const m = identity();
  m[0] = c * k;
  m[1] = s * k;
  m[4] = -s * k;
  m[5] = c * k;
  m[10] = k;
  m[12] = model.position[0];
  m[13] = model.position[1];
  m[14] = model.position[2];
  return m;
}

// ---- reading

interface Gltf {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: { name?: string; mesh?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes?: { name?: string; primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }[] }[];
  materials?: { name?: string }[];
  accessors?: { bufferView?: number; byteOffset?: number; componentType: number; normalized?: boolean; count: number; type: string; sparse?: unknown }[];
  bufferViews?: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[];
  buffers?: { uri?: string; byteLength: number }[];
}

const SIZES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export class GlbError extends Error {}

function readGlb(bytes: Uint8Array): { json: Gltf; bin: Uint8Array } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) throw new GlbError("not a GLB file (a .gltf with separate files is not read: export as GLB)");
  if (view.getUint32(4, true) !== 2) throw new GlbError("not glTF version 2");
  let at = 12;
  let json: Gltf | undefined;
  let bin: Uint8Array = new Uint8Array(0);
  while (at + 8 <= bytes.byteLength) {
    const length = view.getUint32(at, true);
    const type = view.getUint32(at + 4, true);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(body)) as Gltf;
    else if (type === 0x004e4942 && !bin.byteLength) bin = body;
    at += 8 + length + ((4 - (length % 4)) % 4);
  }
  if (!json) throw new GlbError("the GLB has no scene description");
  return { json, bin };
}

function accessor(json: Gltf, bin: Uint8Array, index: number, want: number): Float32Array | Uint32Array {
  const a = json.accessors?.[index];
  if (!a) throw new GlbError(`accessor ${index} is missing`);
  if (a.sparse) throw new GlbError("sparse accessors are not read");
  const n = SIZES[a.type];
  if (n !== want) throw new GlbError(`accessor ${index} is ${a.type}, not what was expected`);
  const isIndex = want === 1;
  const out = isIndex ? new Uint32Array(a.count) : new Float32Array(a.count * n);
  if (a.bufferView === undefined) return out;
  const bv = json.bufferViews?.[a.bufferView];
  if (!bv) throw new GlbError(`buffer view ${a.bufferView} is missing`);
  if (bv.buffer !== 0 || json.buffers?.[0]?.uri) throw new GlbError("the model's data is in a separate file: export as one GLB");
  const sizeOf = a.componentType === 5126 || a.componentType === 5125 ? 4 : a.componentType === 5122 || a.componentType === 5123 ? 2 : 1;
  const stride = bv.byteStride || sizeOf * n;
  const start = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  if (start + stride * (a.count - 1) + sizeOf * n > bin.byteLength) throw new GlbError("the model's data is cut short");
  for (let i = 0; i < a.count; i++) {
    for (let c = 0; c < n; c++) {
      const p = start + i * stride + c * sizeOf;
      let v: number;
      switch (a.componentType) {
        case 5126: v = view.getFloat32(p, true); break;
        case 5125: v = view.getUint32(p, true); break;
        case 5123: v = view.getUint16(p, true); if (a.normalized) v /= 65535; break;
        case 5122: v = view.getInt16(p, true); if (a.normalized) v = Math.max(v / 32767, -1); break;
        case 5121: v = view.getUint8(p); if (a.normalized) v /= 255; break;
        case 5120: v = view.getInt8(p); if (a.normalized) v = Math.max(v / 127, -1); break;
        default: throw new GlbError(`component type ${a.componentType} is not read`);
      }
      out[i * n + c] = v;
    }
  }
  return out;
}

// ---- gathering triangles by kind, in the game's coordinates

interface Piece {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

/** The triangles of one kind, as one indexed mesh. */
export interface Soup {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

export class MapMeshes {
  private readonly pieces = new Map<PartKind, Piece[]>();
  readonly warnings: string[] = [];

  /** Adds one model file's triangles, placed as the model says. */
  add(bytes: Uint8Array, fileName: string, model: MapModel): void {
    const { json, bin } = readGlb(bytes);
    const place = mul(modelMatrix(model), yUpToGame());
    const roots = json.scenes?.[json.scene ?? 0]?.nodes ?? (json.nodes ?? []).map((_, i) => i).filter((i) => !(json.nodes ?? []).some((n) => n.children?.includes(i)));
    let skipped = 0;
    const walk = (index: number, parent: Mat4, depth: number): void => {
      const node = json.nodes?.[index];
      if (!node || depth > 64) return;
      const local = node.matrix ? Float64Array.from(node.matrix) : fromTrs(node.translation, node.rotation, node.scale);
      const world = mul(parent, local);
      const mesh = node.mesh !== undefined ? json.meshes?.[node.mesh] : undefined;
      if (mesh) {
        for (const prim of mesh.primitives) {
          if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined) {
            skipped++;
            continue;
          }
          const material = prim.material !== undefined ? json.materials?.[prim.material]?.name ?? "" : "";
          const kind = partKind(model.kind, fileName, `${node.name ?? ""} ${mesh.name ?? ""} ${material}`);
          this.addPrimitive(kind, json, bin, prim, world);
        }
      }
      for (const child of node.children ?? []) walk(child, world, depth + 1);
    };
    for (const r of roots) walk(r, place, 0);
    if (skipped) this.warnings.push(`${fileName}: ${skipped} part(s) that are not triangles were left out.`);
  }

  private addPrimitive(kind: PartKind, json: Gltf, bin: Uint8Array, prim: { attributes: Record<string, number>; indices?: number }, m: Mat4): void {
    const src = accessor(json, bin, prim.attributes.POSITION, 3) as Float32Array;
    const count = src.length / 3;
    let indices = prim.indices !== undefined ? (accessor(json, bin, prim.indices, 1) as Uint32Array) : Uint32Array.from({ length: count }, (_, i) => i);
    indices = indices.subarray(0, indices.length - (indices.length % 3));
    const positions = new Float32Array(src.length);
    for (let i = 0; i < count; i++) {
      const x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2];
      positions[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
      positions[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      positions[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    // A mirrored placement turns every triangle inside out: turn them back.
    const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
    if (det < 0) {
      indices = Uint32Array.from(indices);
      for (let t = 0; t < indices.length; t += 3) {
        const k = indices[t + 1];
        indices[t + 1] = indices[t + 2];
        indices[t + 2] = k;
      }
    }
    const normals = new Float32Array(src.length);
    const given = prim.attributes.NORMAL !== undefined ? (accessor(json, bin, prim.attributes.NORMAL, 3) as Float32Array) : undefined;
    if (given && given.length === src.length) {
      // Normals go by the inverse transpose, which for a 3 x 3 is its cofactors (but for the sign).
      const c = [
        m[5] * m[10] - m[9] * m[6], m[9] * m[2] - m[1] * m[10], m[1] * m[6] - m[5] * m[2],
        m[8] * m[6] - m[4] * m[10], m[0] * m[10] - m[8] * m[2], m[4] * m[2] - m[0] * m[6],
        m[4] * m[9] - m[8] * m[5], m[8] * m[1] - m[0] * m[9], m[0] * m[5] - m[4] * m[1],
      ];
      const sign = det < 0 ? -1 : 1;
      for (let i = 0; i < count; i++) {
        const x = given[i * 3], y = given[i * 3 + 1], z = given[i * 3 + 2];
        normals[i * 3] = sign * (c[0] * x + c[1] * y + c[2] * z);
        normals[i * 3 + 1] = sign * (c[3] * x + c[4] * y + c[5] * z);
        normals[i * 3 + 2] = sign * (c[6] * x + c[7] * y + c[8] * z);
      }
    } else {
      // None in the file: each vertex gets the mean of its faces' normals, weighted by their area.
      for (let t = 0; t < indices.length; t += 3) {
        const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
        const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
        const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const k of [a, b, c]) {
          normals[k] += nx;
          normals[k + 1] += ny;
          normals[k + 2] += nz;
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const x = normals[i * 3], y = normals[i * 3 + 1], z = normals[i * 3 + 2];
      const len = Math.hypot(x, y, z);
      if (len > 1e-12) {
        normals[i * 3] = x / len;
        normals[i * 3 + 1] = y / len;
        normals[i * 3 + 2] = z / len;
      } else {
        normals[i * 3] = 0;
        normals[i * 3 + 1] = 0;
        normals[i * 3 + 2] = 1;
      }
    }
    for (let i = 0; i < indices.length; i++) if (indices[i] >= count) throw new GlbError("a triangle names a vertex the model does not have");
    if (!indices.length) return;
    const list = this.pieces.get(kind) ?? [];
    list.push({ positions, normals, indices });
    this.pieces.set(kind, list);
  }

  kinds(): PartKind[] {
    return [...this.pieces.keys()];
  }

  soup(kind: PartKind): Soup {
    const list = this.pieces.get(kind) ?? [];
    const verts = list.reduce((s, p) => s + p.positions.length, 0);
    const tris = list.reduce((s, p) => s + p.indices.length, 0);
    const positions = new Float32Array(verts), normals = new Float32Array(verts), indices = new Uint32Array(tris);
    let v = 0, t = 0;
    for (const p of list) {
      positions.set(p.positions, v);
      normals.set(p.normals, v);
      const base = v / 3;
      for (let i = 0; i < p.indices.length; i++) indices[t + i] = p.indices[i] + base;
      v += p.positions.length;
      t += p.indices.length;
    }
    return { positions, normals, indices };
  }

  /** The box round everything added, in the map's coordinates. */
  bounds(): { min: [number, number, number]; max: [number, number, number] } | undefined {
    const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (const list of this.pieces.values()) {
      for (const p of list) {
        for (let i = 0; i < p.positions.length; i += 3) {
          for (let c = 0; c < 3; c++) {
            const v = p.positions[i + c];
            if (v < min[c]) min[c] = v;
            if (v > max[c]) max[c] = v;
          }
        }
      }
    }
    return Number.isFinite(min[0]) ? { min, max } : undefined;
  }
}

// ---- splitting and writing

/** Triangles in groups of at most `max`, each a part of the map: halved along the wider side until they fit. */
export function splitTriangles(soup: Soup, max = MAX_TRIANGLES): Uint32Array[] {
  const tris = soup.indices.length / 3;
  const cx = new Float32Array(tris), cy = new Float32Array(tris);
  for (let t = 0; t < tris; t++) {
    const a = soup.indices[t * 3] * 3, b = soup.indices[t * 3 + 1] * 3, c = soup.indices[t * 3 + 2] * 3;
    cx[t] = (soup.positions[a] + soup.positions[b] + soup.positions[c]) / 3;
    cy[t] = (soup.positions[a + 1] + soup.positions[b + 1] + soup.positions[c + 1]) / 3;
  }
  const out: Uint32Array[] = [];
  const stack: Uint32Array[] = [Uint32Array.from({ length: tris }, (_, i) => i)];
  while (stack.length) {
    const set = stack.pop()!;
    if (set.length <= max) {
      if (set.length) out.push(set);
      continue;
    }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const t of set) {
      if (cx[t] < x0) x0 = cx[t];
      if (cx[t] > x1) x1 = cx[t];
      if (cy[t] < y0) y0 = cy[t];
      if (cy[t] > y1) y1 = cy[t];
    }
    const key = x1 - x0 >= y1 - y0 ? cx : cy;
    set.sort((p, q) => key[p] - key[q] || p - q);
    const half = set.length >> 1;
    // The second half first, so the first comes off the stack first and the order stays west to east.
    stack.push(set.subarray(half), set.subarray(0, half));
  }
  return out;
}

class Bin {
  private parts: Uint8Array[] = [];
  length = 0;
  add(data: ArrayBufferView): { byteOffset: number; byteLength: number } {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const at = this.length;
    this.parts.push(bytes);
    this.length += bytes.byteLength;
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) {
      this.parts.push(new Uint8Array(pad));
      this.length += pad;
    }
    return { byteOffset: at, byteLength: bytes.byteLength };
  }
  bytes(): Uint8Array {
    const out = new Uint8Array(this.length);
    let at = 0;
    for (const p of this.parts) {
      out.set(p, at);
      at += p.byteLength;
    }
    return out;
  }
}

/**
 * One GLB of submeshes for the game's importer, from groups of a soup's triangles. `box` is the
 * map's whole box, for the second UV set (a place on the map, 0 to 1).
 */
export function writeGlb(soup: Soup, groups: Uint32Array[], materialName: string, box: { min: number[]; max: number[] }): Uint8Array {
  const bin = new Bin();
  const json = {
    asset: { version: "2.0", generator: "EDGEmap" },
    scene: 0,
    scenes: [{ nodes: [] as number[] }],
    nodes: [] as unknown[],
    meshes: [] as unknown[],
    materials: [{ name: materialName, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }],
    accessors: [] as unknown[],
    bufferViews: [] as unknown[],
    buffers: [] as unknown[],
  };
  const view = (data: ArrayBufferView, target: number): number => {
    json.bufferViews.push({ buffer: 0, ...bin.add(data), target });
    return json.bufferViews.length - 1;
  };
  const sx = Math.max(box.max[0] - box.min[0], 1e-6), sy = Math.max(box.max[1] - box.min[1], 1e-6);

  groups.forEach((group, g) => {
    // The group's own vertices, numbered from 0.
    const remap = new Map<number, number>();
    const indices = new Uint16Array(group.length * 3);
    const order: number[] = [];
    for (let i = 0; i < group.length; i++) {
      for (let k = 0; k < 3; k++) {
        const v = soup.indices[group[i] * 3 + k];
        let local = remap.get(v);
        if (local === undefined) {
          local = order.length;
          remap.set(v, local);
          order.push(v);
        }
        indices[i * 3 + k] = local;
      }
    }
    const n = order.length;
    if (n > 65535) throw new GlbError("a submesh has more vertices than the game's meshes index");
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), tan = new Float32Array(n * 4);
    const col = new Float32Array(n * 4).fill(1), uv0 = new Float32Array(n * 2), uv1 = new Float32Array(n * 2);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    order.forEach((v, i) => {
      const x = soup.positions[v * 3], y = soup.positions[v * 3 + 1], z = soup.positions[v * 3 + 2];
      const nx = soup.normals[v * 3], ny = soup.normals[v * 3 + 1], nz = soup.normals[v * 3 + 2];
      // The game's z-up back to glTF's y-up: (x, y, z) becomes (x, z, -y).
      const p = [x, z, -y], q = [nx, nz, -ny];
      pos.set(p, i * 3);
      nor.set(q, i * 3);
      for (let c = 0; c < 3; c++) {
        if (p[c] < min[c]) min[c] = p[c];
        if (p[c] > max[c]) max[c] = p[c];
      }
      // A tangent: any direction at right angles to the normal. The map's materials read none.
      const ax = Math.abs(q[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let tx = ax[1] * q[2] - ax[2] * q[1], ty = ax[2] * q[0] - ax[0] * q[2], tz = ax[0] * q[1] - ax[1] * q[0];
      const len = Math.hypot(tx, ty, tz) || 1;
      tx /= len;
      ty /= len;
      tz /= len;
      tan.set([tx, ty, tz, 1], i * 4);
      // A flat UV from the place on the map, skewed by height so walls have an area in it too.
      uv0[i * 2] = x * 0.001 + z * 0.0007;
      uv0[i * 2 + 1] = y * 0.001 + z * 0.0013;
      uv1[i * 2] = (x - box.min[0]) / sx;
      uv1[i * 2 + 1] = (y - box.min[1]) / sy;
    });
    const acc = (data: ArrayBufferView, type: string, componentType: number, count: number, target: number, extra: object = {}): number => {
      json.accessors.push({ bufferView: view(data, target), componentType, count, type, ...extra });
      return json.accessors.length - 1;
    };
    const attributes = {
      POSITION: acc(pos, "VEC3", 5126, n, 34962, { min, max }),
      NORMAL: acc(nor, "VEC3", 5126, n, 34962),
      TANGENT: acc(tan, "VEC4", 5126, n, 34962),
      TEXCOORD_0: acc(uv0, "VEC2", 5126, n, 34962),
      TEXCOORD_1: acc(uv1, "VEC2", 5126, n, 34962),
      COLOR_0: acc(col, "VEC4", 5126, n, 34962),
    };
    const name = `submesh_${String(g).padStart(2, "0")}_LOD_1`;
    json.meshes.push({ name, primitives: [{ attributes, indices: acc(indices, "SCALAR", 5123, indices.length, 34963), material: 0, mode: 4 }] });
    json.nodes.push({ name, mesh: g });
    json.scenes[0].nodes.push(g);
  });

  const body = bin.bytes();
  json.buffers.push({ byteLength: body.byteLength });
  let text = new TextEncoder().encode(JSON.stringify(json));
  const pad = (4 - (text.byteLength % 4)) % 4;
  if (pad) {
    const padded = new Uint8Array(text.byteLength + pad).fill(0x20);
    padded.set(text);
    text = padded;
  }
  const out = new Uint8Array(12 + 8 + text.byteLength + 8 + body.byteLength);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, text.byteLength, true);
  dv.setUint32(16, 0x4e4f534a, true);
  out.set(text, 20);
  dv.setUint32(20 + text.byteLength, body.byteLength, true);
  dv.setUint32(24 + text.byteLength, 0x004e4942, true);
  out.set(body, 28 + text.byteLength);
  return out;
}

export interface MeshFile {
  kind: PartKind;
  /** The file's name without an extension: `<id>_<kind>_<n>`. */
  name: string;
  glb: Uint8Array;
  submeshes: number;
  triangles: number;
}

/** Every kind's triangles as GLB files for the importer. */
export function meshFiles(meshes: MapMeshes, id: string): MeshFile[] {
  const box = meshes.bounds();
  if (!box) return [];
  const out: MeshFile[] = [];
  for (const kind of ["terrain", "water", "paths", "roads", "buildings"] as PartKind[]) {
    if (!meshes.kinds().includes(kind)) continue;
    const soup = meshes.soup(kind);
    const groups = splitTriangles(soup);
    for (let f = 0; f * MAX_SUBMESHES < groups.length; f++) {
      const part = groups.slice(f * MAX_SUBMESHES, (f + 1) * MAX_SUBMESHES);
      out.push({
        kind,
        name: `${id}_${kind}_${f}`,
        glb: writeGlb(soup, part, `${id}_${kind}`, box),
        submeshes: part.length,
        triangles: part.reduce((s, g) => s + g.length, 0),
      });
    }
  }
  return out;
}
