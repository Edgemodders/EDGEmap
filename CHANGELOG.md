# Changelog

What changed in each EDGEmap release, for players and modders. Each release takes its notes from its section here: the GitHub release, the Marketplace's changelog tab and the version's changelog on the Nexus Mods page. App packs keep their own changelogs (`packs/<id>/changelog.md`).

How to keep it (the Edgemodders convention):

- With each change a player would notice, add a line under **Unreleased**, in its group: **New**, **Changed**, **Fixed** or **Other**. One change per line. Leave out test-only changes.
- Before a release, rename **Unreleased** to `## <version> (<date>)` and start a new empty **Unreleased** above it.
- Links are full URLs, since the same text goes to GitHub and Nexus.

## Unreleased

**New**

- **Connect an Assistant (MCP)...** in the Maps view's ... menu: a row for each assistant found on the PC, each saying how it reaches EDGEmap now. Claude Code and Codex are connected through their own command; Claude Desktop, Gemini CLI, Cursor, Windsurf and OpenCode by an entry in their own settings file, after a copy of it is kept beside it (Claude Desktop's in its app package's folder when it keeps the file there; a settings file that is a link stays a link). A copy of each command or entry, and a JSON entry for any other MCP client. When the EDGE plugin already brings EDGEmap's tools, it says so and adds nothing. In VS Code 1.101 and later with its AI features on, VS Code's own chat sees EDGEmap's tools by itself.
- **Filter...** (the funnel) on every view of EDGEmap's side bar: shows only the rows with every word you type in their name or path, keeping the tree. **Search...** (the magnifier) on the Markers view finds markers by any word, or part of one, in their name, kind, group or description. Both show in the view's header, and an empty view says which of the two emptied it. One Clear button clears the filter first, then the search, as in every EDGE tool. The funnel is filled while a filter is on and the magnifier while a search is on, and a group you open or fold stays as you left it after the filter or search is cleared.
- **New Terrain...** in the Maps view's ... menu, and the terrain editor: a grid of heights over an area you choose, kept as a `.edgeterrain.json` file and a 16-bit grey heights picture beside it. Shape it with brushes (Raise, Lower, Smooth, Flatten), set a water level, or import a grey heightmap or an SRTM tile over it. Undo, redo and save as in any VS Code editor. Terrains are not yet drawn under a map or baked into the game.
- In EDGEkit, a book in the top of EDGEmap's side bar opens EDGEmap's front page in the EDGE wiki.
- The books (that one, and **Open the Docs**) open their pages in a tab of the editor's own browser, or of VS Code's Simple Browser where there is no built-in one; else in the system browser.

**Changed**

- **Add to Project** clears a map's own folders in the project only when they hold nothing but files it wrote for that map. A folder with anything else in it is left as it is, with a message naming what is in the way.
- The editor's and Properties' buttons answer as in the other EDGE tools: yellow when pointed at, a short flash on each click, a cyan ring for the keyboard, and **Add to Project** as the filled main button.

**Fixed**

- **Fit**, and the view after **Load model**, show the whole map in a tilted view. The near edge ran off the bottom of the editor, more so after turning the view.

## 0.2.0 (2026-12-13)

<!-- nexus
New: The map editor: GLB models in the game map's look, markers, districts and gangs
New: Add to Project bakes a map into a mod: your map beside Night City's on the game's map screen
New: A map can be a place V can stand, with fast travel to it
New: Open the Hong Kong Starter fetches a finished map to look round and change
New: A Project view of what a mod project holds for EDGEmap
New: An MCP server for AI assistants
Needs: VS Code 1.90; REDbridge for Add to Project; redscript, Codeware and TweakXL in the game
-->

The first release.

### New

- The map editor: opening EDGEmap from its activity bar icon opens a map on an empty plane the size of the game's map. A map is one file, `<name>.edgemap.json`, with undo, redo and save as in any VS Code editor.
- Load GLB models as the map. They are drawn in the game map's look: pink buildings, teal roads, dark terrain and water. A model's kind is read from its name and can be set by hand.
- Markers: pick a kind (the game's own marker kinds, in its filter groups), click the map to place it, drag it to move it, and edit its name, kind, description and position in Properties.
- A filter for markers: a checkbox on each group in the Markers view, as in the game's map.
- Districts: draw an outline from above, then name it, colour it, give it an icon and reshape it by its corners.
- Gangs and factions: each with a name and an icon, listed in the districts they operate in.
- **Add to Project**: one button bakes the map into a WolvenKit project, ready to pack and deploy. It writes the map's meshes with the game's own map materials, its copy of the game's map screen, its markers, its districts with their names, icons and gangs, and its entry in the game's menu list. In the game, the hub's MAP cell becomes MAPS, with a button for the map beside Night City's. Needs REDbridge (fetched by REDcode or EDGEdeck) and, in the game, redscript, Codeware and TweakXL.
- A map has a place in the world (where its own 0, 0, 0 sits) and a switch for whether V can stand there: on, V's marker shows on the map and a fast travel marker takes V to it.
- An MCP server for AI assistants (`packages/edgemap-mcp`): an assistant can find and read map files, make a map, change its models, markers, districts and gangs, draw district and gang icons itself as SVG or set them from a picture, look at the icon sheet, and run Add to Project. On npm as `@edgemodders/edgemap-mcp`.
- **The ground is spawned by a mod** (a map's Properties, under "V can stand in this place"): for a place whose ground a mod puts in the world while the game runs. A fast travel marker then takes V in only once that ground is there, and shows a message otherwise, so V never falls through an empty place.
- **Open the Hong Kong Starter** (the Maps view's menu, and offered once on a first run): fetches a finished map's project from the Hong Kong mod's newest release (https://github.com/Edgemodders/HongKong), unpacks it into a folder you choose and opens the map. Its models are made from OpenStreetMap data and are under the Open Database License.
- A **Project** view in the side bar, under Maps: what the open mod project holds for EDGEmap, and only that. Each map with its map file and whether it is in the project yet, the files Add to Project wrote for it, and what every map shares (the menu list and the framework's script). A click opens a map or a script; each row has Reveal in File Explorer and Copy Path. The project is REDcode's open one when REDcode is installed, else the one round the open map or folder.
- The map editor opens each map in the view it was last left in: the same place, distance, tilt and turn, and Top if it was on. The view is kept on this PC, not in the map file.
- A marker dragged onto a model takes the model's height there; dragged off every model it keeps its own height.
- Settings: `edgemap.gameDir` and `edgemap.redbridge`, both found by themselves when left empty.
- An icon picked from outside a map's folder is copied into the map's `icons` folder, and the map file names it by a path relative to itself, so a map moved to another PC keeps its icons.
- Add to Project asks, for a map kept outside the project it goes into, whether to move the map's file into the project: moved, its icons' pictures go with it and it opens from there, so the project holds the map as well as its game files.
- A district's add-a-gang button takes a gang from the list or a new gang's name typed into the same box, with Enter.
- Two map files with the same id both show in the Project view, each marked with a warning that names the other: Add to Project writes a map's game files by its id.
- Opening EDGEmap's side bar opens a saved map when the folder has one and nothing otherwise. A new map is made only when asked for, with a name and a place first.
