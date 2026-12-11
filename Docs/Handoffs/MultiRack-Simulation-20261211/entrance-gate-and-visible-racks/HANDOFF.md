# HANDOFF — MULTI-2D Entrance Gate, Rack-Aligned Track and Visible Extraction Racks V1

- Role: implementation builder (Claude Opus 5.5). Not self-reviewed and not merged. No review branch created.
- Branch: `feat/multi-2d-entrance-gate-and-visible-racks-v1`
- Base: `73bea94446678a0c93261b9927346e5c03e20d5f`. Confirmed: `origin/integration/2d-sim` = base at start. Protected `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` was not touched.
- **Code commit: `a5b15c349c54450d6de204ccecb53f9e8e87d171`**. This handoff commit sits on top of it and adds docs only.
- `.p0ref/SitkaLab.Core.dll` sha256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the work. It is gitignored, not modified and not committed.
- Unity: NOT RUN. Rendered visual check: **NOT DONE**. No browser or GPU render of the new meshes was captured. Everything visual below comes from geometry assertions only.

## Diff scope (`git diff --stat 73bea944..a5b15c34`)

```
 .../src/Ui/MultiApi.Demo1Builder.cs                |  38 ++-
 Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs  |   6 +-
 .../src/Ui/multi/dialogs/woodland.js               |  14 +-
 .../src/Ui/multi/map/view25d/surround.js           | 269 ++++++++++++++++++++-
 .../tests/demo1-builder/demo1-api-contract.mjs     |  49 ++--
 .../tests/demo1-builder/demo1-builder.test.mjs     | 186 +++++++++++++-
 .../tests/view25d-slice/test-surround-disposal.mjs |  39 +++
 7 files changed, 569 insertions(+), 32 deletions(-)
```

Every path is inside the write fence. These were not touched: `turntable.js`, `geometry.js`, `adapter.js`, `main.js`, `index.html`, `styles.css`, `store.js`, `contract.js`, `src/Core/**`, `tests/Core/Demo1Rectangular/**`, `wwwroot`, Unity folders, `Docs/Project/**` and `.p0ref`. `scene.js` does not exist at `src/Ui/multi/map/view25d/scene.js` on the base. The brief allowed `scene.js / surround.js` for the strips, so they live in `surround.js`. No new file was created.

## What changed

1. **API wiring (`MultiApi.Demo1Builder.cs`, `MultiApi.View.cs`)**
   - (a) `SurroundAnchorsFor` now calls `RectangularSurroundAnchors.CreateForRecipe(recipe, DefaultSetbackMetres, gatewayWidth)`. The gateway-width ladder `{4.0, 3.5, 3.0, 2.5, 2.0}` and its `RectangularSurroundGatewayWidthOutOfRange` catch are unchanged.
   - (b) The `overCap` preview fallback recipe now sets `ClearExtractionRackCorridors = true`, matching `Demo1RectangularWoodland.CreateRecipe`.
   - (c) `ProjectStage4ForBudget` now passes `stage4.ExtractionCorridors` into `MultiProjectedStage4Dto` (new trailing member, omitted when null). Large, compacted stands keep `stage4.extractionCorridors`.
   - Additive DTO fields:
     - `gateway.corridorIndex` is Core's `RectangularEntrance.CorridorIndex`. It is omitted when the gateway opens onto a rack.
     - `surroundAnchors.extractionCorridors` is Core's `ExtractionCorridorReadouts.For(recipe)`, passed through unchanged. It is omitted when the recipe has no corridors. A `ForestMakerRackCorridorsTooNarrow` from it is caught and becomes null.
2. **Refusal copy (`woodland.js`)**
   - New exported `demo1PlayerRefusalText(notice, options, request)`. For `ForestMakerRackCorridorsTooNarrow` it shows, for example: "5 racks across 30 m would be too narrow. Each planted rack must be at least 7 m wide so trees can grow beside the cleared extraction racks. Try a wider woodland or fewer racks."
   - It shows no code and no stack text. Every other refusal still goes through `store.js demo1RefusalText`.
   - `renderDemo1Preview` uses it, which covers both preview and Create refusals because both land in `demo1.track.refusal`.
3. **Entry gate and track (`surround.js`)**. These are drawn only for Demo 1 layouts that carry Core's anchors.
   - The entrance line now runs due north from Core's gateway centre. On a corridor woodland that is the corridor centre line, not the rack centre.
   - The gate stands at the hedge opening on the hedge line. It has two wooden hanging posts (0.2 m square, 1.5 m tall, set 0.3 m into the ground) placed 0.2 m outside each track edge. Two galvanised five-bar leaves (rails, stiles, diagonal brace) are swung open 100° outward, away from the track. No part of the gate lies over the track, and the leaves end before the farm-lane verge.
   - Two earth wheel ruts (±0.85 m, 0.36 m wide) run along the gravel track from the lane to the gateway. They end exactly where the gateway corridor's ruts begin.
4. **Visible cleared racks (`surround.js`)**
   - There is one continuous strip of compacted needles and earth per displayed Core corridor. West, east, south, north and centre all come straight from the read-out record; `rackStripOf` only copies values.
   - The strip sits 0.09 m above the stand-floor sampler, which clears the floor relief of about +8 cm. Two ruts dip 2 cm, and vertex colours are lightly mottled.
   - Over the last 1.2 m at each end the strip eases down to the field ground at the stand edge, so the track runs straight on.
   - A corridor is drawn only when both of its neighbouring racks are displayed.
   - The JavaScript does no rack-geometry maths. Rut offsets, lift and colours are presentation constants (`SURROUND_RACK_STRIP`).
   - Gate, ruts and strips use the **shared** `matte` / `lane` materials. Each adds one owned geometry, released by the layer's existing `dispose()`.
   - Layouts without anchors (Scenario 1 starter, MA-1, all other woodlands) are unchanged: open gap, `gate: false`, no strips and no ruts.

## Gate matrix (Linux native, .NET 8, Node v26.15.0, 180 s timeout each, run from `Tools/MultiRackSitkaP1Lab`)

| # | Gate | Command | Baseline 73bea944 | Candidate a5b15c34 |
|---|---|---|---|---|
| 1 | Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warn / 0 err | **PASS** 0 warn / 0 err |
| 2 | Module graph | `node build/2d-gate/module-graph.mjs` | PASS (41 modules, 1 tag) | **PASS** (41 modules, acyclic, 1 module script tag) |
| 3a | Hedgerow hawthorn/oak/beech | `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | PASS 35 | **PASS** 35 |
| 3b | Hedgerow deblob | `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | PASS 44 | **PASS** 44 |
| 3c | 2.5D slice runner (units) | `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <scratch>/slice` | PASS 29/0 | **PASS** 29/0 (U17 24 → 28 assertions) |
| 3d | Demo 1 builder unit | `node tests/demo1-builder/demo1-builder.test.mjs` | 38 passed / 0 failed | **PASS** 44 passed / 0 failed |
| 3e | Demo 1 live API contract (built Release API) | `DOTNET=/usr/bin/dotnet node tests/demo1-builder/demo1-api-contract.mjs` | 44 passed / **2 failed** (pre-existing) | **PASS** 52 passed / 0 failed |
| 4 | `git diff --check 73bea944..HEAD` and worktree | `git diff --check …` | n/a | **PASS** (clean) |
| 4 | `.p0ref` sha256 | `sha256sum .p0ref/SitkaLab.Core.dll` | 9a99f781…4b3 | **PASS** unchanged |
| 4 | Protected ports | `ss -ltn` for :33767 :43649 :46593 | n/a | **PASS**: no listener on any of them. Test servers used OS-assigned ports and were stopped. |
| 5 | `tests/Core/Demo1Rectangular` | — | — | **NOT RUN** (by packet) |
| 5 | `Core.Tests` | — | — | **NOT RUN** (by packet) |
| 5 | `Phase1Save.Tests` | — | — | **NOT RUN** (by packet) |
| 5 | full `2d-gate.sh` | — | — | **NOT RUN** (by packet) |
| 5 | `selftest.sh` | — | — | **NOT RUN** (by packet) |
| 5 | Unity | — | — | **NOT RUN** (by packet) |
| — | 2.5D slice **drive** (Chromium) | runner without `SKIP_DRIVE` | — | **NOT RUN**. The brief's form is `SKIP_DRIVE=1`, so no rendered check was done. |

- Gate 3c form: as the brief states, `SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings` (needed under `~` because of the stray `package.json` and U11).
- Candidate runs of 3a, 3b, 3d and 3e also set `NODE_OPTIONS=--no-warnings`. Their baseline runs did not, so the baseline logs contain the harmless `MODULE_TYPELESS` / `localStorage` warnings. Pass/fail is unaffected.
- `demo1-api-contract.mjs` is the brief's "may need the built API" harness. It spawns the Release DLL on an OS-assigned `127.0.0.1` port with a scratch fixture and XDG dir, then stops it.

**Baseline pre-existing failures (3e, base 73bea944).** Both come from the base engine change (cleared corridors and the 7 m minimum), not from this work:
- `120 x 100 m is near the cap (2052 trees)`: corridor stems are now removed, so this woodland falls below the 2,500 note.
- `30 m / 8 racks: Core accepts a … m gateway`: Core now refuses this with `ForestMakerRackCorridorsTooNarrow`. The owner kept that refusal.

Both assertions were updated to the accepted behaviour, inside `tests/demo1-builder/`:
- The near-cap example is now 120 × 115 m with 3 racks: 2,683 trees, near the cap but not over it.
- 30 m with 8 racks now expects the `ForestMakerRackCorridorsTooNarrow` refusal. A new boundary check refuses 34 m with 5 racks and accepts 35 m with 5 racks.

## Required new assertions (brief gate 3)

- **(i) Gate meshes at the gateway.** `demo1-builder` **G01**, for 40×40/2, 60×80/3, 80×80/5 and 100×120/8:
  - The gate is planned at the hedge opening on the hedge line, and `entrance.gate` / `perimeter.gate` are true.
  - The posts straddle the track inside the eased opening.
  - The built `surround-entry-gate` mesh uses the shared matte material. All its vertices lie near the gateway and none lies over the track. The posts are set below ground and stand about 1.5 m tall.
  - Live contract: `… gate and straight rutted track on x <gateway x>` for all four sizes with **real engine anchors**.
- **(ii) No hedgerow or edge tree in the entrance corridor.** **G02** checks the corridor from the farm lane to the gateway, |x − gateway x| < eased half-opening:
  - no hedge plant outline of any group;
  - no tree trunk of any kind (hedgerow standard, field, copse or willow);
  - no Hedgerow Foundation bank module (plan corners).
  - It also checks the gateway fits inside Core's cleared corridor. Live contract: `no tree in the gateway` for all sizes.
- **(iii) Entrance and track align with the engine-selected rack, not the rack centre.**
  - **G03**: the fixture asserts corridor centre ≠ rack centre. The opening centre, gate, every track point and the track end all equal Core's corridor centre and south end. The track runs straight along the corridor. The rut ribbons sit at the same offsets as the strip ruts and reach the corridor's south end.
  - Live contract: for every size, `gateway … at extraction corridor ER-00k x … (rack centre …)`. Examples: 80×80/5 has the gateway at x 32 while rack 2's centre is at 24; 100×120/8 has it at x 50 while the rack centre is 43.75. `api/multi/view` reports the gateway on corridor 1 of 2.
- **(iv) One cleared strip per `stage4.extractionCorridors` entry, at its coordinates.**
  - **G04**: strip records equal the read-out fields. The built mesh extent per corridor equals [westXM, eastXM] × [southZM, northZM]. Rows are continuous (≤ 0.5 m apart), the strip sits on the floor sampler between lift − rut depth and lift, and nothing is drawn outside the corridors. Under partial display, only corridors whose two racks are both shown are drawn. A source pin checks that `rackStripOf` copies values only and that the strip code never reads rack counts, rack ends or width ÷ n.
  - Live contract: `stage4.extractionCorridors === recipe.surroundAnchors.extractionCorridors` (byte-identical JSON on a created 3-rack woodland), plus `N cleared racks at Core's corridors` for all sizes.
- **(v) 7 m refusal text.**
  - **G05**: checks the exact sentence (with and without the chosen width and rack count), that no code or stack text appears, that other codes fall through to store copy, that the text is pinned to Core's `Demo1MinRackWidthMm = 7_000`, and that it passes the Demo 1 money-term sweep.
  - Live contract: 30 m / 8 racks is refused with `ForestMakerRackCorridorsTooNarrow`, whose message names 7.0 m. 34 m / 5 racks is refused and 35 m / 5 racks is accepted.
- **G06 (regression).** Without anchors there is no gate, strip or rut, and `gate` stays false. Anchors without a corridor read-out get the gate only, with no invented strips.
- **S04 and R6.** Source pins were updated to `CreateForRecipe` and `demo1PlayerRefusalText`. S04 also checks that the rack-centre `Create(` overload is no longer called.

## Disposal counts (honest changes)

The shared surround assets are unchanged: 10 geometries and 2 materials, so the deblob test's "12 shared" stays. Per-layer counts for layouts **without anchors** are unchanged. That covers U17 §1 (2 geometries, 1 material, 1 texture, 10 instanced meshes), U17 §2 (56 resources over 4 cycles) and the deblob test (120 over 8 rebuilds). No existing expected number was edited.

New U17 §1b covers a Demo 1 anchored layer with corridors (4 new assertions, 24 → 28). It owns **6 geometries, 2 materials, 1 texture and 10 instanced meshes = 19 resources**, each released exactly once:

| Resource | Status |
|---|---|
| `surround-ground` | as before |
| `surround-lane` | as before |
| `surround-access-road` | as before, for any entrance |
| `surround-entry-gate` | **new**: the two posts and two open leaves in one merged geometry |
| `surround-track-ruts` | **new**: the two wheel-rut ribbons on the gravel track |
| `surround-rack-strips` | **new**: one merged strip mesh for every cleared corridor |
| 2 materials | as before: ground, plus the access road's own gravel material. The new meshes reuse the shared `matte` / `lane` materials, so no new material is created. |

## Visible result (described, not rendered)

On a Demo 1 woodland in the 2.5D stand view:
- The grey gravel track leaves the farm lane, runs straight north with two darker earth wheel ruts, and passes between two dark wooden gate posts in the hedge opening.
- The two pale galvanised five-bar leaves stand swung open outward on either side, off the track.
- At the woodland edge the track continues, ruts aligned, onto a brown 4 m strip of compacted needles and earth. The strip runs the full length of the stand down Core's chosen extraction corridor, not a rack centre.
- Every other interior rack boundary shows the same cleared, rutted strip.
- The Demo 1 builder shows the 7 m sentence when a woodland is too narrow for its rack count.

## Residual risks and open issues

- **O-1 (deviation to review): where the corridor data comes from.** The 2.5D surround is wired by `adapter.js`, which is forbidden; it only receives `frame.surroundAnchors` (via `main.js`/`contract.js`, also forbidden), never `stage4`. So the renderer reads the corridors from `surroundAnchors.extractionCorridors`. That field is produced by the **same Core function** (`ExtractionCorridorReadouts.For`) on the same genesis recipe as `stage4.extractionCorridors`, and the live contract asserts the two are byte-identical. If the reviewer requires the renderer to read `stage4` itself, that needs `adapter.js` (and probably `main.js`) and is outside this fence.
- **O-2: 2D builder plan.** `store.js demo1PlanModel` is outside the fence. Its gateway gap and path now follow Core's corridor gateway x, but it still highlights the gateway **rack's** centre line as "entrance rack" (`racks[].entrance` / `centreLine`). On corridor woodlands the highlighted line no longer sits under the path. This needs a follow-up in `store.js` and `woodland.js` plan drawing.
- **O-3: interaction with `geometry.js` floors (not verified).** `geometry.js` may already draw its own earthy rack strip on the shared central edge, or relief skins across corridors. The new strip sits 9 cm above the floor sampler, with a polygon offset. Where both strips coincide, the surround strip should be the one seen. This has not been rendered: there could be z-fighting at the strip edges or a visible float of up to about 9 cm in floor dips.
- **O-4: gate leaves near hedge banks.** The leaves stay inside |across| ≤ 2.6 m from the track axis, and banks stop 2.8 m from it (`roadCutHalfM`). Shrub cards that overhang past a bank end could still touch a leaf visually. Not rendered.
- **O-5: the gate is only for anchored (Demo 1) entrances.** The Scenario 1 starter keeps its owner-approved open gap (`gate: false`; drive check E-series unchanged).
- **O-6: the narrow-gateway ladder.** With corridor anchors, Core's opening is always 4.0 m, so the ladder below 4 m is now effectively unused for accepted Demo 1 recipes. It is kept as the brief asked.
- Not verified: the rendered look (no Chromium drive, no screenshots), frame time, Unity, and the full gate and Core test suites listed as NOT RUN above.

## Evidence

All logs are in `evidence/`, with home paths redacted to `~` and the scratch dir shown as `<scratch>`:
- `evidence/baseline-73bea944/`: G1–G3e at base, before any change.
- `evidence/candidate/`: G1–G3e and G4 hygiene at candidate code `a5b15c34`.
