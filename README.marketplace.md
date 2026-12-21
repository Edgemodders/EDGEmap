# EDGEmap

Map making for Cyberpunk 2077, in VS Code: make a new city for the game's map screen from 3D models, markers, districts and gangs, and bake it into a mod. In the game, the hub's MAP cell becomes MAPS, with your map beside Night City's.

What it does:

- **A map editor.** A map opens on an empty plane the size of the game's map. Load GLB models and they are drawn in the game map's look: pink buildings, teal roads, dark terrain and water.
- **Markers.** The game's own marker kinds, in its filter groups: fast travel points, vendors, quests and the rest. Click to place, drag to move.
- **Districts and gangs.** Draw a district's outline, then name it, colour it and give it an icon. Give each gang a name and an icon, and list it in the districts it operates in.
- **Add to Project.** One button bakes the map into a WolvenKit project, ready to pack and deploy: its meshes with the game's map materials, its own copy of the game's map screen, its markers, districts and gangs.
- **A place V can stand.** A map has a place in the world; switched on, a fast travel marker takes V there.
- **The Hong Kong starter.** **Open the Hong Kong Starter** fetches a finished map's project to look round and change.
- **For AI assistants.** An MCP server, `@edgemodders/edgemap-mcp` on npm, lets an assistant read and change a map, draw its icons and run Add to Project.

What it needs:

- For Add to Project: REDbridge, which REDcode or EDGEdeck fetch by themselves, and the game installed.
- In the game, for a baked map: redscript, Codeware and TweakXL. For game 2.51 that is RED4ext 1.32.0, Codeware 1.22.0 and TweakXL 1.13.0, or later.

Good to know: a baked map replaces the game's menu list to add its screen, so one map mod at a time for now. Tested on game 2.51. Roads and buildings laid in the editor, and an in-game app for REDnode, come later.

Docs: https://edgemodders.github.io/EDGEmap/ · Source and issues: https://github.com/Edgemodders/EDGEmap

Part of the EDGE tools by [EDGEmodders](https://edgemodders.ai/). Not affiliated with CD Projekt RED. MIT licence.
