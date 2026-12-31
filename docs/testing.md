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
| `tools\check-scripts.ps1 -Scripts <a baked project's source\resources\r6\scripts\EDGEmap>` | The framework's script and a baked map's, compiled with redscript-cli beside Codeware and with the game's own compiler. By hand, after any change to `framework\scripts\EDGEmap.reds` or `src\bake\script.ts`: one compile error stops every script in the game. Run on 2026-12-13 against game 2.51's script cache after the fix to the map's message (0 errors with both; the fix passed in the game the same day, the HongKong repo's retest), and on 2026-12-11 against game 2.51's script cache, on the baked Hong Kong project: 0 errors with redscript-cli beside Codeware and with scc.exe |
| `npm test` | Unit tests in `test/` (85, with the terrain's file, its 16-bit heights picture, SRTM tiles and brushes (T1), Connect an Assistant's list with a scratch home, the bake's folder check, the wiki book's menu entry, the side bar's Filter and Search and the rows' kept open state, a map's file moved into its project, where an icon's picture is kept, two map files with one id, the starter's zip reader and the assistant tools' logic: the map file read, checked and changed; the editor's kept views, their limits and the 50 kept; where a dragged marker lands under each of the three height rules; the marker kinds; the bake's plan, scripts, GLB reading and writing, menu entry and atlas; the Project view's contents read from a scratch project, and its place and row actions in the manifest; the manifest against the code; the docs link; every pack's `pack.json`) |

The MCP server (`packages/edgemap-mcp`) was driven as an MCP client over stdio on 2026-12-10, on a scratch folder (21 checks): its eight tools listed, four marked read only; a map made, changed by seven changes in one call, a faulty list leaving the file untouched; an SVG icon saved and shown back, a picture copied in from outside, a script in an SVG refused; the icon sheet; and a real bake through REDbridge 0.23.0 that wrote the map with its icon atlas and a script naming the icon and the ground's tag. No assistant has used it on a real map yet.

The editor's page was also looked at outside VS Code on 2026-12-04, in a stand-in window fed the Hong Kong models: the plane, the eight models in the game look, markers, districts, a marker placed by a click and a district drawn by clicks. That is not a test of the extension inside VS Code.

## Hand tests

**For the first release's gate (the owner, 2026-12-12):** a test that passed by EDGEweb's script counts as passed, with no hand run needed. "The baked map in the game" is dropped: the Hong Kong mod's own test (the HongKong repo's `docs/testing.md`, 14 steps) runs the same bake in the game and stands in for it. Still the owner's to run: the map editor test and Add to Project in the editor (one sitting), and, after the Hong Kong mod's GitHub release, EDGEmap from a local build with the real starter download.

### The map editor, markers, districts and gangs (E1 and E2, EDGEmap 0.1.0)

In VS Code with the EDGEmap repo open: F5, **Run EDGEmap**. In the new window, open a folder to keep the map in (any folder, or a WolvenKit project).

| Step | Do | Should show |
|---|---|---|
| 1 | Click the EDGEmap icon in the activity bar, then **New Map** in the Maps view; give a name and save it in the folder | The side bar with Maps, Markers, Districts, Gangs and Properties, and the map editor opening on an empty dark plane with a grid and a pink border. (Until 2026-12-10 the click alone opened an untitled map; the runs below were made that way) |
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

**The owner's run, 2026-12-12** (a local build of main, a new map `new_map.edgemap.json` kept in Documents, the eight Hong Kong models): all 17 steps as written. **Passed.** Two things seen, both fixed on 2026-12-13 and waiting for a short recheck (below):

| Seen | What it was | Fix |
|---|---|---|
| Adding a gang from the district's button in the Districts view could not be finished with Enter | The button opens a list of the map's gangs with a row "New gang or faction...". A name typed into that list's box matched no row, so Enter had nothing to pick | One box does both now: pick a gang, or type a new gang's name and press Enter. The "new" row always shows and names what was typed |
| After Add to Project the map's own file was not in the project, so it could not be found there to open again | The map was kept in Documents and added to a project in another folder (the workspace's). Add to Project wrote the game files into the project and left the map where it was | Add to Project asks first, when the map's file lies outside the project: **Move It Into the Project** (the file moves after the bake, its icons' pictures with it, and opens from there) or **Leave It Where It Is** |

**Recheck of the two fixes. Passed: the owner, 2026-12-13, all 5 steps:**

| Step | Do | Should show |
|---|---|---|
| 1 | With a district in the map, press the add-a-gang button on its row in the Districts view, type a new name and press Enter | The gang is made and listed under the district |
| 2 | The same button on another district: pick the gang from the list with Enter | It is listed under that district too |
| 3 | Make a new map saved outside any project (Documents), with one model. With a project folder open in the window, press **Add to Project** | A question names the map and the project, with **Move It Into the Project** and **Leave It Where It Is** |
| 4 | **Move It Into the Project** | After the bake the map opens from the project's folder; the file is gone from Documents; the Project view lists the map with its file; the Maps view lists it |
| 5 | Press **Add to Project** again | No question this time |

**Script run, night of 2026-12-04, by EDGEweb's session** (a scratch clone of main at 5509c24, EDGEmap 0.2.0, as a development path in VS Code on a scratch profile; real mouse events on the canvas): all 17 steps as expected. This is the extension's first run inside VS Code. It does not stand in for the owner's test: step 3's question, whether the look is close enough to the game's map, is the owner's.

| Seen on the way | What it is |
|---|---|
| Step 3: the eight models were loaded one at a time through the typed-path dialog | The native dialog with several files picked at once was not tried |
| Step 6: the marker's Z went from 14.12 to 0 after the drag | As written: a dropped marker takes the height of the model under the pointer, and 0 where there is none. Whether a drag should keep its height instead is open |
| Step 9: Delete and Ctrl+Z tried | The bin in the Markers list was not pressed |
| Step 15: the gang is removed with no question asked | As written; Ctrl+Z brings it back |
| Step 16: the map reopens in the tilted default view | The view is not kept in the map file |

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

**The owner's run, 2026-12-12** (the same sitting as the editor's test, on the owner's own new map from that test and the project `Documents\EDGEmap_Tests`, not on the Hong Kong test project): the bake ran and wrote its files (nine mesh files, the map entity, the map screen, the icons, the scripts; read from the project's folder on 2026-12-13). **Passed**, with two notes:

| Step | Seen | What it is |
|---|---|---|
| 2 | Place in the world read 0, 0, 0 | As built: the run was on a new map, and a new map starts at 0, 0, 0 with **V can stand in this place** off. The step's -12000, 0, 30 is what the Hong Kong test project's map holds |
| 4 | A second Add to Project "adds copies of all the files again" | A second press writes every file again over the first set: the project holds one set (checked in the folder: nine mesh files, one of each). Writing only what changed is not built. Open: whether the owner meant the time it takes, or saw doubled files somewhere |

**Script run, night of 2026-12-04, by EDGEweb's session** (the same set-up as the editor's test above; a scratch project holding a copy of `hongkong.cpmodproj` and `hongkong.edgemap.json` with an empty `source`; REDbridge 0.22.0; the game not started; nothing packed or deployed): all 9 steps as expected.

| Step | Seen |
|---|---|
| 3 | Central, Mong Kok and the gang Sun Yee On given icons. The map file stores each icon as a full path, so a map moved to another PC loses its icons (open) |
| 4 | 44 s. "Hong Kong is in the project: 9 mesh file(s), 935,390 triangles, 5 district(s). Pack and deploy the project to see it under Maps in the game." Progress notes seen for REDbridge's start, the models, each mesh, the icons, the map entity, the menu entry and the map screen; none caught for the scripts (written all the same; the note may be too brief to see) |
| 7 | The first check of the page drawing the icon sheet: a clear 1024 x 128 sheet, three icons each in its own square, districts then the gang |
| 8 | 8 mesh files, 932,828 triangles; the water's mesh and its raw GLB gone from the folders |

One bake on REDbridge 0.21.0 into a fresh scratch project also finished: 9 mesh files, 935,390 triangles, 38 s. That copy had no icons, so the icon texture import is unverified on 0.21.0. Not pressed: **Open the Project Folder**.

Checked without the editor on 2026-12-04: the same bake run from a command line on this map wrote the same files in 49 s, the meshes' boxes match the Hong Kong meshes proven in the game, the scripts compile with redscript-cli and the game's own compiler (alone, and beside the Hong Kong map's, the Maps test's and REDnode's scripts), and a ready icon sheet imported as a texture with its atlas.

### The Project view (EDGEmap 0.2.0, on main)

Editor only: nothing is baked, packed or deployed, and the game is not started. Needs a baked project to look at: `E:\Modding\Cyberpunk 2077\Projects\HongKongEDGEmap`, or a scratch copy of it (the steps add and delete one small file in it, so a script run uses a copy). In VS Code with the EDGEmap repo open: F5, **Run EDGEmap**.

| Step | Do | Should show |
|---|---|---|
| 1 | In the new window, with no folder open, click the EDGEmap icon and open the **Project** view (under Maps; it starts folded) | "No project is open.", with a line on opening a project's folder or opening it in REDcode |
| 2 | Open the project's folder, and open the Project view again | One row, **Hong Kong**, with a filled map icon and "in the project: 9 mesh files", and a row **Shared by every map** |
| 3 | Unfold **Hong Kong** | 13 files: the map entity, nine meshes, the map screen, then `EDGEmap.Map_hongkong.reds` (the map's script) and `hongkong.yaml` (the map camera's settings). Each says what it is beside its name. Nothing else of the project is listed |
| 4 | Unfold **Shared by every map** | `menu.inkmenu` and `EDGEmap.reds`, each with what it is |
| 5 | Click the **Hong Kong** row | The map opens in the map editor |
| 6 | Click `EDGEmap.Map_hongkong.reds` | It opens as text. A click on a mesh opens nothing |
| 7 | Hover a file row and press the folder button; right-click it, **Copy Path**, and paste somewhere | File Explorer opens on that file; the paste is its full path |
| 8 | In the Explorer, copy `hongkong.edgemap.json` to `second.edgemap.json` in the same folder, open the copy as text, and change its `"id"` to `second` and its `"name"` to `Second` | Within a second or two a row **Second** appears, with an outlined map icon and "not added yet", and nothing to unfold |
| 9 | Delete `second.edgemap.json` | The row goes |
| 10 | Press **Refresh** in the view's title | The same rows as after step 4 |
| 11 | Close the folder (File, Close Folder) and open the view | "No project is open." again |

With REDcode installed, the view follows REDcode's open project instead of the open folder; that is not in these steps.

**Script run, 2026-12-07 (EDGEweb's session, main 753366c, a fresh clone run as a development path, a scratch copy of HongKongEDGEmap): partly run.** Steps 1 to 6 and 8 to 11 as expected. Step 7 half: the folder button opened File Explorer on `r6\tweaks\EDGEmap` with `hongkong.yaml` selected, and the right-click menu holds Reveal in File Explorer and Copy Path, but **Copy Path was not pressed** (the script does not write the owner's clipboard). Typecheck and build clean, unit tests 26 of 26.

| Step | Seen |
|---|---|
| 1 | "No project is open." with the line on opening a project's folder or opening it in REDcode |
| 2 | Hong Kong, a filled map icon, "in the project: 9 mesh files"; "Shared by every map" |
| 3 | 13 files, each with what it is; nothing else |
| 4 | `menu.inkmenu` and `EDGEmap.reds`, each with what it is |
| 5 | With every tab closed, a click on Hong Kong opened the map editor |
| 6 | The script opened as text (a preview tab); a click on a mesh opened nothing |
| 7 | Reveal worked; Copy Path is in the menu, not pressed |
| 8 | About 2 s after the copy's id and name changed, a row "Second", outlined icon, "not added yet", nothing to unfold |
| 9 | The row went |
| 10 | The same 17 rows as after step 4 |
| 11 | "No project is open." again |

Seen on the way, not in the steps:

- A plain copy of the map file with the same id (`hongkong`) showed no second row until its id changed: two map files with one id share a row, so the second file is not shown. To decide: list both, or mark the row.
- The Maps view named the copy "second" (its file name) while the Project view said "Second" (the name in the file).
- With a folder open, the map opened in the editor by itself at the window's start.
- After Close Folder an unsaved "New Map" tab was open; cause unknown, perhaps the script's keystrokes.

The REDcode extra is still unverified: with REDcode on and the parent folder open the view listed Hong Kong, but the folder alone gives the same rows, so the run does not show which source was used.

**The two leftovers, script run on the night of 2026-12-07 (main 74c5e12): both as expected, so every step of this test has now run as expected.**

- Copy Path (step 7), with the clipboard's text saved and put back: it wrote the file's full path, with a lower-case drive letter (`s:\...\hongkong_3dmap_view.ent`).
- The view follows REDcode's project: yes. REDcode has no Open Project command (its project is the open folder), so the trial opened an empty scratch project `projb` as the folder, with the Hong Kong map from another scratch project in front. With REDcode on (status bar "projb"): "Nothing of EDGEmap's in projb yet: Add to Project puts a map here", also after Refresh. Without REDcode, the same set-up: Hong Kong's rows (the project round the map in front). After REDcode's Close Project: "No project is open."

Seen in that run, not in the steps: showing EDGEmap's side bar when no saved map is open opens an untitled "New Map.edgemap.json" tab (the stray tab of the first run); a closed map's row in Maps reads "hongkong" (the file name), an open one "Hong Kong".

### The editor keeps each map's view (EDGEmap 0.2.0, on main)

Editor only: nothing is baked, packed or deployed, and the game is not started. Any saved map with models will do; a scratch copy of `E:\Modding\Cyberpunk 2077\Projects\HongKongEDGEmap` has one. In VS Code with the EDGEmap repo open: F5, **Run EDGEmap**, and open the project's folder.

| Step | Do | Should show |
|---|---|---|
| 1 | Open `hongkong.edgemap.json` in the map editor | The map in the default tilted view, from far out (a map never opened on this PC has no kept view) |
| 2 | Zoom in on the Star Ferry Pier with the wheel, turn the view with a right-button drag, and note the X and Y under the pointer at the window's middle | The view moves as before |
| 3 | Wait a second, close the map's tab, and open the map again | The same view as at the end of step 2: the same place, distance, tilt and turn. The map's tab shows no unsaved mark at any point |
| 4 | Press **Top-down**, close the tab and open the map again | The straight-down view, with Top-down lit |
| 5 | Press **Fit**, wait a second, then **Developer: Reload Window**, and open the map again | The fitted view, still straight down |
| 6 | Open `hongkong.edgemap.json` as text (Reopen Editor With, Text Editor) and search it for `"dist"` and `pitch` | Neither is in the file: the view is kept on this PC, not in the map |
| 7 | Run **New Map** (the Maps view's title, or the command palette) and take the offered name and place; move the view, wait a second and close the tab; run **New Map** again with the same name and place, and confirm writing over the file | Both new maps open in the default view: a new map written over an old file does not take the old file's view |

**Script run, night of 2026-12-07, by EDGEweb's session (main 74c5e12, a fresh clone, a fresh profile, a fresh scratch copy): partly run, one fault.** Steps 1 to 6 as expected; step 7 as it was then written (two new maps, each expected in the default view) failed in one case. Typecheck and build clean, unit tests 37 of 37.

| Step | Seen |
|---|---|
| 1 | The tilted view from far out (x 275, y -1150, pitch 55, yaw 0, dist 24,856) |
| 2 | Zoomed and turned; the middle read "X 710   Y -146" |
| 3 | After a second, a close and a reopen: the same view (x 709.65, y -146.21, dist 1395.27, pitch 33.18, yaw -45.57; the two pictures differ in 3 pixels). The tab never showed the unsaved mark |
| 4 | Straight down, the button lit. The button reads "Top-down", not "Top" (the step is corrected above) |
| 5 | After Fit and a reloaded window: the fitted straight-down view (dist 17,085), also after a close and reopen |
| 6 | No `dist` key and no pitch in the file, byte for byte the source. A plain search for dist does hit the word "districts" (the step now searches for `"dist"`) |
| 7 | **Fault.** New Map asks for a name and place and writes the file at once, so a new map is a saved one. The first new map: the default view. Its view moved, the tab closed, then another New Map under the same name and place: it opened in the moved view (dist 3,644, pitch 27.7, yaw -57). A third under another name: the default view |

The fault's fix (on main after 74c5e12): New Map drops the view kept for the file it writes (`forgetView`, with a unit test). Step 7 above is rewritten to be that case.

**Step 7 rerun by script, night of 2026-12-07 (main 8a5f287, a fresh profile and scratch copy, unit tests 38 of 38): as expected.** The first New Map opened in the default view, with nothing kept for its file. After its view was moved (kept as dist 4233.71, pitch 27.73, yaw -56.97) and its tab closed, New Map again with the same name and place, the overwrite confirmed: the default view (kept after it settled as x 275, y -1150, dist 28877.94, pitch 55, yaw 0). With the first run's steps 1 to 6, all seven steps have run as expected, by script.

### A dragged marker's height (EDGEmap 0.2.0, on main)

Editor only. A saved map with models and markers; a scratch copy of the Hong Kong test project has one. The rule under test was chosen on 2026-12-07 by EDGEweb's nightly run in the owner's place, not by the owner: on a model a dropped marker takes the model's height, off any model it keeps its own.

| Step | Do | Should show |
|---|---|---|
| 1 | Open `hongkong.edgemap.json` in the map editor, select the **Star Ferry Pier** marker and read its Z in Properties | A Z above 0 (it stands on the terrain) |
| 2 | Drag the marker onto the roof of a tall building and let go | Its Z in Properties is the roof's height, well above step 1's |
| 3 | Press Ctrl+Z | The marker is back, with step 1's position |
| 4 | Drag the marker onto another part of the terrain model | Its Z is the terrain's height there |
| 5 | Zoom out and drag the marker off every model, onto the empty plane beyond the city | X and Y change; Z is still step 4's value, not 0 |
| 6 | In Properties set Z to 0, then drag the marker to another empty place | Z stays 0 |
| 7 | Press Ctrl+Z until the marker is back at step 1's position, and close the map without saving | Nothing saved |

**Script run, night of 2026-12-07, by EDGEweb's session (main 74c5e12, the same set-up as the kept view's run): all 7 steps as expected.**

| Step | Seen |
|---|---|
| 1 | Star Ferry Pier, Z 10 |
| 2 | Dropped on a roof: Z 52.71 |
| 3 | Ctrl+Z: back at 853, -150, 10 |
| 4 | Dropped on the terrain's hills: Z 311.77 |
| 5 | Zoomed out, dropped on the empty plane: X -10631.33, Y -157.91, Z still 311.77 |
| 6 | Z set to 0, dropped on another empty place: Z stays 0 |
| 7 | Four undos back to 853, -150, 10; the tab not unsaved, closed with no prompt, the file unchanged |

The rule itself is still the owner's to choose (three options, `DROP_HEIGHT` in `src/markerDrop.ts`).

### The Hong Kong starter (EDGEmap 0.2.0, on main)

**Open the Hong Kong Starter** fetches a finished map's project and opens it. Until the Hong Kong mod has a release, step 1 points EDGEmap at the zip built on this PC (`node tools/build.mjs` in the HongKong repo writes `out\HongKong-starter.zip`).

| # | Do | Expect |
|---|---|---|
| 1 | In Settings, set **EDGEmap: Starter** to the full path of `HongKong\out\HongKong-starter.zip` | |
| 2 | With no folder open, open EDGEmap from the activity bar | No map opens: the Maps view says "No map is open" with its links, and once only a message offers **Open the Hong Kong Starter**. (Before 2026-12-10, at fa91b3d and earlier, an empty untitled map opened here too) |
| 3 | Click it, and pick an empty folder | A progress note, then a `HongKong` folder there, and the map opens: buildings, roads, terrain and water, five districts with their badges, three gangs |
| 4 | Read the message that follows and click **Open the Project Folder** | The folder opens; the Project view lists the map as not in the project yet |
| 5 | Run **EDGEmap: Open the Hong Kong Starter** again and pick the same place | A message says the folder holds a map already; nothing is fetched and the map opens |
| 6 | Clear the setting and run the command once more, picking another empty folder | Before the mod's first release: a message says the starter is not out yet, and the folder picked is left empty. After it: the starter is fetched from GitHub (about 35 MB) |
| 7 | Look: with the starter's map open, does it look like the Hong Kong map you know from the test project? | Yes |

Checked without the editor on 2026-12-10: the zip reader's unit tests (`test/starter.test.ts`), and a script that unpacked the built starter (20 files, every model and icon the map names present), fetched a release file through GitHub's redirect, and got "not out yet" from the starter's address. The command itself, its messages and the side bar's links are not run yet.

**Script run, night of 2026-12-10, by EDGEweb's session** (a trial EDGEkit on scratch data, EDGEmap fa91b3d from a scratch clone as a development extension, the built zip read in place, HongKong e2df878): steps 1 to 6 as expected, by the steps as they stood then (step 2 still opened an untitled map). A script run, not the owner's. Step 7, the Look, is the owner's: a picture of the opened map is on EDGEweb's results page.

| Step | Seen |
|---|---|
| 1 | The setting written into the scratch profile's settings.json, not through the Settings page |
| 2 | The message once, with **Open the Hong Kong Starter**; no second message on later openings |
| 3 | The picker "Where to keep the Hong Kong starter (a HongKong folder is made there)", the note "The Hong Kong starter: unpacking" for under a second, a `HongKong` folder with 20 files, and the map open: 8 models, 3 markers, 5 districts with badges, 3 gangs |
| 4 | The message naming the Open Database License; **Open the Project Folder** opened it; the Project view listed "Hong Kong", "not added yet". The row took several seconds to appear: a first read showed the view empty |
| 5 | "... holds a map already, so nothing was fetched. Opening it."; the map file's time unchanged |
| 6 | "The Hong Kong starter is not out yet: the Hong Kong mod has no release with it. Nothing was fetched."; the folder stayed empty |

The new step 2 was run the same night at cb8cbf8 on a fresh profile: no tab, "No map is open" with its links, the message once.

**Step 7, the owner's look, 2026-12-11** (answered on EDGEweb's Overnight Results page, with a picture of the opened map from the script run): "Yes".

Passed: steps 1 to 6 as expected by script, step 7 by the owner.

### EDGEmap from a local build, with the real starter (EDGEmap 0.2.0, the last test before its first release)

The extension as a player gets it: installed from its VSIX, not run from the repo, fetching the starter from the Hong Kong mod's release (out since 2026-12-13). Editor only, no game.

Before: `edgemap-0.2.0.vsix` at the repo's root (built from main on 2026-12-13 with `npm run package`). In VS Code: Extensions view, `...`, **Install from VSIX**, and pick it. In Settings, **EDGEmap: Starter** must be empty.

| # | Do | Expect |
|---|---|---|
| 1 | Open a new VS Code window with no folder, and click the EDGEmap icon in the activity bar | The side bar with its views; no map opens |
| 2 | In the Maps view's menu, **Open the Hong Kong Starter**, and pick an empty folder | A progress note while about 32 MB is fetched from GitHub, then a `HongKong` folder there and the map opens: the city, five districts with their badges, three gangs, eleven markers (nine fast travel points) |
| 3 | Look: is it the Hong Kong map as you know it from the game's map screen? | Yes |
| 4 | Click **Open the Project Folder** in the message, then look at the Project view | The folder opens; the Project view lists Hong Kong as not added yet |
| 5 | Press **Add to Project** | About a minute of progress notes, then a message: 9 mesh files, 5 districts. The Project view lists the map's files |
| 6 | Uninstall the extension when done, if you want the repo's F5 runs to be the only EDGEmap again | |

**Passed: the owner, 2026-12-13.**

### Icons, clashing ids and the side bar (EDGEmap 0.2.0, on main)

The three choices the owner made on 2026-12-09, built on 2026-12-10. F5, **Run EDGEmap**, with a scratch folder open that holds no map.

| # | Do | Expect |
|---|---|---|
| 1 | Click the EDGEmap icon in the activity bar | No editor tab opens. The Maps view says "No map is open" with **Open the Map Editor**, **New Map** and the starter's link |
| 2 | Click **Open the Map Editor** | It asks for a new map's name, then where to keep it; saved as `first\first.edgemap.json` in the folder (the dialog offers `maps\first\`: go up one folder, or keep it and read `maps\first` for `first` below), the map opens |
| 3 | Draw a district, select it, **Choose an icon**, and pick a picture from outside the folder (the Desktop, say) | The district shows the icon. The folder has `first\icons\<the picture's name>`, and the map file's `icon` line reads `icons/<the picture's name>`, not a full path |
| 4 | Add a gang and give it another picture of the same file name from another folder | The first picture is kept; the gang's is stored as `icons/<name>_2.<ext>` |
| 5 | Give a second district a picture that already lies under `first\` | Stored relative, and no copy is made |
| 6 | Copy `first.edgemap.json` to `second\second.edgemap.json` in the same folder, and add an empty `test.cpmodproj` to the folder if it is not a WolvenKit project (the Project view shows a project only), and press Refresh in the Project view | Two rows for the map, each with a warning sign and "same id ... as another map" with its file; a row's tooltip names the other file and says to give one another id |
| 7 | Change the `id` line of the second file and save | Both warnings go |
| 8 | Close every map tab, reload the window, and click the EDGEmap icon | The first saved map opens by itself, as before |

Checked without the editor on 2026-12-10: unit tests (`test/icon.test.ts`: a picture inside stays where it is, one from outside is copied once, a same-named other picture gets a number; two files with one id both listed, each naming the other). **Script run, night of 2026-12-10, by EDGEweb's session** (the same trial, cb8cbf8, 52 unit tests passing): all 8 steps as expected. A script run, not the owner's.

| Step | Seen |
|---|---|
| 1 | No tab; "No map is open." with its four links |
| 2 | "New map", then "Where to keep the map", which offered `maps\first\first.edgemap.json` (kept). The trial's simple file dialog saved it as `first.edgemap.json.edgemap.json`, renamed by hand; fixed after the run at 65e4876 (the ending is written once whatever the dialog gives) and rechecked by EDGEweb's script the same night: New Map through the simple dialog wrote `maps\first\first.edgemap.json`, one ending, and it opened |
| 3 | `first\icons\badge.png` made; the file reads `"icon": "icons/badge.png"`; the district shows it |
| 4 | The gang's other picture of the same name stored as `icons/badge_2.png`; the first unchanged |
| 5 | `art/inside.png`, no copy |
| 6 | Two rows, each with a warning sign and `same id "first" as another map` with its file; the tooltip names the other file. The rows came only once a `.cpmodproj` was in the folder (the step said the plain folder would do; corrected) |
| 7 | With the second file's id changed, both warnings went without a Refresh |
| 8 | With EDGEmap's side bar showing at the reload the first map opened by itself; with the Explorer showing, when the icon was clicked |

All 8 steps as expected by script.

### Filter, Search, the buttons and Connect an Assistant (EDGEmap 0.2.1, on main)

Built on the night of 2026-12-20, for the rules every EDGE tool took that night: Search and Filter in the side bar's views (the owner's word of 2026-12-20, EDGEweb's `CLAUDE.md` under Conventions), EDGEfx's button states (its `media/buttons.css` at f48c8db, taken as it is) and **Connect an Assistant (MCP)...**. With them, the **Fit** fix of 2026-12-14. Editor only, no game. F5, **Run EDGEmap**, with a folder open that holds the Hong Kong starter (**Open the Hong Kong Starter**, or the `HongKong` folder it made before), and its map open.

| # | Do | Expect |
|---|---|---|
| 1 | **Load model** and pick one of the map's GLBs again, then Ctrl+Z; then turn the view with the right button and press **Fit** | Both times the whole map shows, tilted, the near edge inside the editor |
| 2 | Point at each toolbar button, then click **Top-down** | Pointed at: a yellow border and words. A click: a stronger yellow fill for about 0.1 s. **Top-down** stays marked (yellow border) while the view is straight down. **Add to Project** is filled in the theme's button colour |
| 3 | Press Tab until a toolbar button has the keyboard | A thin cyan ring set off by a gap, not yellow |
| 4 | Select a district; in Properties, point at **Add a gang...**, click it and press Escape; then select the map itself and look at its **Add to Project** | **Add a gang...** turns yellow when pointed at and flashes at the click. The map sheet's **Add to Project** is filled, as the toolbar's |
| 5 | In the Markers view's header, click the funnel (**Filter...**) and type `pier` | The view narrows as you type to the markers with "pier" in their name or group, in their groups. The header reads `filter "pier"` and a line above the rows `Showing: filter "pier"`, a **Clear the Filter** button shows, each group reads "n of m". Enter keeps it |
| 6 | Click the funnel again, type `ferry zzz`, and press Escape | While typed, the view empties and says no markers have every word of the filter; Escape puts back `pier` |
| 7 | Click the magnifier (**Search...**) and type `electronics` (only in Golden Arcade's description) | The header reads `search "electronics": 1 hit · filter "pier"`, and the view says the search found 1 and none has every word of the filter "pier". The header has one Clear button (the lines icon), tooltip **Clear the Filter** |
| 8 | **Clear the Filter** | The filter goes and the search's hit stays: Golden Arcade under Vendors, the header and the line above the rows `search "electronics": 1 hit`. The same button, in the same place and with the same icon, now reads **Clear the Search** |
| 9 | **Clear the Search** | Every marker and every group is back, the header empty, the group checkboxes as before |
| 10 | Filter the Districts view by a gang's name (`14k`, say) | The districts that gang operates in, each with that gang under it only. "No districts yet" never shows while a filter is on |
| 11 | Filter the Maps, Gangs and Project views by a word none of their rows holds | Each says no rows have every word of the filter, and has its own **Clear the Filter** |
| 12 | In the Maps view's ... menu, **Connect an Assistant (MCP)...** | A list: Connect Claude Code, Copy the Claude Code command, Copy a JSON entry, Reveal the server file. The file is `%LOCALAPPDATA%\EDGEmap\server\edgemap-mcp.cjs` |
| 13 | Pick **Copy a JSON entry** and paste it somewhere | An `edgemap` entry with `command` and `args` naming that file |
| 14 | Needs VS Code 1.101 or later with AI features on (not EDGEkit, which turns its chat off): open **Connect an Assistant (MCP)...**, then **MCP: List Servers** | The list's placeholder reads "VS Code's own chat already sees EDGEmap's tools. For any other assistant, pick one below."; EDGEMAP is in the server list, with its eight map tools. In EDGEkit the placeholder reads "Pick how to connect an assistant to EDGEmap's tools." |
| 15 | In Markers, fold **Fast travel**; in Districts, fold **Central**. Filter Markers by `golden` and Districts by `mong`, then **Clear the Filter** in each | While filtered, Vendors shows open with Golden Arcade, Mong Kok open with its gangs. After each Clear, Fast travel and Central come back folded, as you left them; the other groups and districts open |
| 16 | Open **Fast travel**. Filter Markers by `pier`, fold **Fast travel** while filtered, then **Clear the Filter** | Fast travel comes back folded, as you left it: a fold made while filtered stays after the Clear (the owner's rule of 2026-12-25, "folded stays folded, in every tool"; until then this step expected it open again) |
| 17 | In Markers, search `tsim` and filter by `road`. Open the Command Palette and type `clear the` | Both **EDGEmap: Clear the Search** and **EDGEmap: Clear the Filter** are listed. Run Clear the Search: the search goes and the filter stays (`Showing: filter "road"`), and the header's one Clear reads **Clear the Filter** |
| 18 | In each of the five views, look at the funnel; then filter by any word and look again; then **Clear the Filter** | The funnel is an outline with no filter on, filled while a filter is on (in the same place, tooltip **Filter...**, opening the same box with the words in it), and an outline again after the Clear |
| 19 | In Markers, open **Fast travel** and filter by `pier`; fold Fast travel. Change the filter's words to `ferry` (the funnel, the same box). Then **Clear the Filter**. Then filter by `pier` again | With `ferry`, Fast travel stays folded. After the Clear it is still folded. The new filter `pier` finds Star Ferry Pier inside it and shows it open (the owner's rule of 2026-12-25: a row folded while filtering stays folded, even if the words change or the filter is cleared, until a new filter finds something inside it) |
| 20 | In Markers, look at the magnifier; search `tsim` and look again; then **Clear the Search** | The magnifier is an outline with no search on, filled while a search is on (in the same place, tooltip **Search...**, the theme's colour and the size of the outline one, opening the same box with the words in it), and an outline again after the Clear (the owner's word of 2026-12-28; EDGEweb's icon font `media/edge-search-filled.ttf`, which the VSIX carries) |
| 21 | In Markers, search `tsim` and leave the Search box open; press **Clear the Search** in the view's header (or run it from the Command Palette); then click elsewhere so the box closes. The same with a filter `road` and **Clear the Filter** | The box closes at the Clear, and the search (or the filter) stays cleared: every marker back, the magnifier (or funnel) an outline. Until 2026-12-28 the box put its old words back when it closed |

Checked without the editor on 2026-12-20: unit tests (`test/narrow.test.ts`: Filter needs every word in any order and matches what was typed; Search takes any word, part of one and a plural, past the name; the header and the empty view's words; `test/model.test.ts`: every tree view has Filter and its Clear, Markers alone has Search). Not run inside VS Code yet. The list in step 12 is EDGEfx's, the pattern every EDGE tool keeps (checked against its description on 2026-12-21).

**Script run, night of 2026-12-20, by EDGEweb's session** (main ff7ff68 as a development build in EDGEkit 1.143.2, the HUD theme, the Hong Kong starter from its v0.0.1 release, no REDbridge): **failed, steps 5 to 11.** The Filter and Search boxes never opened: `Narrowing.ask` made the box and never showed it. Fixed on main the same night (`box.show()`, see below), with the whole state also on a line above the rows, since the header cut it short beside its buttons; steps 5 to 11 to run again. A script run, not the owner's.

| Step | Seen |
|---|---|
| 1 | As expected (Load model with `hk_water.glb` again, Ctrl+Z; the tab clean again). Run in the old order, Load model after Fit, so the view was already framed: the step now puts the turn and Fit last |
| 2 | As expected: a yellow border and words when pointed at, Top-down kept its yellow border while straight down, Add to Project filled yellow with dark words. The flash was a stronger yellow fill, not a darker one: the step's words are corrected |
| 3 | As expected: a thin cyan ring set off by a gap on Fit, Top-down keeping its yellow mark |
| 4 | As expected |
| 5 | **Not as expected:** the funnel (tooltip "Filter...") opened no box, three clicks; the + beside it worked |
| 6 | Not run: no box |
| 7 | **Not as expected:** the magnifier opened no box |
| 8, 9 | Not run: no Clear button ever showed |
| 10 | **Not as expected:** no box in Districts |
| 11 | **Not as expected:** no box in Maps, Gangs or Project |
| 12 | As expected: the four rows; the server file there, the same bytes as the build's |
| 13 | As expected: an `edgemap` entry with `"command": "node"` and the server's path |
| 14 | Not run: that EDGEkit has no chat set up. Outside the editor the server answered tools/list with its eight tools, as "edgemap" 0.2.1 |

With `box.show()` added in the script's scratch clone only, steps 5 to 11 all looked as written (pier: Fast travel "1 of 9" with Star Ferry Pier; `ferry zzz` and Escape; electronics with the filter on; each Clear keeping the other; Districts by 14k: Central and Mong Kok with 14K alone under each; a word no row holds in Maps, Gangs and Project). That says nothing of main until the rerun. Also seen: the Gangs filter does not look at the district names beside a gang (as the rule's "path or name" allows); straight after Top-down the map's south ran off the bottom until Fit; the Properties sheet's tick boxes are the browser's blue.

**Steps 5 to 11 rerun by script, night of 2026-12-20, by EDGEweb's session** (main a68c2da, the same scratch clone fast-forwarded, EDGEkit, the HUD theme): **all as expected.** Every Filter and Search button opened its box at the first click.

| Step | Seen |
|---|---|
| 5 | "Filter the Markers view"; from "pi" on only Fast travel "1 of 9" with Star Ferry Pier, the header `filter "pier"`, the line `Showing: filter "pier"`, Clear the Filter beside the funnel; Enter kept it |
| 6 | `ferry zzz`: no rows and "No markers have every word of the filter "ferry zzz". Clear the Filter to see them all."; Escape put back `pier` |
| 7 | `electronics`: "The search found 1, and none has every word of the filter "pier". Clear the Filter to see the hits.", both Clears in the header. The header read whole only with the pointer out of the view; with it in, beside the buttons, it was cut to `search "electroni...` |
| 8 | Vendors "1 of 1" with Golden Arcade under `Showing: search "electronics": 1 hit` |
| 9 | All 11 markers back, every group ticked as before, no header words, no line |
| 10 | `14k`: Central and Mong Kok, 14K alone under each; `zzz`: "No districts have every word of the filter "zzz"...", and "No districts yet" did not show |
| 11 | `zzz` in Maps, Gangs and Project: each said so, each with its own Clear the Filter |

Extra tries, all as expected: words in either order; a search narrowed by a filter (`tsim`: 5 hits, then `road`: four, no row added); each Clear keeping the other; Escape for both; a search with no hits ("No markers found by the search "zzz"...", `search "zzz": 0 hits`); `pier` searched finds 2 (one by its description) where filtered it keeps one; the four tooltips. Seen: with both on and the pointer in the Markers view, the header shows only the search's word; the line above the rows reads whole (`Showing: search "tsim": 5 hits · filter "road"`). EDGEweb put that picture to the owner as a look, with whether the line above the rows becomes every tool's rule.

With steps 1 to 4, 12 and 13 of the first run, **steps 1 to 13 ran as expected by script. Step 14 is left**: it needs VS Code 1.101 or later with AI features on, which EDGEkit is not. **Since 2026-12-22, steps 14 to 16 are the owner's** (dashboard MP12, on the Current Tests page), with steps 3a and 4 of the wiki book test, since EDGEweb's nightly run is paused.

**One Clear button, 2026-12-23** (the owner's yes to EDGEweb for every tool, and his ask that all tools have the same Clear): every Clear wears the lines icon, `$(clear-all)`, and a view shows one Clear at a time. With both on, it clears the filter first, then turns into Clear the Search (`edgemap.markers.clearSearch` shows only when no filter is on, in Clear the Filter's slot); both stay in the Command Palette while their state is on, so a search can be cleared alone; an empty view with both on says "Clear the Filter, then the Search". Steps 7 and 8 are reworded and run again with step 17 (MP12). Model: EDGEhack 9bab916. Checked by unit tests (62): every Clear's icon, the shared slot, the empty view's words. EDGEhack's other find, a game-format `.json` or `.csv` opening as "binary": not in EDGEmap, whose Project view opens only `.reds` and `.yaml` files with a click.

**Steps 15 and 16 added on 2026-12-21, not run.** EDGEfx found (efccda6, passed on by EDGEweb) that VS Code forgets a row's open or closed state once a filter has hidden it, and EDGEmap's views had the same fault: each row came back in its default state (a folded Markers group or district open again; an opened Project map row folded again). Each view's Narrowing now keeps what was opened and folded by hand (from the tree's expand and collapse events) and gives it back when the row returns; while narrowed, rows show open so their matches show, and a fold made during a narrowing is forgotten when it ends (`rowOpen` in `src/narrow.ts`, `test/narrow.test.ts`; 61 unit tests passing).

**Script run, night of 2026-12-24, by EDGEweb's session** (the VSIX `edgemap-0.2.1.vsix` from bb63726, installed in EDGEkit, the Hong Kong starter from a scratch copy of its zip; no game): **steps 7, 8, 15 and 17 as expected; step 16 failed.** 7: the line saying the filter hides the search's hits; 8: the same button turned from Clear the Filter to Clear the Search; 15 and 17 as written. Step 16 failed in three ways, all about folded rows:

| Case | Seen |
|---|---|
| Fast travel opened first, filter `pier`, folded while filtered, Clear the Filter | Came back **folded**, not open (2 runs of 2; Mong Kok in Districts the same, 1 run) |
| From step 15 (Fast travel folded), filter `pier` | "Fast travel 1 of 9" stayed **folded**, its hit hidden, so there was nothing to fold. The same with search `tsim`, and Mong Kok with `mong` |
| Fast travel folded; filter `golden` (hides it), then `pier` (shows it open), then clear | Came back **open** (1 run) |

The cause: VS Code keeps its own open state for a row that stays on screen and takes no other from the view, so the kept state reached only rows a filter had hidden. **Fixed the same night**, as EDGEdeck does (4708afb): while a view is narrowed its rows with children carry ids of their own (`narrowedId`, `baseId` in `src/narrow.ts`), so VS Code sees new rows and opens them; when the narrowing ends the usual ids come back with the kept state, and a fold made while narrowed is kept under the usual id for that narrowing only. 63 unit tests. Step 16 and the three cases to run again.

**Rerun the same night by EDGEweb's script, on the VSIX from 1fb25e2** (EDGEkit 1.143.4, the Hong Kong map, every case twice): **steps 15, 16 and 17 as expected, with all three cases.** A group opened by hand and one folded by hand both came back as left after Clear the Filter (Fast travel with `pier`, Mong Kok with `mong`); a folded group with a hit opened while narrowed, by a filter and by a search, and was folded again after the Clear; the same after the words changed from `golden` to `pier`. With the first runs, **steps 1 to 13 and 15 to 17 ran as expected by script; step 14 is left** (VS Code with AI features on, the owner's, MP12). Seen, not a fault: a row that was open and is folded by hand while filtered comes back open after the Clear here (a fold made while narrowed lasts that narrowing only), where EDGEfx keeps it folded. EDGEweb puts to the owner whether one rule is wanted.

**Two changes from the owner's answers of 2026-12-25** (through EDGEweb's results page): "It stays as I left it: folded stays folded, in every tool", so a row opened or folded by hand while narrowed now keeps that state after the Clear too (`kept` is written also while narrowed, `src/narrowing.ts`); and the funnel is filled while a filter is on, the norm in every tool: each view's **Filter...** has a second command, `edgemap.<view>.filterChange` with `$(filter-filled)`, in the same slot, shown while `edgemap.<view>.filtered` (EDGEdeck's way). Step 16 is reworded for the first and step 18 added for the second: both to run (63 unit tests, one checking each view's two funnels). The owner then settled the rule for every tool ("Yes.", 2026-12-25): a row folded while filtering stays folded, even if the filter's words change or it is cleared, until a new filter finds something inside it. 0602941 already does that (a fold made while narrowed is kept for the narrowing and after it; a new narrowing starts with none of the last one's folds), so nothing changed; step 19 checks the words changed and the new filter.

**Script run, 2026-12-28, by EDGEweb's session** (the VSIX from 4214df6 in EDGEkit 1.143.4, the Hong Kong starter): **steps 16 (twice), 18 (all five views) and 19 (twice) as expected.** Seen on 18: the funnel moves one button (24 px) left when Clear appears at its right, as the owner's placement rule has it. With every other step run before, **only step 14 is left**: it needs VS Code 1.101+ with AI features on (the owner's, MP12).

**Passed by EDGEweb's run, the night of 2026-12-28** (the VSIX from 6c50930 in EDGEkit): **step 20 as expected**, three rounds: the magnifier an outline, filled while a search is on, an outline again; the same size, colour and tooltip; a press opened the box with the last words. Seen: the magnifier moves 24 px left while Clear shows, since Clear joins the row right of the funnel. Also seen once, by the script's own doing: with the Search box still open, Clear the Search was pressed, and when the box closed later the cleared search came back. **Fixed the next day**: a Clear closes its open box and keeps the cleared state (`Narrowing.clear`, `src/narrowing.ts`); **step 21** checks it, for EDGEweb's script. Left: step 14 (the owner's) and step 21.

**Step 21 passed by EDGEweb's run, 2026-12-28 22:36** (the VSIX from a9b2e7f): Search with `tsim` and Filter with `road`, three rounds each, the last with the Hong Kong map open. With the box open, the Clear closed the box at once, the icon went back to its outline, every row came back, and nothing returned 4 seconds later or after Escape; the filled magnifier and the filled funnel showed while the box was open. **Every step but 14 has now passed by EDGEweb's runs; step 14 is the owner's (MP12).**

**Step 14 to EDGEweb's script, 2026-12-30** (the owner away and asking EDGEweb to finish every test that does not need them): it writes nothing (the list is read and closed with Escape), so a script can run it in plain VS Code 1.101 or later with its AI features on (not EDGEkit), on a VSIX of main (no code change since a9b2e7f). Nothing of this test is left for the owner.

**Step 14 as expected by EDGEweb's run, 2026-12-30** (plain VS Code 1.151.1, the VSIX from a9b2e7f; handoff MP12-14-r1): the list's top line word for word, EDGEMAP in **MCP: List Servers**, and "Discovered 8 tools". **With it every step of this test has passed (all 21, by EDGEweb's runs, 2026-12-20 to 30): passed.** Seen in the run, none blocking: VS Code 1.151's chat starts on "Copilot", where no server starts before a signed-in message; picking **Local** at the chat's foot works without a sign-in. In an F5 window VS Code could not start the server until a Connect row had been picked, since the F5 window leaves the server's fixed path alone: since the next commit an F5 window gives VS Code the server inside the extension instead (`bundledServer`, `src/mcp.ts`), and an installed EDGEmap is as before. The server shows in VS Code's list only once EDGEmap has started (opened its side bar or a map); not changed, as in EDGEfx.

### The wiki book in the side bar's header (EDGEmap 0.2.1, on main)

The owner's idea and yes (2026-12-21/22, passed on by EDGEweb from EDGEkit's session): a book in the top header of EDGEmap's side bar (`viewContainer/title`, a proposed menu EDGEkit allows for the EDGE extensions from its 6b5845e) opens EDGEmap's front page in the EDGE wiki. No `enabledApiProposals`, so the stores take the VSIX as before. It shows only in EDGEkit from its next release; plain VS Code shows no book and logs an error for the entry ("proposed menu identifier"), how visible to a user is not checked. Both books (this one and the Maps view's **Open the Docs**) open their pages in a tab of the editor's browser (`workbench.action.browser.open`, `src/browser.ts`; the owner's word to EDGEkit on 2026-12-22), else in VS Code's Simple Browser (EDGEhack's middle step, for an older VS Code or VSCodium), else in the system browser. The integrated browser opened a tool's books in the owner's test of EDGEhack in VS Code 1.151.1 on 2026-12-22, so step 3a can also run in plain VS Code. If a book seems dead (only "Activating Extension" shows), look in the renderer log for "Extension host ... is unresponsive" before counting a failure, and click again; **Developer: Show Running Extensions** names the slow extension (EDGEhack's finding). A test VSIX shows only after **Developer: Reload Window**, and must be a version above the copy built into EDGEkit, which keeps its own copy over one of the same version (EDGEkit's findings).

**Since 2026-12-24 the entry is not in `package.json`** (the owner agreed that day to REDcode's fix for every tool that has it, ca5ec7a): VS Code showed it as an error notification at every F5. `tools/package-extension.mjs` writes it into a copy for the packaging alone and puts `package.json` back byte for byte, also when vsce fails. That copy is what `npm run package` makes (`edgemap-<version>.vsix` at the repo's root, which EDGEkit's local builds take) and what the release workflow sends to Open VSX, where EDGEkit gets its extensions; the Marketplace, GitHub and Nexus get the plain copy. So F5 shows no header book in EDGEkit either: steps 1 to 3 run on the packaged copy. Checked on 2026-12-24: a packaged copy holds the entry, naming only EDGEmap's own container, and `package.json` came back unchanged; `test/links.test.ts` checks the source has neither the entry nor `enabledApiProposals`. The release workflow's new step has not run yet: check it at its first run.

Before: an EDGEkit build with 6b5845e or later (from EDGEkit's session until its release). In the EDGEmap repo, `npm run package`; in EDGEkit, Extensions view, **...**, **Install from VSIX**, pick `edgemap-0.2.1.vsix` (above EDGEkit's built-in 0.2.0), then **Developer: Reload Window**.

| # | Do | Expect |
|---|---|---|
| 1 | Click the EDGEmap icon in the activity bar and look at the side bar's top header, beside "EDGEMAP" | A book, tooltip "Open the EDGEmap Wiki". The Maps view's own book (**Open the Docs**) is still on the Maps view |
| 2 | Click the book | A tab of the editor's own browser opens on https://edgemodders.ai/wiki/edgemap/index.html, EDGEmap's front page in the wiki, with its own "Open in External Browser" |
| 3 | Run **EDGEmap: Open the EDGEmap Wiki** from the Command Palette | The same page, in a tab |
| 3a | Click the Maps view's own book, **Open the Docs** | EDGEmap's docs site (https://edgemodders.github.io/EDGEmap/) in a tab of the editor's browser |
| 4 | In plain VS Code (not EDGEkit), press F5 (**Run EDGEmap**) and open EDGEmap's side bar | No book in the header, no error notification, and nothing about `viewContainer/title` in the renderer log: the source no longer has the entry. EDGEmap works as before |

Checked without the editor on 2026-12-22: a unit test (`test/links.test.ts`: the wiki's address, the menu entry names only EDGEmap's own container, no proposed API asked for); `vsce ls` takes the manifest.

**Script run, night of 2026-12-24, by EDGEweb's session** (the packaged `edgemap-0.2.1.vsix` from bb63726 in an EDGEkit that has the header menu): **steps 1, 2, 3 and 3a as expected.** The book in the side bar's header opened EDGEmap's wiki front page, as did the palette command, and Open the Docs opened the docs site in an editor tab. **Step 4 as expected the same night**, in plain VS Code 1.151.1 from the source at 1fb25e2 through F5: no book in the header, no error notification, nothing about `viewContainer/title` in the renderer log; the Maps view kept its own Open the Docs, and the palette's Open the EDGEmap Wiki opened a tab of the editor's browser on the wiki's address (the page itself did not load there, as the test PC's firewall keeps that copy offline). **All 5 steps as expected by script: passed**, by the owner's gate of 2026-12-12. On the docs site the same run saw other tools' names, left from the scaffold: "REDSAVE / DOCS" in the header and footer, and "// EDGEWAVE DOCS" above each page's title. Fixed the same night in `docs/_layouts/default.html` and `docs/assets/css/hud.css`.

### Connect an Assistant, a row for each assistant found (EDGEmap 0.2.1, on main)

The owner's yes of 2026-12-26 for every EDGE tool, with EDGEfx as the pattern (its 8b0103a, passed on by EDGEweb): a **Connect ...** row for each assistant found on the PC (Claude Code, Codex), each through its own command, with its state as the description; a copy row for each; then **Copy a JSON entry** and **Reveal the server file**, last. When the EDGE plugin already carries `edgemap` (EDGEchat's main does), the row says so and adds nothing; connected by the plugin and by an entry of EDGEmap's own, it says "connected twice" and offers the remove lines to copy, one a line, never removing by itself. `src/connect.ts` is EDGEfx's, copied with the server's name changed; `src/mcp.ts` draws the list. EDGEmap's own addition, kept: the Reveal row says npm has the same server.

**The final round, 2026-12-27** (the owner's yes for every tool; EDGEfx's e7bebd5, copied the same way): five more assistants, each found by its settings folder alone (none of their commands is run) and connected by an entry written into its own settings file, after a backup kept beside it as `<file>.<time>.edgemap-backup`, every other entry left as it was: **Claude Desktop** (`AppData\Roaming\Claude\claude_desktop_config.json`), **Gemini CLI** (`.gemini\settings.json`), **Cursor** (`.cursor\mcp.json`, made when missing), **Windsurf** (`.codeium\windsurf\mcp_config.json`) and **OpenCode** (`.config\opencode\opencode.json`, its own shape). A file that is not plain JSON, or that cannot be read or written, is left as it was, with **Copy the Entry**. Also: an F5 window no longer refreshes the server file the modder's assistants run (only an installed EDGEmap does at its start, and the list after a row is picked); `claude` and `codex` are also found in their installers' folders when they are not on the PATH; a message names EDGEmap once.

**By script, 2026-12-26 and 27:** EDGEfx's unit tests, copied (`test/connect.test.ts`, 85 in all): a scratch home folder and stand-in commands, never the owner's settings: what is found, how each reaches EDGEmap (for every session, in this folder only, through the plugin, or twice), what each connect runs and in what order, the two remove lines on two lines, each refusal, each app's file written with its backup and its other entries kept, and a file left alone when it is not plain JSON or cannot be written. Steps 2, 3 and 5 write the owner's real settings, so they are the owner's.

**Before:** the F5 window (**Run EDGEmap**), on this PC, with the EDGE plugin as it is installed.

| # | Do | Expect |
|---|---|---|
| 1 | Maps view, **...**, **Connect an Assistant (MCP)...** | A row **Connect Claude Code**, its description "connected by the EDGE plugin (plugin:edge:edgemap)" (or "connected twice: ..." if an entry of EDGEmap's own is there too); **Connect Codex** if Codex is installed; a **Connect ...** row for each of Claude Desktop, Gemini CLI, Cursor, Windsurf and OpenCode installed on this PC; a **Copy the ... command** (or **Copy the ... entry**) row for each one the plugin does not connect; then **Copy a JSON entry** and **Reveal the server file** |
| 2 | **Connect Claude Code** | With the plugin only: a message that the EDGE plugin already connects EDGEmap and none was added. Connected twice: a warning that every tool runs twice, with **Copy the Remove Command**; nothing changes until you run those lines yourself (`claude mcp list` is as before) |
| 3 | If Codex is installed: **Connect Codex**, then open the list again | "EDGEmap is connected to Codex." `codex mcp list` lists `edgemap`, and **Connect Codex** now says connected |
| 4 | Start a new Codex (or Claude Code) session in the folder that holds the Hong Kong starter, and ask it to describe the Hong Kong map | **Look:** does it answer from EDGEmap's tools (the map's models, markers, districts and gangs)? |
| 5 | If one of the five apps is installed (Claude Desktop, say): its **Connect ...** row, then open the list again | "EDGEmap is connected to Claude Desktop: its entry is in ...claude_desktop_config.json, and the file as it was is kept beside it (...edgemap-backup)", with how that app takes it. The file has an `edgemap` entry and every entry it had before; the backup holds the file as it was; the row now says connected |
| 6 | Restart that app as the message says, and ask it to describe the Hong Kong map | **Look:** does it answer from EDGEmap's tools? |

**Script run, 2026-12-28, by EDGEweb's session** (the VSIX from 4214df6 in EDGEkit 1.143.4, `EDGEMAP_CONNECT_HOME` a scratch home with stand-ins: the EDGE plugin carrying `edgemap`, Codex and a Cursor folder): **steps 1 and 5 as expected.** 1: Connect Claude Code "connected by the EDGE plugin (plugin:edge:edgemap)", Connect Codex, Connect Cursor, a copy row each for Codex and Cursor, then Copy a JSON entry, and Reveal the server file last. 5: Cursor's entry added to the scratch `mcp.json` with its other entries kept, the backup byte for byte the file as it was, and the row then said connected. Not run by script: step 2 (the owner's yes to scripts picking Connect Claude Code names other tools only; its row read "Nothing to do: the plugin brings EDGEmap's tools to Claude Code. A second registration would run every tool twice."), step 3 (the real `codex` writes the owner's settings), and the looks, 4 and 6. Left for the owner: steps 2, 3, 4 and 6, with step 5 on a real app before step 6.

**Passed by EDGEweb's run, the night of 2026-12-28** (the VSIX from 6c50930, a made-up home and settings): **steps 1, 2 (twice) and 5 as expected.** Step 2 now by the owner's word of that day (scripts may pick Connect Claude Code with a made-up settings folder, where the row says the EDGE plugin connects it): the row said the plugin already connects EDGEmap, and nothing was added. Step 5: Cursor's entry added in the made-up home, the backup byte for byte, the other entry and key kept. **Left for the owner: step 3 (the real `codex`, a real account) and the looks, 4 and 6**, with step 5 on a real app before step 6.

**Narrowed to the owner's assistants, 2026-12-30** (the owner on REDcode's Current Tests page that day, passed on by EDGEweb: "I Don't have Codex, we can skip", and of Gemini CLI, Cursor, Windsurf and OpenCode, "I don't have any of those, we can skip"; they use Claude Code and Claude Desktop). **Step 3, Codex: skipped, not tried** (not passed). Step 5 on a real app is Claude Desktop only; **the other four apps: skipped, not tried** (only the made-up home's Cursor ran, above). **Left for the owner: step 4 with Claude Code, and steps 5 and 6 with Claude Desktop.** The same evening, with the owner away and asking EDGEweb to finish every test that does not need them: step 4 goes to EDGEweb's script (a new Claude Code session with the EDGE plugin carrying `edgemap`; it writes no settings). **Left for the owner: steps 5 and 6 with Claude Desktop** (step 5 writes their real `claude_desktop_config.json`).

**EDGEfx's later changes taken again, 2026-12-30** (its `src/connect.ts` and test at 9e8ba46, and the app row's words of 416aac4; EDGEweb's run saw the rows still in the older words): Claude Desktop's settings are found in its app package's folder (`AppData\Local\Packages\Claude_...\LocalCache\Roaming\Claude`) when it keeps the file there, else in `AppData\Roaming\Claude`; Claude Desktop is to be closed first; an app row reads "Close Claude Desktop first. Adds EDGEmap to its settings file, after a copy. Nothing else changes. (<path>)", the path last; a settings file that is a link stays a link; an `env` added by hand to EDGEmap's entry is kept; a `mcpServers` that is null is left as it is. EDGEfx's unit tests copied with them (86 pass, the link test skipped on Windows). Step 5 for the owner: close Claude Desktop from its icon by the clock first, then **Connect Claude Desktop**; its message names the file it wrote, in whichever of the two folders. Steps 1, 2 and 5 on a made-up home run again by EDGEweb's script on 0af166e. Step 4 back to the owner the same night (EDGEweb: a new Claude Code chat runs on the owner's sign-in, which its runs use for wiki pictures only). **Left for the owner: step 4 (a new Claude Code chat in the starter's folder, asked to describe the Hong Kong map) and steps 5 and 6 with the real Claude Desktop.**

**Steps 1, 2 and 5 as expected by EDGEweb's run, 2026-12-30** (the VSIX from 3709c52, code of 0af166e, in plain VS Code 1.151.1; a made-up `EDGEMAP_CONNECT_HOME` with stand-ins for claude and codex; handoff MP12-Connect-r1). 1: Claude Code "connected by the EDGE plugin (plugin:edge:edgemap)"; Connect rows for Codex, Claude Desktop and Cursor, a copy row for each of the three, then the JSON entry and Reveal. 2: "The EDGE plugin already connects EDGEmap to Claude Code ... so none was added", no file changed. 5: the stand-in package folder (`Packages\Claude_x\...`) chosen although a file stood in `AppData\Roaming\Claude` too, which was left alone; the other entry, its env and the theme setting kept; the backup byte for byte the old file; the row then said connected; the row's words "Close Claude Desktop first." first and the path last. Not run by hand: pressing a row that says "connected twice" (covered by the unit tests: the remove lines offered to copy, nothing run), and the F5 window's `bundledServer` (unverified by hand; an installed VSIX is as before). **`bundledServer` as expected by EDGEweb's run, 2026-12-31** (an F5 window at 0b81fe2, plain VS Code 1.151.1): started from **MCP: List Servers** with no Connect row picked, 8 tools, run from the worktree's `packages\edgemap-mcp\dist\server.cjs`, and no EDGEmap folder made in `%LOCALAPPDATA%`.

### X1: an assistant works on a real map (the MCP server, EDGEmap 0.2.1, on main)

Phase X1's open point: the MCP server (`packages/edgemap-mcp`, eight tools) ran as an MCP client by script on 2026-12-10, but no assistant has used it on a real map. An assistant session runs this test with EDGEmap's MCP server connected: EDGEweb's session can, since the EDGE plugin carries `edgemap`. The server from main is `packages/edgemap-mcp/dist/server.cjs` after `npm ci` and `npm run build` in a scratch clone (or the one an installed EDGEmap copies to `%LOCALAPPDATA%\EDGEmap\server\edgemap-mcp.cjs`); npm's 0.2.0 has the same eight tools. Written 2026-12-28 for EDGEweb's nightly ask (phases without steps).

Before: a scratch folder holding the Hong Kong starter (its v0.0.1 release zip unpacked as `HongKong\`), an empty scratch folder `project` beside it, and the assistant's session started in the scratch folder, so the server works there. The game folder is only read (step 6).

| # | Do | Expect |
|---|---|---|
| 1 | Ask the assistant to find the maps here (`map_find`) | `HongKong\hongkong.edgemap.json`, named Hong Kong, with its counts of models, markers, districts and gangs |
| 2 | Ask it to describe the map (`map_describe`) | Its models by kind, its markers with their kinds (the Star Ferry Pier among them), its five districts (Central, Tsim Sha Tsui, Mong Kok, Sham Shui Po, Kowloon Walled City) and its three gangs, each with the districts it is in |
| 3 | Ask it to add a vendor marker named "Temple Street Night Market" between Tsim Sha Tsui and Mong Kok, with a one-line description (`map_edit`) | It answers with the change. The map file holds the new marker with that name, kind and description, every other part as it was, and it is still a map EDGEmap reads (the editor opens it) |
| 4 | Ask it to draw an icon for Mong Kok as SVG and set it (`map_icon`) | It answers with the icon as a picture. `HongKong\icons\` holds the SVG, and Mong Kok's `icon` in the map file names it relative to the map |
| 5 | Ask for the icon sheet (`map_icon_sheet`) | A picture of the sheet with each district's and gang's icon in its cell, Mong Kok's new one among them |
| 6 | Ask it to bake the map into `project` (`map_bake`), the game folder given as the game | It reports the files written, as Add to Project does: the map's meshes, entity, screen, atlas and scripts under `project\source`. The game folder's entries are the same before and after |
| 7 | Open `HongKong\hongkong.edgemap.json` in EDGEmap's editor | The new marker at its place with its name, and Mong Kok's label with the new icon |

**Passed by EDGEweb's run, the night of 2026-12-28** (EDGEmap 0.2.1 at 6c50930, EDGEweb's session as the assistant, over the MCP server): **all 7 steps as expected.** The look-up, the description with its markers, the added marker (the map file's diff is that marker alone), the SVG icon, the sheet's cells, and `map_bake` (84.5 s, REDbridge 0.25.0, 17 files under `project\source`, "Temple Street" in the map's script, the new icon in the baked sheet). EDGEweb looked at the open map and the icon sheet: both good. The game folder was the same before and after, but for three logs the running game was writing. The first use of EDGEmap's MCP server by an assistant on a real map: phase X1 done.

### Add to Project leaves a folder it did not make alone (EDGEmap 0.2.1, on main)

The owner's rule for every EDGE tool (2026-12-26, after a script emptied the game folder): a script never clears a folder it did not make. Add to Project starts a map's two folders afresh at each bake (`source\archive\mod\edgemap\<id>` and `source\raw\mod\edgemap\<id>`); it now clears one only when it is missing, empty, or holds nothing but files named after the map, with no folder inside (`src/bake/folders.ts`), and else stops before changing anything. The starter's folder is removed only while empty, and the Nexus zip script gathers its files in a folder it makes for itself. Checked without the editor on 2026-12-26: unit tests (`test/folders.test.ts`, 68 in all); the Nexus zip built from a scratch copy of the VSIX. Not run yet. A script can run it with the command-line bake (`src/bake/cli.ts`), the same bake as **Add to Project**: it reads the game's own files through REDbridge and writes only into the project and the system's temp folder. The game folder is only read; a scratch project is the target.

Before: the EDGEmap repo at a2f5493 or later, with `node esbuild.mjs --tests` run (it writes `dist-test\bake-cli.cjs`); REDbridge (found as REDcode, EDGEdeck or REDnode fetched it, or `--bridge`); a scratch folder holding the Hong Kong starter (its v0.0.1 release zip unpacked), and an empty scratch folder `project` beside it. Below, `bake` is `node dist-test\bake-cli.cjs <scratch>\HongKong\hongkong.edgemap.json <scratch>\project --game "E:\SteamLibrary\steamapps\common\Cyberpunk 2077"`.

| # | Do | Expect |
|---|---|---|
| 1 | `bake` | It ends with `done in ...`, exit code 0. `project\source\archive\mod\edgemap\hongkong` holds only `hongkong_...` files (meshes, the entity, the screen, the atlas and its texture), and `project\source\raw\mod\edgemap\hongkong` only `hongkong_...` GLBs and the icon sheet |
| 2 | Put a file `notes.txt` in `project\source\archive\mod\edgemap\hongkong`, list the folder (names and times), then `bake` | It prints `failed: ...` naming that folder and `notes.txt`, saying it changed nothing; exit code 1. The folder's list is the same as before, `notes.txt` included |
| 3 | Move `notes.txt` out. Make a folder `old` in `project\source\raw\mod\edgemap\hongkong`, then `bake` | Refused the same way, naming `old\`; that folder and its GLBs are as they were |
| 4 | Remove `old`, then `bake` | It runs as in step 1, exit code 0 |

In the editor, **Add to Project** shows the same words in its error message.

**Script run, 2026-12-28, by EDGEweb's session** (bake-cli in a scratch clone at 4214df6, REDbridge 0.25.0, the Hong Kong starter): **all 4 steps as expected: passed**, by the owner's gate of 2026-12-12. 1: done in 49.3 s, exit 0, only `hongkong_` files and the icon sheet; 2: refused, naming the folder and `notes.txt`, saying it changed nothing, exit 1, the folder's list identical; 3: refused, naming `old\`, exit 1, the list identical; 4: done in 48.2 s, exit 0, the same files. The game folder was only read: all 11,157 of its entries identical before and after.

### The terrain editor (T1, EDGEmap 0.2.1, on main)

Phase T1 (docs/design.md, "Terrain"): **New Terrain...** in the Maps view's **...** menu, and the terrain editor, a tab of its own over a `*.edgeterrain.json` file and the 16-bit `<name>.heights.png` beside it. Brushes (Raise, Lower, Smooth, Flatten) with a size in metres and a strength, a water level, and **Import...** of a grey heightmap picture or an SRTM tile (`.hgt`), each laid over the whole terrain. A stroke is one undo step; undo, redo, save, revert and hot exit are VS Code's. Built 2026-12-30: `src/terrainEditor.ts` (the editor and the command), `src/webview/terrain.ts` (the page), `src/terrain/view.ts` (the drawn grid; `test/terrainView.test.ts`), on the core of 18b1226. The page was looked at outside VS Code on 2026-12-30 (headless Edge, a harness standing in for VS Code): the surface, the water, the toolbar, and a changed part drawn back in its place. No owner's settings, no game: a script runs it. **Passed by EDGEweb's runs on 2026-12-31 (all 12 steps, below).**

Not yet: a part of an SRTM tile chosen by its latitude and longitude (a tile is stretched over the whole terrain), a vertical scale for low hills, changing a terrain's area or spacing after it is made.

Before: EDGEmap from main (F5, **Run EDGEmap**, or a VSIX of it), and an empty scratch folder open in the window.

| # | Do | Expect |
|---|---|---|
| 1 | Maps view, **...**, **New Terrain...**: name `Hills`, size `2000 x 1500`, corner `-12600, -600`, spacing `4`; keep it in the scratch folder | `hills.edgeterrain.json` and `hills.heights.png` are written there (one `.edgeterrain.json`, with either save dialog), and a tab opens on a flat green plane with no water, **Water** unticked, seen from the south. The JSON names `hills.heights.png`, size 501 x 376, spacing 4, water null |
| 2 | Move the pointer over the plane | A yellow ring of the brush's size follows it; bottom left reads `x ... y ... height ... m` in world metres (x from -12600 to -10600, y from -600 to 900) |
| 3 | **Raise** (pressed by default), drag the left button across the middle for a second | A ridge rises under the ring as you drag; the tab shows unsaved changes |
| 4 | Ctrl+Z, then Ctrl+Y | The whole ridge goes at once, then comes back |
| 5 | **Smooth** over the ridge, **Lower** beside it, then **Flatten** starting on the ridge's top | Smooth rounds it, Lower digs a dip, Flatten brings what it passes to the height where the stroke began |
| 6 | Move **Size** to 200 m and **Strength** to 100, then one short Raise drag | The ring is wider, and one drag lifts far more |
| 7 | Tick **Water**, type 20 in its box and press Enter; then Ctrl+Z, twice | At the tick nothing changes on flat ground at 0 m (the water meets it there: no sheet, no stripes, also when turned; it shows only in a dip below 0). At 20 m the sheet covers it, the ground below sandy. The first undo puts the sheet and the box back at 0, the second takes the water away and unticks the box |
| 8 | Right drag, middle drag, the wheel, then **Fit** | Right drag turns the view, middle drag moves it, the wheel zooms; Fit shows the whole terrain again |
| 9 | Ctrl+S, close the tab, open `hills.edgeterrain.json` again | It opens as saved. `hills.heights.png` opens in an image viewer as grey hills on black; if a height went above 450 m, the JSON's `range` is wider |
| 10 | **Import...**, pick a grey PNG heightmap; answer `0, 300` | The picture's shape covers the whole terrain, white at 300 m; one Ctrl+Z puts the ground back |
| 11 | Optional, with an SRTM tile (`.hgt`): **Import...**, pick it | The tile's heights in metres cover the whole terrain |
| 12 | Change something, then **File: Revert File** | The terrain is as last saved |

**Script run, 2026-12-31 00:12 to 00:17, by EDGEweb's session** (the VSIX from b982f6c in EDGEkit, md5 c6c98fe1dda833a51322933b8e48c712; pictures looked at): **steps 1 to 6 and 8 to 12 as expected; step 7 not.** 501 x 376; Flatten held 21.1 m; the 200 m brush at 100 gave 106 m; the range widened to 762 after a peak over 450 m; the picture import white near 300 m (294.8 m beside its tip); the `.hgt` heights matched the made-up tile; one undo restored; Revert went back to the save. Step 7: after Enter and Ctrl+Z the sheet went back to 0 but the box still said 20 (twice, also with 35): the page skipped the box while it had the focus. Also found: (a) a new terrain's ground and water both at 0 m fought, sandy stripes across the sheet that shimmered when turned; (b) with `files.simpleDialog.enable` on, the file was saved as `hills.edgeterrain.json.edgeterrain.json`; and at Strength 30 a one-second drag raised only 1.6 m. **Mended the same night:** the box always takes the level that comes back; a new terrain has no water, and the sheet is drawn a little behind ground at its own height; the name keeps one `.edgeterrain.json`; Raise and Lower lift 0.2 to 20 m a dab (6 m at 30, was 1.5). Steps 1 and 7 reworded to match; 1, 3, 6 and 7 to run again.

**Rerun, 2026-12-31 00:31, by EDGEweb's session** (the VSIX from da3957e, SHA-256 b2b4a910...; pictures looked at): **steps 1, 3, 6 and 7 as expected. With steps 2, 4, 5 and 8 to 12 on b982f6c, all 12 have passed: passed.** 1: a green plane, no water, Water unticked, JSON water null, one `.edgeterrain.json` with both dialogs. 3: a one-second drag over 200 m gave 16.5 m, clearly seen (over 640 m, 5.5 m, faint and beaded: one dab a spot). 6: 218 m. 7: no stripes, undo right both times, sheet and box; ticking Water at 0 m over ground at 0 m shows no sheet, since ground wins at its own level, which EDGEweb counted right (a shore is where they meet): step 7's words changed to say so. For later, not faults: dabs spaced by distance rather than time would make a fast drag even; a new user might want to see something at the tick.


**Dropped by the owner on 2026-12-12**, in favour of the Hong Kong mod's own test. Kept here for a later run on a plain test project.

Since 2026-12-10 the baked Hong Kong map in the dev PC's game is the Hong Kong mod's own build (EDGEdeck mod `hong-kong-0-0-1-player-mod-test-1`, with the icons, the ground check and its own ground and city), and the mods this test names (`hongkong` over `hong-kong-map-17`) are off. The steps below still hold for it; the Hong Kong repo's `docs/testing.md` has the same run with the walkable city's steps added, so one sitting covers both.

The project is packed after the bake (`packed\` holds `HongKongEDGEmap.archive`, the two scripts and the camera settings) and goes in through EDGEdeck. Beside it, in EDGEdeck:

| Mod | Set |
|---|---|
| Maps test (`maps-test-2`) | Off: it adds its own MAPS panel in the same place |
| Hong Kong map (`hong-kong-map-17`) | Stays on, under the new mod: its ground is what V stands on in Hong Kong, and the road spike needs it. Both replace the game's menu list; the new mod's must win |
| Codeware, TweakXL, redscript | On, as they are |

The **Map place spike** app stays on in REDnode's launcher (permission **Allowed**): it spawns the ground.

The packed build was made from the command-line bake of 2026-12-04. Icons given in the editor's test after it show in the game only once the project is packed again.

Deployed on 2026-12-05 at the owner's yes, with the game closed: the EDGEdeck mod `hongkong`, directly above `hong-kong-map-17`, with `maps-test-2` off. `modlist.txt` lists `HongKongEDGEmap.archive` before `HongKongMap.archive`.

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
