# The map framework

**Not built yet.** This folder is where the map framework goes: the layer under every map tool, for REDnode.

The idea (the owner's, 2026-12-02): modders build REDnode tools on top of one framework that knows maps, so each tool does not work the map system out again. EDGEmap's own in-game app is one such tool; others come as app packs (`../packs`).

What it is expected to cover, to be settled in [the design](../docs/design.md):

| Area | For example |
|---|---|
| Maps | Loading and showing a map: its model, its screen, its place in the world |
| Map markers | Reading and placing pins, their kinds, their tooltips |
| Districts | Their outlines, names and icons |
| The map package | Reading the data a map is made of, the same data the VS Code extension edits and bakes |

Where it runs is open: as part of REDnode (a `maps` API in the `rednode` package), as a REDnode package of its own with a service other packages call, or both. The split recorded so far: REDnode keeps what must be in its runtime; EDGEmap holds the rest.
