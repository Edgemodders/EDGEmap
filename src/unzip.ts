// Unpacks a zip into a folder, for the starter project. Its own reader (stored and deflated
// entries, no ZIP64), so the extension needs no library and no program on the PC. No VS Code
// imports: tested from plain Node.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

export class ZipError extends Error {}

/**
 * Unpacks `zip` into `dir` and returns the files written, as paths from `dir` with forward
 * slashes. Refuses an entry that would land outside `dir`, and a zip whose files would unpack
 * to more than `maxBytes` in all (a guard against a zip made to fill the disk).
 */
export function extractZip(zip: Buffer, dir: string, maxBytes = 2 * 1024 ** 3): string[] {
  // The end of central directory record: its signature within the last 64 KB plus 22 bytes.
  let end = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new ZipError("not a zip file");
  const count = zip.readUInt16LE(end + 10);
  let p = zip.readUInt32LE(end + 16);
  if (count === 0xffff || p === 0xffffffff) throw new ZipError("a ZIP64 file, which EDGEmap does not unpack");
  const root = path.resolve(dir);
  const written: string[] = [];
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (p + 46 > zip.length || zip.readUInt32LE(p) !== 0x02014b50) throw new ZipError("a broken zip: bad directory entry");
    const method = zip.readUInt16LE(p + 10);
    const packed = zip.readUInt32LE(p + 20);
    const size = zip.readUInt32LE(p + 24);
    const nameLen = zip.readUInt16LE(p + 28);
    const extraLen = zip.readUInt16LE(p + 30);
    const commentLen = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const name = zip.toString("utf8", p + 46, p + 46 + nameLen).replace(/\\/g, "/");
    p += 46 + nameLen + extraLen + commentLen;

    const target = path.resolve(root, name);
    if (target !== root && !target.startsWith(root + path.sep)) throw new ZipError(`a zip entry outside its folder: ${name}`);
    if (name.endsWith("/")) {
      fs.mkdirSync(target, { recursive: true });
      continue;
    }
    total += size;
    if (total > maxBytes) throw new ZipError("the zip unpacks to more than EDGEmap allows");
    if (local + 30 > zip.length || zip.readUInt32LE(local) !== 0x04034b50) throw new ZipError(`a broken zip: bad header for ${name}`);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + packed);
    let out: Buffer;
    if (method === 0) out = data;
    else if (method === 8) out = zlib.inflateRawSync(data, { maxOutputLength: size + 1 });
    else throw new ZipError(`a zip entry packed in a way EDGEmap does not unpack (method ${method}): ${name}`);
    if (out.length !== size) throw new ZipError(`a broken zip: ${name} unpacked to ${out.length} bytes, not ${size}`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, out);
    written.push(path.relative(root, target).replace(/\\/g, "/"));
  }
  return written;
}
