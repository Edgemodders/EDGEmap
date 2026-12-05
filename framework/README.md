# The map framework

The layer under every map tool. **Its first piece is built (EDGEmap 0.2.0), not yet tried in the game:** the script every map made with EDGEmap shares.

| Piece | Where | State |
|---|---|---|
| The game script | `scripts/EDGEmap.reds` | Built, hand test waiting. The hub's Maps list (MAP becomes MAPS, with NIGHT CITY and a button per installed map), and what a map needs on the game's map screen: its districts with their names, icons and gangs, its markers with their tooltips, where it opens, and travel for a map of a place V can stand in. Needs Codeware and TweakXL |
| The REDnode side | Not built | For tools in the game: reading maps, markers and districts from a REDnode app |

The script is the same for every map. **Add to Project** writes it into each project beside the map's own small script, which hands the framework one `EDGEmapDef` (the map's name, place, markers, districts and gangs) as the player enters the game. Two map mods installed together both carry it, and both replace the game's menu list: that is the open piece, a framework mod of its own (the design, "Add to Project (E3)", "Not yet").

After any change to the script, compile it against the game: `tools\check-scripts.ps1` (the repo's docs/testing.md). One compile error stops every script in the game.

## The idea

The owner's, 2026-12-02: modders build REDnode tools on top of one framework that knows maps, so each tool does not work the map system out again. EDGEmap's own in-game app is one such tool; others come as app packs (`../packs`).

What it is expected to cover, to be settled in [the design](../docs/design.md):

| Area | For example |
|---|---|
| Maps | Loading and showing a map: its model, its screen, its place in the world |
| Map markers | Reading and placing pins, their kinds, their tooltips |
| Districts | Their outlines, names and icons |
| The map package | Reading the data a map is made of, the same data the VS Code extension edits and bakes |

Where the REDnode side runs is open: as part of REDnode (a `maps` API in the `rednode` package), as a REDnode package of its own with a service other packages call, or both. The split recorded so far: REDnode keeps what must be in its runtime; EDGEmap holds the rest.
