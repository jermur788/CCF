# IMPLEMENTATION HANDOFF — Inspect Stand HUD cleanup + close-up (LOD0-only) stand trees

```
IMPLEMENTATION HANDOFF
Task: multi-2d-inspect-cleanup-and-closeup-trees-only-v1 (2.5D Stand view: remove the blocking Stand Inspection HUD,
      Crop + competitor tags only with hover-only neighbour tags, no Whole trees / Close-up toggle, floor light in Overlays,
      LOD0-only stand trees)
Worker: Claude Code implementation sub-agent (sole primary builder)
Role: PRIMARY BUILDER (implementation)
Branch: feat/multi-2d-inspect-cleanup-and-closeup-trees-only-v1
Base: 0a051f7c912d2e6762fcdd7fa8848306eeb09b25 (origin/integration/2d-sim, verified equal before branching)
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d (ancestor of the base: verified)
HEAD: the commit that adds this file (see `git log -1` on the branch; reported in the final message)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261211/inspect-cleanup-closeup-trees/IMPLEMENTATION-HANDOFF.md
GITHUB HANDOFF COMMIT: same commit as HEAD
EXTERNAL EVIDENCE ARCHIVE: WSL scratch evidence directory outside the repository (gate logs: base-turntable.log,
      base-clarity.log, base-slice/, work/, work-slice/, module-graph.json). Not committed.
```

## WHAT CHANGED

1. **Blocking HUD removed.** `turntable.js createInspectStandOverlay` no longer injects the Floor light / Tags / Spread / Crop
   top button groups or the long key note into `#crop-inspect-bar`. It only draws the SVG overlay on the canvas.
   `multi.html` drops the Whole trees / Floor close-up group, the long key paragraph and the controls hint. What remains is
   one compact pill ("Inspecting Crop Tree X · species" + Close), plus the context caveat, which only shows when racks
   aren't loaded. The counts sentence is now screen-reader-only (`sr-only`). The stand view still frames the trees below
   the pill, using the measured bar inset as before.
2. **Tags.** `TAG_MODES` is now `['hover', 'ranked']`; there is no "all trees" mode. With T (Ranked), only the focal Crop
   Tree and its 1–5 ranked competitors are tagged (`RANKED_TAG_ROLES`, `tagShownFor`). Every other tree is tagged only while
   hovered, and preview-felled rivals keep their pill as before. See-through neighbours are now hovered **only on their
   floor disc / stump** (`floorDiscTargetOf`, `hoverDiscRadiusM`: bark disc = max(0.3 m, DBH) for ordinary trees, crown
   footprint for potential/large trees). Their crowns are no longer hover targets, so a tag shows on entering the disc and
   goes on leaving it. Solid trees (Crop Tree, rivals, other selected Crop Trees) keep their exact crown/stem ray targets,
   so the R2–R4 click-correctness guarantees still hold.
3. **View toggle removed; floor light moved to Overlays.** The adapter loses `setCropInspectionView` (the inspection always
   uses the whole-trees framing; wheel / + / − zoom) and gains `setCropInspectionLight(mode)`. `main.js` keeps the choice in
   a local `inspectFloorLight` (default `map`); there is no store.js change. It passes the choice to `openCropInspection`
   and forwards changes while an inspection is open. The Overlays card gets a "Stand inspection: floor light" radio group
   (Off / Light Map / Light + Sun Shafts). During an inspection the Overlays button and that section stay non-inert; the
   rest of the page stays inert as before. Tab can reach them, and Esc closes an open Overlays card before closing the
   inspection.
4. **Spread default** `PATCH_BLOW_UP.open` changed from 1.65 to **1.6**. There is no spread control any more, and the Crop
   Top Wire stays at its default (on).
5. **LOD0-only stand trees.**
   - `geometry.js`:
     - `ASSET_LOD_RULES` / `ASSET_LOD_SCREEN_PAD_M` are replaced by `ASSET_TREE_LOD = 0` and `assetTreeModelKey`.
       `createAssetPrimitives` never builds a living-tree model whose lod ≠ 0, from any block (TREES, V2 fallback, PINE).
       `modelFor(speciesId, variant)` takes no LOD argument.
     - `createAssetTreeLayer` is rewritten with one bucket per group: no `updateLod` / `setUniformLod` / `lodOf`, no
       off-screen box test, and no impostor trunk stub. `impostorStubTransform` and its build counters are removed.
     - `buildStandScene().updateLod` now re-buckets only the workshop snags. Their own deadwood LOD0/LOD1 is unchanged.
   - Hedgerow: hawthorn keeps its own HEDGEROW-block LOD1/LOD2 by distance. The shared oak / beech hedgerow trees draw the
     stand trees' single LOD0 model at every distance. The oak gets `crownEnvelopeRatio 6.87/20`, so `hedgerowCrownFitXZ`
     enforces the surround clearance on LOD0 too; measured, the LOD0 oak reaches 5.176 m ≤ 6.87 m at the 20 m reference, so
     it is not narrowed. Beech is narrowed as before, now measured on LOD0.
   - `adapter.js`: `forceAssetLod`, `assetLodOf` and the LOD override are removed. `updateAssetLod` is kept for workshop
     snags only. The diagnostics key `assets.lod` is renamed `assets.treeLayer`. The inspection diagnostics gain
     `tagged` + `hoverDiscs`.
   - `pack-trees.py`:
     - All pinned LOD0/1/2 inputs are still read and verified exactly as before: the full-tier Sitka/oak carry pin and the
       beech manifest triangle checks.
     - A new `lod0_only()` pass then drops the 24 LOD1/LOD2 models, the 5 Sitka-impostor / oak-crown-shell materials and
       their 5 textures, and re-encodes the blob canonically.
     - A new pin `SITKA_OAK_LOD0_CARRY_SHA256 = 4e00dd03…f458` lets the script carry Sitka/oak from the committed LOD0-only
       block, so `--check` stays reproducible without the Sitka/oak workshop.
   - `trees-provenance.json` is regenerated: `closeUpOnly` lists what was dropped, `files.notShipped` keeps the LOD1/LOD2
     pins, and `lodSlots` is `{0: lod0}`.
   - `assets/README.md` has a new "Stand trees: close-up LOD0 only" section and corrected TREES / V2 / PINE notes.

## FILES CHANGED

Paths are under `Tools/MultiRackSitkaP1Lab/`.

- `src/Ui/multi/map/view25d/turntable.js`
- `src/Ui/multi/map/view25d/adapter.js`
- `src/Ui/multi/map/view25d/geometry.js`: code changes + the regenerated TREES block (generated by `pack-trees.py`)
- `src/Ui/multi/map/view25d/assets/pack-trees.py`
- `src/Ui/multi/map/view25d/assets/trees-provenance.json`: generated
- `src/Ui/multi/map/view25d/assets/README.md`
- `src/Ui/multi/main.js`
- `src/Ui/multi/multi.html` and `src/Ui/multi/multi.css`. **Path note:** the packet allowlists `index.html` / `styles.css`,
  but those files do not exist. `multi.html` / `multi.css` are the page's real HTML/CSS, and the view toggle that had to
  be removed lives in `multi.html`. I treated them as the intended allowlist entries, the same way the packet's
  `build/2d-gate/pack-trees.py` meant the real `view25d/assets/pack-trees.py`. Edits are limited to HUD removal and the
  Overlays item. `multi.html` still has no trailing LF.
- `tests/crop-turntable/turntable.test.mjs`
- `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`
- `tests/view25d-slice/` suites:
  - `test-scots-pine-assets.mjs`, `test-scots-pine-picking.mjs`, `test-scots-pine-adapter-readiness.mjs`
  - `test-scots-pine-driver-guard.mjs` (U07: Node mock of the driver's pine gate, updated for the single tier)
  - `test-realistic-trees.mjs`, `test-instand-inspection.mjs`
  - `test-sitka-pass5.mjs`, `test-oak-pass2.mjs`, `test-beech-pass2.mjs`
  - `drive-view25d-slice.mjs` (browser driver, adapted, **not run**)
- `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs`
- `Docs/Handoffs/MultiRack-Simulation-20261211/inspect-cleanup-closeup-trees/IMPLEMENTATION-HANDOFF.md` (this file)

Not touched:
- Forbidden files: surround.js, dialogs/**, store.js, src/Core/**, wwwroot, Assets/**, Packages/**, ProjectSettings/**,
  Docs/Project/**, csproj, module-graph.mjs.
- `asset-manifest.json` was deliberately left alone: it is the verbatim V2-archive manifest that
  `pack-assets.py --check` byte-compares, so editing it would be untruthful. The README explains this.

## SERIALIZED UNITY FILES TOUCHED
- None.

## PLAYER-FACING RESULT
- Inspect in the stand: only a small pill with Close stays at the top. There are no floating control panels or notes over
  the Crop Tree or its rivals.
- T toggles tags between Hover and Ranked (Crop Tree + competitors). Other trees show their tag only while the pointer is
  on their floor disc / stump.
- No Whole trees / Floor close-up buttons; the wheel zooms.
- Floor light is chosen in Overlays → "Stand inspection: floor light". Spread opens at 1.6×.
- Every stand tree is drawn with the close-up model at every zoom. There is no LOD pop. Countryside hedgerow oaks /
  beeches also use the close-up model.

## SIMULATION / SAVE IMPACT
- None. Presentation only: no engine, store or save change. The floor-light choice is page-local and not persisted.

## ASSETS ADDED OR MODIFIED
- TREES generated block only, regenerated by `pack-trees.py`.

| Measure | Before | After | Delta |
|---|---|---|---|
| TREES block | 21,253,312 B (sha `9eafefa0…`) | 11,845,323 B (sha `29e819ed6be9521ac0ca2c93ca12b67dd7d376692db57c83d8ba6b80e71c199b`) | −9,407,989 B |
| Binary blob | 4,274,024 B | 3,147,092 B | |
| Embedded texture bytes | 11,568,153 B | 5,692,206 B | |
| TREES models | 36 | 12 (all LOD0) | |
| Embedded textures | 14 | 9 | |
| `geometry.js` | 49,211,801 B | 39,792,682 B | −9,419,119 B; includes code edits |
| `trees-provenance.json` | 66,778 B | 44,324 B | |

- The V2 ASSET, GROUND, PINE, HEDGEROW, HEDGEBANK, DEADWOOD and REGEN blocks are byte-identical to their provenance pins
  (`pack-trees.py --check`).

## MUST-NOT-CHANGE HASHES / ANCHORS
- All seven non-TREES generated blocks: PASS in `--check`.
- `SITKA_OAK_CARRY_SHA256 bf04f900…` is unchanged. The full-tier carry from the base block verified against it before
  the strip.

## INTENTIONALLY CHANGED HASHES / ANCHORS
- TREES block sha256 changed from `9eafefa0…` to `29e819ed…`.
- New pin `SITKA_OAK_LOD0_CARRY_SHA256 4e00dd03a8870dee15a23096b208b4560e54a2b09562eb7610de2e9f62a6f458`.

## VERIFICATION RUN

All commands ran in WSL with Linux node v22.22.1 and the pinned .NET 8.0.134. The `.p0ref` seed was copied read-only from
an evidence seed directory with sha256 `9a99f78131a3…` (matches the expected `9a99f781…`). The packet's named seed path did
not exist on this host; an identical-hash seed was used. `.p0ref` is not in the diff and was removed from the checkout
afterwards.

1. `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false`: run in a WSL-native snapshot of this
   working tree (`diff -rq` confirmed the src tree is identical), plus the referenced repo-root
   `Assets/ForestPrototype/*.cs`. Building directly on the Windows-mounted checkout failed only on a drvfs file-permission
   copy of the read-only seed DLL.
2. `node build/2d-gate/module-graph.mjs --out <external>/module-graph.json`
3. Packer: `python3 -I -B pack-trees.py --beech-workshop <WORKSHOP_ROOT>/European-Beech-Pass2-LOCKED`, then the same
   command with `--check`.
4. `node tests/crop-turntable/turntable.test.mjs`
5. `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`
6. `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external dir>`
7. `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs`. Not a required gate; updated because it pinned the
   hedgerow oak/beech LOD1/LOD2.
8. `git diff --check`, plus a CR scan of every changed file.
9. Baseline: steps 4–6 plus `test-asset-geometry.mjs`, `test-mg-units.mjs` and the hedgerow suite at base `0a051f7c`
   (`git archive` copy).

## VERIFICATION RESULTS

| Gate | Result |
|---|---|
| Build (Release) | PASS — 0 warnings, 0 errors |
| Module graph | PASS — 41 modules, acyclic, all reachable from main.js, 1 module script tag |
| `pack-trees.py --check` | PASS — TREES block reproducible, trees-provenance.json matches, 7 other blocks byte-identical, block order OK |
| `turntable.test.mjs` | PASS — 48 checks (base 48) |
| `inspect-stand-clarity.test.mjs` | PASS — 44 checks (base 42; +2 new) |
| Slice runner, SKIP_DRIVE=1 | OVERALL PASS — 29/29 U01–U29 (base 29/29) |
| Hedgerow hawthorn/oak/beech suite | PASS — 35 |
| `git diff --check` | clean; no CR; `.p0ref` absent from the diff; ports 33767 / 43649 / 46593 not touched (no server started) |

New and updated assertions cover:
- **HUD gone:** nothing added to the pill and no click listener; no key / hint note or view toggle in `multi.html`;
  `INSPECT_STAND_NOTE` removed.
- **Tags limited:** Ranked = Crop Tree + 1–5 competitors only (pure and mounted); no 'all' mode.
- **Hover-only neighbour tags:** disc-only targets; a real pointermove onto a disc shows the tag, moving off or leaving the
  canvas hides it.
- **No view toggle:** `setCropInspectionView` is undefined.
- **Floor light via Overlays:** `setCropInspectionLight` Off / Map / Shafts, invalid mode refused; the Overlays section
  exists in `multi.html`.
- **Spread:** default 1.6.
- **LOD0 only:**
  - Packed TREES meta holds only lod 0 and no impostor materials; `treeLods [0]`.
  - Runtime tables hold no `:1` / `:2` living-tree key, for V2 and PINE too.
  - The asset layer has no `updateLod` / `setUniformLod` / `lodOf`; `ASSET_LOD_RULES` and `impostorStubTransform` are not
    exported.
  - Panning or zooming never rewrites tree instances; every `tierOf` reports lod 0.
  - Hedgerow oak/beech use the single LOD0 slot.
  - The provenance `closeUpOnly` record and the LOD1/LOD2 pins are kept as verified-only inputs.

## SPEC CONFORMANCE
- NOT VERIFIED (no spec gate in the packet).

## REMAINING VERIFICATION GATES
- **Real-browser / visual verification: NOT TESTED.** No browser was run. Unverified:
  - the pill really leaves the trees uncovered at 1920×1080 and 1280×720;
  - the Overlays card and focus behaviour during an inspection;
  - disc hover feel;
  - frame time with every tree on LOD0.
- `drive-view25d-slice.mjs` was adapted (E12 per-zoom instead of forced per-LOD) but **NOT RUN**.
- Full 2d-gate.sh, selftest.sh, Core.Tests, Phase1Save.Tests and Unity were skipped as the packet instructed.

## KNOWN LIMITATIONS
- **Performance (owner trade-off, not re-measured).** All stand trees now draw LOD0. The old policy capped LOD0 at 48 trees
  because all-LOD0 frames measured 43–52 ms on an Intel UHD 630. Hedgerow oak/beech also draw LOD0: in the hedgerow test
  fixture the surround hedgerow goes from 221,310 to 1,812,102 triangles (272 trees, 150 oak/beech).
- **V2 ASSET and PINE bytes still contain LOD1/LOD2.** Their pinned sources (`CCF_Woodland_Asset_Pack_V2.zip` and the
  `Realistic-Tree-Pilot-20261202` workshop) are not on this host, so those blocks could not be repacked; they stay
  byte-identical to their pins. The runtime never builds those tiers. Stripping the bytes needs those sources.
- **No controls any more for spread (True 1.0×) or the Crop Top Wire.** The wire stays on by default and the spread at 1.6×.
- **Browser and perf drivers not updated** (they still call `forceAssetLod` / `assets.lod` and will need updating before
  their next run):
  - `tests/view25d-assets/drive-view25d-assets.mjs`
  - `tests/view25d-assets/perf-view25d-assets.mjs`
  - `tests/view25d-management-graphics/drive-mg.mjs`
  - `tests/view25d-management-graphics/perf-mg.mjs`
- **Pre-existing failures at base 0a051f7c,** shown by running them at base:
  - `tests/view25d-assets/test-asset-geometry.mjs` fails at base ("Sitka/oak/beech report the asset render path…"). It now
    fails earlier, at import, because `ASSET_LOD_RULES` was intentionally removed. Not repaired: it was already failing and
    its LOD-policy checks are obsolete.
  - `tests/view25d-management-graphics/test-mg-units.mjs` fails 4/119 at base and fails the same 4 now (GR-U01, asset
    crowns ≤ H, SP-U14, UC-U10).

## UNRELATED WORK PRESERVED
- The checkout showed 592 file-mode-only differences when read through Windows git (0 content changes). Commits were made
  with `core.filemode=false`; no mode changes were committed.

## DECISIONS NEEDED
- Owner: is the LOD0 cost acceptable for the countryside hedgerow oaks/beeches (≈8× hedgerow triangles), or should they get
  a cheaper presentation? That would be a surround/hedgerow-lane decision.
- Owner: stripping the V2 / PINE LOD1/LOD2 bytes requires the V2 archive and the Realistic-Tree-Pilot workshop.
- Should the Crop Top Wire / True 1.0× spread return as keyboard shortcuts?

## WORKER ASSESSMENT
- All four objectives are implemented with Node-level evidence, and no stop condition was hit:
  - `surround.js` only holds crown-envelope constants (derived from LOD1/LOD2 in comments). It loads no tree tier, and the
    hedgerow suite proves those constants still bound the LOD0 models.
  - No forbidden file, new module or store.js change was needed.
- Biggest residual risks are real-browser frame time with all-LOD0 trees and hedgerows, and the visual layout of the pill
  and Overlays during an inspection. Both are unverified.
