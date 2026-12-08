# 2.5D surround: remove hedgerow blobs — builder handoff

- Task: `multi-2d-hedgerow-deblob-v1`
- Feature branch: `feat/multi-2d-hedgerow-deblob-v1`
- Base: `origin/integration/2d-sim` @ `4ae2b942` (Combine Hawthorn, Oak & Beech Hedgerows)
- Protected `origin/main`: `bdeb6a32…` (untouched)
- Builder: Claude Opus 5.5 (high). Status: **built; Repair 1 resolved review findings HDB-01..05 (see the end of this file); awaiting a fresh independent review; NOT merged.**
- Unity: not applicable (web lab only). Browser screenshots: **not run** (skipped by dispatch).

## What changed (one file of source)

`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/surround.js`

1. **Hedge lump meshes deleted.** `buildSurroundLayer` no longer draws the `surround-hedge-<species>-near/far` instanced
   meshes. These were overlapping squashed spheres placed every 1.1 m along the woodland edge (and every 1.7 m along the lane
   and every 3.5 m along field boundaries); in a row they read as one smooth green tube or mound with the hedgerow trees
   standing inside it.
2. **Hedge lump shapes no longer built.** `createSurroundAssets` no longer creates the eight `hedge-*` geometries, so
   nothing is allocated that must be disposed.
3. **No hedge shadow ribbon.** The ground painter no longer paints a soft shadow under each planned hedge plant (in a row
   those painted a dark band on the grass that still outlined the old mound).
4. **Summary:** `perimeterHedge.drawnAs = 'individual trees and shrubs'` and `hedgeLumpsDrawn: 0` added for diagnostics.

What did **not** change: the layout (`deriveSurroundLayout`) still plans every hedge plant. That plan is what places the
woodland entrance opening where the access road meets the stand and keeps trees and lane/field hedge positions clear of
racks and the road, so the entrance, road, clearances and every tree position are byte-for-byte as before. Hedgerow trees
and shrubs (hawthorn, sessile oak, beech) are still drawn by `geometry.js` in the sibling `surround-hedgerow-trees` group
at exact ground contact; the stylised fallback crowns and stream willows are unchanged. No forestry, competition or money
logic is touched; nothing outside `surround.js` changed in `src/`.

## Visible result (expected; not screenshot-verified)

- Woodland edge: no green tube. North / east / west edges show the existing hedgerow trees (mostly hawthorn, with oak and
  beech) standing individually on the grass verge. The camera-facing **south edge is now open grass** — it never had
  hedgerow trees (kept low so the stand stays visible) and its only hedge was the lump line.
- Field boundaries and the farm lane: the green ribbons are gone; boundaries show as the change in field colour plus the
  scattered hedgerow trees that were already placed along them. They will look sparser than before.
- Entrance opening and gravel access road: unchanged.

If the owner wants a denser, still-individual hedge (e.g. small hawthorn shrubs every few metres, or a low line on the
south edge), that is a follow-up design choice, not part of this surgery.

## Gates (WSL/Linux native, .NET 8.0.133 via `global.json`, run in `Tools/MultiRackSitkaP1Lab`)

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS (40 modules, acyclic, 1 module script tag) |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` (new) | PASS, 44 assertions |
| `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS, 34 assertions |
| `node tests/view25d-slice/test-hedge-entrance.mjs` (read-only extra check) | PASS, 26 assertions |
| `git diff --check` | clean |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f781…34b3` unchanged (hash-verified copy, git-ignored) |
| Lab servers / ports | none started |
| Skipped by dispatch | full `2d-gate.sh`, browser screenshot matrices, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh`, Unity |

New test (`tests/view25d-hedgerows/test-hedgerow-deblob.mjs`) covers four stand shapes (two with entrance), flat and
sloped: no `surround-hedge*` mesh and no `hedge-*` shared geometry; perimeter plan still present; painted ground
identical with and without the planned plants; hawthorn/oak/beech trees at exact ground contact and ≥ 1 m clear of racks;
entrance clear width ≥ 4.5 m with 0 stems and no trunk within 1.5 m of the road; 8 rebuilds dispose all per-layer
resources exactly once without touching shared assets; unmount disposes every shared asset exactly once.
Mutation check: against the base `surround.js` the test fails (first on the source guard; with the guard disabled, on the
shared-assets check listing the eight `hedge-*` geometries).

## Obsolete slice-test assertions (original build; resolved in Repair 1)

Three existing tests in `tests/view25d-slice/` (not writable for this task) assert the old lump meshes and **now fail**
(all three PASS on the unchanged base):

| Test | Failing assertion(s) | Why | Suggested update |
|---|---|---|---|
| `test-surround-disposal.mjs` | "layer owns … 10 instanced meshes"; "4 build / double-dispose cycles: 56 per-layer resources" | fewer instanced meshes (hedge meshes gone) | lower the expected counts |
| `test-surround-isolation.mjs` | crashes (`TypeError … instanceMatrix`) at "hedge plants sit 0.3 m into the drawn ground" (slope + flat/sloped §4b) | no `surround-hedge-*` mesh to find | drop those three checks (ground contact of hedgerow trees is covered by the hedgerow tests) |
| `test-surround-layout.mjs` | "surround objects are never raycast targets (a ray through a hedge plant …)" | no geometry under a hedge plant | aim the ray through a drawn tree (e.g. a `surround-tree-near-*` instance) |

With those soft-skipped, every other assertion in the three files still passes (disposal 22, isolation 40, layout 149).
`drive-view25d-slice.mjs` and `capture-hedgerows.mjs` only read `perimeterHedge.entrance/continuous`, which are unchanged.
Correction (HDB-04): these tests run in the 2.5D slice suite (`tests/view25d-slice/run-view25d-slice-linux.sh`, units U15–U17;
also `run-view25d-slice-edge.sh`), not in the top-level `build/2d-gate.sh`.

## Repair 1: review findings HDB-01..HDB-05

The independent review (`review/multi-2d-hedgerow-deblob-v1` @ `8f886d76`, GPT-6.2 Sol) returned NEEDS CHANGES because
three slice tests still expected the removed hedge lumps. The repair dispatch widened the write fence to `tests/view25d-slice/`.
`surround.js` and all of `src/` are unchanged from `92c8c524`.

| ID | Fix |
|---|---|
| HDB-01 | `test-surround-disposal.mjs`: expects exactly 10 instanced meshes (none named `surround-hedge*`) and exactly 56 per-layer resources over 4 rebuilds; was ≥ 15 / > 60. Ownership, exactly-once and stand-switch checks unchanged. |
| HDB-02 | `test-surround-isolation.mjs`: the three "hedge plants sit 0.3 m into the ground" checks now assert no hedge lump mesh is drawn and that the stylised trees sit 0.1 m into the drawn ground (slope; flat and sloped drawn-triangle checks, 278 trees). The script no longer aborts, so the later path and road isolation checks run again. 40 → 41 assertions (one check split in two). |
| HDB-03 | `test-surround-layout.mjs`: the not-clickable ray now goes through a woodland-edge hedgerow tree (3 geometric hits, 0 reported). |
| HDB-04 | Runner note corrected above. |
| HDB-05 | `test-hedgerow-deblob.mjs` message now reads "834 tree-part placements across 278 hedgerow trees and shrubs" (each tree is drawn as several parts). |

### Repair 1 checks (run in `Tools/MultiRackSitkaP1Lab`)

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS (40 modules, acyclic, 1 module script tag) |
| `NODE_OPTIONS=--no-warnings SKIP_DRIVE=1 tests/view25d-slice/run-view25d-slice-linux.sh <external dir>` | OVERALL PASS, 24/24 units (U15 layout 150, U16 isolation 41, U17 disposal 24, U20 entrance 26) |
| `tests/view25d-hedgerows/test-hedgerow-deblob.mjs` / `test-hedgerow-hawthorn-oak-beech.mjs` | 44 / 34 PASS |
| `git diff --check`; `.p0ref` SHA-256 | clean; `9a99f781…34b3` unchanged |
| Skipped by dispatch | browser drive stage of the slice runner (`SKIP_DRIVE=1`), full `2d-gate.sh`, screenshot matrices, Core.Tests, Phase1.Save.Tests, selftest.sh, Unity |

**Environment note (not caused by this change):** without `NODE_OPTIONS=--no-warnings`, unit U11
`test-workshop-readiness.mjs` fails ("no console errors in any case (1)") when the checkout lives under `/home/jer`.
That folder holds a `package.json` with no `"type"` field, so Node prints a module-type warning, and this test treats any
console output as an error. The unchanged base `4ae2b942` fails the same way when copied under `/home/jer` and passes from
`/tmp`; so does `92c8c524`. Evidence logs: `/media/jer/Files/CCF/hedgerow-deblob-r1-20261208/` (with warnings, 23/24)
and `…/nowarn/` (24/24).
