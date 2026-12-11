// Where a map keeps an icon's picture. A picture under the map's folder is stored relative to the
// map file; one picked from outside is copied into the map's `icons` folder first, so a map moved
// to another PC keeps its icons. Pure: no VS Code imports, so the tests run it on a scratch folder.
import * as fs from "node:fs";
import * as path from "node:path";

const slashes = (p: string): string => p.replace(/\\/g, "/");

/** `full` relative to `folder` with forward slashes, or undefined when it lies outside. */
export function relativeIn(folder: string, full: string): string | undefined {
  const rel = path.relative(folder, full);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return undefined;
  return slashes(rel);
}

const same = (a: string, b: string): boolean => {
  try {
    const sa = fs.statSync(a);
    const sb = fs.statSync(b);
    return sa.size === sb.size && fs.readFileSync(a).equals(fs.readFileSync(b));
  } catch {
    return false;
  }
};

/**
 * The path to store for an icon picked at `full`, for a map kept in `folder`. A picture outside
 * the folder is copied to `icons/<its name>`; a different picture already there under that name
 * is kept, and the new one gets a number after its name.
 */
export function keepIcon(folder: string, full: string): string {
  const inside = relativeIn(folder, full);
  if (inside) return inside;
  const icons = path.join(folder, "icons");
  const ext = path.extname(full);
  const stem = path.basename(full, ext);
  fs.mkdirSync(icons, { recursive: true });
  for (let n = 1; ; n++) {
    const target = path.join(icons, `${stem}${n === 1 ? "" : `_${n}`}${ext}`);
    if (!fs.existsSync(target)) {
      fs.copyFileSync(full, target);
      return slashes(path.relative(folder, target));
    }
    if (same(full, target)) return slashes(path.relative(folder, target));
  }
}
