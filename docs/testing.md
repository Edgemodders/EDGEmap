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
| `npm test` | Unit tests in `test/` (2 at M0: the docs link, and every pack's `pack.json`) |

## Hand tests

None yet. M0 has nothing to run by hand beyond the extension starting (F5, **Run EDGEmap**: the EDGEmap icon shows in the activity bar, and its Maps view links to the docs); not run.

The in-game tests of the map spikes are in REDnode's [docs/maps.md](https://github.com/Edgemodders/REDnode/blob/main/docs/maps.md) and [docs/testing.md](https://github.com/Edgemodders/REDnode/blob/main/docs/testing.md) until that work moves here.
