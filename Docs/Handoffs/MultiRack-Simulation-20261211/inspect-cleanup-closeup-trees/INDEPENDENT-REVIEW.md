# INDEPENDENT REVIEW — Inspect Stand HUD Cleanup & Close-Up (LOD0-Only) Stand Trees

## Reviewer Identity & Independence

- **Reviewer:** Gemini 4 Neon (via Antigravity harness in T3 Code; independent review sub-agent)
- **Role:** Independent Reviewer (Gate G2 acceptance review; read-only on production/test/asset code)
- **Freshness / Independence:** Started as a separate review sub-agent thread with fresh context, inspecting the candidate commit in a separate throwaway clone outside the main checkout. Freshness and independence are **asserted, not cryptographically proven**; read-only instructions are not filesystem isolation. No nested reviewers were spawned. The candidate commit was authored by a different agent/provider (Claude Code).
- **Inputs inspected:** repo-root `AGENTS.md`, `Docs/Project/AgentWorkflow.md`, `Docs/Project/current-milestone.md`, `Docs/Handoffs/MultiRack-Simulation-20261211/inspect-cleanup-closeup-trees/IMPLEMENTATION-HANDOFF.md`, full non-generated diff `0a051f7c..04c04d07`, code portions of `geometry.js`, all 13 modified test files, codebase symbol searches, and fresh local verification runs.

## Reviewed Target & Git State

| Item | Verified Value |
|---|---|
| Feature branch | `origin/feat/multi-2d-inspect-cleanup-and-closeup-trees-only-v1` |
| Reviewed HEAD | `04c04d076f1c94f8c7470f85a5950ec9c956a3b0` (1 commit over base) |
| Base commit | `0a051f7c912d2e6762fcdd7fa8848306eeb09b25` |
| Context commit | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` (verified ancestor of base) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| Current `origin/integration/2d-sim` | `086148f06d5e971f077a55196a6f51046982b8da` (+3 commits since base) |
| Read-only merge check (`git merge-tree --write-tree --name-only origin/integration/2d-sim 04c04d07`) | **PASS (exit 0)** — tree `5bcb2d8ae0af496106f40dcf2da3cbdd4df0f0b2`, 0 conflicts, 0 overlapping files |
| `git diff --check 0a051f7c 04c04d07` | **PASS (clean)** |
| Forbidden paths touched / `.p0ref` in diff | **None** (0 forbidden paths; `.p0ref` absent) |

**Integration-base drift note:** `origin/integration/2d-sim` advanced by 3 commits (`e35922fe`, `53fb2e61`, `086148f0`) touching only `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js`, `Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs`, and `Docs/Handoffs/MultiRack-Simulation-20261211/builder-svg-preview-and-settings/**`. There is no file or semantic overlap with `04c04d07`, and `git merge-tree` merges cleanly. Not rebasing does not block mergeability, though G4 post-integration checks must still run on the merged head.

## Scope & Path-Allowlist Audit

All 23 changed files in `0a051f7c..04c04d07` were inspected:
- **Production code & assets (9 files):** `main.js`, `multi.html`, `multi.css`, `map/view25d/adapter.js`, `map/view25d/turntable.js`, `map/view25d/geometry.js`, `map/view25d/assets/pack-trees.py`, `map/view25d/assets/trees-provenance.json`, `map/view25d/assets/README.md`.
- **Tests (13 files):** `tests/crop-turntable/turntable.test.mjs`, `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`, `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs`, `tests/view25d-slice/drive-view25d-slice.mjs`, and 9 `test-*.mjs` files under `tests/view25d-slice/`.
- **Handoff doc (1 file):** `Docs/Handoffs/MultiRack-Simulation-20261211/inspect-cleanup-closeup-trees/IMPLEMENTATION-HANDOFF.md`.
- **Deviation (a) — `multi.html` / `multi.css` vs packet's `index.html` / `styles.css`:** Verified that `index.html` and `styles.css` do not exist under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`; `multi.html` and `multi.css` are the page's actual HTML and stylesheet. Full diff inspection confirms edits in both files are strictly limited to `#crop-inspect-bar` HUD/view-toggle removal and adding `#overlay-inspect-section` inside `#overlays-panel`. **Acceptable path equivalence.**
- **Deviation (b) — `asset-manifest.json` unchanged:** Verified that `asset-manifest.json` is the verbatim V2 archive manifest byte-compared by `pack-assets.py --check`; leaving it unmodified and documenting its scope in `assets/README.md` is truthful.
- **Forbidden paths:** Verified untouched (`surround.js`, `dialogs/**`, `store.js`, `src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`).

## Per-Requirement Verdict

| Req | Owner Requirement | Verdict | Coverage & Evidence |
|---|---|---|---|
| 1 | Remove oversized Stand Inspection HUD (`turntable.js`); keep only minimal exit/status affordances that never cover focal Crop Tree or competitors. | **PASS** (static + Node runtime; real-browser framing **NOT TESTED**) | `turntable.js` no longer injects `hudControlsMarkup()`, `INSPECT_STAND_NOTE`, or bar click listeners. `multi.html`/`multi.css` reduce `#crop-inspect-bar` to one compact single-line pill (`Inspecting <subject>` + `Close`, `max-width: 30rem`, `sr-only` counts, optional caveat only when racks unloaded). `adapter.js` frames trees below measured bar inset. Real-browser visual overlap at 1920×1080 / 1280×720 is `NOT TESTED`. |
| 2 | With tags on in Stand Inspection, tag ONLY focal Crop Tree + 1–5 ranked competitors; ordinary neighbours show a tag ONLY while pointer hovers their stump/disc, hiding immediately on leave. | **PASS** (static + Node runtime + mutations; real-browser feel **NOT TESTED**) | `turntable.js`: `TAG_MODES = ['hover', 'ranked']`, `RANKED_TAG_ROLES = ['focal', 'rival']`, `tagShownFor()` excludes all non-focal/non-rival trees unless hovered (preview-felled rivals keep their pill). `floorDiscTargetOf()` + `hoverDiscRadiusM()` restrict non-solid neighbours to floor-disc targets (`max(0.3, dbhCm/100)` for `ordinary`; `crownShape: null, stem: null`). `adapter.js` clears `hoverId` and redraws SVG immediately on pointer move off disc or `pointerleave`. Verified by `inspect-stand-clarity.test.mjs` (44 PASS) and negative mutations M2/M3. |
| 3 | Remove Whole Tree vs Close-Up toggle (wheel zoom frames). Move inspection floor-light / sun-shafts toggle into existing Overlays menu. Default inspection spread 1.6x. | **FAIL / NEEDS CHANGES** (mouse path + adapter PASS; keyboard Tab focus loop broken in `main.js`; browser **NOT TESTED**) | View toggle (`crop-inspect-view-whole`/`floor`, `setCropInspectionView`) removed; `DEFAULT_BLOW_UP = 1.6`; `#overlay-inspect-section` added to `#overlays-panel` and wired via `setCropInspectionLight` (no `store.js` change). **Defect `F-01` (SHOULD):** keyboard `Tab` navigation into/out of the moved Overlays floor-light controls during Stand Inspection is broken in three ways in `main.js` (`tabbableIn` ignores `[inert]`, `onCropInspectionKey` rejects `#overlays-panel` focus, and `focusable` reverses DOM order). No test exercises `main.js` inspection/Overlays wiring. |
| 4 | Remove all LOD1/LOD2 tree models and LOD-switching branches so they can never be loaded or swapped in; LOD0 is sole model for every stand tree at every zoom (Sitka, Oak, Beech LOD0 preserved; all non-tree asset blocks intact). | **PASS on runtime & TREES block; SHOULD (`F-02`) on broken sibling tests/drivers; OWNER DECISIONS on V2/PINE bytes & hedgerow perf** | `TREES` block stripped to 12 LOD0 models and 9 textures (−9.41 MB), verified reproducible via `pack-trees.py --check` (PASS; all 7 non-TREES blocks byte-identical). All living-tree LOD switching removed (`ASSET_LOD_RULES`, `updateLod`, `setUniformLod`, `lodOf`, `impostorStubTransform`, `forceAssetLod`, `assetLodOf`). `createAssetPrimitives()` drops every `living-tree` model with `lod !== 0` (`isDroppedTreeTier`, verified against all 18 V2 and 6 PINE LOD1/LOD2 entries, and confirmed by mutation M1). No runtime code path can build, render, or swap in a LOD1/LOD2 living stand tree; however `decodeAssetPayload()`/`decodePinePayload()` still unpack raw typed arrays from the retained V2/PINE bytes before `createAssetPrimitives()` discards them (see Owner Decision OD-2). Deadwood snags (LOD0/1) and hawthorn hedgerows (LOD1/2) remain intact. |

## Verification Gate Matrix

All checks were executed fresh by the reviewer in an isolated WSL clone at `04c04d076f1c94f8c7470f85a5950ec9c956a3b0` (Node `v22.22.1`, .NET SDK `8.0.134`, read-only `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a3...`, removed immediately after build). Ports `33767`, `43649`, `46593` were not touched.

| Gate / Check | Command (from `Tools/MultiRackSitkaP1Lab` unless noted) | Exit | Result | Coverage & Notes |
|---|---|---|---|---|
| Release UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` | 0 | **PASS** | Static/build: 0 warnings, 0 errors (13.68 s). |
| Module graph | `node build/2d-gate/module-graph.mjs --out <external>/module-graph.json` | 0 | **PASS** | Static: 41 modules, acyclic, all reachable from `main.js`, 1 module script tag. |
| Crop turntable unit tests | `node tests/crop-turntable/turntable.test.mjs` | 0 | **PASS** | Runtime (Node): 48/48 checks PASS. |
| Inspect stand clarity tests | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 0 | **PASS** | Runtime (Node, mock WebGL): 44/44 checks PASS. |
| View25D slice runner (`SKIP_DRIVE=1`) | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external-dir>` | 0 | **PASS** | Runtime (Node): 29/29 suites PASS (`U01`–`U29`). |
| Hedgerow hawthorn/oak/beech suite | `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | 0 | **PASS** | Runtime (Node): 35/35 assertions PASS (reports 272 hedgerow trees = 1,812,102 tris). |
| TREES packer reproducibility | `python3 -I -B Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets/pack-trees.py --beech-workshop <WORKSHOP_ROOT>/European-Beech-Pass2-LOCKED --check` (from repo root) | 0 | **PASS** | Static/asset: TREES block sha256 `29e819ed...` (11,845,323 B) reproducible, `trees-provenance.json` matches, all 7 non-TREES blocks byte-identical to provenance pins, block order OK. |
| Sibling asset-geometry test | `node tests/view25d-assets/test-asset-geometry.mjs` | 1 | **FAIL** | Runtime (Node): crashes at ESM import (`SyntaxError: ... does not provide an export named 'ASSET_LOD_RULES'`). See `F-02`. |
| Mutation M1 (disable `isDroppedTreeTier` in `geometry.js`, reverted) | `node tests/view25d-slice/test-scots-pine-assets.mjs` & `test-realistic-trees.mjs` | 1 / 1 | **PASS** (caught) | Both suites failed immediately when V2/PINE LOD1/LOD2 models were allowed into `assets.models`. |
| Mutation M2 (add `'ordinary'` to `RANKED_TAG_ROLES` in `turntable.js`, reverted) | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 1 | **PASS** (caught) | Failed with `AssertionError: Ranked (T): the Crop Tree and its ranked competitors only`. |
| Mutation M3 (use crown/stem target for non-solid neighbours in `turntable.js`, reverted) | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 1 | **PASS** (caught) | Failed with `AssertionError: hover over the see-through neighbour's crown names the rival drawn there (neighbours hover only on their floor disc)`. |
| Real-browser / visual / perf gates (`drive-view25d-slice.mjs`, 1920×1080 & 1280×720 layout, UHD 630 frame time, full `2d-gate.sh`, `selftest.sh`, Core/Save/Unity) | Not run (out of scope / no browser run) | — | **NOT TESTED** | Unverified: pill clearance, Overlays visual/focus behaviour in browser, disc hover feel, all-LOD0 frame times, adapted `drive-view25d-slice.mjs`. |

### Test-Modification Audit (Deviation g)

All 13 modified test files were read in full. No assertions for retained behaviour were silently weakened:
- Removed assertions correspond exclusively to removed LOD1/LOD2 tiers, impostors/crown shells, `setUniformLod`/`updateLod`, the removed HUD panel, and the removed view toggle.
- Expected counts were updated consistently (`14 -> 9` TREES textures, `36 -> 12` TREES models, `54 -> 24` runtime models, `27 -> 9` pine pick batches, `1.65 -> 1.6` default spread).
- Substantive new assertions were added for HUD absence, Ranked tag exclusivity, real `pointermove`/`pointerleave` disc-only neighbour hover, zero `:1`/`:2` runtime model keys, and no `updateLod`/`setUniformLod`/`lodOf` on `assetLayer` (confirmed effective by mutations M1–M3).
- Gap: `main.js` has zero runtime/DOM tests covering the new inspection-mode Overlays keep-live / Tab-trapping logic (which allowed `F-01` to ship).

## Findings

### F-01 — Keyboard Tab focus into/out of Overlays floor-light controls is broken during Stand Inspection
- **Severity:** **SHOULD**
- **Location:**
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1618-1652` (`tabbableIn`, `wireFootCardFocus`)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:335-351` (`onCropInspectionKey`)
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:599-718` (DOM order: `#overlays-panel` -> `#overlays-toggle` -> `#crop-inspect-bar`)
- **Reachable failure scenarios:**
  1. **Overlays closed, `Tab` from `Close`:** `openCropInspection()` focuses `#crop-inspect-close` (`main.js:266`). `onCropInspectionKey` constructs `focusable = [#crop-inspect-close, #overlays-toggle, ...]` (`main.js:340`), which reverses DOM order (`#overlays-toggle` is at `multi.html:683`, before `#crop-inspect-close` at `multi.html:715`). Pressing `Tab` on `#crop-inspect-close` matches `activeElement === first` (not `last`, `inside === true`), so `onCropInspectionKey` does not call `preventDefault()`. Browser native Tab order advances past `#crop-inspect-close` (the last non-inert element in `#map-pane`) and exits the inspection to browser chrome instead of moving to `#overlays-toggle`. Symmetrically, `Shift+Tab` on `#overlays-toggle` escapes backward instead of moving to `#crop-inspect-close`.
  2. **Open Overlays, then press `Tab`:** Clicking/activating `#overlays-toggle` calls `toggleFootPopup()`, which calls `popup.focus()` (`main.js:1612`), placing `document.activeElement` on `#overlays-panel`. Pressing `Tab` reaches `onCropInspectionKey` where `focusable.includes(document.activeElement)` is `false` (because `#overlays-panel` is a `<section tabindex="-1">`, not a `<button>`), so `main.js:348-350` calls `event.preventDefault(); first.focus();` — immediately ejecting focus back to `#crop-inspect-close` instead of entering `#overlay-inspect-section`.
  3. **Focus on `#overlays-toggle` while Overlays card is open, then press `Tab`:** `wireFootCardFocus`'s bubble listener on `#overlays-toggle` (`main.js:1629-1636`) runs before `documentElement`'s `onKeyDown` (`main.js:3617`). It calls `tabbableIn(popup)` (`main.js:1618-1623`), which **does not filter out `[inert]` descendants**. During inspection `setSurroundingsInert` marks `<header class="pop-head">` (containing `<button class="explain-btn pop-help">`) `inert`, so `inside[0]` is an `inert` button. Calling `event.preventDefault(); target.focus();` is a no-op in browsers, and `onCropInspectionKey` takes no action because `#overlays-toggle` is neither `first` nor `last` — leaving keyboard `Tab` dead-stuck on `#overlays-toggle`.
- **Evidence:** Direct code trace of `main.js:198-236, 335-351, 1607-1664, 3617` against `multi.html:599-718`; confirmed zero existing tests exercise `main.js` inspection/Overlays Tab flow.
- **Minimal correction:**
  1. Filter out inert nodes in `tabbableIn(root)` (`!node.closest('[inert]')`).
  2. In `onCropInspectionKey`, either handle `Tab`/`Shift+Tab` explicitly across the ordered `focusable` list (computing `(idx + step + len) % len` and always calling `event.preventDefault()`, treating `activeElement === byId('overlays-panel')` as immediately before `#overlay-inspect-section`'s first button) or order `focusable` in true DOM order and handle `#overlays-panel` focus cleanly while avoiding conflict with `wireFootCardFocus` during inspection.
  3. Add a targeted Node DOM test exercising `setSurroundingsInert` + `onCropInspectionKey` + `wireFootCardFocus` (Overlays closed and open, `Tab` / `Shift+Tab` / `Esc`).

### F-02 — Removed `ASSET_LOD_RULES` / `forceAssetLod` / `assets.lod` break sibling test import and four browser/perf drivers
- **Severity:** **SHOULD**
- **Location:**
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-assets/test-asset-geometry.mjs:25, 294, 306-342` (imports removed `ASSET_LOD_RULES`, calls removed `assetLayer.lodOf`/`updateLod`)
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-assets/drive-view25d-assets.mjs:398-401` (calls removed `d.forceAssetLod`)
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-assets/perf-view25d-assets.mjs:118-120` (calls removed `d.forceAssetLod`)
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs:550-551, 594-595` (calls removed `d.forceAssetLod`)
  - `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/perf-mg.mjs:37` (reads removed `d.assets.lod`)
- **Reachable failure scenario:** Running `node tests/view25d-assets/test-asset-geometry.mjs` now aborts at module load (`SyntaxError`, exit 1) before any of its remaining non-LOD geometry/transform/deadwood checks can run. Running any of the four browser/perf drivers will throw `TypeError: d.forceAssetLod is not a function` (or read `undefined` for `d.assets.lod`).
- **Evidence:** Observed exit 1 on `node tests/view25d-assets/test-asset-geometry.mjs` (`SyntaxError: ... does not provide an export named 'ASSET_LOD_RULES'`); grep verified all call sites in the four drivers. (`tests/**` is within the task's allowed writable paths.)
- **Minimal correction:** Either update `test-asset-geometry.mjs` and the four browser/perf drivers to the LOD0-only contract (`ASSET_TREE_LOD`, `assets.treeLayer`, no `forceAssetLod`), matching how `drive-view25d-slice.mjs` was adapted, or explicitly retire/quarantine obsolete LOD-tier tests with owner sign-off rather than leaving broken imports/calls in the repo.

### F-03 — No visual distinction for `[inert]` sections inside `#overlays-panel` during Stand Inspection
- **Severity:** **NIT**
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` (no `[inert]` rule), `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:216-236`
- **Reachable failure scenario:** When the player opens the Overlays card during Stand Inspection, the top three sections (`Ground`, `Scouting`, `Racks shown`) and header `?` button are `inert` while only `Stand inspection: floor light` at the bottom is active, but all four sections look visually identical, making dead controls appear broken until the user scrolls/looks down to the bottom section.
- **Minimal correction:** Add a lightweight CSS rule (e.g. `#overlays-panel [inert] { opacity: .45; pointer-events: none; }`) and/or visually highlight `#overlay-inspect-section` while inspecting, then confirm in a real browser.

### F-04 — Overlays floor-light radios stay enabled without explanation when engine light cells are absent
- **Severity:** **NIT**
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:43-48`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:639-646`
- **Reachable failure scenario:** Previously the Stand Inspection bar disabled `Light Map` / `Light + Sun Shafts` with a tooltip when `lightAvailable === false`. Now clicking those radios in Overlays updates `aria-checked` while nothing draws on the floor (harmless no-op, noted in `inspect-stand-clarity.test.mjs:1731-1741`).
- **Minimal correction:** Optional — disable or annotate `#inspect-light-choices` while an inspection is open with `lightAvailable === false`, or accept silent no-op.

## Owner Decisions Needed (Not Decided by Reviewer)

1. **OD-1 — Performance of all-LOD0 stand trees and countryside hedgerows (high priority):**
   - Removing LOD1/LOD2 makes every living stand tree render LOD0 at every zoom, and also causes shared countryside hedgerow oaks/beeches (`geometry.js:3168-3296`) to render LOD0 at every distance. In `test-hedgerow-hawthorn-oak-beech.mjs`, hedgerow triangles rose ~8.2× from **221,310** to **1,812,102** (272 trees: 150 oak/beech LOD0 + 23 hawthorn LOD1 + 99 hawthorn LOD2). Previously, all-LOD0 stand frames alone measured **43–52 ms** on Intel UHD 630 before hedgerow LOD0 was added. Real-browser frame time has not been re-measured.
   - **Owner decision:** Accept all-LOD0 hedgerow cost (pending real-browser GPU timing), or keep stand trees LOD0-only while giving countryside surround hedgerows a cheaper dedicated presentation in the surround/hedgerow lane?
2. **OD-2 — Retained V2 fallback & Scots pine LOD1/LOD2 bytes in `geometry.js`:**
   - The `TREES` block (Sitka/Oak/Beech) is physically stripped to LOD0 only. The `ASSET` (V2 fallback) and `PINE` blocks still carry 24 LOD1/LOD2 living-tree models in `geometry.js` source bytes because their source archives (`CCF_Woodland_Asset_Pack_V2.zip`, `Realistic-Tree-Pilot-20261202`) are not on this host. Verified that `createAssetPrimitives()` drops all 24 via `isDroppedTreeTier()` so **no runtime code path can instantiate, draw, or swap them in**; note however that `decodeAssetPayload()` and `decodePinePayload()` still unpack those raw typed arrays into JS memory during startup before `createAssetPrimitives()` discards them.
   - **Owner decision:** Accept runtime-blocked V2/PINE LOD1/LOD2 bytes until source archives are available (preserving `pack-assets.py` / `pack-pine.py` provenance pins), or supply the archives / authorise a carry-strip repack?
3. **OD-3 — Removal of True 1.0× spread and Crop Top Wire controls:**
   - Default spread is now fixed at `1.6×` and Crop Top Wire stays on; both HUD buttons and their `applyInspectOption` branches were removed.
   - **Owner decision:** Keep both fixed as-is, or expose either as a keyboard shortcut / Overlays toggle?

## AgentWorkflow Integration Decision

```text
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G2 (Acceptance — candidate feat/multi-2d-inspect-cleanup-and-closeup-trees-only-v1)
Reviewed branch: origin/feat/multi-2d-inspect-cleanup-and-closeup-trees-only-v1
Reviewed HEAD: 04c04d076f1c94f8c7470f85a5950ec9c956a3b0
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- Requirements 1 and 2, the TREES LOD0-only repack (verified reproducible via pack-trees.py --check), runtime LOD-switch removal, and all 5 required CLI/Node gates plus hedgerow suite and 3 negative mutation checks PASS.
- F-01 (SHOULD): Keyboard Tab focus handling into/out of the moved Overlays floor-light section during Stand Inspection is broken in main.js (tabbableIn ignores [inert], onCropInspectionKey rejects #overlays-panel focus, and focusable reverses DOM order), with zero test coverage on main.js.
- F-02 (SHOULD): Removing ASSET_LOD_RULES, forceAssetLod, and assets.lod breaks tests/view25d-assets/test-asset-geometry.mjs at import (observed exit 1) and leaves four browser/perf drivers (drive-view25d-assets.mjs, perf-view25d-assets.mjs, drive-mg.mjs, perf-mg.mjs) calling removed APIs.
- Real-browser visual layout (1920x1080 and 1280x720), adapted drive-view25d-slice.mjs, and all-LOD0 frame-time measurements remain NOT TESTED; owner decisions OD-1..OD-3 remain open.
Required fixes / remaining gates:
- Fix F-01 in Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js and add targeted Node DOM test coverage for Stand Inspection + Overlays Tab/Esc/inert focus cycling.
- Resolve F-02 (update or explicitly retire/quarantine test-asset-geometry.mjs and the four browser/perf drivers calling forceAssetLod / assets.lod).
- Resolve Owner Decisions OD-1 (all-LOD0 hedgerow perf), OD-2 (retained V2/PINE LOD1/LOD2 bytes), and OD-3 (spread/top-wire controls).
- Run real-browser verification (pill clearance, Overlays during inspection, disc hover, frame timing, drive-view25d-slice.mjs) and post-integration G4 checks on merged origin/integration/2d-sim.
Integration target: origin/integration/2d-sim (current 086148f06d5e971f077a55196a6f51046982b8da; merge-tree clean)
Integrated HEAD: <not integrated>
Post-integration verification:
- Pending fixes, re-review, owner decisions, and G4 integration.
```

INTEGRATION DECISION: NEEDS CHANGES
