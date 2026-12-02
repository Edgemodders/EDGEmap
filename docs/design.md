---
title: Design
---

# Design

**Draft 0, 2026-12-02: the direction, not yet a design.** It records what the owner has decided and what the spikes have found, so the design proper can start from it. Nothing here is built in this repo. The research log with every spike's details is in REDnode: [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md).

## What EDGEmap is for

Making new maps for Cyberpunk 2077: a city shown on the game's map screen, and the same city as a place V can walk. The first one is a fictional Hong Kong, 12 km west of Night City in the same world.

**The first milestone (the owner, 2026-12-02):** paint the roads on a map, add buildings, bake it and deploy it into the game, so it shows up like Hong Kong and is playable.

## The parts

| Part | Where | What |
|---|---|---|
| The map framework | `framework/` | The layer under every map tool: loading and showing maps, reading and placing map markers, districts, the map package. Modders build REDnode tools on top of it |
| The VS Code extension | `src/` | One half of EDGEmap: most of the map editing, such as laying roads onto the full-scale map, and the bake into a mod |
| The in-game app | `packs/edgemap` | The other half of EDGEmap, a REDnode app pack with the same name (the owner, 2026-12-02: the extension and the in-game app are two halves of the same product). It brings elements of the editor into the game for viewing and further editing, such as viewing the map and dropping markers of various types on it. Not defined further yet: the details come when it is built |
| Other app packs | `packs/` | More REDnode apps built on the framework, each released on its own. None yet |
| REDnode | Its own repo | What must run in the game's runtime: the plugin, the overlay, the world and map calls the framework stands on |

Not decided: where the framework runs (inside REDnode, as a REDnode package with a service, or both), and what the extension does against what the in-game app does.

## Two layers: the map and the playable city

The owner's direction, 2026-12-02.

| Layer | What it is |
|---|---|
| The map | The untextured low-poly city, for the map screen. It stays intact |
| The playable city | Starts as a copy of the map. Modders replace it piece by piece with real buildings (LODs, game materials), roads, props and surfaces. What is not yet built stays a placeholder in the map's shape |

| Point | Consequence |
|---|---|
| One coordinate frame for both | As Night City's own map and sectors have |
| Each building has a state | Placeholder or built. The unit of work, and of a contribution, is one building or one block |
| Placeholders must be separable | The playable copy needs one object per building or block, with an id |
| The id links the layers | The same id on the map building, the placeholder and the replacement |
| The map changes only on purpose | A new or removed building reaches the map through a deliberate "publish to map" step |
| Who owns the ids | The source scene gives the first ids; after that the map package is the master |
| Roads and ground | Continuous surfaces, not objects: their own system, and the first priority |

## Roads

The owner's idea: Night City's roads as a palette an author paints onto the full-scale map.

Found by reading the game's files (2026-12-02): the game already works this way. Its roads are straight template pieces, named by cross-section (1x1 with sidewalks, two-lane highway, and so on; about a thousand of them), and a sector node bends each piece along a curve with a chain of cross-section transforms. Intersections are one-off baked meshes.

So an author's road is a line and a template name; the tool works out the pieces and their bends and writes the sector.

| Open | State |
|---|---|
| May a mod's sector hold the game's bended road node? | One road is built in a Hong Kong sector; its in-game test is waiting |
| The road's collision | Not read yet |
| Intersections | Reuse the game's where they fit, or generate a patch from the roads that meet |
| Traffic lanes (cars, the GPS line) | Not found yet |

## What exists outside this repo

| Thing | Where |
|---|---|
| The Hong Kong map: model, screen, districts, pins, the place in the world, the way in | A project on the dev PC, built by scripts; proven in game step by step (REDnode's docs/maps.md) |
| The road spike | A second project on the dev PC |

They move here once the map package's shape is settled.

## Next

1. The road test in the game.
2. The map package: what a map is made of on disk (layers, ids, roads, districts, pins), since the extension, the framework and the in-game app all read and write it.
3. The phases to the first milestone.
