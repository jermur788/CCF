# INDEPENDENT RE-REVIEW (R1) — Inspect Stand HUD Cleanup & Close-Up (LOD0-Only) Stand Trees

## Reviewer Identity & Independence

- **Reviewer:** Gemini 4 Neon (via Antigravity harness in T3 Code; independent review sub-agent)
- **Role:** Fresh Independent Reviewer — focused Gate G2 re-review (read-only on production, test, and asset code; sole write is this new Markdown file on the existing docs-only review branch)
- **Freshness / Independence:** Started as a fresh review sub-agent thread, inspecting the repair commit in a separate throwaway clone outside the main checkout. Freshness and independence are **asserted, not cryptographically proven**; read-only instructions are not filesystem isolation. No nested reviewers were spawned. The repair commit (`0e0b3e36`) was authored by a different agent/provider (Claude Opus 5.5).
- **Inputs inspected:** repo-root `AGENTS.md`, `Docs/Project/AgentWorkflow.md`, `Docs/Project/current-milestone.md`, prior review `Docs/Handoffs/MultiRack-Simulation-20261211/inspect-cleanup-closeup-trees/INDEPENDENT-REVIEW.md` (`bfe19fe0`), full repair diff `04c04d07..0e0b3e36` (all 10 files), surrounding implementation context in `main.js`, `multi.html`, `multi.css`, `adapter.js`, `geometry.js`, `encyclopedia/panel.js`, all four updated browser/perf drivers, full `test-asset-geometry.mjs`, repo-wide symbol grep, and fresh independent local verification runs plus 3 negative mutations.

## Reviewed Target & Git State

| Item | Verified Value |
|---|---|
| Feature branch | `origin/feat/multi-2d-inspect-cleanup-and-closeup-trees-only-v1` |
| Reviewed HEAD (R1) | `0e0b3e36ce6b3a584d718e7a09cffa06971a8245` (1 fast-forward commit over `04c04d07`) |
| Prior reviewed HEAD | `04c04d076f1c94f8c7470f85a5950ec9c956a3b0` (verdict `NEEDS CHANGES` in `INDEPENDENT-REVIEW.md` @ `bfe19fe099c8122260a92f2130f240bb8d242238`) |
| Feature base commit | `0a051f7c912d2e6762fcdd7fa8848306eeb09b25` |
| Context commit | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` (verified ancestor of base `0a051f7c`) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| Current `origin/integration/2d-sim` | `73bea94446678a0c93261b9927346e5c03e20d5f` (+6 commits since base `0a051f7c`) |
| Read-only merge check (`git merge-tree --write-tree --name-only origin/integration/2d-sim 0e0b3e36`) | **PASS (exit 0)** — tree `fcb94a96453d14ec85dbe7f6eea6aa397479ec90`, **0 conflicts**, **0 overlapping files** |
| `git diff --check 04c04d07..0e0b3e36` & `0a051f7c..0e0b3e36` | **PASS (clean)**; CR = `False`, BOM = `False` on all 10 R1 files |
| Target-hash recheck before verdict | Confirmed unchanged (`feat` = `0e0b3e36`, `review` = `bfe19fe0`, `integration/2d-sim` = `73bea944`) |

### Integration-Target Conflict Check

`origin/integration/2d-sim` (`73bea944`) has advanced by 6 commits since base `0a051f7c` (`e35922fe`, `53fb2e61`, `086148f0`, `0c818a90`, `6da2e65b`, `73bea944`), touching only C# core corridor/ForestMaker files, `src/Ui/multi/dialogs/woodland.js`, `tests/Core.Tests/**`, `tests/demo1-builder/demo1-builder.test.mjs`, and handoffs under `Docs/Handoffs/MultiRack-Simulation-20261211/builder-*/`. There are **0 overlapping files** with `0a051f7c..0e0b3e36`, and `git merge-tree --write-tree origin/integration/2d-sim 0e0b3e36` succeeds cleanly (exit 0, tree `fcb94a96453d14ec85dbe7f6eea6aa397479ec90`). Integration itself is **NOT authorised** by this review; post-integration G4 verification must still run on the merged head.

## Scope & Fence Audit (`04c04d07..0e0b3e36`)

Exactly 10 files changed in the repair commit (`577 insertions, 149 deletions`):
- **Production UI (3 files):** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`.
- **Tests (6 files):** new `Tools/MultiRackSitkaP1Lab/tests/inspect-focus/inspect-focus.test.mjs`, updated `Tools/MultiRackSitkaP1Lab/tests/view25d-assets/{test-asset-geometry,drive-view25d-assets,perf-view25d-assets}.mjs`, updated `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/{drive-mg,perf-mg}.mjs`.
- **Handoff doc (1 file):** `Docs/Handoffs/MultiRack-Simulation-20261211/inspect-cleanup-closeup-trees/IMPLEMENTATION-HANDOFF.md` (`REPAIR PASS R1` section).
- **Forbidden paths & module-count fence:** Verified **0 forbidden paths touched** across the full branch `0a051f7c..0e0b3e36` (`surround.js`, `dialogs/**`, `store.js`, `src/Core/**`, `wwwroot/**`, `Assets/**`, `.csproj`, `module-graph.mjs`, `.p0ref`, `Docs/Project/**` all untouched) and **0 new JS module files** added (`module-graph.mjs` remains at 41 modules).

## Per-Finding Disposition

| ID | Original Severity | Disposition | Evidence & Verification |
|---|---|---|---|
| **F-01** | SHOULD | **CLOSED** | `main.js:1636-1671` adds pure focus helpers (`canTakeTabFocus`, `inspectionFocusOrder`, `inspectionTabTarget`) and routes `tabbableIn(root)` through `canTakeTabFocus`, which rejects `null`, `disabled`, `hidden`, `tabindex="-1"`, `aria-hidden="true"`, `[inert]`/`[hidden]` descendants (`node.closest('[inert], [hidden]')`), and unlaid-out elements (`getClientRects().length === 0`). `onCropInspectionKey` (`main.js:360-370`) calls `event.preventDefault()` on every plain `Tab` / `Shift+Tab` (leaving `Ctrl`/`Meta`/`Alt` chords to the browser) and moves focus explicitly through `inspectionFocusOrder` (`Close -> Overlays toggle -> [when card open] live floor-light choices`) and `inspectionTabTarget` (wrapping in both directions, treating focus on `#overlays-panel` itself or any descendant inside it as immediately after `#overlays-toggle` so `Tab` enters `Off` and `Shift+Tab` returns to `#overlays-toggle`, and pulling stray focus back in). All three `wireFootCardFocus` Tab listeners (`main.js:1678-1713`) return early while `isCropInspectionOpen()` is true. Verified no other `keydown` listener (`adapter.js:2086-2098`, `encyclopedia/panel.js:284`) interferes with `Tab`/`Escape` during Stand Inspection. Covered by new `tests/inspect-focus/inspect-focus.test.mjs` (14 checks PASS; independent mutations `MUT-1` and `MUT-2` caught). Real-browser Tab behaviour remains **NOT TESTED**. |
| **F-02** | SHOULD | **CLOSED** | `tests/view25d-assets/test-asset-geometry.mjs` replaces the removed `ASSET_LOD_RULES` import with `ASSET_TREE_LOD` (`line 27`), imports `* as geometryModule` (`line 24`), and updates sections 3, 4, 5, and 6 to assert the LOD0-only contract with equal or stronger specificity: every batch is `lod0`, `modelFor(species, variant)` returns LOD0 without a LOD arg, trunk/crown transforms are verified on every tree's LOD0 model, picks are verified identical across scene rebuilds, negative assertions verify absent `ASSET_LOD_RULES`/`updateLod`/`setUniformLod`/`lodOf` and `diag.treeLod === 0`, close/mid/far/off-screen `updateLod` calls never rewrite asset instance arrays or increment `updates`, `tierOf` reports LOD0 for every tree, and a 400-tree Sitka stand draws all 400 trees at LOD0 at both close and overview zoom. Pre-existing failure verified identical at base `0a051f7c` and HEAD `0e0b3e36` (details below; **non-blocking**). All four drivers (`drive-view25d-assets.mjs`, `perf-view25d-assets.mjs`, `drive-mg.mjs`, `perf-mg.mjs`) remove all `forceAssetLod` and `assets.lod` references and read verified `d.assets.treeLayer` fields (`treeLod`, `tiers`, `trees`, `drawnTrees`, `triangles`, `drawnBatches`, `updates`) exposed by `adapter.js:2502-2505` / `geometry.js:4652-4666`. Repo-wide grep confirms zero remaining broken `ASSET_LOD_RULES`/`forceAssetLod`/`assets.lod` calls. All four drivers pass `node --check` (live browser execution **NOT TESTED**). |
| **F-03** | NIT | **CLOSED** | `multi.css:1898-1900` adds `.ov-pop [inert] { opacity: .4; filter: grayscale(.6); pointer-events: none; }` and `.ov-pop .overlay-choice:disabled, .ov-pop .overlay-choice:disabled:hover { border-style: dashed; background: transparent; color: var(--faint); opacity: .6; cursor: not-allowed; }` placed after `.ov-pop .overlay-choice[aria-checked="true"]` so specificity resolves cleanly. Verified by `inspect-focus.test.mjs`; visual look in browser **NOT TESTED**. |
| **F-04** | NIT | **CLOSED** | `main.js:132-157` adds `inspectLightAvailable()` (returns `false` only while `cropInspection` is open and `mapRenderer.getCropInspectionState()` reports `{ active: true, lightAvailable: false }`) and updates `renderInspectLightChoices()` to disable `Light Map` and `Light + Sun Shafts` with `title="No light data for this stand"`, mark `Off` as `aria-checked="true"` without overwriting the saved `inspectFloorLight` preference, unhide `#inspect-light-note` (`multi.html:646`), and move focus to `Off` if focus was on a choice that just became disabled. Re-evaluated in `openCropInspection()` (`main.js:291`), `endCropInspectionUi()` (`main.js:303`), and after `mapRenderer.render(frame)` during an active inspection (`main.js:2061`), re-enabling choices and restoring the saved preference when light returns or when the inspection closes. Covered by `inspect-focus.test.mjs` (independent mutation `MUT-3` caught). |

### Regression Checks on Touched Areas

- **Overlays card Tab behaviour outside Stand Inspection:** `isCropInspectionOpen()` is `false`, so all three `wireFootCardFocus` listeners run as before; `tabbableIn` is now strictly safer by excluding `[inert]` and `[hidden]` ancestors.
- **Escape handling:** `onCropInspectionKey` (`main.js:339-344`) still closes any open floating menu (`closeFloatingMenus()`, returning focus to `#overlays-toggle` if focus was inside the card) on the first `Escape`, and closes the Stand Inspection on the second `Escape`.
- **Saved floor-light preference:** `inspectFloorLight` is never overwritten when `lightAvailable === false` (unless the user explicitly clicks `Off`); closing the inspection or receiving a frame with light data restores the saved preference's `aria-checked="true"` state.

### Pre-Existing `test-asset-geometry.mjs` Failure Analysis

- **Observed at base `0a051f7c`:** 18 `PASS`, then exits 1 at line 241 on `AssertionError: Sitka/oak/beech report the asset render path; Scots pine, Downy birch, Common alder and the unknown species keep the procedural fallback` (Scots pine became an asset species prior to this branch).
- **Observed at HEAD `0e0b3e36`:** ESM import succeeds cleanly (no `SyntaxError`), 20 `PASS` (the original 18 plus 2 new LOD0 assertions in section 3), then exits 1 on the **exact same pre-existing assertion** at line 239.
- **Non-fatal diagnostic run at HEAD `0e0b3e36`:** Temporary non-fatal `ok()` copy (deleted immediately after) confirmed **all 11 new/updated LOD0-only assertions PASS**, while the 6 failing assertions (render path, foliage/bark tones, bark/foliage material set sizes, pick-proxy count, asset stump/snag counts, asset stump pick) and the section 7b `deadwoodFor` `TypeError` are pre-existing non-LOD staleness from earlier Scots pine / realistic-trees / workshop-deadwood work.
- **Blocking determination:** **Does NOT block** this branch. The regression introduced in `04c04d07` (broken ESM import and removed LOD API calls) is fully fixed, the new LOD0-only assertions are sound and non-weakening, and updating the stale pre-existing Scots pine / deadwood expectations belongs in a separate follow-up task.

## New Findings

None. Zero new **BLOCKER**, **SHOULD**, or **NIT** findings were identified in `04c04d07..0e0b3e36`.

## Independent Gate Matrix (Executed at `0e0b3e36`)

All commands ran in WSL (`node v22.22.1`, `.NET 8.0.134`, `.p0ref/SitkaLab.Core.dll` sha256 `9a99f781...` copied into the throwaway clone only and kept gitignored). Working directory: `Tools/MultiRackSitkaP1Lab` unless noted.

| Gate | Command | Exit | Verdict | Observed Evidence |
|---|---|---:|---|---|
| UI Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false` | 0 | **PASS** | `Build succeeded. 0 Warning(s), 0 Error(s)` (58.73 s). |
| Module graph | `node build/2d-gate/module-graph.mjs --out <external>/module-graph.json` | 0 | **PASS** | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag`. |
| Turntable suite | `node tests/crop-turntable/turntable.test.mjs` | 0 | **PASS** | `crop-turntable: 48 checks PASS`. |
| Inspect stand clarity | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | 0 | **PASS** | `inspect-stand-clarity: 44 checks PASS`. |
| Inspect focus (new) | `node tests/inspect-focus/inspect-focus.test.mjs` | 0 | **PASS** | `inspect-focus: 14 checks PASS`. |
| Hedgerow suite | `node tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs` | 0 | **PASS** | `HEDGEROW-HAWTHORN-OAK-BEECH PASS: 35 assertions` (272 trees, 1,812,102 tris). |
| View25D slice (unit) | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <external>/slice` | 0 | **PASS** | `OVERALL: PASS (29 passed, 0 failed)` (U01–U29 all PASS). |
| Asset geometry (HEAD) | `node tests/view25d-assets/test-asset-geometry.mjs` (at `0e0b3e36`) | 1 | **FAIL (pre-existing)** | Clean ESM import; 20 PASS before failing at line 239 (pre-existing Scots pine assertion). Non-fatal diagnostic confirmed all 11 LOD0-only assertions PASS. |
| Asset geometry (base) | `node tests/view25d-assets/test-asset-geometry.mjs` (at `0a051f7c`) | 1 | **FAIL (baseline)** | 18 PASS before failing at line 241 on the identical Scots pine assertion. |
| 4 driver syntax checks | `node --check` on `drive-view25d-assets.mjs`, `perf-view25d-assets.mjs`, `drive-mg.mjs`, `perf-mg.mjs` | 0 | **PASS** | Syntax valid on all 4 files (runtime execution **NOT TESTED**). |
| Diff / hygiene / fence | `git diff --check`, CR/BOM Python scan, forbidden-path & new-`.js` scan | 0 | **PASS** | Clean diff, no CR/BOM, 0 forbidden paths, 0 new JS modules, `.p0ref` absent. |
| Mergeability check | `git merge-tree --write-tree --name-only origin/integration/2d-sim 0e0b3e36` | 0 | **PASS** | Tree `fcb94a96453d14ec85dbe7f6eea6aa397479ec90`, 0 conflicts, 0 overlapping files. |
| Mutation `MUT-1` (F-01) | Drop `[inert]` from `canTakeTabFocus` in `main.js` (reverted) -> `node tests/inspect-focus/inspect-focus.test.mjs` | 1 | **PASS (caught)** | Caught by `canTakeTabFocus` / Overlays-open checks (`ERR_ASSERTION: expected false, actual true`). |
| Mutation `MUT-2` (F-01) | Remove `#overlays-panel` card-focus branch from `inspectionTabTarget` in `main.js` (reverted) -> `node tests/inspect-focus/inspect-focus.test.mjs` | 1 | **PASS (caught)** | Caught by Overlays-just-opened Tab check (`ERR_ASSERTION`). |
| Mutation `MUT-3` (F-04) | Set `const disabled = false;` in `renderInspectLightChoices` in `main.js` (reverted) -> `node tests/inspect-focus/inspect-focus.test.mjs` | 1 | **PASS (caught)** | Caught by no-light-data check (`ERR_ASSERTION: expected true, actual false`). |
| Unrun suites / live checks | Full `2d-gate.sh`, `selftest.sh`, `Core.Tests`, `Phase1Save.Tests`, Unity, real-browser runs (Edge/Chromium Tab focus, `[inert]`/disabled styling, pill clearance, disc hover, all-LOD0 frame times, live runs of `drive-view25d-slice.mjs` and the 4 updated drivers) | — | **NOT TESTED** | Explicitly skipped per review packet; real-browser visual/keyboard/perf checks and G4 post-integration checks remain pending. |

## Settled Owner Decisions (Not Re-Litigated)

- **OD-1 (settled):** All-LOD0 performance (stand trees and countryside hedgerow oaks/beeches) is accepted for now; owner will judge frame rate live in Microsoft Edge after combine.
- **OD-2 (settled):** Retained V2 `ASSET` and `PINE` LOD1/LOD2 bytes remain in `geometry.js` without repacking (runtime never instantiates or draws them).
- **OD-3 (settled):** True 1.0× spread and Crop Top Wire controls stay removed, and 1.6× stays the default spread.

## AgentWorkflow Integration Decision

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 (Acceptance — focused R1 re-review of feat/multi-2d-inspect-cleanup-and-closeup-trees-only-v1; static/CLI/Node scope)
Reviewed branch: origin/feat/multi-2d-inspect-cleanup-and-closeup-trees-only-v1
Reviewed HEAD: 0e0b3e36ce6b3a584d718e7a09cffa06971a8245
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- All four round-1 findings (F-01 SHOULD, F-02 SHOULD, F-03 NIT, F-04 NIT) are CLOSED with direct code inspection, clean CLI/Node gate runs, and 3 independent negative mutation checks (MUT-1..MUT-3) caught by tests/inspect-focus/inspect-focus.test.mjs.
- No regressions were found in outside-inspection Overlays Tab behaviour, Escape handling, or saved floor-light preference; all edits stayed strictly within the path/module fence (0 forbidden paths, 0 new JS modules, diff/CR/BOM clean).
- Pre-existing failure in tests/view25d-assets/test-asset-geometry.mjs is confirmed identical at base 0a051f7c and HEAD 0e0b3e36 (Scots pine asset-path staleness); all 11 new LOD0-only assertions pass in diagnostic verification and the pre-existing failure is non-blocking.
- Owner decisions OD-1..OD-3 are settled and recorded.
- Read-only merge-tree check against current origin/integration/2d-sim (73bea944) passes cleanly with 0 conflicts and 0 overlapping files.
Required fixes / remaining gates:
- None for G2 static/CLI/Node acceptance.
- Remaining before/at combine (G4) and user acceptance (NOT TESTED in this review): real-browser verification in Microsoft Edge (all-LOD0 frame rate per OD-1, inspection pill clearance, live Tab/Shift+Tab/Esc focus cycling, dimmed [inert] / disabled Overlays styling, disc hover feel), live runs of the updated browser/perf drivers as needed, and post-integration G4 checks on merged origin/integration/2d-sim.
- Separate follow-up (non-blocking): repair pre-existing stale non-LOD assertions in tests/view25d-assets/test-asset-geometry.mjs.
Integration target: origin/integration/2d-sim (current 73bea94446678a0c93261b9927346e5c03e20d5f; merge-tree clean, tree fcb94a96453d14ec85dbe7f6eea6aa397479ec90; integration NOT authorised here)
Integrated HEAD: <not integrated>
Post-integration verification:
- Pending authorised combine and G4 post-integration / live Microsoft Edge checks.
```

INTEGRATION DECISION: APPROVED
