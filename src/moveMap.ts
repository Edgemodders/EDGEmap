// Moving a map's file into its mod project, so the project holds the map and the Maps and Project
// views list it there. Paths written relative to the old folder are written again for the new
// one: a model keeps pointing at its file where it lies, an icon's picture is copied with the map.
// Pure: no VS Code imports, so the tests run it on a scratch folder.
import * as fs from "node:fs";
import * as path from "node:path";
import { keepIcon, relativeIn } from "./iconFile";

/** Whether `file` lies in `dir` or below it. */
export function isInside(dir: string, file: string): boolean {
  return relativeIn(dir, file) !== undefined;
}

/** Where a map file moved into `toDir` would lie. */
export function movedPath(from: string, toDir: string): string {
  return path.join(toDir, path.basename(from));
}

/**
 * Moves the map file `from` into `toDir` and answers its new path. Throws, changing nothing, when
 * a file of that name is there already or the map cannot be read.
 */
export function moveMapFile(from: string, toDir: string): string {
  const to = movedPath(from, toDir);
  if (fs.existsSync(to)) throw new Error(`a file named ${path.basename(to)} is in ${toDir} already`);
  const old = path.dirname(from);
  const text = fs.readFileSync(from, "utf8");
  const map = JSON.parse(text) as { models?: { file?: unknown }[]; districts?: { icon?: unknown }[]; gangs?: { icon?: unknown }[] };

  for (const m of map.models ?? []) {
    if (typeof m.file !== "string" || !m.file || path.isAbsolute(m.file)) continue;
    const full = path.resolve(old, m.file);
    m.file = relativeIn(toDir, full) ?? full;
  }
  fs.mkdirSync(toDir, { recursive: true });
  for (const it of [...(map.districts ?? []), ...(map.gangs ?? [])]) {
    if (typeof it.icon !== "string" || !it.icon) continue;
    const full = path.isAbsolute(it.icon) ? it.icon : path.resolve(old, it.icon);
    // A picture that is gone keeps its path as written: the editor says it is not found.
    if (fs.existsSync(full)) it.icon = keepIcon(toDir, full);
  }

  const indent = /^\{\r?\n(\s+)"/.exec(text)?.[1] ?? "  ";
  fs.writeFileSync(to, JSON.stringify(map, null, indent) + "\n");
  fs.rmSync(from);
  return to;
}
