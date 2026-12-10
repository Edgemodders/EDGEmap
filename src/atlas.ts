// The map's icon sheet drawn without the editor, for a bake from a command line or from the MCP
// server. The same picture the editor's page draws (drawAtlas in src/webview/map.ts): each icon
// scaled to fit inside its cell with a margin of a sixteenth of the cell, centred, on a clear
// ground. Drawn by resvg (WebAssembly, bundled), which reads SVG, PNG, JPEG, GIF and WebP icons.
// No VS Code imports.
import * as fs from "node:fs";
import * as path from "node:path";
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";

export interface SheetPart {
  column: number;
  row: number;
  /** The picture's file, as a full path. */
  file: string;
}

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

/** True for a file the sheet can draw, by its ending. */
export function isPicture(file: string): boolean {
  return path.extname(file).toLowerCase() in TYPES;
}

let ready: Promise<void> | undefined;
function start(): Promise<void> {
  ready ??= initWasm(wasm);
  return ready;
}

/**
 * Fonts for text inside SVG icons: the WebAssembly build sees no system fonts, so a few of
 * Windows' own are read when they are there. Without any, text in an SVG icon is not drawn.
 */
let fonts: Uint8Array[] | undefined;
function fontBuffers(): Uint8Array[] {
  if (fonts) return fonts;
  fonts = [];
  const dir = path.join(process.env.WINDIR ?? process.env.SystemRoot ?? "C:\\Windows", "Fonts");
  for (const name of ["arial.ttf", "arialbd.ttf", "segoeui.ttf", "segoeuib.ttf", "msyh.ttc", "consola.ttf"]) {
    try {
      fonts.push(fs.readFileSync(path.join(dir, name)));
    } catch {
      // not on this PC
    }
  }
  return fonts;
}

async function render(svg: string, width: number): Promise<Buffer> {
  await start();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { fontBuffers: fontBuffers(), defaultFontFamily: "Arial", loadSystemFonts: false },
  });
  try {
    const image = resvg.render();
    try {
      return Buffer.from(image.asPng());
    } finally {
      image.free();
    }
  } finally {
    resvg.free();
  }
}

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

async function imageTag(file: string, x: number, y: number, size: number): Promise<string | undefined> {
  let type = TYPES[path.extname(file).toLowerCase()];
  if (!type) return undefined;
  let data: Buffer;
  try {
    data = fs.readFileSync(file);
    // An SVG icon is drawn on its own first: as a picture inside another SVG its text finds no font.
    if (type === "image/svg+xml") {
      data = await render(data.toString("utf8"), size * 2);
      type = "image/png";
    }
  } catch {
    return undefined;
  }
  return `<image x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" href="data:${type};base64,${esc(data.toString("base64"))}"/>`;
}

/**
 * The sheet as a PNG, and the files that could not be drawn (missing, or not a picture). A part
 * that cannot be drawn leaves its cell clear, as in the editor.
 */
export async function drawSheet(sheet: { width: number; height: number }, cell: number, parts: SheetPart[]): Promise<{ png: Buffer; skipped: string[] }> {
  const margin = Math.round(cell / 16);
  const room = cell - margin * 2;
  const skipped: string[] = [];
  const tags: string[] = [];
  for (const p of parts) {
    const tag = await imageTag(p.file, p.column * cell + margin, p.row * cell + margin, room);
    if (tag) tags.push(tag);
    else skipped.push(p.file);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sheet.width}" height="${sheet.height}" viewBox="0 0 ${sheet.width} ${sheet.height}">${tags.join("")}</svg>`;
  return { png: await render(svg, sheet.width), skipped };
}

/** One picture as a PNG of a given width, to look at an icon. Undefined when it cannot be read. */
export async function drawPicture(file: string, size = 256): Promise<Buffer | undefined> {
  const tag = await imageTag(file, 0, 0, size);
  if (!tag) return undefined;
  return render(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${tag}</svg>`, size);
}
