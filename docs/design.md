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

## Phase 1: the map editor (the owner, 2026-12-04)

The first release of the tool, asked for by the owner on 2026-12-04. It is separate from the walkable-city work (roads, ground, buildings), which goes on as spikes in REDnode's repo.

**What the owner asked for:** a full extension with its own activity bar icon, not a REDcode command. Opening EDGEmap opens the map editor on an empty plane the size of the game's map. A model (GLB) loads off disk as the map, drawn in the game map's tint. Markers are added by kind with a click on the map, edited in a property sheet, removed, and filtered by kind with checkboxes as the game's map does. Districts are outlined from above with a coloured line, named, and given an icon; each has a list of gangs or factions, each with an icon. **Add to Project** bundles the map into the project; once deployed, the map's name shows under the hub's **Maps** button and opens with its markers.

### Decisions

| Point | Decision | Why |
|---|---|---|
| Where a map lives | One file, `<name>.edgemap.json` (format 1), with paths to its models and icons | Plain text in the project: it diffs, and the bake and the in-game app read the same file |
| The editor | A VS Code custom editor over that file | Undo, redo, save and the unsaved mark are VS Code's own |
| Lists and the property sheet | In the side bar, as the other EDGE tools do: Maps, Markers, Districts, Gangs and Properties | The owner's preference; the editor keeps the whole window for the map |
| The filter | A checkbox on each marker group in the Markers view | The game's own map filter is a list of checkboxes by group |
| Marker kinds | The game's own (its marker variant names), in the game's filter groups | The bake writes real map pins, as the Hong Kong spike did |
| Marker icons in the editor | EDGEmap's own drawings | The game's icons are game files, which the repo never holds. Reading them from the modder's game through REDbridge is a later step |
| Gangs | Kept once on the map; each district lists the ones that operate in it | One gang can run several districts, with one name and one icon |
| Coordinates | The game's: x east, y north, z up, metres | The same numbers the bake writes |
| The game look | The building, road and path colours are those of the game's map materials; terrain, water and lighting are matched by eye | The game's terrain and water colours sit inside shaders |

### The map file

| Field | Holds |
|---|---|
| `id`, `name` | The id names the mod's files; the name is what the game's Maps list shows |
| `bounds` | The ground the map covers; a new map takes the game map's (x -5,500 to 6,050, y -7,300 to 5,000) |
| `models` | GLB files: `file`, `kind` (`auto`, `buildings`, `roads`, `paths`, `terrain`, `water`), `position`, `rotation`, `scale` |
| `markers` | `id`, `type`, `name`, `description`, `position` |
| `districts` | `id`, `name`, `color`, `icon`, `outline` (points seen from above), `gangs` (ids) |
| `gangs` | `id`, `name`, `icon` |

### Phases

| Phase | What | State |
|---|---|---|
| E1 Editor | The extension, the editor on the empty plane, loading GLB models in the game look, markers (add, edit, move, remove, filter), the side bar's views and Properties | Built in EDGEmap 0.1.0, hand test waiting |
| E2 Districts and gangs | Drawing and reshaping outlines, name, colour, icon, the gangs of each | Built in EDGEmap 0.1.0, same hand test |
| E3 Add to Project | The bake: the models into game meshes with the map materials, the map entity, a copy of the map screen, the menu entry, the script for pins, districts and gangs, the camera settings, the icon atlas; all through REDbridge, into a WolvenKit project | Planned. Every step was done by hand for Hong Kong (REDnode's docs/maps.md); the work is turning those scripts into one command |
| E4 Maps list | The hub's **Maps** button listing every installed map (the framework's first piece, shared by all maps) | Planned, with E3 |
| E5 First release | Docs, pictures, the Nexus page, the release | Planned |

### Open for E3 and E4

| Question | Note |
|---|---|
| Several maps installed together | The Hong Kong spike replaces the game's `menu.inkmenu` to add its screen. Two map mods would both replace it. A shared framework mod that owns the menu entries is the likely answer; unverified |
| Who owns the Maps button | The Maps test mod (a sibling session's) adds it today. It should move into the framework |
| A district's hover and outline in the game | The spike borrows one of Night City's districts per new district, so at most as many as Night City has main districts |
| Gangs on the game's district panel | Not built in the spike; the game's own gang rows are filled by script |
| Where the map sits in the world | The spike put Hong Kong at an offset. The editor works in the map's own coordinates; the offset is a bake setting |
| Model licences | The Hong Kong scene is real map data, not for release as it is |

## Next

1. The owner's hand test of E1 and E2 (docs/testing.md).
2. E3 Add to Project, then E4.
3. Apart from this phase: the walkable city (roads, a street-level ground, buildings), still as spikes in REDnode's repo.
