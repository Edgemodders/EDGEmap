# EDGE<span class="y">map</span> docs

EDGEmap is for making new maps for Cyberpunk 2077: a city on the game's map screen, and the same city as a place V can walk. EDGEmap 0.2.0, the first release, has the map editor and Add to Project: install it from the VS Code Marketplace or Open VSX (search for EDGEmap).

EDGEmap is one product in two halves: a **VS Code extension** for laying out a map and baking it into a mod, and an **in-game app** for REDnode. Under both is a **map framework** for REDnode that other tools build on, with room for more **app packs**.

| Document | What it covers |
|---|---|
| [Design](design.html) | The direction so far: the parts, the two layers (the map and the playable city), roads, the map editor, Add to Project, and what comes next |
| [Tests](testing.html) | Every test, with its steps for running again |
| [Dev setup](dev-setup.html) | Building, packaging and releasing EDGEmap |
| [Changelog](changelog.html) | What changed in each release |

## Roadmap status

As of 2026-12-26. Each phase ends with a hand test by the owner.

| Phase | Status |
|---|---|
| M0 Repo | Done 2026-12-02: the scaffold, the workflows, the brand, the folders for the framework and the app packs, and the direction in the design |
| E1 Editor | Released in 0.2.0 (2026-12-13), hand test passed: the map editor on an empty plane, GLB models in the game map's look, markers with a filter, the side bar's views and Properties |
| E2 Districts and gangs | Released in 0.2.0, hand test passed: outlines drawn from above, names, colours, icons, and the gangs of each district |
| E3 Add to Project | Released in 0.2.0, hand tests passed: one button bakes the map into a WolvenKit project (meshes with the game's map materials, the map screen, markers, districts and gangs, the menu entry). Seen in the game through the Hong Kong mod |
| E4 Maps list | The script half built with E3: the hub's MAP cell becomes MAPS, with a button per installed map. Left: several map mods installed together |
| T1 Terrain editor | Done 2026-12-31, on main for 0.2.1 (built 2026-12-30, its test passed by script): **New Terrain...** and the terrain editor, a terrain file of its own, imported from a heightmap or SRTM data and shaped with brushes, with a water level ([design](design.html), "Terrain"; [tests](testing.html)) |
| T2 A map's bottom layer | Planned: the terrain under a map's models, roads and buildings, baked into the map screen |
| R Roads on the terrain | To plan with the owner: roads drawn as lines with the game's road templates, through REDbridge's road kind |
| T3 Walkable ground | Planned: the terrain baked into the place V walks; waits on REDbridge's terrain work ([#34](https://github.com/Edgemodders/REDbridge/issues/34): its collision step built on REDbridge's main on 2026-12-28, not released or tried in the game; the surface meshes next) |
| The walkable city | Spikes in REDnode's repo: roads, a street-level ground, buildings |

The spikes behind the design run in REDnode's repo for now: [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md).

EDGEmap is not affiliated with CD Projekt RED. Source code and issues: [github.com/Edgemodders/EDGEmap](https://github.com/Edgemodders/EDGEmap)
