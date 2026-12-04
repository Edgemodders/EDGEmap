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
| `npm test` | Unit tests in `test/` (12: the map file read, checked and changed; the marker kinds; the manifest against the code; the docs link; every pack's `pack.json`) |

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

The in-game tests of the map spikes are in REDnode's [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md) and [docs/testing.md](https://github.com/Edgemodders/REDnode/blob/main/docs/testing.md) until that work moves here.
