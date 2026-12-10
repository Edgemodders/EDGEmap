<p align="center">
  <img src="docs/assets/brand/banner.png" alt="EDGEmap: the EDGE platform's map making for Cyberpunk 2077. Lay roads and place buildings on a city map, bake it, and walk it in the game." width="100%">
</p>

<p align="center">
  <a href="https://edgemodders.github.io/EDGEmap/"><img src="docs/assets/brand/badges/docs.svg" alt="docs: read the docs"></a>
  <img src="docs/assets/brand/badges/status.svg" alt="status: E3 bake built">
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
> **Status: the map editor and Add to Project are built (EDGEmap 0.2.0, 2026-12-04) and wait for their hand tests. Nothing is released and there is nothing to install yet.** The editor opens a map on an empty plane the size of the game's map, loads GLB models in the game map's look, and edits markers, districts and their gangs. **Add to Project** bakes the map into a WolvenKit project: once deployed, the game's hub lists it under Maps and shows it on the game's own map screen. Both were run by script inside VS Code on 2026-12-04, every step as expected. A baked Hong Kong test map is deployed to the development game since 2026-12-05; it has not been run in the game yet. The plan is in [docs/design.md](docs/design.md), "Phase 1: the map editor" and "Add to Project (E3)". The walkable city is a separate line of work, whose direction is in [docs/design.md](docs/design.md): the map stays a low-poly model for the map screen, and the playable city starts as its copy and is replaced piece by piece; roads come first. The spikes behind it (a Hong Kong map on the game's map screen with districts and pins, a place for it 12 km west of Night City, a way in, and the game's bended roads) run in REDnode's repo for now: [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md).

## Repo layout

| Folder | What |
|---|---|
| `src/` | The VS Code extension (`edgemodders.edgemap`): the map editor, the side bar's views (the Project view among them: what the open project holds for EDGEmap), and the bake behind Add to Project (`src/bake/`) |
| `framework/` | The map framework. Its first piece: the game script every baked map shares (`scripts/EDGEmap.reds`) |
| `packages/edgemap-mcp/` | The MCP server for AI assistants: read and change maps, draw icons, bake (its own README). Not on npm yet |
| `packs/` | App packs built on the framework, each with its own version, changelog and Nexus page. `edgemap`, the in-game half, is planned |
| `test/` | Unit tests, `npm test` |
| `docs/` | The docs site, published at https://edgemodders.github.io/EDGEmap/ |
| `nexus/` | The extension's Nexus Mods page source and upload settings (the page exists since 2026-12-10; its number is not in yet) |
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
