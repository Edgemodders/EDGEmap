import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { DOCS_URL, WIKI_URL } from "../src/links";

const root = path.resolve(__dirname, "..");

test("the wiki link is EDGEmap's front page, and EDGEkit's header book is only in the copy packaged for it", () => {
  assert.equal(WIKI_URL, "https://edgemodders.ai/wiki/edgemap/index.html");
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  // viewContainer/title is a proposed menu only EDGEkit offers: VS Code shows it as an error (the owner, 2026-12-24).
  assert.ok(!pkg.contributes.menus["viewContainer/title"], "the source has no viewContainer/title: tools/package-extension.mjs puts it in");
  assert.ok(!pkg.enabledApiProposals, "no proposed API is asked for: the Marketplace refuses it");
  assert.ok(pkg.contributes.commands.some((c: { command: string }) => c.command === "edgemap.openWiki"), "the book's command stays");
  assert.equal(pkg.scripts.package, "node tools/package-extension.mjs", "EDGEkit's local builds call npm run package");
  const script = fs.readFileSync(path.join(root, "tools", "package-extension.mjs"), "utf8");
  assert.match(script, /HEADER_BOOK = "edgemap\.openWiki"/);
});

test("the docs link is the site package.json names", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(DOCS_URL, pkg.homepage);
});

test("every pack has a pack.json that names its own folder", () => {
  const packs = path.join(root, "packs");
  for (const id of fs.readdirSync(packs)) {
    if (!fs.statSync(path.join(packs, id)).isDirectory()) continue;
    const pack = JSON.parse(fs.readFileSync(path.join(packs, id, "pack.json"), "utf8"));
    assert.equal(pack.id, id);
    assert.match(pack.version, /^\d+\.\d+\.\d+$/);
  }
});
