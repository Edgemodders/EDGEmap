---
title: Tests
---

# Tests

Every test of EDGEmap, with its steps for running again and each run's result. Hand tests are numbered steps the owner runs; automated checks run with `npm test` and in the **Check** workflow.

## Automated

| Check | What |
|---|---|
| `npm run typecheck` | The extension's types |
| `npm run build` | The bundle |
| `tools\check-scripts.ps1 -Scripts <a baked project's source\resources\r6\scripts\EDGEmap>` | The framework's script and a baked map's, compiled with redscript-cli beside Codeware and with the game's own compiler. By hand, after any change to `framework\scripts\EDGEmap.reds` or `src\bake\script.ts`: one compile error stops every script in the game |
| `npm test` | Unit tests in `test/` (22: the map file read, checked and changed; the marker kinds; the bake's plan, scripts, GLB reading and writing, menu entry and atlas; the manifest against the code; the docs link; every pack's `pack.json`) |

The editor's page was also looked at outside VS Code on 2026-12-04, in a stand-in window fed the Hong Kong models: the plane, the eight models in the game look, markers, districts, a marker placed by a click and a district drawn by clicks. That is not a test of the extension inside VS Code.

## Hand tests

### The map editor, markers, districts and gangs (E1 and E2, EDGEmap 0.1.0)

In VS Code with the EDGEmap repo open: F5, **Run EDGEmap**. In the new window, open a folder to keep the map in (any folder, or a WolvenKit project).

| Step | Do | Should show |
|---|---|---|
| 1 | Click the EDGEmap icon in the activity bar | The side bar with Maps, Markers, Districts, Gangs and Properties, and the map editor opening on an empty dark plane with a grid and a pink border |
| 2 | Drag with the left button, turn the wheel, drag with the right button, press **Top-down**, press **Fit** | The map pans, zooms toward the pointer, tilts and turns; Top-down looks straight down with north up; Fit shows the whole plane. The pointer's X and Y show at the bottom left |
| 3 | **Load model**, and pick the eight Hong Kong GLB files (`Projects\HongKongMap\source\raw\mod\hongkong\map`) | The city appears and the view frames it: pink buildings, teal roads, darker paths, dark terrain and water. The files are listed under the map in the Maps view. Does the look match the game's map closely enough? |
| 4 | **Marker**, pick Fast travel point, click a street | A pin appears there and is selected; Properties shows its sheet; it is listed under Fast travel in Markers |
| 5 | In Properties, change its name and description; change its kind to Ripperdoc | The label, the list and the icon follow; the marker moves to the Vendors group |
| 6 | Drag the marker to another place | It moves, and its position in Properties follows |
| 7 | Add three more markers of different groups. Untick **Vendors** in the Markers view, then tick it again | The vendor markers hide and come back; the others stay |
| 8 | Click a marker in the list | The map centres on it and selects it |
| 9 | Select a marker and press Delete (with the map focused), or its bin in the list | It is gone. Ctrl+Z brings it back |
| 10 | **District**, click five corners round an area, then click the first corner again | The view goes top-down while drawing; a coloured outline with a name label appears, selected, with its sheet in Properties |
| 11 | In Properties: rename it, change its colour, choose an icon (any PNG) | The outline, label and list follow; the icon shows in the label |
| 12 | Drag a corner; drag one of the small round handles between corners; right-click a corner | The corner moves; a new corner appears; the corner is removed |
| 13 | **Add a gang...** in the district's sheet, make a new gang, give it an icon in its own sheet | The gang shows under the district in the Districts view, and in the Gangs view |
| 14 | Draw a second district and tick the same gang in its sheet | The gang is listed under both; the Gangs view names both districts beside it |
| 15 | Remove the gang from the Gangs view | It leaves both districts |
| 16 | Save (Ctrl+S; a new map asks where), close the editor, open the file again from the Maps view | Everything is back as saved |
| 17 | Right-click the map file in the Explorer, **Open With...**, Text Editor; change a marker's name there | The map editor follows the text |

Not run yet.

### Add to Project in the editor (E3, EDGEmap 0.2.0)

After the editor's own test above. In VS Code with the EDGEmap repo open: F5, **Run EDGEmap**. In the new window, open the folder `E:\Modding\Cyberpunk 2077\Projects\HongKongEDGEmap`: a project made for this test, with `hongkong.edgemap.json` (the Hong Kong models, five districts, three gangs, three markers, placed 12 km west of Night City).

| Step | Do | Should show |
|---|---|---|
| 1 | Click the EDGEmap icon, and open `hongkong.edgemap.json` from the Maps view | The city, its five districts and three markers |
| 2 | Click empty ground so the map itself is selected, and look at Properties | **Place in the world** -12000, 0, 30; **V can stand in this place** ticked; an **Add to Project** button |
| 3 | Give two districts and one gang an icon (any PNG), and save | The icons show in the labels |
| 4 | Press **Add to Project** in the toolbar | A progress note names each step (the models, each mesh, the icons, the map entity, the map screen, the menu entry, the scripts), for about a minute. Then a message: 9 mesh files, 935,390 triangles, 5 districts |
| 5 | Press **Show the Details** | The EDGEmap output: each mesh with its kind, every file written, and no line "left out or to check" but any of your own making |
| 6 | Look in the project's `source\archive\mod\edgemap\hongkong` | Nine `.mesh` files, `hongkong_3dmap_view.ent`, `hongkong_world_map.inkwidget`, `hongkong_icons.xbm` and `hongkong_icons.inkatlas` |
| 7 | Open `source\raw\mod\edgemap\hongkong\hongkong_icons.png` | Your icons, each in its own square of a clear sheet, in the order districts then gangs |
| 8 | Remove one model from the map (the water), press **Add to Project** again | Eight mesh files: the water's is gone from the folder |
| 9 | Undo the removal (Ctrl+Z), save, **Add to Project** once more | Nine again |

Not run yet. Checked without the editor on 2026-12-04: the same bake run from a command line on this map wrote the same files in 49 s, the meshes' boxes match the Hong Kong meshes proven in the game, the scripts compile with redscript-cli and the game's own compiler (alone, and beside the Hong Kong map's, the Maps test's and REDnode's scripts), and a ready icon sheet imported as a texture with its atlas. The page drawing the sheet (step 7) is unverified.

### The baked map in the game (E3, EDGEmap 0.2.0)

The project is packed after the bake (`packed\` holds `HongKongEDGEmap.archive`, the two scripts and the camera settings) and goes in through EDGEdeck. Beside it, in EDGEdeck:

| Mod | Set |
|---|---|
| Maps test (`maps-test-2`) | Off: it adds its own MAPS panel in the same place |
| Hong Kong map (`hong-kong-map-17`) | Stays on, under the new mod: its ground is what V stands on in Hong Kong, and the road spike needs it. Both replace the game's menu list; the new mod's must win |
| Codeware, TweakXL, redscript | On, as they are |

The **Map place spike** app stays on in REDnode's launcher (permission **Allowed**): it spawns the ground.

The packed build was made from the command-line bake of 2026-12-04. Icons given in the editor's test after it show in the game only once the project is packed again.

| Step | Do | Should show |
|---|---|---|
| 1 | Start the game, load a save in Night City, open the hub (Tab) | The map cell says **MAPS** |
| 2 | Hover MAPS | A panel: **NIGHT CITY** above the cell, **HONG KONG** below it |
| 3 | Click **NIGHT CITY** | The game's own map, as always. Esc back to the hub |
| 4 | Click **HONG KONG** | The map screen on Hong Kong, zoomed out, opening on the Star Ferry Pier: pink buildings, teal roads, dark hills and water, as the earlier Hong Kong map looked |
| 5 | Look for the three markers | A fast travel pin at the pier, a clothes pin in the north, a job pin on the island; none of Night City's pins; no marker for V |
| 6 | Hover each marker | Its own name and description (the job's has a quoted word and a backslash, written as typed) |
| 7 | Move the cursor over each district | Its outline lights and the bar names it: Central, Tsim Sha Tsui, Mong Kok, Sham Shui Po, Kowloon Walled City |
| 8 | Read the gang rows as you hover | Central: Sun Yee On and 14K. Kowloon Walled City: Golden Lotus Triad. Mong Kok: all three. Sham Shui Po: none. Tsim Sha Tsui: Sun Yee On. With icons where you gave them in the editor |
| 9 | Pan and zoom to the map's edges | The cursor stops about 3.4 km east and west of the middle and 3.6 km north and south |
| 10 | Click the fast travel pin at the pier | The menus close and V stands at the pier in Hong Kong |
| 11 | Open the hub, **HONG KONG** | The map opens on V, with V's marker |
| 12 | Open the hub, **NIGHT CITY** | Night City's map opens on its middle, with Night City's own pins and no Hong Kong marker |
| 13 | Click one of Night City's fast travel pins | A loading screen, and V is back in Night City |
| 14 | Quit, and read `r6\logs\redscript_rCURRENT.log` | No error |

Not run yet.

The in-game tests of the map spikes are in REDnode's [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md) and [docs/testing.md](https://github.com/Edgemodders/REDnode/blob/main/docs/testing.md) until that work moves here.
