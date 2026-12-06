# Builder result: 2.5D playtest fixes v1 (`view25d-playtest-fixes-20261205`)

- Branch: `feat/multi-2d-view25d-playtest-fixes-v1`, base `2b2dc8413424ae4c00869b77bc8fb07d2bfa9aea` (`origin/integration/2d-sim`)
- Builder: Claude Opus 5.5 (implementation sub-agent). Not reviewed, not merged, no PR. A separate cross-family reviewer is planned.
- Packet: `/media/jer/Files/CCF/Verification/view25d-playtest-fixes-20261205/IMPLEMENTATION-PACKET.md`
- Evidence: `/media/jer/Files/CCF/Verification/view25d-playtest-fixes-20261205/` (`SUMMARY.md`, logs, `screenshots/`)
- Presentation only: no forestry, spacing, competition or financial logic was added to JavaScript; Core is untouched.

## What changed

### 1. Realistic Sitka spruce, sessile oak and European beech
- New offline converter `view25d/assets/pack-trees.py` (stdlib; reuses the `pack-assets.py` helpers like `pack-pine.py`) pins 14
  workshop GLBs and the 1k textures by SHA-256, cross-checks the manifest reference dimensions and triangle counts, and writes
  the generated `TREES PAYLOAD` block into `geometry.js` (right after the PINE block) plus `trees-provenance.json`. `--check`
  proves both are reproducible.
- The TREES models replace the V2 living-tree models **in place** (same model keys and texture key names). Engine-driven
  scaling is unchanged (`assetTreeTransforms` with the same reference dims as V2); trunk feet sit on the drawn ground and every
  GLB stem continues below ground.
- Readiness: the TREES textures join the CORE group, so `speciesReady` for these species behaves exactly as before. The Sitka bark
  normal map is byte-identical to the pine lower-bark normal map and is shared (attached when the pine group is ready), not
  embedded twice. `dispose()` releases every realistic geometry / material / texture exactly once.
- Draw calls: GLB `baseColorFactor` folded into `COLOR_0` offline and same-texture primitives merged (<= 3 batches per species
  and LOD); art variants that alias one model (Sitka, oak) share one bucket group.

### 2. Central extraction rack: earth, not gravel
- The corridor the path / road layer lays on the shared edge between the two plots keeps its geometry, seams and ground contact
  (all U14 assertions unchanged), but is drawn with the new `paths-rack-earth` material: the approved ground pack rack overlay
  (damp humus / compressed needle litter, two wheel ruts at the 2 m gauge), UVs locked to the rack strip frame so ruts line up
  with retained strip pieces. Plain earthy fallback `paths-rack-earth-plain` while the ground pack is unavailable (never grey).
- Brash feathering: ground pack dead-branch pieces in a 2.9-4.6 m band on both rack edges, thinning outwards, clear of stems and
  the walking path, own non-pickable `rack-brash` batch.
- No woodland mesh uses the gravel material any more (the walking path's end patches are re-textured too).

### 3. Hedge entrance and outside gravel access road
- `surround.js` `deriveSurroundLayout(areas, dims, { entrance })`: the adapter passes the central rack line from the stand build.
  At the rack end nearer the farm lane the perimeter hedge gets one opening (nominal 5.0 m; 4.632 m at the largest lump bulges,
  5.368 m at the smallest), one round slightly lower plant closing each side, zero stems inside, no gate / pegs / survey line.
- A grey crushed-stone access road (`paths-road-gravel`, the approved gravel maps shared from the path / road assets; plain stone
  grey until they are ready) runs from the farm lane through the opening to the rack end; straight when the rack meets the lane
  side, an L via the outside otherwise. Lane / field hedges and trees on the road are cleared. Without `options.entrance` the
  surround is exactly the unchanged Option 3 layout.

### 4. Ranked competitor badges 1-5
- New module `view25d/competitor-badges.js` (registered in `MultiRoutes.cs` and embedded in `SitkaP1.Ui.csproj`): when a tree is
  selected and the engine report targets it, crisp numbered badges float 1.6 m above each competitor's drawn top, drawn on top of
  the canopy at a constant 28 CSS px (96 px atlas tiles). Badge number = `frame.competition.topFive` index + 1, never re-sorted.
- State follows the panel tick (`draftIds` -> checked / orange) and the Work Plan statuses (pending / approved).
- Non-pickable (raycast no-op, in no pick list); the atlas texture, geometry and material are disposed with the build
  (selection change, deselect, view switch).

### 5. Tests
- U18 `test-realistic-trees.mjs`, U19 `test-rack-earth.mjs`, U20 `test-hedge-entrance.mjs`, U21 `test-competitor-badges.mjs`,
  wired into both `run-view25d-slice-linux.sh` and `run-view25d-slice-edge.sh`.
- Driver Phase P (`drive-view25d-slice.mjs`, P01-P07, `--only-playtest 1` for development) checks the four fixes in real Chromium and
  saves `screenshots/{a,b,c,d}-*.png`. On the Scots pine + Sitka preset it first cuts the southern 32 m of the central rack through
  the real Work Plan (the corridor is only drawn where no standing trunk blocks it, as before).

## Deliberate choices and deviations (for the reviewer)
- D-1 V2 ASSET block kept byte-identical: it still supplies the V2 deadwood fallbacks, cut-end and forest-floor, its bytes are pinned
  by `provenance.json` (U08) and regenerating it needs the V2 archive (not in this lane). About 2.7 MB of its base64 (V2 living
  geometry + species textures) is now unused while TREES decodes; it remains the fallback if TREES fails to decode.
- D-2 Sitka LOD slot 2 is a far LOD derived offline from the approved LOD1 (trunk kept, crown branch tubes dropped, every 4th foliage
  card kept and enlarged x1.8 about its centre: 718 triangles vs 2,786). The workshop LOD2 crossed-plane impostor is reported poor at
  the 48-degree view; the first full gate run with the full LOD1 in that slot was ~4x slower per frame on the 1,344-tree stand
  (SwiftShader) and timed out a later driver step. This derived LOD is new art from approved geometry and needs owner sign-off.
- D-3 Foliage normal maps not embedded (lean bundle); Sitka bark normal shared with pine.
- D-4 The rack corridor only exists where trunks do not block its 4 m modules (existing gating). On the default MA-1 woodland and the
  uncut presets every module is blocked, so the change is visible once a rack is cut (as in Scenario 1 rack work).
- D-5 Badges are shown for any selected tree that the engine report targets (the Competitors panel lists them for every selected
  living tree), not only Crop Trees.
- D-6 Existing-test oracle updates (only where they pinned the replaced behaviour; each replacement is at least as strict):
  - U03 `test-scots-pine-assets.mjs`: the "V2 species materials unchanged" assertion now checks the V2 per-species bark material
    on the V2 deadwood that still uses it, plus an exact assertion on the realistic Sitka living tree.
  - U05 `test-scots-pine-readiness.mjs`: case B fails only the pine JPEGs (by pinned data-URI length) instead of every JPEG, because
    the realistic bark in CORE is JPEG too; a guard asserts no realistic texture shares a pine JPEG length.
  - U06 `test-scots-pine-adapter-readiness.mjs`: 16 CORE images instead of 17 (the shared Sitka normal is no longer decoded twice).
  - U17 `test-surround-disposal.mjs`: the per-layer name list includes the new access road geometry / material.
- D-7 The workshop manifest still labels Sitka / oak as pilot / awaiting sign-off; the Manager packet states owner-approved.
  Disclosed, not resolved (also recorded in `trees-provenance.json`).

## Gates (evidence folder; HEAD SHA recorded in `SUMMARY.md`)

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (SDK 8.0.133) | PASS, 0 warnings, 0 errors (`build-release.log`) |
| `node build/2d-gate/module-graph.mjs` | PASS, 35 modules, acyclic, 1 module script tag (`module-graph.log`) |
| `dotnet build ... -c Debug` | PASS, 0 warnings, 0 errors (`build-debug.log`) |
| `SKIP_DRIVE=1 run-view25d-slice-linux.sh` | PASS, U01-U21 21/21 (`unit-linux.log`) |
| `VIEWPORTS=1920x1080 SAVE_SCREENSHOTS=1 run-view25d-slice-linux.sh` | 76 passed / 4 failed (`drive-linux.log`). The 4 failures (A03b, A10, A12, E13) are the identical 4 that fail on the untouched base (`baseline-2b2dc841/view25d-slice-linux.log`, 65/4). Every new check P01-P07 passes; Z01 zero console / CSP / 404 / 5xx / external errors; both servers stop on SIGINT with empty stderr. |
| Screenshots (real Chromium) | `screenshots/{a,b,c,d}-*-1920x1080.png` |
| `git diff --check`, fence, workshop fingerprint, stray servers / browsers | clean; within the fence; `5d4b9ee3...296f2a` unchanged; none left |

Frame time (SwiftShader software WebGL, not a GPU profile; synced medians): 1,344-tree D01 stand 2.44 s (base 1.11 s), mixed stand
1.70 s (base 0.90 s), pine + Sitka preset 1.68 s. Draw calls stay within budget (D01 32 vs base 35; mixed 40 vs base 43). A first
full run with the full Sitka LOD1 in the far slot was ~4x slower on D01 (4.65 s) and timed out a later step; see D-2.

## Not observed locally
- Native Windows Edge (`run-view25d-slice-edge.sh`) was not run here; it stays with the desktop combine pass.
- Frame time was measured only on SwiftShader software WebGL (seconds per frame, noise-dominated); no hardware-GPU profile.
- Owner visual approval of the four screenshots.
- `tests/view25d-management-graphics/test-mg-units.mjs` is not a gate here; it fails the same 2/119 (GR-U01, crown overshoot from
  the pine tips) on the untouched base as on this branch.
