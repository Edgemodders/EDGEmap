# EDGEmap: notes for Claude sessions

EDGEmap is map making for Cyberpunk 2077 (PC): a new city on the game's map screen, and the same city as a place V can walk. The repo holds three things: a VS Code extension (`edgemodders.edgemap`, `src/`), a map framework for REDnode (`framework/`, not built), and app packs built on that framework (`packs/`, each released on its own). **Naming, the owner on 2026-12-02: EDGEmap is the name of both the extension and the in-game app, two halves of the same product.** The in-game half is the pack `packs/edgemap` ("EDGEmap for REDnode", planned); there is no "Map Maker" name any more. The owner's note on it (2026-12-02): it brings elements of the EDGEmap editor into the game for viewing and further editing, such as viewing the map and dropping various marker types on it; more details come once it is built, so do not design past that without asking. Read [docs/design.md](docs/design.md) before any feature work: it has the owner's direction and what the spikes found.

It is one of the Edgemodders repos, checked out side by side in `E:\Modding\Cyberpunk 2077\`. REDnode's `CLAUDE.md` and `docs/dev-setup.md` (`../REDnode`) set the shared conventions. The closest siblings: REDnode (`../REDnode`: the runtime the framework stands on, and the research log `docs/maps.md`, where every map spike is recorded), EDGEbuilder (`../EDGEbuilder`: scenes, the sector bake through REDbridge's `sector.build`), REDbridge (`../REDbridge`: reads and writes game files), REDsave (`../REDsave`, the scaffold this repo was copied from on 2026-12-02).

## Current status and next step

- **Asked for by the owner on 2026-12-02:** the repo set up with everything a new extension gets, and a `packs` directory for app packs built and published apart, on top of a map framework that modders build REDnode tools on, EDGEmap's own in-game app being one of them. The framework is not defined yet.
- **M0 done (2026-12-02), EDGEmap 0.0.1, not released:** the extension skeleton (the side bar's empty Maps view and **Open the Docs**), 2 unit tests, the Check, Release, Docs site and Verify publish tokens workflows, the brand (`tools/brand/`), the Nexus page source (`nexus/`, no page yet), `framework/` and `packs/` with their READMEs and `packs/edgemap/pack.json` (`"unreleased": true`, no app), the docs site and the design (draft 0, the direction).
- **The owner's direction (2026-12-02), in the design:** two layers (the map stays an untextured low-poly model for the map screen; the playable city starts as its copy and is replaced piece by piece, placeholders where nothing is built yet); roads first, as a palette from Night City's own roads; EDGEmap does most of the map editing for laying roads onto the full-scale map. **The first milestone:** paint the roads on a map, add buildings, bake it, deploy it, and it shows up like Hong Kong and is playable.
- **Where the work is now:** in REDnode's session and repo (`../REDnode/docs/maps.md`): the Hong Kong map (model, screen, districts, pins, a place 12 km west of Night City, a way in) in `E:\Modding\Cyberpunk 2077\Projects\HongKongMap`, and road spike R2 (one bended road in a Hong Kong sector, `Projects\HongKongRoads`), awaiting its in-game test. That work moves here once the map package's shape is settled.
- **Next:** after R2's test, the map package (what a map is made of on disk: layers, ids, roads, districts, pins), written into docs/design.md and agreed with the owner; then the phases to the first milestone. Agree the plan before building.
- **Open on GitHub, for the owner:** the repo's social preview (upload `docs/assets/brand/social.png` in Settings > General); whether the organisation secrets `VSCE_PAT`, `OVSX_PAT` and `NEXUS_KEY` reach this repo (a session cannot list them); the Nexus pages (the extension's, and one per pack) when a first release is near.

## Safety

- **Never commit game files** or data taken from them: archives, meshes, sectors, textures, entity files, JSON exported from the game, names read through REDbridge. `.gitignore` covers the common cases. A tool may read the game's files on the player's own PC; the repo holds only our own code and data.
- **The Hong Kong scene** is real map data (OpenStreetMap buildings under ODbL, SRTM terrain): not for release as it is. Before any map built from it ships, settle its licence terms with the owner.
- A deploy into the game folder needs the owner's OK; never copy over files EDGEdeck deployed (they are hardlinks into its library).

## Conventions

The same as REDnode's:

- **Writing files on this PC:** follow the section of that name in REDnode's `CLAUDE.md` (Windows, Git Bash, PowerShell 5.1): Write and Edit for file content, never a heredoc, `node -e`, `python -c` or `sed`; read the diff after a scripted change; files are LF (`.gitattributes`).
- **Commits:** commit straight to `main` and push, in small logical commits. Agree the plan in chat first. Use a PR only for large or risky changes, and ask before opening one. End commit messages with the attribution line the session's instructions give.
- **Git identity:** set per repo to `CyberbuildsAI` with the GitHub no-reply email (docs/dev-setup.md). The global identity on the dev PC is another one: never change it.
- **Versions:** the extension has one version, in `package.json`. Raise it with each hand test build, and refer to it as "EDGEmap <version>". Each app pack has its own version in its `pack.json`.
- **Release gate (the owner's rule):** no release (the Release workflow with Make a release, a Marketplace, Open VSX or Nexus upload) until every hand test of the changes since the last release has passed (docs/testing.md). Check this and say what is still open before a release run, even when asked to release.
- **Releases:** start a release run (`gh workflow run release.yml -f release=true`, with `-f nexus=true` for Nexus) only when the owner asks in chat. The workflow is described at the top of `.github/workflows/release.yml`; it stops before building on a missing CHANGELOG section, a README that does not name the version, or a Nexus page that is missing or was edited since the last pull. It releases the extension only: the packs' zip script and steps come with the first pack that has an app (from REDnode's `tools/release/pack-zip.mjs` and its workflow's pack steps).
- **README at each release (the owner's rule, the same in every Edgemodders repo):** before a release run, update README.md's status line (`**Status: <version> released on <date>** ...`) and draw the status badge again (the `status` entry in `tools/brand/badges.py`, then `python -I tools/brand/badges.py docs/assets/brand/badges`; the README's `<img alt>` too). `tools/release/readme-check.mjs` checks it. Between releases, keep the status line and the badge current with the phase.
- **Changelog (the owner's rule, the same in every Edgemodders repo):** `CHANGELOG.md` at the root, a section per release, newest first, with **Unreleased** on top. With each change a player would notice, add a line under **Unreleased** in the same commit, grouped **New**, **Changed**, **Fixed**, **Other**; leave out test-only changes. Before a release, rename **Unreleased** to `## <version> (<date>)`, with a short Nexus summary under the heading as REDnode's changelog has (EDGErepo's README, "Nexus changelogs"), and start a new empty one. A pack's changes go in its own `packs/<id>/changelog.md`.
- **The wiki at each release:** right after a release, bring the EDGEweb pages about EDGEmap up to that version (`../EDGEweb`, its `CLAUDE.md` under Wiki). The wiki describes what modders can install, so nothing goes there before a first release.
- **Shared files:** the Nexus tool is in EDGErepo (`../EDGErepo/tools/nexus/`; the release workflow clones it at the tag `v1`). Change it in EDGErepo. `tools/release/readme-check.mjs` is REDnode's, copied as it is: change it in REDnode, then copy it again.
- **Nexus:** the extension's page source is `nexus/` (`nexus/README.md`); a pack's is `packs/<id>/nexus/`. Packs are named "<Name> for REDnode" on Nexus. Tags cannot be set through Nexus's v3 API: the owner sets them by hand. Never list the owner's own account (Cyberbuilds) in Nexus credits.
- **Writing style:** plain, short sentences. Tables for comparisons and lists of facts. Mark anything unverified as unverified. Never "exposes" for a port or endpoint; always say how access is locked in the same place.
- **Requests to other repos** (REDnode for runtime calls, REDbridge for file reading and writing, EDGEbuilder for scenes) go to that repo as a `request` issue with the shape that would work. Requests from other repos come here the same way: read open `request` issues at the start of a session.

## Tests

- Automated: `npm run typecheck`, `npm run build`, `npm test` (also the Check workflow on every push).
- Hand tests: numbered steps the owner runs in VS Code (F5, **Run EDGEmap**) or in the game, written in docs/testing.md with what each step should show. Record every test's first run and later runs' results there, and keep the roadmap table in docs/index.md current.
- A test in the game: give the owner a fixed order of numbered steps, naming every permission switch an app needs. The game needs about 12 to 16 GB of RAM.

## Docs site

- `docs/` is published by GitHub Pages at https://edgemodders.github.io/EDGEmap/ through `.github/workflows/pages.yml` (Settings > Pages > Source: GitHub Actions). Jekyll renders it with the HUD layout (`docs/_layouts/default.html`, `docs/assets/css/hud.css`, copied from the other EDGE repos).
- Add every new page to `nav` in `docs/_config.yml`. `docs/changelog.md` is made from `CHANGELOG.md` by the workflow: never commit it.
- The banner, social image, Nexus picture, icon and badges come from `tools/brand/` (`render.ps1`). Update the status badge in `badges.py` when the phase changes, then render again.

## Dashboard (EDGEweb)

The platform dashboard at https://edgemodders.ai/dashboard.html draws one file in the EDGEweb repo, `docs/assets/dashboard/status.js` (plain JSON after the equals sign, one object per tool under `tools`). The owner and a managing session read it to see every tool's state, so EDGEmap's entry is kept current by the session that works on EDGEmap.

- **When:** in the same piece of work as any change to EDGEmap's status: a phase built or done, a hand test added, run, passed or failed, a release, something EDGEmap starts or stops waiting on, something only the owner can do.
- **How:** in the sibling checkout `../EDGEweb`, `git pull` straight before the edit, edit only EDGEmap's object, set its `checkedBy` to this session and the date, bump the `?v=` on the `status.js` script tag in `docs/dashboard.html`, check the diff, commit and push to `main` (as `CyberbuildsAI`). Leave `issues`, `lastTag`, `lastTagDate`, `lastCommit` and `commitsSinceTag` alone: EDGEweb's `tools/dashboard/refresh.py` writes those.
- **Words:** phases are `done`, `built, tests pending`, `in progress` or `planned`; tests are `passed`, `not run`, `partly run` or `failed`. The fields are described in EDGEweb's `CLAUDE.md`, under Dashboard.
- **Honest:** never mark a test passed or a phase done that this repo's own docs do not. A test with a step still to run is `partly run`.
