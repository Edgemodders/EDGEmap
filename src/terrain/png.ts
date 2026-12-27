// Greyscale PNG for a terrain's heights (T1, docs/design.md "Terrain"): written as 16-bit grey, which any image tool
// reads and a heightmap import fills; read as 8 or 16-bit grey or 8 or 16-bit colour (the red channel), so a heightmap
// made elsewhere can be imported. No VS Code imports. Interlaced PNGs and palettes are refused, with why.
import * as zlib from "node:zlib";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(parts: Buffer[]): number {
  let c = 0xffffffff;
  for (const b of parts) for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32([head.subarray(4), data]), 0);
  return Buffer.concat([head, data, crc]);
}

/** A grey picture: one value a pixel, row 0 at the top, 0 to 65535 for 16 bits, 0 to 255 for 8. */
export interface GreyImage {
  width: number;
  height: number;
  depth: 8 | 16;
  data: Uint16Array;
}

/** Writes a grey PNG (16-bit unless `depth` is 8). */
export function encodeGrey(img: GreyImage): Buffer {
  const { width, height, depth, data } = img;
  if (data.length !== width * height) throw new Error(`the picture holds ${data.length} values, not ${width} x ${height}`);
  const bpp = depth / 8;
  const raw = Buffer.alloc(height * (1 + width * bpp));
  let o = 0;
  for (let y = 0; y < height; y++) {
    raw[o++] = 0; // no filter: heights compress well enough as they are
    for (let x = 0; x < width; x++) {
      const v = data[y * width + x];
      if (depth === 16) {
        raw.writeUInt16BE(v, o);
        o += 2;
      } else raw[o++] = v;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = depth;
  ihdr[9] = 0; // grey
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([SIGNATURE, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 6 })), chunk("IEND", Buffer.alloc(0))]);
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Reads a PNG as grey: grey pictures as they are, colour pictures by their red channel. */
export function decodeGrey(file: Buffer): GreyImage {
  if (file.length < 8 || !file.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG file");
  let o = 8;
  let width = 0, height = 0, depth = 0, colour = -1, interlace = 0;
  const idat: Buffer[] = [];
  while (o + 8 <= file.length) {
    const len = file.readUInt32BE(o);
    const type = file.toString("ascii", o + 4, o + 8);
    const data = file.subarray(o + 8, o + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      depth = data[8];
      colour = data[9];
      interlace = data[12];
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    o += 12 + len;
  }
  if (!width || !height) throw new Error("the PNG has no picture header");
  if (interlace) throw new Error("the PNG is interlaced: save it without interlacing");
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colour as 0 | 2 | 4 | 6];
  if (!channels) throw new Error(colour === 3 ? "the PNG uses a palette: save it as greyscale" : `the PNG's colour type ${colour} is not read`);
  if (depth !== 8 && depth !== 16) throw new Error(`the PNG has ${depth}-bit samples: 8 or 16 are read`);
  const bpp = (channels * depth) / 8;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  if (raw.length < height * (stride + 1)) throw new Error("the PNG's picture data is cut short");
  const rows = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[src + i];
      const a = i >= bpp ? rows[dst + i - bpp] : 0;
      const b = y > 0 ? rows[dst - stride + i] : 0;
      const c = i >= bpp && y > 0 ? rows[dst - stride + i - bpp] : 0;
      let v: number;
      switch (filter) {
        case 0: v = x; break;
        case 1: v = x + a; break;
        case 2: v = x + b; break;
        case 3: v = x + ((a + b) >> 1); break;
        case 4: v = x + paeth(a, b, c); break;
        default: throw new Error(`the PNG has an unknown row filter ${filter}`);
      }
      rows[dst + i] = v & 0xff;
    }
  }
  const data = new Uint16Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const at = p * bpp; // the first channel: grey, or red
    data[p] = depth === 16 ? rows.readUInt16BE(at) : rows[at];
  }
  return { width, height, depth: depth as 8 | 16, data };
}
