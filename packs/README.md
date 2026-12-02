# App packs

Each folder here is an **app pack**: one or more REDnode apps built on the map framework (`../framework`), released on their own, each with its own version, changelog, zip and Nexus Mods page. A pack is an add-on: it installs into an existing REDnode, and lists what it needs.

The layout follows REDnode's own packs (`REDnode/packs`, such as Sound Tools and Save Manager):

| Path | What |
|---|---|
| `packs/<id>/pack.json` | The pack: `id` (the folder's name), `name`, `version`, `rednode` (the REDnode it needs), `summary`, `guide`, `apps`. `"unreleased": true` keeps it out of release runs while it is being built |
| `packs/<id>/changelog.md` | A section per release, newest first, with **Unreleased** on top |
| `packs/<id>/apps/<app>/` | Each app: `rednode-app.json` and its files. Every app asks for the pack's REDnode in `requires` |
| `packs/<id>/nexus/` | The pack's Nexus page source: `nexus.json`, `description.bbcode`, brand images |

A pack's zip is laid out like the game folder: `red4ext/plugins/REDnode/apps/<app>/`.

On Nexus a pack is named "<Name> for REDnode" (the owner's rule).

## Packs

| Pack | State |
|---|---|
| [`edgemap`](edgemap) | **EDGEmap for REDnode**, the in-game half of EDGEmap itself (the VS Code extension is the other half; one product, one name). Planned. No app yet |

The pack zip script and the release workflow's pack steps are not here yet: they come with the first pack that has an app (copied from REDnode's `tools/release/pack-zip.mjs`).
