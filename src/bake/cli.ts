// Add to Project from a command line, for checks: the same bake the editor runs, with no editor.
//
//   node dist-test/bake-cli.cjs <map.edgemap.json> <project folder> [--game <folder>] [--bridge <REDbridge.exe>] [--atlas <sheet.png>]
//
// The editor draws the icon sheet itself; here it is drawn by src/atlas.ts, the same picture,
// unless `--atlas` gives one ready made (its cells as plan.ts lays them out).
import * as fs from "node:fs";
import * as path from "node:path";
import frameworkScript from "../../framework/scripts/EDGEmap.reds";
import { parseMap } from "../model";
import { BridgeClient, findBridge, findGame } from "../bridge";
import { bake, newProject } from "./bake";
import { ATLAS_CELL } from "./plan";
import { drawSheet } from "../atlas";

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const opt = (name: string): string | undefined => {
    const i = args.indexOf(name);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const game = findGame(opt("--game"));
  const exe = findBridge(opt("--bridge"));
  const atlas = opt("--atlas");
  const [mapFile, project] = args;
  if (!mapFile || !project) {
    console.error("usage: bake-cli <map.edgemap.json> <project folder> [--game <folder>] [--bridge <REDbridge.exe>] [--atlas <sheet.png>]");
    return 2;
  }
  if (!game) throw new Error("the game folder was not found: pass --game");
  if (!exe) throw new Error("REDbridge was not found: pass --bridge");
  const { map, error } = parseMap(fs.readFileSync(mapFile, "utf8"));
  if (!map) throw new Error(`the map file has a fault: ${error}`);
  if (!fs.existsSync(path.join(project, "source"))) newProject(project, map.id);
  const bridge = new BridgeClient(exe, game);
  bridge.start();
  try {
    const info = await bridge.call<{ version: string; gameLoaded: boolean }>("bridge.info");
    console.log(`REDbridge ${info.version}, game ${info.gameLoaded ? "loaded" : "not loaded"}`);
    const result = await bake({
      map,
      mapFile: path.resolve(mapFile),
      project: path.resolve(project),
      bridge,
      frameworkScript,
      atlas: async (plan) => {
        if (atlas) return fs.readFileSync(atlas);
        if (!plan.parts.length) return undefined;
        const folder = path.dirname(path.resolve(mapFile));
        const { png, skipped } = await drawSheet(plan.sheet, ATLAS_CELL, plan.parts.map((p) => ({ column: p.column, row: p.row, file: path.isAbsolute(p.icon) ? p.icon : path.join(folder, p.icon) })));
        for (const f of skipped) console.log(`warning: an icon was not drawn: ${f}`);
        return png;
      },
      progress: (text) => console.log(`  ${text}`),
    });
    for (const m of result.meshes) console.log(`mesh ${m.name}: ${m.kind}, ${m.submeshes} submeshes, ${m.triangles} triangles`);
    for (const f of result.written) console.log(`wrote ${f}`);
    for (const w of result.warnings) console.log(`warning: ${w}`);
    console.log(`done in ${result.seconds.toFixed(1)} s`);
    return 0;
  } catch (e) {
    console.error(bridge.log.slice(-15).join("\n"));
    throw e;
  } finally {
    bridge.stop();
  }
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(`failed: ${(e as Error).message}`);
    process.exit(1);
  },
);
