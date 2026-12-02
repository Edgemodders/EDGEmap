<p align="center">
  <img src="docs/assets/brand/banner.png" alt="EDGEmap: the EDGE platform's map making for Cyberpunk 2077. Lay roads and place buildings on a city map, bake it, and walk it in the game." width="100%">
</p>

<p align="center">
  <a href="https://edgemodders.github.io/EDGEmap/"><img src="docs/assets/brand/badges/docs.svg" alt="docs: read the docs"></a>
  <img src="docs/assets/brand/badges/status.svg" alt="status: M0 repo set up">
  <img src="docs/assets/brand/badges/game.svg" alt="game: Cyberpunk 2077">
  <img src="docs/assets/brand/badges/vscode.svg" alt="runs in: VS Code + REDnode">
  <a href="LICENSE"><img src="docs/assets/brand/badges/license.svg" alt="license: MIT"></a>
</p>

Map making tools and a map framework for Cyberpunk 2077: a new city on the game's map screen, and the same city as a place V can walk.

- **A map framework** for [REDnode](https://github.com/Edgemodders/REDnode): loading and showing maps, reading and placing map markers, districts. Modders build their own tools on it.
- **App packs** built on the framework, each released on its own. **Map Maker** is the first.
- **A VS Code extension**: lay roads and place buildings on a full-scale map, bake it into a mod, deploy it.

**[Docs](https://edgemodders.github.io/EDGEmap/)** &middot; [Design](docs/design.md) &middot; [Changelog](CHANGELOG.md) &middot; [Tests](docs/testing.md)

> [!NOTE]
> **Status: M0, the repo set up on 2026-12-02. Nothing is released and there is nothing to install yet.** The direction is in [docs/design.md](docs/design.md): the map stays a low-poly model for the map screen, and the playable city starts as its copy and is replaced piece by piece; roads come first. The spikes behind it (a Hong Kong map on the game's map screen with districts and pins, a place for it 12 km west of Night City, a way in, and the game's bended roads) run in REDnode's repo for now: [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md).

## Repo layout

| Folder | What |
|---|---|
| `src/` | The VS Code extension (`edgemodders.edgemap`). At M0: the side bar view and a link to the docs |
| `framework/` | The map framework for REDnode. Not built yet |
| `packs/` | App packs built on the framework, each with its own version, changelog and Nexus page. `map-maker` is planned |
| `test/` | Unit tests, `npm test` |
| `docs/` | The docs site, published at https://edgemodders.github.io/EDGEmap/ |
| `nexus/` | The extension's Nexus Mods page source and upload settings (no page yet) |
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
