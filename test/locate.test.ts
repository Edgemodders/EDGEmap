import { test } from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { findGame, userSetting } from "../src/bridge";

test("the game is found from a VS Code setting of EDGEmap's, REDcode's or EDGEdeck's", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edgemap-locate-"));
  try {
    const game = path.join(dir, "The Game");
    fs.mkdirSync(path.join(game, "bin", "x64"), { recursive: true });
    fs.writeFileSync(path.join(game, "bin", "x64", "Cyberpunk2077.exe"), "");
    const appData = path.join(dir, "AppData");
    fs.mkdirSync(path.join(appData, "Code", "User"), { recursive: true });
    const settings = (text: string) => fs.writeFileSync(path.join(appData, "Code", "User", "settings.json"), text);

    // Comments, a trailing comma, backslashes written as JSON writes them.
    settings(`{\n  // the game\n  "editor.fontSize": 14,\n  "redcode.gamePath": ${JSON.stringify(game)},\n}`);
    assert.equal(userSetting("redcode.gamePath", appData), game);
    assert.equal(userSetting("edgedeck.gamePath", appData), undefined);
    assert.equal(findGame(undefined, appData), game);

    // A setting that names no game folder is passed over; an empty one counts as unset.
    settings(`{ "edgemap.gameDir": "", "redcode.gamePath": "C:\\\\nowhere", "edgedeck.gamePath": ${JSON.stringify(game)} }`);
    assert.equal(userSetting("edgemap.gameDir", appData), undefined);
    assert.equal(findGame(undefined, appData), game);

    // The one given wins.
    assert.equal(findGame(game, path.join(dir, "none")), game);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
