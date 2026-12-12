# HANDOFF — Multi-2D Wave 2: seamless Stand Inspection, first-thinning tutorial step, all-racks 2.5D, Wave 1 tidy-ups

- **Builder:** claudeAgent / claude-opus-5-5 / effort high (sole implementation worker; no subagents).
- **Branch:** `feat/multi-2d-wave2-stand-inspection-and-tutorial-20261211-v1`
- **Base:** `f40a51020baaa2e97ea0e99495bbdc86815edec7` (live `origin/integration/2d-sim`: Wave 1 combine 502264f1 + Intro V3b).
- **Code + tests commit:** `3fa6e5641849ecf09fcc1c4bf962de23cd5a0aff`
- **Handoff commit:** the commit that adds this file, `evidence/` and the ledger line. Its SHA is in the final report and `git log`.
- **Status:** implemented, all required gates pass, pushed. **Not reviewed, not merged.** Unity: not applicable, NOT RUN.
- **Repair 1:** code `5a8a693f21e14f0df3c3e3dfb25571a7b164e8c8`, after the independent review's NEEDS CHANGES. See §7.

## 1. What changed, per deliverable

Paths are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`. Line numbers are at the code commit.

### D1. Brighter, solid, unfilled candidate rings; outer dashed ring removed
- `map/view25d/geometry.js:1022` `CANDIDATE_RING_BAND = [0.9, 1.0]`. `:1784` builds `unitCandidateRing`, one even band with no vertex-colour fade, so the inside stays empty.
- `geometry.js:1204-1206` adds brighter colours: Crop `0xffc23d` (was `0xf0a63a`) and a new Habitat-candidate `candidateHabitatGreen 0x7be89a`. The retained Habitat Tree ring keeps forest green `0x3f9b54`.
- `geometry.js:1851-1852`: both candidate materials are now opaque (`opacity 1`) and use no vertex colours. `:8070-8071` draws both layers with the ring geometry. The layer names stay `mg-candidate-*-halo` so diagnostics and drivers still find them.
- **Outer dashed ring:** the dashed 10 m spacing ring and its centre stem above the selected Crop Tree (MG-02) are removed from the stand view (`geometry.js:7735`, comment where the code was). This is the large dashed gold circle in the Wave 1 screenshots. `management.spacingRing` is now always `null`. The `CROP_SPACING_RING_M` and `SPACING_RING_CLEARANCE_M` exports remain for diagnostics.
- Inside the inspection, potential Crop and Habitat (candidate) floor rims are solid and unfilled in the same two colours (`map/view25d/turntable.js:433`, `:2620`). Large trees keep their quiet dashed rim.
- **2D map:** no 2D map draws candidates (the SVG map was retired; the minimap draws none), so nothing changed there.
- **Tutorial copy:** the Stage 1 `crop` step no longer says "Notice the faint 10 m spacing ring".

### D2. Stand Inspection is a camera state, not a modal lock
- `main.js` removes `setSurroundingsInert`, `inertTargetsExcept`, `inspectionKeepsLive`, the inspection Tab trap (`inspectionFocusOrder`, `inspectionTabTarget`) and `onCropInspectionKey`. Nothing is made inert.
- `main.js:414` `cropInspectionKeyHandled` keeps only **Esc** (an open menu closes first, then the inspection) and the **arrow keys** (orbit, unless the focused control uses arrows). Every other key goes through the normal key map, including 1–5, Space, R, G, C, H, Z, Tab and + / -. `:3035` calls it after the modal layers (dialogs, encyclopedia, Starting Menu, survey inspection).
- **Zero exit delay:** `main.js:316` `closeCropInspection` calls `mapRenderer.closeCropInspection({ immediate: true })` and frees the page in the same call. There is no glide back, so no second press is needed. Focus left on the hidden Close button goes to the panel's opener, or to the map (`focusAfterInspection`).
- `map/view25d/adapter.js:1207-1212`: the page **zoom** buttons (and + / -) zoom the inspection camera. Any other camera command (pan, Fit, overhead/T-button, focus) ends the inspection at once and then runs. Before, these were silently ignored.
- `main.js:382` `syncCropInspectionToSelection` runs after every stand render (`:2114`):
  - selecting another ready Crop Tree moves the inspection to it;
  - selecting anything else, or the tree losing its Crop mark, closes it at once;
  - a competition report being re-read (for example after Add to Fell plan) does not close it.
- `state.standInspection` (`store.js:498`) records `open`, display only and never saved. The tutorial reads it.

### D3. Shortcuts
- **I:** `store.js:303` maps `i` to `{ action: 'inspect' }`, and `main.js:3221` handles it with `openOrFocusStandInspection` (`:329`). The usual guards apply: no Ctrl/Meta/Alt chord, no open dialog, not while typing (input, textarea, select, contenteditable), not with the encyclopedia, Starting Menu or survey inspection open, and key repeats are dropped. When the tree cannot be inspected, the page says why (`standInspectionRefusal`, `:349`): no selection, not a living Crop Tree, or the report still being read.
- **Middle-click:** `adapter.js:2080` records a middle press, and `:2183` turns a stationary release (6 px or less, the right-click limit) into `middleInspectAt` (`:1019`). That finds the tree under the pointer (the inspection's own targets first, then the stand hit test) and calls the new mount callback `onInspectTree`. `main.js:61` connects it to `handleInspectTreeRequest` (`:362`), which selects the tree and opens the inspection once its report arrives. A non-Crop tree is selected with a "mark it as a Crop Tree first" message.
  - Autoscroll is still prevented by the existing canvas-only `mousedown` / `auxclick` button-1 `preventDefault` (unchanged).
  - A middle drag still does nothing. The diagnostics field `quickMark.middleButton` is unchanged; there is a new `middleInspect` diagnostics field.
- **Right-click Crop toggle:** untouched. `tryQuickMark` (adapter) and `handleQuickMark` (main) are byte-identical to base (sha256 asserted in the new suite). Inside an open inspection the right button still does not quick-mark, as on base; the panel button and C do.
- The ? card adds rows for `I` and `Middle-click`, and the Esc layer list now includes the Stand Inspection (`store.js:245`, `:260`).

### D4. First-thinning tutorial (Scenario 1, Stage 1)
- New action step `inspect` between `competitors` and `mark` (`tutorial/lessons/01-reading-releasing.js:150`). Stage 1 now has 15 steps.
  - Prompt: "Look at your Crop Tree up close."
  - Two short paragraphs each for the note and "how": press I or middle-click, see the crown and the numbered competitors, every panel keeps working, + zooms in and the arrows walk round, Esc or Close returns at once.
  - It advances on the new check `standInspectionOpened` (`tutorial/checks.js:379`), which reads `snapshot.standInspection.open`. `tutorial/runner.js:57` passes it in.
- The `mark` step note now says "You can do this straight from the Stand Inspection view" (`:163`). The browser run shows Add to Fell plan completing `mark` while the inspection stays open.
- Formatting: paragraph breaks use `\n\n`, the +1 card font comes from existing CSS, and the copy uses racks only (no "lane" or "area"). The card fits without scrolling at 1280×720 (420 px tall, scrollsBy 0) and at 1920×1080.
- Gold next-action cue `inspect` points at **Inspect in the stand** (`main.js:2018`).
- Encyclopedia: `01-reading-releasing/inspect` links to `crown-thinning` (`encyclopedia/links.js:20`).
- Camera step: "M to switch between one rack and all racks".

### D5. All racks in the angled 2.5D view
- `store.js:727` `visibleLaneIds` returns every rack of the woodland, or only the focused rack while single-rack focus (M) is on. The viewport width is no longer used; the parameter stays for callers.
- `main.js` `buildMapFrame` and the C-FENCE lane read in `api.js` both call it, so the page reads and draws all racks. `api.js` is unchanged.
- **Living-tree cap:** unchanged. Core refuses any woodland above `LivingTreeSafetyCap = 3000`, asserted read-only in the new suite. All racks together therefore never draw more trees than that.
- Copy: the Racks shown switch says **Single rack | All racks** (`multi.html:631`). The M row, the toggle title (`main.js:2257`), the announcements and the "navigator-scope" explanation follow.
- Browser: a 4-rack woodland loads 4 of 4 racks and draws them together (`all-racks-4-1920x1080.png`).

### D6. Tidy-ups
- **Overlays Encyclopedia entry:** `links.js:16` maps `01-reading-releasing/overlays` to `woodland-lens`. The `NO_TOPIC_YET` exemption is removed from `tests/encyclopedia/encyclopedia.test.mjs`. Every Chapter 1/2/controls step now must have a topic, and it does.
- **Wave 1 F-01, Map Key Tab:** `main.js:1705` `wireFootCardFocus` now uses one rule, `standAside(event)` (`:1714`). It stands aside only for the Overlays card while candidates are shown, or for a Tab the candidate cycle really takes (`candidateTabOwnsFocus`). With candidates on, the Map Key keeps its whole Tab path: button → card → next control, and Shift+Tab back in. Tab with focus on the page, the Overlays button or inside the open Overlays card still steps only the active candidates. The test runs the real `wireFootCardFocus` against a DOM stand-in (`K1`).
- **Wave 1 Engine F-03, "location-blind" comments:** no occurrence is left under `src/Ui/multi`. The three in-fence comments (`main.js` ×2, `multi.html` ×1) were already removed by Wave 1 commit `4113e60b`. The remaining two are outside the fence and **not edited**: `src/Ui/MultiApi.Habitat.cs:6` and `:115`. Habitat-candidate wording in `src/Core/MultiArea/*` is correct and forbidden anyway.
- **Wave 1 F-02:** `tests/view25d-management-graphics/drive-ui-controls.mjs`:
  - UC-01 now requires the stepper to be absent;
  - UC-08 follows the exclusive switches (Crop, then Habitat);
  - UC-09 uses Tab / Shift+Tab from the Overlays button.
  - Limitation: see open item O-1. `tests/intro-three-page/run-intro-race.mjs` expects "Woodland Builder".

## 2. Gates (run from `Tools/MultiRackSitkaP1Lab`, system `/usr/bin/dotnet` SDK 8.0.133, node v26.15.0, `NODE_OPTIONS=--no-warnings`)

| Gate | Command | Result |
|---|---|---|
| Build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** 0 warnings / 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** 41 modules, acyclic, 1 module script tag |
| NEW Wave 2 unit | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | **PASS 17/0** |
| Stage 1 polish | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | **PASS 11/0** (P01 order +inspect) |
| Candidate cycling | `node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS 76/0** |
| Shortcuts | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **PASS 52/0** (base 44; +W2-K01..K08 through the real main.js key dispatch) |
| Stage 1 tutorial | `node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS 21 groups** (27 action steps, base 26) |
| Chapter 2 tutorial | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS 52** |
| Chapter 3 | `node tests/tutorial-ch3/chapter3.test.mjs` | **PASS 19 groups** |
| Ch1–2 fixes | `node tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | **PASS** |
| Encyclopedia | `node tests/encyclopedia/encyclopedia.test.mjs` | **PASS 29/0** (NO_TOPIC_YET removed) |
| Inspect focus | `node tests/inspect-focus/inspect-focus.test.mjs` | **PASS 8** (base 14: the 9 trap / inert checks replaced by 3 "no trap" checks) |
| Inspect Stand clarity | `node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | **PASS 44** |
| Crop turntable | `node tests/crop-turntable/turntable.test.mjs` | **PASS 48** |
| In-stand inspection | `node tests/view25d-slice/test-instand-inspection.mjs` | **PASS 88** (base 83: "camera commands do nothing" replaced by zoom-zooms / pan-and-fit-end-it) |
| Camera controls | `node tests/view25d-slice/test-camera-controls.mjs` | **PASS 48** |
| Theme / intro contract | `tests/theme/theme.test.mjs`, `tests/intro-three-page/check-intro-contract.mjs` | **PASS 26 / 145** |
| MG units (parity) | `node tests/view25d-management-graphics/test-mg-units.mjs` | 4 of 115 fail, the **same 4 as base** (GR-U01, asset crowns > H, SP-U14, UC-U10; base 4 of 119). Spacing-ring assertions updated. |
| Other view25d Node suites | `tests/view25d-slice/test-*.mjs`, `view25d-hedgerows`, `view25d-assets` | 31 pass. `view25d-assets/test-asset-geometry.mjs` and `test-asset-log-orientation.mjs` fail **identically on base** (`evidence/logs/view25d-node-suites-base-parity.log`) |
| Intro race | `DOTNET=/usr/bin/dotnet CHROME=/usr/bin/chromium node tests/intro-three-page/run-intro-race.mjs <dir>` | **PASS 15/15** |
| drive-ui-controls | `--url … --viewport 1920x1080 --chrome /usr/bin/chromium` (one Release server, scratch fixture) | **FAIL 2/1, identical to base** with the same driver. The original driver on base: 1/2 (UC-01 failed on the stepper). See O-1. |
| **Targeted browser** | `node tests/wave2-stand-inspection/drive-wave2.mjs <dir> 1920x1080 1280x720` (ANGLE SwiftShader) | **PASS 42/0, 0 fatal**; zero console / CSP / 404 / 5xx; both servers stopped cleanly |

Browser exit lag (keydown/pointerdown to the inspection bar hiding, measured in the page): Esc 23.3 / 19.9 ms, Close 29.9 / 24.8 ms, Fit 38.7 / 24.3 ms (1920 / 1280). Each is a single press. The renderer is inactive in the same task.

Skipped by packet: Core.Tests, Demo1Rectangular.Tests, Phase1Save.Tests, `build/2d-gate/selftest.sh`, full `2d-gate.sh`, Unity.

## 3. File-fence audit

`git diff --name-only f40a5102...3fa6e564` lists 25 files, all allowed:

```
src/Ui/multi/{encyclopedia/links.js, main.js, map/view25d/adapter.js, map/view25d/geometry.js, map/view25d/turntable.js,
  multi.css, multi.html, store.js, tutorial/checks.js, tutorial/lessons/01-reading-releasing.js, tutorial/runner.js}
tests/{candidate-cycling, crop-turntable, encyclopedia, inspect-focus, inspect-stand-clarity, intro-three-page/run-intro-race.mjs,
  stage1-playtest-polish, time-safety-shortcuts, tutorial-s1-50yr, view25d-management-graphics/{drive-ui-controls,test-mg-units}.mjs,
  view25d-slice/test-instand-inspection.mjs, wave2-stand-inspection/{drive-wave2.mjs, wave2-stand-inspection.test.mjs}}
```

- Forbidden-path grep (`surround.js`, `dialogs/woodland.js`, `MultiApi*`, `src/Core/`, `.p0ref`, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `intro/`, roadmap): **NONE**. `scene.js` does not exist in this tree; no surround or extraction-corridor plumbing was touched.
- `git diff --check f40a5102 HEAD`: **clean**.
- `.p0ref/SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged, still git-ignored).
- `origin/main` was not touched. Nothing was merged.

## 4. Browser evidence (`evidence/`)

- `wave2-driver.log`, `wave2-driver.json`: per-check results, both viewports. `w2-*-events.json`: page problems (both `[]`).
- `screenshots/` (PNG at viewport size, 256-colour, about 2.7 MB in total):
  - `candidate-rings-1920x1080.png`, `candidate-rings-1280x720.png`: solid unfilled amber rings, no dashed outer ring.
  - `inspection-after-add-to-fell-plan-1920x1080.png`, `-1280x720.png`: inspection open, competitor added, panel live, tutorial moved on to Habitat.
  - `all-racks-4-1920x1080.png`: 4-rack woodland, all racks drawn.
- `logs/`: build, module graph, every Node suite, intro race, drive-ui-controls (candidate, base with the updated driver, base with the original driver), and view25d suite parity. Absolute paths are masked as `<worktree>` / `<user>`, and capability URLs as `/s/<capability>/`.

## 5. Open items and risks (stated plainly)

- **O-1 `drive-ui-controls.mjs` does not PASS.** After the F-02 update it fails 2/1 at UC-03 (`timed out waiting for select MA-A-0003`). The updated driver fails **identically on base** `f40a5102`; the original driver on base fails 1/2, so the update fixed UC-01. The stall is in the driver's `selectByLabel` (label search box), a page/driver mismatch from earlier waves. One bounded attempt (fixing the driver's Enter key code) did not help and was reverted. **Because the driver stops at UC-03, the rewritten UC-08 (exclusive switches) and UC-09 (Tab stepping) were never executed.** Equivalent behaviour is covered by the Wave 1 stage1-polish driver and the Wave 2 driver (W1).
- **O-2 Opening does not zoom the camera.** The renderer contract (asserted in `test-instand-inspection`) keeps the camera exactly where the player left it on open; the inspection fades the stand and brings out the Crop Tree and rivals. The packet calls it a "zoom/inspection camera state". I kept the contract and made the copy honest ("Press + to zoom in on it"). If the owner wants an automatic zoom-in flight, that is a renderer change with its own tests.
- **O-3 Right-click inside an open inspection** still does nothing, as on base. Leaving the right-click path untouched was required. Crop marking inside works via the panel button and C.
- **O-4 All-racks payload size.** A 3+ rack stand now reads every rack in one C-FENCE lane request. Custom woodlands use the unscaled 512 KiB soft target with lossless column tables, and the 4 MiB hard ceiling returns 503 `MultiViewPayloadBudgetExceeded`, which keeps the last good view. A woodland near the 3,000-tree cap with many racks was **not tested**; only a 4-rack, about 260-tree woodland was rendered. Frame rate with many racks on real GPUs was not measured.
- **O-5 Legacy browser drivers not run:** `tests/crown-ui/drive-crown-ui.mjs` still expects the old 3-rack window from `visibleLaneIds`, so it will now fail those checks. The tutorial-flow-fix, floating-tutorial-ux and tutorial-playtest-polish drivers were already failing on base (Wave 1 O-3). None was edited or run.
- **O-6** The inspection bar can sit over the "Reference … draft choices" status pill at 1280×720 (visible in the screenshot). That pill used to be inert behind the bar and is now live. Cosmetic only; not changed.
- **O-7** `src/Ui/MultiApi.Habitat.cs:6` and `:115` still say "location-blind" for the candidate lists (outside the fence; see D6).
- **O-8 Ledger privacy note:** line 1 of `routing-ledger.jsonl`, written by the coordinator before dispatch, contained an absolute mount path that includes the account name. **Redacted in Repair 1 (F-01, §7).** The unredacted text remains in historical commit `f838455a`; a squash merge removes it.
- Not verified: real GPU, real Edge, Windows, HiDPI, touch, screen readers, Stages 2–5 rendering (copy is checked statically only), Unity.

## 6. Reviewer instructions

1. Diff: `git diff f40a5102..3fa6e5641849ecf09fcc1c4bf962de23cd5a0aff`.
2. Build and gates: `cd Tools/MultiRackSitkaP1Lab && /usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release && node build/2d-gate/module-graph.mjs`, then the Node suites in §2.
3. Browser: `NODE_OPTIONS=--no-warnings node tests/wave2-stand-inspection/drive-wave2.mjs /tmp/w2 1920x1080 1280x720` (needs `/usr/bin/chromium`; about 20 min).
4. Manual: start Scenario 1 and reach Stage 1 step 7 (Inspect).
   - Press **I**. The bar "Inspecting Crop Tree …" appears; nothing greys out.
   - Tick a competitor and click **Add to Fell plan**. The inspection stays open and the step moves on.
   - Press **Esc** once. The bar disappears immediately.
   - Middle-click the Crop Tree: it reopens. Click **Fit**: it closes and the view fits.
   - Right-click (stationary) on the map with an unmarked tree selected: it toggles Crop Tree.
   - Turn on **Show Crop Candidates**: bright solid amber rings, no large dashed circle.
5. Points worth a second opinion: O-2 (should opening zoom?) and O-4 (payload size for large many-rack woodlands).

## 7. Repair 1 (the single pre-authorised bounded repair)

- **Trigger:** independent review (Gemini 4 Neon), `INTEGRATION DECISION: NEEDS CHANGES`, report `INDEPENDENT-REVIEW.md` at review commit `db8fde8a`.
- **Executor:** claudeAgent / claude-opus-5-5 / effort high, sole worker, no subagents.
- **Repair code commit:** `5a8a693f21e14f0df3c3e3dfb25571a7b164e8c8` (parent `f838455a`). **Repair handoff commit:** the commit that adds this section; its SHA is in the final report and `git log`.
- **Status:** repaired and pushed fast-forward. **Not re-reviewed, not merged.** Unity: not applicable, NOT RUN.

### 7.1 Finding → fix

Paths are relative to `Tools/MultiRackSitkaP1Lab/`. Line numbers are at `5a8a693f`.

| Finding | Status | Fix | Where |
|---|---|---|---|
| **F-01** (Major, privacy) account-name mount path in `routing-ledger.jsonl` line 1 | **FIXED (forward fix)** | The path string in line 1 is replaced with `<lane-worktree>`; nothing else on the line changed. A new ledger line `"event":"redaction"` (`dec-repair-wave2-stand-inspection-20261211-03`) records that the owner's no-account-path rule overrides append-only. No other handoff file contained it. **The unredacted text still exists in historical commit `f838455a`** (force-push and history rewrite are forbidden). The owner can remove it from the integrated history with a **squash merge** of this branch. | `Docs/Handoffs/…/wave2-stand-inspection/routing-ledger.jsonl:1`, new last lines |
| **F-02** (Minor) middle-click refusal overwritten by "Selected tree …" | **FIXED** | `handleInspectTreeRequest` checks the clicked tree first. A known non-Crop tree is selected with **one** announcement, "Selected tree R1-1 (Sitka spruce) in Rack 1. The Stand Inspection looks at a Crop Tree. Mark R1-1 as a Crop Tree first (right-click the map or press C).", through the new `chooseTree(…, options.extraAnnouncement)`. That function is read after the selection changes, so the refusal reason is current. W2-K08 now asserts the **final** announced text and that the reason is said once. The old code fails the tightened test (verified by swapping the old `main.js` back in). | `src/Ui/multi/main.js:375-382`, `:2574`, `:2605-2606`; `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs:1478-1490` |
| **F-03** (Minor) Overlays swatches still old amber + dashed forest green | **FIXED** | Swatches are now solid, unfilled `#ffc23d` (Crop) and `#7be89a` (Habitat), the shipped `MG_COLOURS.candidateAmber` / `candidateHabitatGreen`. New static check R5 in the Wave 2 suite and browser check R1 (computed `::before` style, both viewports). | `src/Ui/multi/multi.css:1971-1972`; `tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs:114` |
| F-03 note: `map-key.js:368-373` ("Soft gold halo" / "Dashed green halo", `stroke-dasharray`) | **LOGGED (out of fence)** | Not edited: `src/Ui/multi/map/map-key.js` is outside the Wave 2 fence. Follow-up: make the Map Key candidate rows solid `#ffc23d` / `#7be89a` with matching words. | — |
| **F-04** (Minor) opening does not zoom | **NO CHANGE** | Owner ruling pending (see O-2). | — |
| **F-05** (Minor) `drive-ui-controls.mjs` stops at UC-03 | **FIXED for UC-01..UC-09** | The driver now (a) passes the painted introduction and the Starting Menu after each page load through the shared helpers (`enterWorkspace`, used after both `newWoodland` calls); (b) opens the Overlays card before the candidate switches (`openOverlays`) and closes it after UC-08; (c) switches lens with **Shift + number**, because since the locked key map (owner ruling 2026-12-10, before the Wave 2 base) bare numbers only tick competitors; (d) allows 120 s (`IDLE_MS`, env `UC_IDLE_MS`) for a busy page, see the F-05 timing note below. **All 12 checks UC-01..UC-09 PASS.** The run then stops at UC-10. That is pre-existing key-map drift (`W` now pans west; the Work Plan key is `R`), not Wave 2, and is logged (O-9). | `tests/view25d-management-graphics/drive-ui-controls.mjs:102`, `:113-131`, `:179`, `:242-271`, `:274-279`, `:1103` |
| **F-06** (Minor) all-racks payload near the 3,000-tree cap | **MEASURED → OPEN RISK** | New measurement script with the real Release server: the all-racks lane read is **1.86–1.91 MiB** for 2,900–2,940 living trees (8 or 5 racks), **about 3.7× the 512 KiB soft target** and **about 47 % of the 4 MiB hard ceiling**. HTTP 200, compaction on (`projectionCompacted` and `stage4Compacted` true). For comparison, the pre-Wave 2 three-rack read of the same woodlands was already 725–1,145 KiB, over the soft target too. No 503. Frame rate on a real GPU: not measured. | `tests/wave2-stand-inspection/measure-all-racks-payload.mjs`; `evidence/repair1/all-racks-payload.json` |
| **F-07** (Nit) dead `.ov-pop [inert]` rule; bar over the Reference pill at 1280×720 | **FIXED** | The rule and its comment are removed (nothing sets `inert` inside the Overlays card; the inspect-focus check now asserts it is gone). The "inert until Close" comment is corrected. While the inspection bar is open, `.ov-top-centre` moves to `top: 104px`, just below the bar. Browser check R3 confirms no overlap at 1280×720 (bar 58–98 px, pill 104–132 px) and 1920×1080. | `src/Ui/multi/multi.css:1398-1406`; `tests/inspect-focus/inspect-focus.test.mjs:168` |

**F-05 timing note (new open risk, O-10).** On the Wave 2 candidate, UC-07 (Habitat Tree → Fell confirm) first failed on the driver's old 30 s idle bound. The same repaired driver against a **base `f40a5102` build passes UC-07..UC-09** (base draws 2 of the 3 racks at 1920×1080; Wave 2 draws all 3). A CPU profile of the confirm (`evidence/repair1/logs/uc07-cpu-profile-diagnostic-1920x1080.log`, diagnostic driver copy outside the repo) measured **65 s busy**. Almost all of it was WebGL `getProgramInfoLog` / `getShaderInfoLog`, meaning shader program compile/link during the 2.5D re-render after each frame publish, under ANGLE SwiftShader. Page logic was correct throughout: the Fell was queued, the frame was current, and there were zero console errors. Compile cost on a real GPU is normally far smaller, but **it was not measured here**. If real hardware also stalls, the follow-up is to stop re-creating shader programs on every scene rebuild (renderer, out of this repair's scope).

### 7.2 Gates (inside `Tools/MultiRackSitkaP1Lab`, `/usr/bin/dotnet` SDK 8.0.133, `NODE_OPTIONS=--no-warnings`)

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** 0 warnings / 0 errors |
| `node build/2d-gate/module-graph.mjs` | **PASS** 41 modules, acyclic, 1 module script tag |
| wave2-stand-inspection | **PASS 18/0** (was 17; +R5) |
| stage1-polish | **PASS 11/0** |
| candidate-cycling | **PASS 76/0** |
| time-safety-shortcuts | **PASS 52/0** (W2-K08 tightened) |
| tutorial-s1-50yr | **PASS 21 assertion groups** |
| chapter2 | **PASS 52** |
| encyclopedia | **PASS 29/0** |
| inspect-focus | **PASS 8** |
| test-instand-inspection | **PASS 88** |
| inspect-stand-clarity / crop-turntable / theme (extra) | **PASS 44 / 48 / 26** |
| test-mg-units (extra, parity) | 4 of 115 fail, the **same 4 as base** (GR-U01, asset crowns > H, SP-U14, UC-U10) |
| run-intro-race (browser) | **PASS 15/15** |
| drive-ui-controls (browser, 1920×1080) | **UC-01..UC-09: 12/12 PASS.** Whole run: 12 passed, 1 failed, the UC-10 driver error `timed out waiting for batch quote shown` (pre-existing `W`→`R` key drift, O-9). Base `f40a5102` with the same repaired driver (before the idle-bound change): UC-01..UC-09 12/12 PASS, then no further output for about 20 minutes with no CPU use, so it was stopped by hand. Neither run reaches UC-10..UC-23. |
| drive-wave2 `--repair1` (browser, 1280×720 + 1920×1080) | **PASS 36/0, 0 fatal**. R1 swatches, R2 middle-click final announcement, R3 bar/pill overlap, plus W0–W3; zero console / CSP / 404 / 5xx; both servers stopped cleanly |
| measure-all-racks-payload | exit 1 by design: 0 of 3 under the 512 KiB soft target (F-06 numbers above) |

Full `drive-wave2.mjs` (W4–W7) was not re-run: Repair 1 does not touch those paths, and the original run passed 42/0.

### 7.3 Fence and hygiene

- `git diff --name-only f838455a 5a8a693f`: 8 files, all allowed:
  - `src/Ui/multi/{main.js,multi.css}`;
  - `tests/{inspect-focus/inspect-focus.test.mjs, time-safety-shortcuts/time-safety-shortcuts.test.mjs, view25d-management-graphics/drive-ui-controls.mjs, wave2-stand-inspection/{drive-wave2.mjs, wave2-stand-inspection.test.mjs, measure-all-racks-payload.mjs}}`.
  The handoff commit adds only `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/**`.
- `map-key.js`, `surround.js`, `src/Core/**`, `MultiApi*.cs`, `.p0ref` and everything else outside the fence: untouched. `git diff --check f40a5102 HEAD`: clean.
- Redaction grep over `Docs/Handoffs/MultiRack-Simulation-20261211/wave2-stand-inspection/` and every line Repair 1 adds or changes (`git diff f838455a HEAD`), for home-directory paths, mount paths and the account name: **0 matches** (command and result in the final report).

### 7.4 Evidence (`evidence/repair1/`)

- `wave2-driver-repair1.log` / `.json`, `w2-*-events.json` (both `[]`).
- `screenshots/`:
  - `overlays-swatches-1280x720.png`, `overlays-swatches-1920x1080-crop.png`;
  - `inspection-bar-clear-of-reference-pill-1280x720.png`, `-1920x1080-crop.png` (256-colour).
- `all-racks-payload.json`, `ui-controls-candidate-1920x1080.json`.
- `logs/`:
  - build, module graph, every Node suite, intro race;
  - `drive-ui-controls-candidate-1920x1080.log`, `drive-ui-controls-BASE-f40a5102-repaired-driver-1920x1080.log`;
  - `uc07-cpu-profile-diagnostic-1920x1080.log`, `all-racks-payload.log`.

### 7.5 Open items after Repair 1

- **O-2 / F-04** opening does not zoom: owner ruling.
- **O-4 / F-06** all-racks read about 1.9 MiB near the 3,000-tree cap (soft target 512 KiB, ceiling 4 MiB); real-GPU frame rate not measured.
- **O-9** `drive-ui-controls.mjs` UC-10 onwards still uses `W` for the Work Plan (now `R`). It fails at UC-10 on the candidate and produces nothing after UC-09 on base. Pre-existing key-map drift, not executed past UC-10.
- **O-10** Wave 2 all-racks rendering: about 65 s busy after the Habitat Fell confirm under SwiftShader (shader compile/link); real GPU not measured.
- **O-11** `map-key.js:368-373` candidate rows still say soft gold / dashed green halos (out of fence).
- **O-12** history: the unredacted ledger line 1 remains in commit `f838455a`. Remove it with a squash merge.
- Still open from §5: O-3, O-5, O-7.

### 7.6 Ledger lines added in Repair 1

The last two lines of `routing-ledger.jsonl`: `event: redaction` (`dec-repair-wave2-stand-inspection-20261211-03`) and the Repair 1 `RETURNED` line.

## 8. Repair 2 (owner-authorised, single bounded pass, F-08 only)

Review: `INDEPENDENT-REVIEW-REPAIR1.md` on the review branch (`c9ac2598`), NEEDS CHANGES on F-08 only. Owner rulings: F-08 must be fixed and `IDLE_MS` restored to 30 s; F-04 is accepted as it is; F-06 and the out-of-fence items (`map-key.js`, `MultiApi.Habitat.cs`, UC-10 `W`→`R`) are deferred and untouched.

Repair code commit: `76248220a8800226fabdc6251d7d4a6deef25d7f` (parent `13126e56`). The handoff commit follows it.

### 8.1 Root cause

Every stand rebuild (selection, competitor tick, Crop / Habitat / Fell command, candidate list arrival) ran `currentBuild.dispose()` and then `buildStandScene()` (`adapter.js:617-623`, unchanged). The old build's `dispose()` released the forest-floor and relief-skin materials (`ccf-ground-moss`), the rack border and 10 m grid materials, every MG `LineBasicMaterial` / `LineDashedMaterial`, and the competitor-badge `ShaderMaterial`. Nothing else held their programs, so Three.js deleted them (`gl.deleteProgram`). The new build then created fresh copies, and the next draw recompiled and relinked those shaders, blocking in synchronous `getProgramInfoLog` / `getShaderInfoLog`. Repair 1's CPU profile put 132.6 s of 134.3 s CPU there, with the page busy for **66,279 ms** after the Habitat Fell confirm (UC-07) under ANGLE SwiftShader with all racks drawn.

### 8.2 Fix

The materials now belong to the mount, not to one build. Geometry is still rebuilt and released on every build.

- `geometry.js:1920` `createSharedPrimitives()` keeps a keyed per-mount cache (`sceneMaterials`). `sceneMaterial(key, create)` (`:1959`) returns the cached material or makes it once. `competitorBadgeMaterial` (`:1968`) is one shared badge `ShaderMaterial`. Both are disposed only in `primitives.dispose()` (`:1979`), on mount teardown, exactly once.
- Keys hold everything that shapes a material: focused or neighbour, the floor and moss texture `uuid`, and the line name, colour, opacity and dashed or solid. Nothing is cloned and nothing is mutated per build. The Inspect Stand fader already records and restores each shared material once (`turntable.js:1530`), and the inspection is detached (exact restore) before every rebuild.
- `geometry.js:6229`: the `buildStandScene()` helper uses the mount cache. A primitives object without it (a bare stub) keeps the old per-build ownership: the build releases those materials itself.
- Call sites in `geometry.js`:
  - floor `:6440`;
  - relief skin `:6511`;
  - rack border `:6582` (still `LineBasicMaterial`, solid);
  - grid `:6627`;
  - MG lines `:8087`;
  - `addLines` no longer disposes a material when a mark has no points (`:8073`);
  - badges get the mount material (`:8381`).
- `competitor-badges.js:119` adds `createCompetitorBadgeMaterial()`. With `options.material` (`:142`), a layer points `uMap` at its own atlas and lets go of it on dispose without disposing the shared material (`:199`). A standalone layer still owns and disposes its own material.
- The look is unchanged: solid unfilled candidate rings, no outer dashed ring, same border, floor and line colours and opacities (U30 asserts the border, floor and solid-line properties; screenshots below).
- `drive-ui-controls.mjs:100` sets `IDLE_MS` back to **30000**. UC-07 now measures and reports its busy time (`:315`, `uc07BusyMs` in the JSON).

### 8.3 UC-07 busy time (Habitat Fell confirm, 1920×1080, ANGLE SwiftShader, all 3 racks drawn)

| | Busy time (confirm click → page idle) |
|---|---|
| Before (Repair 1 HEAD `13126e56`, `evidence/repair1/logs/uc07-cpu-profile-diagnostic-1920x1080.log`) | **66,279 ms** (needed the 120 s bound) |
| After (Repair 2 `76248220`, `evidence/repair2/logs/drive-ui-controls-candidate-1920x1080.log`) | **5,642 ms** (30 s bound) |

The "before" figure comes from Repair 1's profile run, not a fresh run in this pass. No new CPU profile was captured after the fix; the timing comes from the driver.

### 8.4 Gates (inside `Tools/MultiRackSitkaP1Lab`, `/usr/bin/dotnet` SDK 8.0.133, node v26.15.0, `NODE_OPTIONS=--no-warnings`)

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** 0 warnings / 0 errors |
| `node build/2d-gate/module-graph.mjs` | **PASS** 41 modules, acyclic, 1 module script tag |
| wave2-stand-inspection | **PASS 18/0** |
| stage1-polish | **PASS 11/0** |
| candidate-cycling | **PASS 76/0** |
| time-safety-shortcuts | **PASS 52/0** |
| tutorial-s1-50yr | **PASS 21 assertion groups** |
| chapter2 | **PASS 52** |
| encyclopedia | **PASS 29/0** |
| inspect-focus | **PASS 8** |
| test-instand-inspection | **PASS 88** |
| test-camera-controls | **PASS 48** |
| crop-turntable | **PASS 48** |
| view25d-slice unit runner (`SKIP_DRIVE=1 run-view25d-slice-linux.sh`) | **PASS 30/0** (U01–U29 plus the new **U30**) |
| U21 test-competitor-badges | **PASS 25** (was 22; disposal assertion updated to the new ownership, +3 shared-material checks) |
| **U30 test-scene-material-reuse (new)** | **PASS 17**. On the HEAD `13126e56` versions of `geometry.js` / `competitor-badges.js` it **fails** at "disposing build 1 releases none of the ground, border, grid, line or badge materials" (`evidence/repair2/logs/u30-on-old-code.log`) |
| test-mg-units (parity) | 4 of 115 fail, the **same 4 as base** (GR-U01, asset crowns > H, SP-U14, UC-U10) |
| run-intro-race (`DOTNET=/usr/bin/dotnet CHROME=/usr/bin/chromium`) | **PASS 15/15** |
| drive-ui-controls, 1920×1080, `IDLE_MS` 30000 | **UC-01..UC-09: 12/12 PASS**, UC-07 busy **5,642 ms**. Whole run 12/1: UC-10 driver error `timed out waiting for batch quote shown` (accepted `W`→`R` debt, O-9). Server stopped cleanly |
| drive-wave2 `--repair1`, 1280×720 (rings + Stand Inspection) | **PASS 18/0, 0 fatal** (W0–W3, R1–R3); zero console / CSP / 404 / 5xx; server stopped cleanly |

U30 checks:

- Two consecutive builds of the same frame, in the adapter's dispose-then-rebuild order, draw with the same ground, border, grid, MG line and badge material instances, and none is disposed in between.
- A deselect rebuild and a reselect rebuild reuse the same materials.
- Per-build geometry is still released exactly once.
- Borders stay solid with unchanged colours and opacities, and the focused floor stays brighter than the neighbour.
- The mount's material set does not grow with rebuilds.
- Mount teardown releases every shared material exactly once.
- The stub fallback releases per-build materials.

### 8.5 Fence and hygiene

- `git diff --name-only 13126e56 HEAD` lists only allowed paths:
  - `src/Ui/multi/map/view25d/{geometry.js, competitor-badges.js}`;
  - `tests/view25d-management-graphics/drive-ui-controls.mjs`;
  - `tests/view25d-slice/{run-view25d-slice-linux.sh, test-competitor-badges.mjs, test-scene-material-reuse.mjs}`;
  - this handoff folder.
- Untouched: `adapter.js`, `scene.js` (none in this tree), `surround.js`, `map-key.js`, `src/Core/**`, `MultiApi*.cs` and `.p0ref`. `git diff --check f40a5102 HEAD`: clean.
- Grep for home-directory and mount paths over every added or changed line and over this handoff folder: 0 matches. Evidence logs mask the worktree as `<worktree>` and capability URLs as `/s/<capability>/`.
- Ports 33767, 43649 and 46593: free at the end. No server or browser left running.

### 8.6 Evidence (`evidence/repair2/`)

- `ui-controls-candidate-1920x1080.json` (UC-07 `uc07BusyMs` 5642, `idleBoundMs` 30000).
- `wave2-driver-repair2-1280x720.log` / `.json`, `w2-1280x720-events.json` (`[]`).
- `screenshots/` (256-colour): `candidate-rings-1280x720.png` (solid unfilled amber rings, no dashed outer ring), `inspection-after-add-to-fell-plan-1280x720.png` (inspection open, badges 1–5, floor, border and grid drawn).
- `logs/`:
  - build and module graph;
  - every Node suite, the view25d-slice unit runner, U30 on the old code and the intro race;
  - `drive-ui-controls-candidate-1920x1080.log`, `drive-wave2-repair2-1280x720.log`.

### 8.7 Open items after Repair 2

- **O-10: FIXED** (F-08). Real-GPU timing not measured; the per-rebuild program release is gone by construction, and U30 proves it.
- Still open, deferred by owner ruling: O-2 / F-04 (accepted), O-4 / F-06, O-9 (UC-10 `W`→`R`), O-11 (`map-key.js`), O-12, plus O-3, O-5 and O-7 from §5.
- Residual risk:
  - The mount cache keys floor materials by texture `uuid`, so a texture swap (procedural → decoded asset) adds one entry. The set is bounded (a few textures × focused / neighbour). The superseded entry stays until teardown; it is no longer drawn.
  - `surround.js` (out of fence) was not inspected for the same pattern.

### 8.8 Ledger

One line appended to `routing-ledger.jsonl`: `dec-repair2-wave2-stand-inspection-20261212-06`, state `RETURNED`.
