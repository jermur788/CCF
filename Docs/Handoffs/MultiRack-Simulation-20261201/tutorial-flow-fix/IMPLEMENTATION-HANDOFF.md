# Implementation handoff — Tutorial 1 opening introduction + "Mark & release 4–6 Crop Trees" flow fix

| Item | Value |
|---|---|
| Task | `MULTI-2D-TUTORIAL-INTRO-FLOW-FIX-20261201` (coordinator decision `D-TUTFLOWFIX-20261201`) |
| Implementer | Claude Opus 5.5 (`claude-opus-5-5`), sole writer on the lane |
| Worktree / branch | `/media/jer/Files/CCF-Multi-2D-TutorialFlowFix-20261201`, `feat/multi-2d-tutorial-intro-flow-fix-20261201-v1` |
| Base | `91ea2a666d112c2e9a568bbe40f6dc9aafcebf56` (`origin/integration/2d-sim`) |
| Status | Implemented and verified in headless Chromium. **Not merged. Not independently reviewed yet. Unity not used (not required).** |
| Evidence folder | `/home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201` |

## 1. Stuck step: root cause, evidence and fix

### What I could and could not reproduce

Jeremy's own session (save, browser storage, exact click order) was not available. I reproduced the reported path — about 6 Crop Trees, 1–2 competitors added around each, Work Plan approved and executed — on the base build in real Chromium, in three orderings. The probe that drove it is saved as `probe.mjs` in the evidence folder; its logs are `repro-base-*.log` and `repro-fixed-*.log`.

| Ordering on the **base** build | Observed result |
|---|---|
| Mark each Crop Tree, then add its competitors; one execution at the end (`repro-base-single.log`) | Advances, but too early: the step jumps to `execute1` the moment the 4th Crop Tree is marked, before any of its competitors are chosen (`crop 4 … "domStep":"execute1" … "pending":6`). |
| Same, executing after Crop Trees 2, 4 and 6 (`repro-base-multi.log`) | Advances. |
| Release first, mark later: for Crop Trees 3 and 4 the competitors were added, approved and **executed before** the tree was marked as a Crop Tree (`repro-base-releasefirst.log`) | **Stalls for good.** After the 4th Crop mark the tutorial sits on step 7 with `"crops":4, "pending":0, "approved":false, "workRev":2`. There is nothing left to approve or execute, so the step can never finish. |

So the hard stall I observed happens on the hand-off between the "Mark & release" step (`wave1`) and the next step (`execute1`). I did **not** observe a base case where `wave1` itself stayed active after 4 Crop Trees had been marked. If Jeremy's stall truly happened with "Mark & release…" still showing, its exact trigger is unconfirmed (for example, a woodland that failed the starter check would show "This lesson uses its own small starter woodland" instead).

### Root cause (in `checks.js` + `lessons/01-reading-releasing.js` + `runner.js`)

The "mark and release" work was split over two checks that each read only half of it, with baselines that did not line up:

1. `wave1` used `cropTreeCountAtLeast {min: 4}` only. It never looked at releases. It finished on the 4th Crop **mark**, whatever had been released, and its card only said "Waiting for this to happen in the woodland…".
2. `execute1` needed `quoteShown` **latched while execute1 was active** plus `fellExecutedSinceBaseline`, and that baseline was captured **when execute1 began**, that is, at the moment of the 4th Crop mark (`runner.js` `activateStep` → `captureBaseline`).
3. So any release the player approved and executed **before** their 4th Crop mark (multi-batch play, or "release first, then mark") counted for neither step. `execute1` waited for a *new* execution and a *new* quote. With an empty Work Plan, neither could come.

Display labels (`R<n>-<num>`) versus engine IDs were **not** a cause. The old and new checks read only engine counts and IDs, never labels.

### Fix

- **`wave1` now checks marks and releases together, in any order** — new `cropTreesMarkedAndReleased {minCrop: 4, minFells: 4}`. It passes when the C# woodland summary reports at least 4 Crop Trees **and** at least 4 distinct trees have been chosen to fell. A tree counts if it is pending, in the approved plan, or recorded as felled by a work event after the step began. Trees are counted by engine identity `areaId/treeId`, never by label.
- **`execute1` carries `wave1`'s baseline** (new lesson field `baselineFrom: 'wave1'`, read by `checkBaselineOf()` in the runner). It passes when:
  - a quote was seen at some point since wave1 began (the latch is now also recorded while `wave1` is active);
  - a fell was executed since wave1 began;
  - the plan is empty (new `workPlanEmpty`: no pending Fell and no approved, unexecuted plan).
  
  Work already approved and executed during wave1 therefore counts. The step still waits while chosen fells remain unexecuted, so the tutorial never moves on with work still sitting in the plan.
- If the earlier baseline belongs to another session (a new woodland or a Load), the step falls back to its own baseline, exactly as before.
- After a step completes, the runner queues one more render. The next step is then checked against the same engine state straight away, so it finishes immediately if its work is already done.
- **What it never reads:** draft ticks, lens, pane, hover or any other UI-only state. Checks still run only on the engine view that `main.js` has just published (`tutorialAfterRender`).

Verified (fixed build, same probe): the release-first path now ends `"domStep":"advance1"` with `workRev` unchanged at 2. No extra execution is needed (`repro-fixed-releasefirst.log`).

### Live progress indicator (inside the step card)

- **During `wave1`:**
  - `Crop Trees marked: N of 4` (from `woodlandSummary.cropTreeCount`)
  - `Trees chosen to fell (in the Work Plan or already felled): M of 4` (a ✓ appears once a target is met)
  - the note: "Aim for 1–2 trees to fell around each Crop Tree."
- **During `execute1`:**
  - `Trees still waiting in the Work Plan: N`
  - `Work Plan carried out in this wave: yes ✓ / not yet`
- Every figure comes from `progressFigures()` in `checks.js`. The lines carry `data-progress-key` / `data-value` / `data-target` attributes so tests can read them.

**Deliberate wording deviation:** the brief's example is "Crop trees with competitors marked/released: 3 of 4". The engine cannot express that honestly. `MultiAreaWorkOrder` has no Crop Tree reference, and the only link is the free-text `reason`. So I show two engine-true counts instead of fabricating a per-tree join. For the same reason the check cannot prove each Crop Tree got its own release. The 4-removal minimum comes from the owner's copy (4–6 Crop Trees, "1–2 main competitors around each"). It is a **tutorial calibration**, not an engine rule.

## 2. Three-page opening introduction

- **Source:** read-only from `origin/main` — `Assets/ForestPrototype/UI/ScenarioOneOnboardingCopy.cs` and `specs/scenario-one-three-page-onboarding-v1/spec.md`. The copy is adapted for the 2D bird's-eye rack simulator in plain words, not copied verbatim.
- **Where it lives:** `INTRO_PAGES` in `curriculum.js`. The Scenario One page 3 (Oak/Beech establishment) is replaced with this tutorial's 2-rack Sitka spruce plantation, the map and Work Plan, and repeated thinnings.
- **Page 1 — "What is continuous-cover forestry?"** Keep cover; selective harvesting; natural regeneration; mixed ages and sizes.
- **Page 2 — "How it works over time":** observe → choose Crop Trees → make space → encourage young trees → review and repeat.
- **Page 3 — "What happens in this woodland":** the plantation, then **Start Guided Tutorial**, **Just Show Me the Controls**, **Explore on My Own**. The stored keys `guided` / `controls` / `none` are unchanged.
- **Back / Next and focus:** Back appears on pages 2–3, Next on pages 1–2, with "Page 1 of 3" / "Page 2 of 3" / "Page 3 of 3". Focus moves to Next, or to the first choice on page 3.
- **No lesson before page 3:** none starts until a page-3 choice is made.
- **When it appears:**
  - automatically on first open (`opening === null`);
  - from **Learn** (tab or top-bar button) while no choice has been recorded, for example after closing it with Escape;
  - at any time from the new Learn-menu entry "New to continuous-cover forestry? **Read the introduction**".
- **Rendering:** into the existing `#tutorial-opening` dialog with `el()`. One body `div#tutorial-intro-body` is inserted between the existing title and actions. `multi.html` and `multi.css` are unchanged, and only existing classes are used (`eyebrow`, `small-note`, `actions`, `primary`, `secondary`, `tutorial-opening-choice`, `link-button small-link`).
- **Starter woodland kept:** choosing Start Guided Tutorial while already in the starter woodland (for example on a revisit) no longer re-creates it.
- **Stored progress untouched:** `opening: 'none'` (the shared `tests/shared/tutorial-opening.mjs` seed) still keeps the dialog closed. `persistence.js` is unchanged. The page number is held in memory only, so there is no save or schema change.

## 3. Also fixed (pre-existing, inside the fence)

`renderThenNow` called `box.replaceChildren(heading, table, caution)` with `caution === null`. The browser printed that as the literal text **"null"** under the Then vs. Now table (visible in an early screenshot). It now passes the caution only when it is shown. The driver now asserts the Learn pane contains no "null", "undefined" or "NaN".

## 4. Files changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js` | `chosenFellIds`, `cropTreesMarkedAndReleased`, `workPlanEmpty`, `progressFigures` |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js` | `wave1` / `execute1` check specs, `progress`, `baselineFrom`. Lesson copy is byte-identical (checked by importing base and new modules and comparing title, blurb, intro and every prompt/note/how/why: `identical: true`). |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js` | `INTRO_PAGES`, new CHROME strings, new opening-choice labels, Learn-menu intro entry |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` | intro pager, carried baseline and latch, progress rendering, follow-up render after a step completes, Then vs. Now "null" fix |
| `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/harness.mjs` | new: server + Chromium CDP harness |
| `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs` | new: acceptance driver |
| this handoff | new |

No new `.js` module was added under `src/` (the two new `.mjs` files are test-only). No route, csproj, HTML, CSS, Core or save change.

## 5. Gate matrix

| # | Gate | Command | Result |
|---|---|---|---|
| 1 | Release build, SDK 8.0.133 | `cd Tools/MultiRackSitkaP1Lab && dotnet --version && dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `8.0.133`; **0 warnings, 0 errors** |
| 2a | Module graph | `node build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS: 26 modules, acyclic** (same 26 as base) |
| 2b | Fence | `git diff --name-only 91ea2a666d112c2e9a568bbe40f6dc9aafcebf56..HEAD`, each path matched against the four writable prefixes | **All IN, 0 OUT** (7 paths) |
| 3 | Acceptance driver (headless Chromium 156) | `node tests/tutorial-flow-fix/drive-tutorial-flow.mjs /home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201` | **OVERALL PASS — 122 passed, 0 failed** (1920×1080: 61/0; 1280×720: 61/0). Exit 0. Log: `drive-tutorial-flow.log` |
| 3a | Intro gate (both viewports) | mode `intro` | Page 1 → 2 → 3 with Back. No lesson before page 3. Every page fits the viewport, no horizontal scroll. Text has "rack", zero "lane" / "area". Escape → Learn reopens it. Explore on My Own records `none`. Learn-menu revisit walks all 3 pages again. Closed after reload. 0 console / CSP / 404 errors. |
| 3b | Single-batch release (both viewports) | mode `single` | 6 Crop Trees with 1–2 removals each; progress matched the engine after every mark and add. 4 Crop Trees with only 3 removals **did not** advance. One execution → `wave1` + `execute1` completed → step "Advance 4–5 years". 0 errors. |
| 3c | Multi-batch release (both viewports) | mode `multi` | Two executions. The 4th Crop mark lands **after** the last execution (the base stall path). Advances to "Advance 4–5 years" with `workRevision` unchanged. 5th Crop Tree marked afterwards; Learn pane clean. 0 errors. |
| 4 | Screenshots | from the driver at 1920×1080 | `intro-page1-1920x1080.png`, `crop-release-step-advanced-1920x1080.png` (in the evidence folder) |
| — | Root-cause before/after | `UI_DLL=<base or fixed dll> node probe.mjs releasefirst/single/multi` | base `releasefirst`: **stalls** on `execute1` with 0 pending. Fixed: reaches `advance1`. Logs: `repro-{base,fixed}-{releasefirst,single,multi}.log` |

Every server started by the driver stopped cleanly on SIGINT with empty stderr; these are counted among the 122 PASS lines. The `*-events.json` files list every page problem seen: all are empty (`[]`).

**Skipped as instructed:** `selftest.sh`, Unity, Core/Save sweeps, unrelated legacy drivers.

## 6. Provenance

- **.NET:** SDK 8.0.133 via `Tools/MultiRackSitkaP1Lab/global.json`. The system default 10.0.114 was not used.
- **Node:** `v26.14.0` (observed; the packet said v26.13.1). The exact string is in `drive-tutorial-flow.log`.
- **Browser:** `/usr/bin/chromium` — "Chromium 156.0.8078.79 for Linux Mint", headless, over CDP. **Microsoft Edge → Chromium substitution:** Edge is not installed on this Linux host.
- **First build:** `build/build-p0-core-ref.sh` was run once. The build stops without it ("P0 Core reference missing"), and it writes only the git-ignored `Tools/MultiRackSitkaP1Lab/.p0ref/`.
- **Base build for the before/after:** `git archive 91ea2a66… Tools/MultiRackSitkaP1Lab` plus the two Core-linked `Assets/ForestPrototype/{SitkaGrowthModel,SimulationRandom}.cs` files, extracted to `/tmp/ccf-tutflow-base`, built with the same SDK. Nothing was written to any other worktree.

## 7. Deviations and items not directly verified

1. **The literal fence path `tests/tutorial-part1/**` does not exist.** The suite is `tests/tutorial-part1-ui/`. I did **not** edit it. Its Edge/WSL driver (`drive-tutorial-part1.mjs`) is now stale in these places and will fail until it is updated by an authorised owner:
   - It expects the three choices immediately on open with the old labels (`OPENING_LABELS`, `groupSmoke`, `group1`, `groupGuidedSmoke`, `openGuided`). Page 1 now shows first, and the choices are on page 3 with the new labels.
   - Its `group3` **will also fail** (corrected in repair cycle 1, review F-03): `openGuided` (`drive-tutorial-part1.mjs:646-651`) clicks `[data-tutorial-opening="guided"]` straight away on page 1, without clicking `#tutorial-intro-next` twice, so the guided start is never reached. Once that is updated, its `wave1` removal count is fine: it adds 2 removals per tree, so 6 removals already exist at the 4th Crop mark and `wave1` still completes there (reasoned from the code, not run). The suite needs a follow-up update outside this task's fence.
   
   That suite was not run (it needs Windows Edge).
2. **`specs/` is fenced**, so the `SPEC-multi-2d-tutorial-part1-v1` Appendix A.1 check mapping for `wave1` / `execute1` is now out of date. A spec follow-up is needed.
3. **"With competitors" is not expressed per Crop Tree** (see §1) — engine limitation, said honestly in the UI.
4. **Jeremy's exact session was not available.** The stall reproduced is consistent with the report but not proven to be the identical trigger (see §1).
5. **Opening labels changed** to the brief's wording ("Start Guided Tutorial" / "Just Show Me the Controls" / "Explore on My Own"). The stored keys are unchanged.
6. **Learn re-shows the introduction automatically** only while no opening choice is recorded; after that it is opt-in via the Learn-menu entry. Starting a lesson from the Learn menu does not show the introduction first.
7. **Not checked:** keyboard Tab order inside the dialog, beyond the initial focus on Next / the first choice; screen-reader announcement of the `aria-live` progress lines.

## Repair cycle 1 (post-review)

- **Reviewed:** candidate `db89557adb0a1d20dc35284ed8e583d1adc0be63`, review `INDEPENDENT-REVIEW.md` at review HEAD `bf40fd8d1d558f593ad09d7e04cdc44cdd6feec1` (NEEDS CHANGES: F-01 BLOCKER, F-02..F-04 MINOR; F-05..F-07 notes, no code change).
- **Repair commit:** appended after `db89557a` on `feat/multi-2d-tutorial-intro-flow-fix-20261201-v1`. Nothing was amended, rebased or force-pushed. The SHA is in the delivery report; a commit cannot record its own SHA.
- **Status: BLOCKED on the mandatory G2 gate, because of a failure that already exists on the base and is outside the fence.** See F-01.

### Findings

| Finding | Change | Where |
|---|---|---|
| F-01 BLOCKER | Replaced `dialog.insertBefore(...)` with `dialog.replaceChildren(title, <div id="tutorial-intro-body">, actions, note)` over the three static children of `multi.html`. The order stays title → body → actions → note. Nothing else changed. | `src/Ui/multi/tutorial/runner.js` `initTutorial` |
| F-02 MINOR | Added an in-progress screenshot at 1920x1080: the `wave1` step card with its live progress lines at 3 of 4 Crop Trees and 3 of 4 trees chosen to fell. It is guarded by a check that the card is visible with those values. `crop-release-step-advanced-1920x1080.png` is kept unchanged. | `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` `runSingle` |
| F-03 MINOR | Corrected §7 item 1 in place. `group3` will fail because `openGuided` clicks the guided choice on page 1. | this file, §7 |
| F-04 MINOR | (1) `checkWaveProgress` now checks the exact text of both progress lines, including the ✓ suffix at ≥ 4. (2) `runIntro` now also reopens the introduction from the top-bar `#learn-open` button. (3) New `alreadyStarterGuided`: after the single-batch advance, the driver reopens the introduction from Learn and chooses Start Guided Tutorial. It checks that `sessionId`, `workRevision`, ecological year, Crop Tree count and living count are unchanged, that the step stays `advance1`, and that the dialog closes. All three were small, so none was moved to a note. | `drive-tutorial-flow.mjs` |

### Commands and exact results (feature worktree, after the repair)

1. `cd Tools/MultiRackSitkaP1Lab && dotnet --version` → `8.0.133`. `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → **0 Warning(s), 0 Error(s)**. A Debug build, `-v q`, also gave 0/0; the gate needs `bin/Debug`.
2. `node build/2d-gate/module-graph.mjs` → **MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag**. No new `src/` `.js` module.
3. `DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh /home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201/repair-cycle-1` → **OVERALL: FAIL (300 passed, 1 failed)**, exit 1. The output is in `repair-cycle-1/ui-smoke-console.log`.
   - The `insertBefore` TypeError is **gone**. The page witness now runs past `initTutorial`.
   - **J99 still fails, later on:** `TypeError: Cannot read properties of null (reading 'querySelectorAll')` at `page-witness.mjs:438`, which is `check(byId('area-switch')...)` (script line 1634). `#area-switch` is no longer in `multi.html`. It was removed by the full-screen layout work (`7309c0ab`, merged in base `91ea2a66` as part of the full-screen layout merge). The witness also uses it at script lines 1968 and 1988.
   - **The same failure occurs on the base:** `git archive 91ea2a66` of `Tools/MultiRackSitkaP1Lab` plus the two Core-linked `Assets/ForestPrototype` files, extracted to `/tmp/ccf-tutfix-base-91ea2a66`. That copy was put in a throwaway local `git init` repo because the gate calls `git rev-parse`, given a copy of `.p0ref`, and built Debug with SDK 8.0.133. The gate there gives **OVERALL: FAIL (300 passed, 1 failed)**, with the same J99 TypeError at `page-witness.mjs:438` on `area-switch`. Output: `/tmp/ccf-tutfix-base-smoke/console.log`.
   - So the candidate now matches the base on this gate, and the failure this task introduced is fixed. Getting `OVERALL: PASS` needs a change to `tests/ui-smoke-multiarea.sh`, or `#area-switch` restored in `multi.html`. Both are forbidden by this task's fence, which is a stop condition, so nothing was changed. The parts of J99 after witness line 438 have not run on either the base or the candidate.
4. `node tests/tutorial-flow-fix/drive-tutorial-flow.mjs /home/jer/Development/CCF-Multi-2D-TutorialFlowFix-Evidence-20261201` (headless Chromium 156.0.8078.79; Edge is absent) → **OVERALL: PASS (129 passed, 0 failed)**, exit 0. That is 1920x1080: 65 passed, 0 failed (62 viewport checks + 3 server-stop checks). 1280x720: 64 passed, 0 failed (61 + 3). All 6 `*-events.json` files are `[]`.
5. `git diff --name-only 91ea2a666d112c2e9a568bbe40f6dc9aafcebf56..HEAD` → the same 7 paths as `db89557a`. All are inside the fence and there are 0 new `src/` `.js` modules. This cycle touched only `runner.js`, `drive-tutorial-flow.mjs` and this handoff.
6. Screenshots, all viewed and confirmed as real 1920 x 1080 RGB PNG captures:
   - `intro-page1-1920x1080.png`: Page 1 of 3 with Next focused.
   - `crop-release-progress-1920x1080.png` (new): Step 6 of 13, "Mark & release 4–6 Crop Trees", with "Crop Trees marked: 3 of 4" and "Trees chosen to fell (in the Work Plan or already felled): 3 of 4", Work Plan 3.
   - `crop-release-step-advanced-1920x1080.png`: Step 8 of 13, "Advance 4–5 years", Crop Trees 1 → 6, Living trees 288 → 280.

### Still not verified

- The mandatory G2 gate does not reach `OVERALL: PASS`. The cause is the failure already present on the base, described above. It needs an owner outside this fence, either for `tests/ui-smoke-multiarea.sh` or for `multi.html`.
- `tests/tutorial-part1-ui` was not updated or run. It is outside the fence and needs Windows Edge.
- The §7 items 2–7 above are unchanged.
