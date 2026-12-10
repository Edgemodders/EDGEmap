import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { STARTER_URL } from "../src/links";
import { ZipError, extractZip } from "../src/unzip";

/** A zip of the given entries: stored, or deflated when `deflate` is set. A name ending in "/" is a folder. */
function makeZip(entries: { name: string; data?: Buffer; deflate?: boolean }[]): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8");
    const data = e.data ?? Buffer.alloc(0);
    const packed = e.deflate ? zlib.deflateRawSync(data) : data;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(e.deflate ? 8 : 0, 8);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(e.deflate ? 8 : 0, 10);
    dir.writeUInt32LE(packed.length, 20);
    dir.writeUInt32LE(data.length, 24);
    dir.writeUInt16LE(name.length, 28);
    dir.writeUInt32LE(offset, 42);
    parts.push(local, name, packed);
    central.push(dir, name);
    offset += 30 + name.length + packed.length;
  }
  const centralSize = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...central, end]);
}

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-unzip-"));

test("a zip unpacks: stored and deflated files, folders, nested paths", () => {
  const dir = scratch();
  try {
    const big = Buffer.alloc(50000, "model ");
    const written = extractZip(
      makeZip([
        { name: "hongkong.edgemap.json", data: Buffer.from('{"format":1}') },
        { name: "icons/" },
        { name: "icons/central.png", data: Buffer.from([1, 2, 3]) },
        { name: "models\\hk_roads.glb", data: big, deflate: true },
        { name: "source/archive/" },
      ]),
      dir,
    );
    assert.deepEqual(written.sort(), ["hongkong.edgemap.json", "icons/central.png", "models/hk_roads.glb"]);
    assert.equal(fs.readFileSync(path.join(dir, "hongkong.edgemap.json"), "utf8"), '{"format":1}');
    assert.ok(fs.readFileSync(path.join(dir, "models", "hk_roads.glb")).equals(big));
    assert.ok(fs.statSync(path.join(dir, "source", "archive")).isDirectory());
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("an entry that would land outside the folder is refused, and nothing of it is written", () => {
  const dir = scratch();
  try {
    const inner = path.join(dir, "in");
    assert.throws(() => extractZip(makeZip([{ name: "../out.txt", data: Buffer.from("x") }]), inner), ZipError);
    assert.throws(() => extractZip(makeZip([{ name: "a/../../out.txt", data: Buffer.from("x") }]), inner), ZipError);
    assert.equal(fs.existsSync(path.join(dir, "out.txt")), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("what is not a zip, a zip over the size allowed, and a file whose size is misstated are refused", () => {
  const dir = scratch();
  try {
    assert.throws(() => extractZip(Buffer.from("not a zip at all, only some text long enough"), dir), ZipError);
    assert.throws(() => extractZip(makeZip([{ name: "a.bin", data: Buffer.alloc(2000) }]), dir, 1000), ZipError);
    const lying = makeZip([{ name: "b.bin", data: Buffer.alloc(100, 7), deflate: true }]);
    lying.writeUInt32LE(10, lying.length - 22 - (46 + 5) + 24); // the directory's unpacked size
    assert.throws(() => extractZip(lying, dir));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("the starter comes from the Hong Kong mod's newest release, over https", () => {
  assert.match(STARTER_URL, /^https:\/\/github\.com\/Edgemodders\/HongKong\/releases\/latest\/download\/HongKong-starter\.zip$/);
});
