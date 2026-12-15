# Playtest camera, shortcuts and tutorial repairs, with roadmap v1.72

Implemented on `feat/multi-2d-playtest-controls-tutorial-fixes-20261214` and ready for independent review. Integration is pending.

| Ref | Commit |
| --- | --- |
| Base (`origin/integration/2d-sim`, verified live at dispatch) | `7c8ec57b0fe03e0c56a337804090c56b55d088b6` |
| Code, tests and roadmap | `6445be327f368a3f9617562f07b2f2b63bd90fac` |
| This handoff and `routing-ledger.jsonl` | the next commit |

Paths below are relative to `Tools/MultiRackSitkaP1Lab` unless they start with `Docs/`. No engine, save, Unity, package or asset change. Browser JS adds no forestry math: the only new number handling is display rounding (Quick-Mark %) and camera framing.

## Camera bounce-out: root cause

Clicking a tree outside the active rack runs `main.js chooseTree`. That calls `commitFocusArea`, which calls the renderer's `focusArea`. In `map/view25d/adapter.js`, `focusArea` always called `frameBounds` on the clicked tree's rack. That reset the zoom to 1, moved the target to the rack centre and recomputed the framing for that rack.

Builder mixed stands put their mature oak and beech on the outer racks, while the default active rack is Rack 1. A player's first oak or beech click was therefore usually a cross-rack click, and the camera "flung" out to frame that whole rack. I reproduced this in Chromium with the 3-Rack Mixed Showcase: a beech click in the third rack at zoom 1.953 dropped to zoom 1.0, and the target jumped about 5 m to the rack centre.

Fix: `focusArea(areaId, { keepCamera: true })` changes the active rack without moving the camera. Every tree-selection path passes it: map click, middle click, `chooseTree` (which also covers Tab and candidate picks), and `chooseJuvenile`. Deliberate rack changes are Q / E, the rack strip, the minimap and navigator racks. They still frame the new rack as before. A focus call made while a Stand Inspection is open never frames.

## Changes by requirement

**A1, steady camera.** `adapter.js focusArea` takes the `keepCamera` option, and `map/contract.js` documents it. `main.js` adds `commitFocusArea(areaId, keepCamera)` and `showArea(areaId, { keepCamera })`. Diagnostics expose `lastFocusArea`.

**A2, middle-click.** `middleInspectAt` now sends one of three requests:
- `{ inspecting: true }` when an inspection is open;
- the tree under the pointer;
- `{ hit: 'ground' }` with the selected tree.

`main.js handleInspectTreeRequest` turns these into the same toggle as I. The new `MIDDLE_CLICK_TRAVEL_PX` is 14. A middle press never moves the camera, so the wider allowance is safe. A wheel notch while the middle button is held is still swallowed. `mousedown`, `mouseup` and `auxclick` prevent the default for button 1. `pointerdown` is deliberately left alone, because cancelling it suppresses `mousedown`, and that is what stops Chromium's autoscroll.

**A3, T overhead.** Entering overhead sets the zoom once from the new pure helper `overheadFitZoom`. It fits the stand's footprint, as rotated by the kept compass direction, to the view with an 8% margin. The result is at least the angled fit and at most 2× (half the distance).

See the open issue below: on the stands tested, the fit lands at 1.19×, not 2×. A literal 2× would crop the stand.

**A4, predictable Stand Inspection.**
- **Open:** `openCropInspection` saves the working camera: target, angles, zoom, orbit distance and overhead flag. If a T snap is still animating, it saves the snap's end state. It always flies to the same close-up at the stand's 40° tilt, keeping the compass direction.
- **Close:** `finishCropInspection` puts the saved camera back exactly, including overhead and its orbit limit, instead of leaving the camera at the close-up.
- **Tab inside:** a retarget keeps the player's current tilt.
- **Removed:** the old `settleTargetOnGround` helper.
- **Diagnostics:** expose `inspectionRestore`.

**B5, context-aware right-click.**
- **Adapter:** the quick-mark request now carries `button`.
- **Decision:** the new pure `store.js rightClickMarkKind` picks Habitat while Habitat candidates are shown. With no switch on, it picks Habitat in the Habitat lens. Otherwise it picks Crop.
- **Dispatch:** `handleQuickMark` routes `button === 2` through that helper. C and H stay direct, and the 6 px right-drag threshold is unchanged.
- **Help text:** the `?` card rows for Right-click, Middle-click, C, I, T and Tab are updated, and so is the Controls lesson's right-click sentence.

**B6, Tab.**
- **Rules:** the new pure `candidate-cycling.js rackTabCycle` takes candidates from the active rack only and skips Crop and Habitat Trees. With one or no unmarked candidate left it is a no-op; it never falls back to other trees or racks. With no switch on, it uses the rack's Crop Trees.
- **One list:** `main.js tabCycleList` uses it in the stand view and inside Stand Inspection alike. The old "living trees inside inspection" and tutorial-only special cases are gone.
- **After a mark:** `stepThrough` continues along the rack from the just-marked tree, which has left the list, using its position.
- **No-op and reading:** both keep the key, so focus never walks off the map, and the player hears why. "Reading the candidates…" covers the re-read after every mark.
- **Guards:** the modal, dialog and typing guards are unchanged.

**C7, first Crop Tree in Rack 1.**
- **Lesson data:** steps 5–7 (`crop`, `competitors`, `mark`) carry `cropRackOnly: 1`.
- **Runner:** it writes `data-tutorial-crop-rack` on the step card.
- **Page:** `onCropRequest` handles the button, C and right-click. It refuses a new Crop Tree outside Rack 1 with the exact notice, shown as an in-page info alert and announced: "For this tutorial, please select a Crop Tree in Rack 1 so we can follow the steps in order."
- **Scope:** unmarking is never blocked. Free play, the Builder and every other step are unaffected.
- **Step 7 interpretation:** the dock numbers `mark` as step 7 and `crop` (the "Pick your first Crop Tree in Rack 1" card) as step 5. The guard covers 5–7, so either reading of "Step 7" is met.

**C8, Stage 1 draft-first ladder.** This is in `tutorial/lessons/01-reading-releasing.js`, `checks.js`, `runner.js` and `curriculum.js`.

| Step | Title | Completes when |
| --- | --- | --- |
| 10 `rack1-first-release` | Try the Fast Rhythm on One Tree | A Rack 1 Crop Tree has rivals queued during this step (`rack1CropsQueued` with `newSinceStepStart`). The step-7 rivals still in the draft do not count. |
| 11 `rack1-framework` | Finish Rack 1 | Four Rack 1 Crop Trees have rivals in the draft (new `rack1Draft` progress line). |
| 12 `rack2-thinning` | Carry Across to Rack 2 | Rack 2 has queued orders (`rack2FellsQueued`), by hand or by Extend Treatment. Extend Treatment's engine accepts pending marks as its sample. |
| 13 `thinning-execute` (new) | Review, Approve & Execute | Rack 1 released, Rack 2 executed and the Work Plan is empty. It carries the 20% guardrail caution. |

Supporting changes:
- **Auto-open removed:** the runner no longer opens the Work Plan after one tree (`openPlanAfterRelease` is gone).
- **Next-action cues:** steps 10–11 use a drafting-only cue that never points at Approve or Execute, and step 13 points at the plan.
- **Older saved progress:** `migrateDoneIf` covers players who already finished the first thinning.

**D9, Quick-Mark %.** `panels/work-plan.js` shows `fixed(projectedRemovalPercent, 1) + '%'`, so 38.123456 reads 38.1%. The engine value is untouched.

**D10, roadmap and dashboard.** `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` moves from v1.71 to v1.72:
- **Live on trunk:** the Tree Inspector Close-Up Portraits, the Six Playtest Fixes, the Small Playtest Tidy, Quick-Mark Parts 1 & 2, Beech Pass 5, Oak Pass 5, Sitka Pass 7 and this pass. The sunny-lighting pass, Task 2 and the Stage 1 ladder also move from active to live, because they are already on the base.
- **Active design:** the Mixed-age Stand Inspection visual overhaul (GPT-6.3 Astra prototype).
- **Queued housekeeping:** the per-species tree-bundle split (about 86 MB, below GitHub's 100 MB ceiling).
- **Housekeeping:** Quick-Mark leaves the parked list, and the changelog has a v1.72 entry.

There is no separate 2D-sim dashboard document in `git ls-files`. The only status file is an October reconciliation note. The roadmap's "Current State" and "Active & Queued" sections are the dashboard, and they are synced here.

## Tests changed or added

- **New tests:**
  - `tests/playtest-controls-tutorial/drive-controls-tutorial.mjs`: a Chromium smoke over CDP.
  - Pure tests p1–p5 in `tests/candidate-cycling` for overlay-scoped Tab, skipping marked trees, the no-op rule, position continuation and stand/inspection parity.
  - Checks W2-K07, W2-K09 to W2-K16 in `tests/time-safety-shortcuts`. They cover overlay Tab, the no-op and reading cases, Habitat Tab, the I toggle and middle-click, context right-click, the Step 7 guard (on all three routes, including the real button handler), the bounce-out root cause at unit level, and `overheadFitZoom`.
  - Two real-runner blocks in `tests/tutorial-s1-50yr/stages.test.mjs`: the draft-first ladder end to end, and the step-card guard attribute.
- **Updated to the new behaviour, not weakened:**
  - `quick-mark-ui` (rounded %), `stage1-polish` (P01, P05, P09), `chapter2` and `stages`: step list, new-check fixtures, action count 26 → 27, guardrail step.
  - `wave2-stand-inspection` (S1–S3, L4), the `tryQuickMark` hash and `test-mg-units` UC-U09: T now sets the zoom once.
  - `test-instand-inspection`: close now asserts an exact restore, including from overhead.
  - `drive-stage1-ladder.mjs` and `drive-playtest-fixes.mjs`: draft-first flow, new Tab rules, T zoom.
  - `drive-quick-mark-smoke.mjs`: rounded %.
  - The `showArea` probe anchor in `time-safety-shortcuts`.

## Verification

Run from `Tools/MultiRackSitkaP1Lab` with .NET SDK 8.0.133 (`global.json`, system `/usr/bin/dotnet`), Linux Node v26.15.0 (vite-plus install), `NODE_OPTIONS=--no-warnings`, Chromium 156.0.8078.79 and `CCF_ANGLE=gl`. Evidence (PNGs and browser event logs) is outside Git, in the durable CCF evidence tree on the Files drive (`Evidence/playtest-controls-tutorial-fixes-20261214/`); `<evidence>` below means that directory.

| # | Check | Command | Result |
| --- | --- | --- | --- |
| 1 | Clean Release build | `dotnet clean …; dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:UseSharedCompilation=false -nodeReuse:false` | PASS, 0 warnings, 0 errors |
| 2 | Module graph | `node build/2d-gate/module-graph.mjs` | PASS, 46 modules, acyclic, 1 module script tag (no new module) |
| 3 | Candidate cycling | `node tests/candidate-cycling/candidate-cycling.test.mjs` | 81 passed, 0 failed |
| 3 | Shortcuts, camera and guard units | `node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | 60 passed, 0 failed |
| 3 | Quick-Mark UI | `node --test tests/quick-mark/quick-mark-ui.test.mjs` | 7 passed, 0 failed |
| 3 | Scenario 1 stages and real runner | `node tests/tutorial-s1-50yr/stages.test.mjs` | 24 assertion groups passed |
| 3 | Stage 1 polish | `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 11 passed, 0 failed |
| 3 | Chapter 2 and shared tutorial | `node tests/tutorial-planting/chapter2.test.mjs` | 52 passed |
| 3 | Ladder checks | `node --test tests/tutorial-stage1-ladder/ladder.test.mjs` | 8 passed, 0 failed |
| 3 | Wave 2 Stand Inspection | `node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs` | 21 passed, 0 failed |
| 3 | Playtest-fix and tidy units | `node --test tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs tests/playtest-tidy/tutorial-restart.test.mjs` | 3 and 4 passed, 0 failed |
| 3 | Stand-view units | `SKIP_DRIVE=1 bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence>/slice` | 31 passed, 0 failed (including in-stand inspection at 93 and camera controls at 48) |
| 3 | Management-graphics units | `node tests/view25d-management-graphics/test-mg-units.mjs` | The same 4 failures as the base (GR-U01, asset crowns, SP-U14, UC-U10), confirmed on an external `git archive` of the base. UC-U09 updated and passing. |
| 4 | Chromium: Builder and Scenario 1 guard | `node tests/playtest-controls-tutorial/drive-controls-tutorial.mjs <evidence> 1280x720 1920x1080` | 14/14 at 1280×720 and 14/14 at 1920×1080 |
| 4 | Chromium: steps 10–13 | `node tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs <evidence>/ladder 1280x720 1920x1080` | 16/16 at each size (Extend Treatment at 1280, by hand at 1920) |
| 4 | Chromium: older playtest driver | `node tests/playtest-camera-rack1-recovery/drive-playtest-fixes.mjs <evidence>/playtest-fixes 1280x720` | 13/13 |
| 4 | Chromium: Quick-Mark smoke | `node tests/quick-mark/drive-quick-mark-smoke.mjs` | 4/4 |
| 5 | File fence | `git diff --name-only 7c8ec57b..HEAD` | PASS: only `src/Ui/multi/**`, `tests/**`, the roadmap and this handoff folder |
| 5 | Whitespace | `git diff --check` | PASS |
| 5 | Privacy | grep of added lines for home and media paths, the user name and email addresses | PASS, no matches |
| 5 | Pinned reference | `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, read-only and untracked |

What the Chromium smoke measured at both viewports:
- **A1:** a first click on a beech and then an oak in non-active racks left zoom 1.953, target and position unchanged, and switched the active rack.
- **A2:** a real middle press with a wheel notch and 3–4 px of drift opened the inspection on the tree under the pointer. A middle press on open ground, also with drift, closed it to the identical camera. A middle press on open ground inspected the selected tree, and I closed it.
- **A3:** T reached zoom 1.186 with every tree inside the view. The stand spanned 654 of 720 px and 981 of 1080 px vertically.
- **A4:** three Inspect presses (angled, angled, overhead) gave identical numbers: zoom 1.728 or 2.031 depending on viewport, 40° tilt and the same target. Every close restored the exact angled or overhead camera, and the overhead button state followed.
- **A5:** Tab visited only unmarked Crop candidates in the active rack and skipped a tree right after a right-click marked it.
- **A6:** right-click with Habitat candidates on marked a Habitat Tree.
- **B:** Scenario 1 refused a Rack 2 Crop Tree via C, right-click and the Crop Tree button. The exact notice was visible and no mark was made. A Rack 1 tree was then accepted.

Every page had zero console or page errors and no horizontal overflow, and every server shut down cleanly. Not run, as directed: `selftest.sh`, the full `2d-gate.sh`, Core.Tests, Phase1Save.Tests and Unity.

## Manual owner test steps

1. **Bounce-out:** open the Woodland Builder (Menu → Woodland → 3-Rack Mixed Showcase → Create). Zoom in two or three steps, then click a mature beech or oak on an outer rack that is not the focused one.
   - Expected: the camera does not move or zoom out. The Tree panel shows the tree, and the focused rack changes.
2. **Middle-click:** with a tree selected, middle-click it.
   - Expected: Stand Inspection opens at the angled close-up.
   - Then middle-click anywhere on the map. Expected: it closes and the view is exactly as before.
   - Then middle-click open ground. Expected: it inspects the selected tree again.
   - A slight wobble or wheel nudge during the click still counts. There is no browser autoscroll circle and no paste.
3. **T:** press R, then T.
   - Expected: a straight-down view where the woodland fills the screen.
   - Press T again to tilt back.
4. **Inspect consistency:**
   - Press I and note the view, then press I to close. Expected: the camera returns exactly.
   - Press I again. Expected: the same close-up.
   - Press T, then I. Expected: the same close-up as before.
   - Press I to close. Expected: you are back in overhead.
5. **Right-click and Tab:**
   - Turn on Show Habitat Candidates, press Tab and right-click. Expected: a Habitat Tree.
   - Turn on Show Crop Candidates, press Tab and right-click. Expected: a Crop Tree.
   - Press Tab again. Expected: the just-marked tree is skipped, and Tab never leaves the rack.
6. **Scenario 1:**
   - At "Pick your first Crop Tree in Rack 1", press E, select a Rack 2 tree and press C (or right-click, or use the button). Expected: the notice appears and nothing is marked.
   - Continue to step 10 and do one tree with Tab, C, 1–5 and Space. Expected: the lesson moves to Finish Rack 1, with no Work Plan pop-up and no Approve prompt.
   - Draft three more Rack 1 trees, then add Rack 2 (Q/E by hand, or Open Extend Treatment). Expected: Review, Approve & Execute appears.
   - Approve and execute once. Expected: Year 4 step.
7. **Quick-Mark:** in a Builder stand, Work Plan → Quick-Mark. Expected: the per-rack removal reads like 38.1%.

## Open issues and limits

- **T framing versus "halfway closer".** The brief asked for roughly half the distance of the old overhead fit, so the woodland fills the screen. With the compass direction kept, as the existing design requires, a 2× zoom crops these stands. The 3-Rack Builder stand already fills about 91% of the height at 1.19×. I kept the footprint fit, capped at 2×, so the whole woodland stays in view. Small stands get up to 2×.
  - Owner decision needed: if a tighter view is wanted, either accept some cropping (raise the floor toward 2×) or turn the overhead view so the stand's long side runs along the screen's width. That turn would give about 1.9× here but changes north-up orientation.
- **Inspection tilt.** Stand Inspection now always opens at the stand's 40° tilt, the angle most players already saw from the default view. The design fallback of 62° from straight down was used only when opening from overhead. One fixed value was required for predictability.
- **Step 10 copy now names Show Crop Candidates.** Under the new Tab rule, Tab with no switch on reviews existing Crop Trees only. The old "no overlay needed" assertion is therefore replaced.
- **Stale browser driver.** `tests/wave2-stand-inspection/drive-wave2.mjs` already references Stage 1 step ids that no longer exist on the base (for example `wave1`). It was not updated or run here.
- **What the browser runs used.** They used one preset (3-Rack Mixed Showcase) and the Scenario 1 starter. Single-rack focus (M) and stands with eight racks were exercised only in unit tests.
- **Not done here.** There is no Edge run, no performance sweep, no screenshot review beyond the evidence PNGs, and no Unity or integrated qualification. Independent review and the merge remain with coordination.
