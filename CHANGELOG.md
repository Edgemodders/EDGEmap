# Changelog

What changed in each EDGEmap release, for players and modders. Each release takes its notes from its section here: the GitHub release, the Marketplace's changelog tab and the version's changelog on the Nexus Mods page. App packs keep their own changelogs (`packs/<id>/changelog.md`).

How to keep it (the Edgemodders convention):

- With each change a player would notice, add a line under **Unreleased**, in its group: **New**, **Changed**, **Fixed** or **Other**. One change per line. Leave out test-only changes.
- Before a release, rename **Unreleased** to `## <version> (<date>)` and start a new empty **Unreleased** above it.
- Links are full URLs, since the same text goes to GitHub and Nexus.

## Unreleased

### New

- The map editor: opening EDGEmap from its activity bar icon opens a map on an empty plane the size of the game's map. A map is one file, `<name>.edgemap.json`, with undo, redo and save as in any VS Code editor.
- Load GLB models as the map. They are drawn in the game map's look: pink buildings, teal roads, dark terrain and water. A model's kind is read from its name and can be set by hand.
- Markers: pick a kind (the game's own marker kinds, in its filter groups), click the map to place it, drag it to move it, and edit its name, kind, description and position in Properties.
- A filter for markers: a checkbox on each group in the Markers view, as in the game's map.
- Districts: draw an outline from above, then name it, colour it, give it an icon and reshape it by its corners.
- Gangs and factions: each with a name and an icon, listed in the districts they operate in.
