# Independent Review — MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201

| Item | Value |
|---|---|
| Task ID | `MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201` |
| Coordinator decision | `D-TUTFLOWFIX-20261201` |
| Base SHA | `91ea2a666d112c2e9a568bbe40f6dc9aafcebf56` (`origin/integration/2d-sim`) |
| Candidate SHA | `db89557adb0a1d20dc35284ed8e583d1adc0be63` (`origin/feat/multi-2d-tutorial-intro-flow-fix-20261201-v1`, confirmed pushed HEAD) |
| Review workspace / branch | `/media/jer/Files/CCF-Multi-2D-TutorialFlowFix-Review-20261201` / `review/multi-2d-tutorial-intro-flow-fix-20261201-v1` |
| Review evidence folder | `/home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201/review` |
| Implementer | Claude Opus 5.5 (separate context) |
| Toolchain observed | `.NET SDK 8.0.133` (`global.json`), `Node v26.14.0`, `/usr/bin/chromium` (`Chromium 156.0.8078.79 for Linux Mint`; Microsoft Edge is not installed on this Linux host, substitution recorded) |

---

## 1. Reproduction commands and exact results

All commands were executed independently from the clean review worktree `/media/jer/Files/CCF-Multi-2D-TutorialFlowFix-Review-20261201` at `db89557adb0a1d20dc35284ed8e583d1adc0be63`.

| # | Check | Command | Exact Result |
|---|---|---|---|
| 1 | Pushed candidate & fence | `git rev-parse HEAD origin/feat/multi-2d-tutorial-intro-flow-fix-20261201-v1 origin/integration/2d-sim` + Python prefix check over `git diff --name-status 91ea2a666d112c2e9a568bbe40f6dc9aafcebf56..HEAD` | Candidate matches pushed HEAD (`db89557adb0a1d20dc35284ed8e583d1adc0be63`); base matches `origin/integration/2d-sim` (`91ea2a666d112c2e9a568bbe40f6dc9aafcebf56`). **7 changed paths: 7 IN, 0 OUT, 0 new `.js` under `src/`.** Zero forbidden paths touched. |
| 2 | Owner lesson copy & registration | Node ESM import comparing `91ea2a66:.../lessons/01-reading-releasing.js` vs candidate `LESSON` (`title`, `blurb`, `intro`, and all 13 steps' `prompt`/`note`/`how`/`why`) + inspection of `MultiRoutes.cs` & `SitkaP1.Ui.csproj` | `OWNER_COPY_IDENTICAL: true steps: 13 13`. All 9 tutorial `.js` modules remain explicitly registered in `MultiRoutes.cs` (lines 84–92) and `SitkaP1.Ui.csproj` (lines 53–61); no new `.js` module added under `src/`. |
| 3 | P0 Core ref + Release build | `cd Tools/MultiRackSitkaP1Lab && ./build/build-p0-core-ref.sh && dotnet --version && dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | Clean worktree required `./build/build-p0-core-ref.sh` first (git-ignored `.p0ref/SitkaLab.Core.dll`, `sha256=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`). `dotnet --version` printed **`8.0.133`**. Release build succeeded: **`0 Warning(s), 0 Error(s)`** (`12.60s`). `git status --short` remained empty. |
| 4 | Module graph gate | `cd Tools/MultiRackSitkaP1Lab && node build/2d-gate/module-graph.mjs` | **`MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag`** (same 26 modules as base). |
| 5 | Acceptance driver (headless Chromium 156) | `cd Tools/MultiRackSitkaP1Lab && node tests/tutorial-flow-fix/drive-tutorial-flow.mjs /home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201/review` | **`OVERALL: PASS (122 passed, 0 failed)`** (1920×1080: 61/0; 1280×720: 61/0; exit 0). All 6 `review/*-events.json` files are `[]` (zero console/CSP/404/load errors). Log: `review/drive-tutorial-flow.log`. |
| 6 | Screenshots (inspected visually) | Visual review of `intro-page1-1920x1080.png` and `crop-release-step-advanced-1920x1080.png` (both implementer evidence root and freshly captured `review/` copies, verified `1920 x 1080` PNG) | `intro-page1-1920x1080.png`: clean Page 1 of 3 modal ("What is continuous-cover forestry?", `PAGE 1 OF 3`, 4 bullets, `Next` focused, no `Back`, no start choices, `Rack 1`/`Rack 2`, zero layout breakage). `crop-release-step-advanced-1920x1080.png`: shows Step 8 of 13 (`Advance 4–5 years`), 6 Crop Trees marked across both racks, `Work Plan 0`, Then vs. Now (`Crop Trees: 1 -> 6`, `Living trees: 288 -> 280`, no `"null"` text), Learn-menu intro link. **Note:** because it is captured after advancing to `advance1`, no live progress line is visible in the screenshot (see F-02). |
| 7 | Mandatory G2 regression gate (`tests/ui-smoke-multiarea.sh`) | `cd Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -v q && DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh /home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201/review/ui-smoke-check` | **`OVERALL: FAIL (299 passed, 1 failed)`** (exit 1). **`FAIL J99`**: `TypeError: dialog.insertBefore is not a function` at `runner.js:457:44` (`initTutorial`) called from `main.js:1728:3` during module evaluation. Evidence: `review/ui-smoke-check/ui-smoke-multiarea.txt`. See **F-01 [BLOCKER]**. |

### Changed paths verified (`git diff --name-status 91ea2a66..HEAD`)

1. `A Docs/Handoffs/MultiRack-Simulation-20261201/tutorial-flow-fix/IMPLEMENTATION-HANDOFF.md`
2. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js`
3. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js`
4. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
5. `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js`
6. `A Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
7. `A Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/harness.mjs`

---

## 2. Driver audit & root-cause verification

### Driver assertion quality (`drive-tutorial-flow.mjs` & `harness.mjs`)

The driver assertions are **substantive and non-vacuous**:
- Real browser input is used throughout (`Input.dispatchMouseEvent` on unobstructed `#crowns [data-tree-id] circle.crown` centers verified via `document.elementFromPoint`, real checkbox/button clicks, real `Escape` key dispatch, real `Page.reload`).
- `expectedRelease()` queries `api/multi/view` directly from the running server to build an independent engine oracle for `crops` and `fells`, then checks the live DOM `[data-tutorial-progress]` values against that oracle after each mark, add, and batch execution.
- It explicitly tests the **negative case** (`runSingle` lines 274–280): 4 Crop Trees with only 3 chosen removals keeps both the DOM (`domStep() === 'wave1'`) and stored state (`activeStepId === 'wave1'`) on `wave1`.
- `runMulti` explicitly exercises the base stall path: Batch 1 executes during `wave1` (verifying felled trees remain counted in `chosenFellIds`), Batch 2 executes releases for trees 4 and 5 *before* they are marked as Crop Trees, and marking the 4th Crop Tree after the last execution advances past both `wave1` and `execute1` to `advance1` with `workRevision` unchanged.
- `pageProblems()` captures uncaught exceptions, `console.error`/`assert`, `Log.entryAdded` errors and CSP strings, HTTP 404/5xx, and non-canceled load failures.
- Minor narrow spots are recorded in **F-04**.

### Root-cause assessment

The implementer's root-cause analysis in `IMPLEMENTATION-HANDOFF.md` is **well-supported by `repro-base-*.log` and `repro-fixed-*.log`** and the fix is minimal and clean (barring F-01):
- Base `wave1` used only `cropTreeCountAtLeast {min: 4}` (`01-reading-releasing.js`), jumping prematurely to `execute1` at the 4th Crop mark (`repro-base-single.log` line 8).
- Base `execute1` captured its `workRevision` baseline and began latching `quoteShown` only when `execute1` activated. Any execution performed before the 4th Crop mark (`repro-base-releasefirst.log` lines 10–12) left `execute1` permanently stalled (`"crops":4, "pending":0, "approved":false, "workRev":2`).
- Failing to reproduce a stall while the `wave1` card itself remained displayed **weakens certainty slightly** (the exact click sequence of the owner's session was unavailable), **but does not invalidate the diagnosis or fix**. In the fullscreen UI, players work in the Tree/Work Plan tabs and return to Learn after marking and executing; hitting the `execute1` stall with an empty Work Plan (or seeing no progress feedback on `wave1`) is directly consistent with the playtest symptom, and the implementer documented the unconfirmed aspect honestly instead of fabricating a match.

---

## 3. Explicit answers to judgement questions (a)–(g)

- **(a) 3-page intro fidelity and acceptance criteria:** **Yes.** Compared against `origin/main:Assets/ForestPrototype/UI/ScenarioOneOnboardingCopy.cs` and `specs/scenario-one-three-page-onboarding-v1/spec.md`, `INTRO_PAGES` in `curriculum.js` is a faithful plain-language adaptation (not copied verbatim, not invented): Page 1 explains CCF generically without Scenario One or species specifics; Page 2 presents the exact 5-step repeating cycle (`<ol>`) without key prompts; Page 3 truthfully adapts the scenario page to this 2D 2-rack Sitka plantation, bird's-eye map, Work Plan, and the three requested actions (**Start Guided Tutorial**, **Just Show Me the Controls**, **Explore on My Own**). Back/Next, `Page 1/2/3 of 3`, no lesson entry before Page 3, `"rack"` wording with zero `"lane"`/`"area"`, Learn-menu revisit (`#tutorial-intro-open`), Learn re-opening when `opening === null`, zero JS forestry/financial arithmetic, no save-schema change, and zero console/CSP/404 errors are all satisfied.
- **(b) Engine-only advance on the release step:** **Yes.** `cropTreesMarkedAndReleased`, `workPlanEmpty`, `fellExecutedSinceBaseline`, `quoteShown`, and `progressFigures` read only engine-authoritative fields from the newly published server frame (`woodlandSummary.cropTreeCount`, `view.pending`, `view.approved.orders`, `view.events[].areas[].fells` filtered by `workRevision > baseline.workRevision`, `economy.activeQuote`/`approvedQuoteFrozen`). Trees are deduplicated by `areaId + '/' + treeId`; display labels (`R<n>-<num>`), draft ticks, lens, pane, hover, and DOM state are never read. Baselines invalidate on `sessionId` change.
- **(c) Is `minCrop: 4, minFells: 4` an acceptable tutorial calibration or a fidelity defect?** **Acceptable tutorial calibration (not a fidelity defect).** It does technically allow a player to mark 4 Crop Trees and choose 4 removals around only 1–2 of them (and with 2 removals per tree, `fells >= 4` is already satisfied after Crop Tree 2, so `wave1` still transitions to `execute1` on the 4th Crop mark as seen in `repro-fixed-single.log` line 8). However, `MultiAreaWorkOrder` carries no structured `cropTreeId` reference (only free-text `reason`), and both Core edits and fabricating/parsing a label join were explicitly forbidden. The UI honestly reports two engine-true counts (`Crop Trees marked: N of 4` and `Trees chosen to fell (in the Work Plan or already felled): M of 4`) with guidance `"Aim for 1–2 trees to fell around each Crop Tree."` (See **F-05**.)
- **(d) Later steps (`wave2`, `wave3`, `advance`, `compare`), latched quote, and `workPlanEmpty` blocking risk:** **No breakage to later steps or latched quotes, and `workPlanEmpty` cannot permanently block a legitimate player.** `wave2`, `wave3`, `advance1`, `advance2`, `compare1`, `finalReview`, and all pre-existing checks are unchanged; `baselineFrom` is set only on `execute1`, so `checkBaselineOf()` and inherited latching are no-ops for all other steps. On `execute1`, Core Work Plan execution is atomic (no partial execution of one plan). A refused execution leaves `view.approved` non-null (correctly holding `execute1` until resolved or cancelled), and multi-batch pending orders keep `workPlanEmpty` false while the progress card explicitly tells the player `Trees still waiting in the Work Plan: N` and `Work Plan carried out in this wave: yes ✓`. Every non-empty state is recoverable via Execute, Remove, or Cancel.
- **(e) `opening: 'none'` suppression & `persistence.js` compatibility:** **Yes.** `persistence.js` is byte-identical to base (`0` diff lines) and continues to validate `OPENING_NONE_PROGRESS` (`{schemaVersion:1, opening:'none', activeLessonId:null, lessons:{}, simplifyOverride:false}`) from `tests/shared/tutorial-opening.mjs`. Both `maybeOpenOpening()` and the Learn click handler gate on `progress.opening === null`, verified across page reload in `drive-tutorial-flow.mjs`.
- **(f) Regression risk from the Then vs. Now `"null"` fix:** **None.** `runner.js:284-285` now passes the caution `<p>` to `box.replaceChildren(...)` only when `view.sessionId !== snap.identity.sessionId`, preventing WebIDL stringification of `null` into a literal `"null"` text node. Both same-session and cross-session paths are clean.
- **(g) Implementer's declared gaps (`tests/tutorial-part1-ui`, stale spec table, untested keyboard/SR):** **Documented follow-ups, NOT blockers for this candidate.** `tests/tutorial-part1-ui/` and `specs/` were outside the implementer's authorized file fence; respecting the fence was mandatory. Keyboard Tab order and screen-reader announcements use standard native `<dialog>.showModal()`, `<button>`, `focusIntro()`, and `aria-live="polite"`, and are reasonable follow-up verification items. (One minor inaccuracy in the handoff's note on `group3` is logged in **F-03**.)

---

## 4. Numbered findings

### F-01 [BLOCKER] — `runner.js:457` uses `dialog.insertBefore(...)`, breaking mandatory G2 gate `tests/ui-smoke-multiarea.sh`

- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:457`
- **Evidence:**
  - `main.js:1728` calls `initTutorial()` unconditionally during module evaluation.
  - `runner.js:457` calls `dialog.insertBefore(el('div', { id: 'tutorial-intro-body' }), byId('tutorial-opening-actions'))`.
  - The DOM stand-in in `Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh` (`FakeNode`/`FakeElement`, lines 1251–1404) implements `append`, `replaceChildren`, `prepend`, `cloneNode`, `querySelector`, `querySelectorAll`, `showModal`, `close`, and `focus`, **but does NOT implement `insertBefore`**. (Notably, `runner.js:75-76` already explicitly notes this exact DOM stand-in compatibility requirement for `setFlagAttribute`.)
  - `Tools/MultiRackSitkaP1Lab/build/2d-gate.sh:648-672` runs `tests/ui-smoke-multiarea.sh` as a mandatory Stage G2 integration gate.
  - **Live reproduction** (`DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh /home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201/review/ui-smoke-check`):
    ```text
    FAIL J99 the page witness ran to the end (exit 1) with nothing on stderr
        http://127.0.0.1:43327/s/<capability>/multi/tutorial/runner.js:457
          if (!byId('tutorial-intro-body')) dialog.insertBefore(el('div', { id: 'tutorial-intro-body' }), byId('tutorial-opening-actions'));
                                                   ^
        TypeError: dialog.insertBefore is not a function
            at initTutorial (http://127.0.0.1:43327/s/<capability>/multi/tutorial/runner.js:457:44)
            at http://127.0.0.1:43327/s/<capability>/multi/main.js:1728:3
    OVERALL: FAIL (299 passed, 1 failed)
    ```
- **Required fix (strictly inside the existing `runner.js` fence):** Replace `dialog.insertBefore(...)` with `replaceChildren(...)` using the three existing static children in `multi.html:1333-1335` (`tutorial-opening-title`, `tutorial-opening-actions`, `tutorial-opening-note`), e.g.:
  ```js
  if (!byId('tutorial-intro-body')) {
    dialog.replaceChildren(byId('tutorial-opening-title'), el('div', { id: 'tutorial-intro-body' }),
      byId('tutorial-opening-actions'), byId('tutorial-opening-note'));
  }
  ```
  Then re-verify both `tests/ui-smoke-multiarea.sh` (confirming `J99` and `OVERALL: PASS`) and `tests/tutorial-flow-fix/drive-tutorial-flow.mjs`.

### F-02 [MINOR] — Neither screenshot captures the rendered live progress indicator inside `wave1` or `execute1`

- **Location:** `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs:305-308`; `crop-release-step-advanced-1920x1080.png`
- **Evidence:** Visual inspection of both the implementer's and review's `crop-release-step-advanced-1920x1080.png` (`1920 x 1080`) confirms the screenshot is taken *after* `wave1` and `execute1` have both completed, showing Step 8 of 13 (`Advance 4–5 years to let the woodland respond.`), which has no `progress` block. While DOM assertions in `drive-tutorial-flow.mjs` verify `data-tutorial-progress` during `wave1` and `execute1`, no visual screenshot verifies the rendered styling/alignment of the progress list inside `.tutorial-step`. Capturing an additional in-progress screenshot during `wave1` (e.g. at 3 of 4 Crop Trees) would close this visual evidence gap.

### F-03 [MINOR] — `IMPLEMENTATION-HANDOFF.md` §7 item 1 misstates impact on `tests/tutorial-part1-ui` `group3`

- **Location:** `Docs/Handoffs/MultiRack-Simulation-20261201/tutorial-flow-fix/IMPLEMENTATION-HANDOFF.md:129`
- **Evidence:** The handoff states `group3` "should be unaffected" (reasoning only about its `wave1` removal count). However, `tests/tutorial-part1-ui/drive-tutorial-part1.mjs:646-651` (`openGuided`, used by `group3`) immediately clicks `[data-tutorial-opening="guided"]` on Page 1 without clicking `#tutorial-intro-next` twice, so `group3` will also fail until `tests/tutorial-part1-ui/` is updated in a follow-up.

### F-04 [MINOR] — Secondary intro paths and `fells` text formatting not covered in `drive-tutorial-flow.mjs`

- **Location:** `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs:183, 247-249`
- **Evidence:**
  1. `checkWaveProgress()` checks `got.crops.text.startsWith(...)` and `got.fells.value`/`target`, but does not assert `got.fells.text` formatting.
  2. `runIntro()` tests reopening the intro when `opening === null` via `[data-pane-button="learn"]`, not the top-bar `#learn-open` button (though both are bound in the same loop at `runner.js:462`).
  3. The new `!alreadyStarter` guard in `runner.js:530` (reopening from Learn and clicking `Start Guided Tutorial` while already in the starter woodland without recreating it) is not exercised by the driver.

### F-05 [NOTE] — `wave1` threshold calibration (`minCrop: 4, minFells: 4`) and early `wave1 → execute1` transition with 2+ competitors per tree

- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:8`
- **Evidence:** Because `MultiAreaWorkOrder` has no Crop Tree link, `minFells: 4` counts distinct chosen trees across the woodland rather than per Crop Tree. When a player adds 2 competitors per tree (as in `repro-fixed-single.log`), `fells` hits `4 of 4 ✓` at Crop Tree 2 and `wave1` still transitions to `execute1` as soon as Crop Tree 4 is marked (before Crop Tree 4's competitors are added). Because `execute1` still permits adding competitors for Crop Trees 4–6 before approving and executing, this is non-blocking and an acceptable calibration under the engine contract.

### F-06 [NOTE] — Save/Load mid-`wave1` resets session-scoped baseline

- **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:85-89, 565-570`
- **Evidence:** Loading a saved game creates a new `sessionId`, causing `runner.js` to re-capture `wave1`'s baseline at the loaded `workRevision`. Any trees already felled in an earlier batch before the Save/Load will no longer satisfy `event.workRevision > baseline.workRevision` in `chosenFellIds`, and `execute1` will fall back to its own baseline. Consistent with existing `wave2`/`wave3` session-scoped baseline behaviour.

### F-07 [NOTE] — Pre-existing `#tutorial-prompt` clipping behind top-right status pill (outside fence)

- **Location:** `crop-release-step-advanced-1920x1080.png` (top right, below `Avg DBH 20.1 cm · BA 56.6 m²/ha`)
- **Evidence:** The floating `#tutorial-prompt` pill is partially clipped beneath the top-right status bar at 1920×1080. This is pre-existing `multi.css` styling outside the task fence and not caused by this candidate.

---

INTEGRATION DECISION: NEEDS CHANGES
