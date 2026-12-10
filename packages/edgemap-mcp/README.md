# EDGEmap MCP server

[EDGEmap](https://edgemodders.github.io/EDGEmap/), the map making tool for the video game Cyberpunk 2077, for AI assistants over MCP. An assistant can find and read EDGEmap's map files, make a new map, add and change its models, markers, districts and gangs, draw their icons, and bake the map into a mod project.

It runs without VS Code. A map open in EDGEmap's editor shows a change as soon as the assistant writes it.

> **Not on npm yet.** Until EDGEmap's first release, run it from a checkout of the repo: `npm install`, `npm run build`, then `node packages/edgemap-mcp/dist/server.cjs`.

## What it needs

| Part | Why |
|---|---|
| Node 20 or later | It runs the server |
| Cyberpunk 2077 | Only for `map_bake`: it reads the game's own map screen from your install |
| [REDbridge](https://github.com/Edgemodders/REDbridge) and .NET 10 | Only for `map_bake`. REDcode or EDGEdeck in VS Code, or REDnode's Mod Manager, fetch both |

Reading and changing map files, and icons, need neither the game nor REDbridge.

## Connect it

Claude Code, from the folder that holds your maps or your mod project (once the package is on npm):

```
claude mcp add --scope user edgemap -- npx -y @edgemodders/edgemap-mcp
```

Any other MCP client runs the server over stdio.

| Option | Variable | What it sets |
|---|---|---|
| `--folder <folder>` | `EDGEMAP_FOLDER` | Where relative paths start and where `map_find` looks. Default: the client's first root when it offers roots, else the folder the server runs in |
| `--game <folder>` | `EDGEMAP_GAME_PATH` | The game. Default: EDGEmap's, REDcode's or EDGEdeck's setting in VS Code, then the usual Steam, GOG and Epic places |
| `--bridge <REDbridge.exe>` | `REDBRIDGE_EXE` | REDbridge. Default: the newest copy REDcode, EDGEdeck or REDnode fetched |

## Tools

| Tool | What it does | Changes files |
|---|---|---|
| `map_find` | Lists the map files (`*.edgemap.json`) under a folder | No |
| `map_describe` | Everything a map holds, the project it lies in, and what a bake would warn about | No |
| `map_marker_kinds` | The kinds of marker, in the groups of the game's map filter | No |
| `map_new` | A new, empty map file; never over one that is there | The new file |
| `map_edit` | A list of changes, all or none: the map's settings, models, markers, districts, gangs | The map file |
| `map_icon` | A district's or gang's icon, from SVG the assistant writes or from a picture file; answers with the icon as a picture | The map file and its `icons/` folder |
| `map_icon_sheet` | Every icon of the map on one sheet, as a picture | No |
| `map_bake` | Add to Project: the map baked into its mod project, through REDbridge | The project's `source` folder |

Coordinates are the game's, in metres: x east, y north, z up, in the map's own space.

## Icons

An assistant can make icons with no image service: it writes each one as SVG and `map_icon` saves it beside the map and shows it back. The game draws an icon about 112 px wide on a dark map, so a bold badge with strong contrast and a few letters reads best. Text in an SVG is drawn in Arial or Segoe UI.

For painted art, use an image tool and give its file to `map_icon` as `from`. EDGEmat's `mat_generate` with `imageOnly` makes such a picture with your own AI image key.

## Every change is checked

A change goes through the same functions the editor uses, and the file is read back through the editor's own reader before it is written. A change the editor would refuse is refused, and a list of changes with one fault leaves the file as it was.

## License

MIT. Third-party software bundled into the server is listed in `THIRD-PARTY-NOTICES.txt`.
