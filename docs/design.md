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
| `origin` | Where the map's own 0, 0, 0 sits in the game world. Everything else is in the map's own coordinates; Add to Project moves it all by this. 0, 0, 0 when left out |
| `travel` | True when V can stand in the place the map shows: V's marker shows on it, and its fast travel markers take V in. False when left out |
| `spawnedGround` | True when the ground V stands on is spawned by a mod while the game runs, not part of the game world: a fast travel marker then takes V in only once something tagged `edgemap_<id>_ground` (Codeware's dynamic entity system) is in the world, and shows a message otherwise. False when left out |
| `models` | GLB files: `file`, `kind` (`auto`, `buildings`, `roads`, `paths`, `terrain`, `water`), `position`, `rotation`, `scale` |
| `markers` | `id`, `type`, `name`, `description`, `position` |
| `districts` | `id`, `name`, `color`, `icon`, `outline` (points seen from above), `gangs` (ids) |
| `gangs` | `id`, `name`, `icon` |

### Phases

| Phase | What | State |
|---|---|---|
| E1 Editor | The extension, the editor on the empty plane, loading GLB models in the game look, markers (add, edit, move, remove, filter), the side bar's views and Properties | Built in EDGEmap 0.1.0, hand test waiting |
| E2 Districts and gangs | Drawing and reshaping outlines, name, colour, icon, the gangs of each | Built in EDGEmap 0.1.0, same hand test |
| E3 Add to Project | The bake: the models into game meshes with the map materials, the map entity, a copy of the map screen, the menu entry, the scripts for markers, districts and gangs, the camera settings, the icon atlas; all through REDbridge, into a WolvenKit project | Built in EDGEmap 0.2.0, hand test waiting. Run for real on the Hong Kong models, from a command line and by script inside VS Code; the baked test map is deployed to the development game since 2026-12-05 and has not been run there yet |
| E4 Maps list | The hub's **Maps** button listing every installed map | Its script half is built with E3 (the framework's script). What is left: several map mods installed together |
| E5 First release | Docs, pictures, the Nexus page, the release | Planned |
| X1 Assistant tools | An MCP server (`packages/edgemap-mcp`, to be `@edgemodders/edgemap-mcp` on npm): an assistant finds, reads, makes and changes map files, sets district and gang icons from SVG it writes itself or from a picture file, looks at the icon sheet, and runs Add to Project. Asked for by the owner on 2026-12-10 | Built on main on 2026-12-10, run as an MCP client by script; not on npm, not in the EDGE plugin, not used by an assistant on a real map yet |
| X2 Assistant tools, connected | The package on npm with EDGEmap's first release, a place in the EDGE plugin, **Connect an Assistant** in the extension, and REDnode's in-game assistants (through REDnode's shared REDbridge, as EDGEmat and EDGEhack) | Planned, with E5 |

From the script runs of 2026-12-04 and 2026-12-07 (docs/testing.md). The owner decided the open ones on 2026-12-08 and 2026-12-09 ("Go with recommendations"); the three marked built on 2026-12-10 wait for their hand test (docs/testing.md, "Icons, clashing ids and the side bar"):

| Seen | Question |
|---|---|
| The map file stores each icon as a full path | Decided 2026-12-09, built 2026-12-10 (`src/iconFile.ts`): a picture picked from outside the map's folder is copied into the map's `icons` folder, and every icon picked is stored relative to the map file, so a map moved to another PC keeps its icons. A map file written before keeps the full paths it has until its icons are picked again |
| A dragged marker takes the height of the model under the pointer, and 0 where there is none | Decided: on a model it takes the model's height, off any model it keeps its own (`DROP_HEIGHT` `surfaceElseKeep` in `src/markerDrop.ts`, 74c5e12). Chosen by EDGEweb's nightly run on 2026-12-07 and confirmed by the owner on 2026-12-08 ("Go with recommendations here") |
| A reopened map starts in the default tilted view | Built on 2026-12-07: the view is kept per map on this PC (VS Code's own storage, the last 50 maps), not in the map file, so looking round never changes the file |
| Two map files with the same id share one row in the Project view, so the second is not shown | Decided 2026-12-09, built 2026-12-10 (`clash` in `src/projectFiles.ts`): both rows show, each with a warning sign and the other file named in its tooltip |
| Showing EDGEmap's side bar with no saved map open opens an untitled "New Map.edgemap.json" tab | Decided 2026-12-09, built 2026-12-10: showing the side bar opens a saved map when the folder has one and nothing otherwise; **Open the Map Editor** with no saved map asks for a new map's name and place |
| No progress note was seen for the scripts step of the bake | Likely too brief to see; hold it a moment longer? |

## Add to Project (E3)

The **Add to Project** button (the editor's toolbar, the map's sheet in Properties, the command palette) bakes the map in front into a WolvenKit project. The modder then packs the project (REDcode's Pack, or WolvenKit) and deploys it. Every step of the bake was first done by hand for the Hong Kong map and proven in the game (REDnode's docs/maps.md); E3 turned those scripts into one command, `src/bake/`.

### What the game needs

| Mod | Why |
|---|---|
| redscript | The scripts |
| Codeware | The hub's Maps panel (a widget reference made from a widget) |
| TweakXL | Each map's camera settings |

### What it writes

Under the project's `source` folder. The map's own folder is emptied first, so a model taken off the map leaves no mesh behind.

| File | What |
|---|---|
| `archive\mod\edgemap\<id>\<id>_<kind>_<n>.mesh` | The models, by kind (terrain, water, paths, roads, buildings), with the game's own map materials |
| `archive\mod\edgemap\<id>\<id>_3dmap_view.ent` | The game's map entity with Night City's parts hidden, the map's meshes at its place in the world, and its districts' areas |
| `archive\mod\edgemap\<id>\<id>_world_map.inkwidget` | The game's map screen, showing that entity, with the map's camera settings and its own root name |
| `archive\mod\edgemap\<id>\<id>_icons.xbm`, `.inkatlas` | The district and gang icons on one sheet, when the map has any |
| `archive\base\gameplay\gui\fullscreen\menu.inkmenu` | The game's menu list with one more entry, `edgemap_<id>`. **A replaced game file** |
| `resources\r6\scripts\EDGEmap\EDGEmap.reds` | The framework's script, the same for every map |
| `resources\r6\scripts\EDGEmap\EDGEmap.Map_<id>.reds` | The map's own script: its name, place, markers, districts and gangs, handed to the framework |
| `resources\r6\tweaks\EDGEmap\<id>.yaml` | The camera settings: the game's own, with the cursor's bounds round the map |
| `raw\mod\edgemap\<id>\` | The GLB files and the icon sheet the game files were imported from |

The repo holds no game file. The game's own entity, screen, menu list and atlas are read from the modder's game through REDbridge at each bake and changed in memory (`src/bake/gamefiles.ts`).

### How it works

| Step | How |
|---|---|
| Models | Each GLB is read in the extension (`src/bake/glb.ts`, no three.js), put in its place (the model's position, turn and scale), and sorted by kind as the editor draws it (`src/kinds.ts`). Each kind is split into submeshes of at most 20,000 triangles, each one a part of the map, at most 8 a file, and written as a GLB with normals, tangents, a vertex colour and two UV sets, which the game's importer needs. REDbridge imports it over a small mesh of the game's map |
| Materials | Each mesh gets the game's map materials for its kind: the terrain's, the water's, the flat teal of roads (and again see-through on top, as the game draws its roads), the darker teal of paths, the landmark material for buildings |
| Districts | The engine's district list is fixed, so each district borrows one of Night City's six main districts for the engine's own hover test and outline. A map takes at most six; more are left out with a warning. The script puts the map's own name, icon and gangs in place of the borrowed district's |
| Gangs | The game's own gang rows on the map's location bar, spawned from the game's template with the map's names and icons |
| Markers | Real game map pins of the marker's kind, registered while the map's screen is open and removed when it closes; every other pin is hidden on that screen. A marker's name and description are its tooltip |
| Icons | The editor's page draws every icon on one sheet (a browser reads any picture format); REDbridge imports it as a UI texture |
| The place in the world | The map file's `origin`: where the map's own 0, 0, 0 sits in the game world. Meshes, areas, markers and the camera's bounds are moved by it. `travel` says V can stand there: V's marker then shows on the map while V is in it, and a click on a fast travel marker takes V to it |
| The Maps list | The framework's script turns the hub's MAP cell into MAPS, with NIGHT CITY and one button per installed map. A map joins the list from its own script as the player enters the game |

### Not yet

| Thing | Note |
|---|---|
| Several map mods installed together | Each replaces the game's `menu.inkmenu`, and each carries the same framework script: two map mods clash. Several maps baked into one project work (the bake keeps the project's menu list and adds to it). The answer needs a spike in the game: one menu entry and screen shared by every map, the map chosen at run time, in a framework mod of its own |
| The Maps test mod | It adds its own MAPS panel: switch it off beside a map made here |
| More than six districts | The engine's limit, until another way to outline a district is found |
| A district's colour | The game draws its own outline colour; the map's is the editor's only |
| The game's own marker icons in the editor | Still EDGEmap's drawings |
| `.gltf` with separate files | GLB only |
| Packing and deploying | REDcode and EDGEdeck do those |

### Unverified until the in-game test

| Thing | If it fails |
|---|---|
| A map's script reaches the framework's list as the player enters the game (`PlayerPuppet.OnGameAttached`) | The hub still says MAP and has no list |
| The panel's layout with more than one map (buttons 170 apart) | Buttons overlap or run off the cell |
| A marker kind given as text (`EnumValueFromString`) | No markers show |
| Gang rows from the game's template with the map's own data | The gang list stays empty |
| Meshes made by EDGEmap's own GLB writer (their boxes match the Hong Kong meshes proven in game; their shading is unseen) | Parts look wrong or do not draw |
| The icon sheet drawn by the editor's page (the import and the atlas were run with a ready sheet) | Icons are missing or misplaced |

## Terrain (the owner, 2026-12-26)

The owner: "One of the features we need to add to EDGEmap, probably as a command, is a terrain/ground editor. This would be something done separately by itself and then adding to a location map as a layer underneath all the roads and buildings and baked into one."

### Decisions

| Question | The owner's answer (2026-12-26) |
|---|---|
| How terrain is made | Both: shaped with brushes in the editor, and imported from a heightmap picture or real elevation data (SRTM, as Hong Kong's came from). Import first |
| Where it lives | A terrain file of its own, which a location map names as its bottom layer, "or swapped out for something else" |
| How fine the grid is | Not known yet: the owner builds a detailed part of Hong Kong first and may want finer later. So each terrain file holds its own grid spacing and covers only the area chosen; a new one starts at 4 m |
| Terrain or roads first | "Both together, in any order that makes better sense, otherwise roads first." Roads sit on terrain, and the roads are the interesting walkable part |
| REDbridge | Ask for its terrain work (step 11 of its review of NCWE, planned there on 2026-12-24) now |

### Phases

| Phase | Delivers | Needs |
|---|---|---|
| **T1 Terrain editor** | **New Terrain...** and its own editor tab over a terrain file: a grid of heights over a chosen area at a chosen spacing, imported from a heightmap or SRTM data, shaped with brushes (raise, lower, smooth, flatten), with a water level. Undo and save are VS Code's | Nothing outside EDGEmap |
| **T2 A map's bottom layer** | A location map names a terrain file; the editor draws it under the models, roads and buildings, and Add to Project bakes it into the map screen as the terrain mesh, in place of a terrain GLB | Nothing outside EDGEmap |
| **R Roads on the terrain** | Roads drawn on the map as lines with a road template from the game's own, as the Roads section above has it; to be planned with the owner | REDbridge's `road` kind in `sector.build` (built 2026-12-22, not yet tried in the game) |
| **T3 Walkable ground** | Add to Project also bakes the terrain into the place V walks: ground meshes V can stand on, in place of the stepped ground Hong Kong's mod spawns today | REDbridge's terrain work, as `request` issue [REDbridge #34](https://github.com/Edgemodders/REDbridge/issues/34). Its step 1, collision, is built on REDbridge's main (bd85af9, 2026-12-28; not released, not tried in the game): a `terrain` object in `sector.build` taking EDGEmap's own heights PNG with `origin` (south-west corner), `spacing` and `range`, the same conventions as the terrain file (row 0 the north edge), baked as the game's terrain collision cells, one per 128 m square, at most 400 cells (about 2.5 km square) a scene. The surface meshes V sees are its step 2 |
| Later | Roads flattening the terrain along their way; painted ground (grass, rock, dirt) | REDbridge's roads, junctions and terrain |

T1 comes first, as it needs nothing from another repo, then R and T2 side by side.

**T1 is done (built 2026-12-30, mended at da3957e; its 12-step test passed by EDGEweb's runs on 2026-12-31, docs/testing.md "The terrain editor"):** `src/terrainEditor.ts` holds the grid and makes every change an edit of VS Code's (a stroke is one undo step); its page, `src/webview/terrain.ts`, draws at most 1,024 samples across (`src/terrain/view.ts`), sends each brush dab and draws back what changed. Left drag paints; right drag turns the view, middle drag moves it. A save widens the file's height range when a height went past it, so the picture never clamps one. Not yet: a part of an SRTM tile chosen by latitude and longitude (a tile is stretched over the whole terrain), a vertical scale, changing a terrain's area or spacing after it is made, and dabs spaced by distance so a fast drag paints evenly (EDGEweb's run: one dab a spot over 640 m in a second).

### The terrain file

`<name>.edgeterrain.json` holds the terrain's name, the world place of its south-west corner, the grid's spacing in metres and its size in cells, the height range in metres, and the water level. The heights are in a 16-bit greyscale PNG beside it (`<name>.heights.png`), which any image tool can read and which a heightmap import fills: a terrain the size of the game's whole map at 4 m is about 9 million heights, too many for a text document. Never inside the map file.

### With EDGEworld

EDGEworld's agreed boundary (its `docs/design.md`, "The boundary with EDGEmap"): EDGEmap makes its ground with its own tools, and "once EDGEworld can lay a road or a ground piece, EDGEmap's walkable city should use the same road and ground kinds, not a second set". So T1 and T2 are EDGEmap's own, and T3 bakes through the same ground kind EDGEworld's W4 uses: REDbridge #34 asks for one kind for both. What Hong Kong's walkable ground proved (REDnode's `docs/maps.md`, the HongKong repo) is the starting knowledge.

## Next

1. The owner's hand tests: the editor (E1, E2), then Add to Project in the editor and the baked map in the game (docs/testing.md).
2. The spike for several map mods together, then E5.
3. Apart from this phase: the walkable city (roads, a street-level ground, buildings), still as spikes in REDnode's repo.
