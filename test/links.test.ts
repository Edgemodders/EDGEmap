import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { DOCS_URL, WIKI_URL } from "../src/links";

const root = path.resolve(__dirname, "..");

test("the wiki link is EDGEmap's front page in EDGEweb's wiki, and the book is in EDGEmap's own header only", () => {
  assert.equal(WIKI_URL, "https://edgemodders.ai/wiki/edgemap/index.html");
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  const containers = pkg.contributes.viewsContainers.activitybar.map((c: { id: string }) => `workbench.view.extension.${c.id}`);
  for (const entry of pkg.contributes.menus["viewContainer/title"]) {
    const named = [...String(entry.when).matchAll(/viewContainer == (\S+)/g)].map((m) => m[1]);
    assert.ok(named.length && named.every((c) => containers.includes(c)), entry.when);
  }
  assert.ok(!pkg.enabledApiProposals, "no proposed API is asked for, so the stores take the VSIX as before");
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
