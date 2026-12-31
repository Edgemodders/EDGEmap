<p align="center">
  <img src="docs/assets/brand/banner.png" alt="EDGEmap: the EDGE platform's map making for Cyberpunk 2077. Lay roads and place buildings on a city map, bake it, and walk it in the game." width="100%">
</p>

<p align="center">
  <a href="https://edgemodders.github.io/EDGEmap/"><img src="docs/assets/brand/badges/docs.svg" alt="docs: read the docs"></a>
  <img src="docs/assets/brand/badges/status.svg" alt="status: v0.2.0">
  <img src="docs/assets/brand/badges/game.svg" alt="game: Cyberpunk 2077">
  <img src="docs/assets/brand/badges/vscode.svg" alt="runs in: VS Code + REDnode">
  <a href="LICENSE"><img src="docs/assets/brand/badges/license.svg" alt="license: MIT"></a>
</p>

Map making tools and a map framework for Cyberpunk 2077: a new city on the game's map screen, and the same city as a place V can walk.

EDGEmap is one product in two halves:

- **A VS Code extension**: lay roads and place buildings on a full-scale map, bake it into a mod, deploy it.
- **An in-game app** for [REDnode](https://github.com/Edgemodders/REDnode), released as the app pack **EDGEmap for REDnode**.

Under both is **a map framework** for REDnode: loading and showing maps, reading and placing map markers, districts. Modders build their own tools on it, and more app packs can follow.

**[Docs](https://edgemodders.github.io/EDGEmap/)** &middot; [Design](docs/design.md) &middot; [Changelog](CHANGELOG.md) &middot; [Tests](docs/testing.md)

> [!NOTE]
> **Status: 0.2.0 released on 2026-12-13, tested on game 2.51**, the first release: the map editor and Add to Project. EDGEmap is on the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=Edgemodders.edgemap) and [Open VSX](https://open-vsx.org/extension/edgemodders/edgemap), and its MCP server on npm as `@edgemodders/edgemap-mcp`. The editor opens a map on an empty plane the size of the game's map, loads GLB models in the game map's look, and edits markers, districts and gangs; Add to Project bakes the map into a WolvenKit project, and in the game the hub's MAP cell becomes MAPS with the map beside Night City's. **Open the Hong Kong Starter** fetches a finished map, the [Hong Kong](https://github.com/Edgemodders/HongKong) mod's own. In the game a baked map needs redscript, Codeware and TweakXL: for game 2.51 that is RED4ext 1.32.0, Codeware 1.22.0 and TweakXL 1.13.0, or later (the Hong Kong mod's baked map passed its game test on those official releases on 2026-12-30). Roads and buildings laid in the editor, and the in-game app, come later ([design](docs/design.md), [tests](docs/testing.md)).

## Repo layout

| Folder | What |
|---|---|
| `src/` | The VS Code extension (`edgemodders.edgemap`): the map editor, the side bar's views (the Project view among them: what the open project holds for EDGEmap), and the bake behind Add to Project (`src/bake/`) |
| `framework/` | The map framework. Its first piece: the game script every baked map shares (`scripts/EDGEmap.reds`) |
| `packages/edgemap-mcp/` | The MCP server for AI assistants: read and change maps, draw icons, bake (its own README). On npm as `@edgemodders/edgemap-mcp` |
| `packs/` | App packs built on the framework, each with its own version, changelog and Nexus page. `edgemap`, the in-game half, is planned |
| `test/` | Unit tests, `npm test` |
| `docs/` | The docs site, published at https://edgemodders.github.io/EDGEmap/ |
| `nexus/` | The extension's Nexus Mods page source and upload settings (mod 41085, made on 2026-12-10; not published yet) |
| `tools/` | `brand/` renders the banner, icon and badges; `release-notes.mjs` and `nexus-zip.mjs` serve the Release workflow; `release/readme-check.mjs` is shared with the other EDGE repos |

## Build

```powershell
npm install
npm run typecheck
npm run build
npm test
```

Press F5 in VS Code to run it. More in [Dev setup](docs/dev-setup.md).

Not affiliated with CD Projekt RED.
