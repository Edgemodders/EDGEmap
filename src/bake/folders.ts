// A script never clears a folder it did not make (the owner's rule for every EDGE tool, 2026-12-26, after a script
// emptied the game folder). The bake starts a map's two folders afresh (source/archive/mod/edgemap/<id> and
// source/raw/mod/edgemap/<id>), so it first checks that a folder is its own: missing, empty, or holding only files
// it writes, each named after the map (`<id>_...`), with no folder inside. Anything else is refused, never cleared.
// The names are the mark: a mark file in the archive folder would be packed into the mod. No VS Code imports.
import * as fs from "node:fs";

export interface FolderCheck {
  /** Whether the bake may clear the folder. */
  own: boolean;
  /** What in it the bake did not write, for the message. */
  foreign: string[];
}

/** Whether `dir` is a folder a bake of map `id` wrote, or none at all. */
export function bakeFolder(dir: string, id: string): FolderCheck {
  if (!id.trim() || /[\\/]/.test(id)) return { own: false, foreign: [`the map id "${id}"`] };
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { own: true, foreign: [] };
    throw e;
  }
  const prefix = `${id.toLowerCase()}_`;
  const foreign = entries.filter((e) => !e.isFile() || !e.name.toLowerCase().startsWith(prefix)).map((e) => (e.isDirectory() ? `${e.name}\\` : e.name));
  return { own: foreign.length === 0, foreign };
}
