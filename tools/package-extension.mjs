// Packages EDGEmap with vsce, with the book in EDGEkit's side bar header put in (as REDcode's tools/package-extension.mjs).
//   node tools/package-extension.mjs [more arguments for vsce package]      (npm run package)
// That header's menu, viewContainer/title, is a proposed one that only EDGEkit offers. In the source, VS Code shows an
// error for it at every F5, and an installed copy logs it, so the entry is not in package.json (the owner, 2026-12-24):
// it is written there for the packaging alone, and the file is put back byte for byte, also when vsce fails.
// This is the copy for EDGEkit: its local builds (its extensions.json calls npm run package) and Open VSX, where it gets
// its extensions. The release workflow packages the Marketplace's, GitHub's and Nexus's copy with vsce itself, plain.
// If a run is killed midway, package.json can stay changed: look at git status before a commit.
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

const repo = path.resolve(import.meta.dirname, "..");
/** The command in the header: EDGEmap's front page in the EDGE wiki. */
export const HEADER_BOOK = "edgemap.openWiki";

const manifest = path.join(repo, "package.json");
const source = fs.readFileSync(manifest);
const args = process.argv.slice(2);

let status = 1;
try {
  const pkg = JSON.parse(source.toString("utf8"));
  const c = pkg.contributes;
  if (!c.commands.some((x) => x.command === HEADER_BOOK)) throw new Error(`package.json has no command ${HEADER_BOOK}`);
  const container = c.viewsContainers.activitybar[0].id;
  c.menus = { "viewContainer/title": [{ command: HEADER_BOOK, when: `viewContainer == workbench.view.extension.${container}`, group: "navigation" }], ...c.menus };
  fs.writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
  const vsce = path.join(repo, "node_modules", "@vscode", "vsce", "vsce");
  status = spawnSync(process.execPath, [vsce, "package", "--no-dependencies", "--readme-path", "README.marketplace.md", ...args], { cwd: repo, stdio: "inherit" }).status ?? 1;
} finally {
  fs.writeFileSync(manifest, source);
}
process.exit(status);
