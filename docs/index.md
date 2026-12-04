# EDGE<span class="y">map</span> docs

EDGEmap is for making new maps for Cyberpunk 2077: a city on the game's map screen, and the same city as a place V can walk. It is in early development. There is nothing to install yet.

EDGEmap is one product in two halves: a **VS Code extension** for laying out a map and baking it into a mod, and an **in-game app** for REDnode. Under both is a **map framework** for REDnode that other tools build on, with room for more **app packs**.

| Document | What it covers |
|---|---|
| [Design](design.html) | The direction so far: the parts, the two layers (the map and the playable city), roads, and what comes next |
| [Tests](testing.html) | Every test, with its steps for running again |
| [Dev setup](dev-setup.html) | Building, packaging and releasing EDGEmap |
| [Changelog](changelog.html) | What changed in each release |

## Roadmap status

As of 2026-12-04. Each phase ends with a hand test by the owner.

| Phase | Status |
|---|---|
| M0 Repo | Done 2026-12-02: the scaffold, the workflows, the brand, the folders for the framework and the app packs, and the direction in the design |
| E1 Editor | Built 2026-12-04 in EDGEmap 0.1.0, hand test not run: the map editor on an empty plane, GLB models in the game map's look, markers with a filter, the side bar's views and Properties |
| E2 Districts and gangs | Built 2026-12-04 in EDGEmap 0.1.0, hand test not run: outlines drawn from above, names, colours, icons, and the gangs of each district |
| E3 Add to Project | Planned: the map baked into a WolvenKit project |
| E4 Maps list | Planned: the hub's Maps button listing every installed map |
| The walkable city | Spikes in REDnode's repo: roads, a street-level ground, buildings |

The spikes behind the design run in REDnode's repo for now: [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md).

EDGEmap is not affiliated with CD Projekt RED. Source code and issues: [github.com/Edgemodders/EDGEmap](https://github.com/Edgemodders/EDGEmap)
