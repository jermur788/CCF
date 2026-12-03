# Independent Review — MULTI-2D-TUTORIAL-LESSON-CARDS-20261203

| Field | Value |
|---|---|
| Task | `MULTI-2D-TUTORIAL-LESSON-CARDS-20261203` — Chapter 1 lesson cards (12-step sequence) |
| Reviewer | Independent review sub-agent (Gemini 4 Neon (High)) |
| Worktree | `C:/Users/hp/.t3/worktrees/CCF-HP/review-multi-2d-tutorial-lesson-cards-v1` |
| Branch | `review/multi-2d-tutorial-lesson-cards-v1` |
| HEAD reviewed | `61923fa7edef17e5d75ffe125e0be2ebc63dc33e` (lesson commit `1895470a47ff6187c1b1fbdd6137cd2dcfb48f5c` + handoff commit `61923fa7edef17e5d75ffe125e0be2ebc63dc33e`) |
| Base | `origin/integration/2d-sim` @ `4aa74016c134e4527628982646f6cdea01eb7f5d` |
| Date (UTC) | `2026-12-03` |
| Verdict | **CHANGES REQUIRED** (0 BLOCKER, 4 MAJOR [2 in-fence, 2 out-of-fence], 4 MINOR [1 in-fence, 3 out-of-fence], 1 NIT [in-fence]) |

---

## 1. Scope and Independence Statement

- **Freshness & independence:** This review was executed in a fresh, separate reviewer session against a dedicated pre-prepared review worktree (`review/multi-2d-tutorial-lesson-cards-v1`) branched at the reviewed HEAD `61923fa7edef17e5d75ffe125e0be2ebc63dc33e`. The reviewer did not author the implementation or the builder handoff, and did not spawn nested agents.
- **Read-only limits:** The reviewer made zero edits to code, UI, tests, specs, or the builder's handoff; only this review report (`Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/NEON-INDEPENDENT-REVIEW.md`) was added. Note that read-only discipline is policy-enforced rather than OS filesystem isolation.
- **Verification posture:** All code, labels, DOM controls, CSS rules, C# constants, checks, runner state machine, `main.js` next-action mappings, and browser harness assertions were inspected directly in source rather than relying on `IMPLEMENTATION-HANDOFF.md`.
- **Reviewed diff (`origin/integration/2d-sim..61923fa7edef17e5d75ffe125e0be2ebc63dc33e`):**
  - `M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
  - `A Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/IMPLEMENTATION-HANDOFF.md`
  - `A Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/lesson-structure.log`
  - `A Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/module-graph.log`
  - `A Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/node-check.log`

---

## 2. Gate Results (Independently Executed)

All commands were executed from `C:/Users/hp/.t3/worktrees/CCF-HP/review-multi-2d-tutorial-lesson-cards-v1`.

### Gate A — Git Refs, Fence, and Clean Tree: **PASS**

```text
$ git branch --show-current
review/multi-2d-tutorial-lesson-cards-v1

$ git rev-parse HEAD
61923fa7edef17e5d75ffe125e0be2ebc63dc33e

$ git rev-parse origin/main
bdeb6a324acaf4129c10fb0846faac8b64974360

$ git rev-parse origin/integration/2d-sim
4aa74016c134e4527628982646f6cdea01eb7f5d

$ git diff --name-status origin/integration/2d-sim..HEAD
A	Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/IMPLEMENTATION-HANDOFF.md
A	Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/lesson-structure.log
A	Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/module-graph.log
A	Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/node-check.log
M	Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
```

No stray `.meta` files and zero out-of-fence edits (`checks.js`, `runner.js`, `curriculum.js`, `main.js`, panels, UI HTML/CSS, C#, `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `specs/`, pointer/mouse adapters, and 3D rendering are all untouched).

### Gate B — Module Graph Gate: **PASS**

Path discrepancy confirmed: `Tools/MultiRackSitkaP1Lab/tools/module-graph.mjs` (referenced in the dispatch) does not exist (`Test-Path` → `False`). The real repository gate is `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs`.

```text
$ node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, map/contract.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
EXIT:0
```

### Gate C — Node Syntax Check: **PASS**

```text
$ node --check Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
EXIT:0
```

### Gate D — Independent Module Import & Structure Verification (throwaway script outside repo): **PASS**

A temporary `.mjs` script in `$env:TEMP` (deleted immediately after execution; never added to the repo) imported `01-reading-releasing.js` and `checks.js` directly:

```text
lessonId: 01-reading-releasing
schemaVersion: 1
availability: available
stepCount: 12
expectedOrderMatch: true
deepFrozen: true
hasBOM: false
crCount: 0
knownChecks: woodlandIsStarter, cropTreeCountIncreased, cropTreeCountAtLeast, competitionShownForCropTree, pendingFellPresent, quoteShown, planApproved, fellExecutedSinceBaseline, cropTreesMarkedAndReleased, workPlanEmpty, yearReachedReviewTarget, yearAdvancedSinceBaseline

1.  id=observe       kind=read   checks=[]                                                                  unknown=[] spotlight=none          buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false
2.  id=trees         kind=read   checks=[]                                                                  unknown=[] spotlight=lens:trees    buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false
3.  id=crop          kind=action checks=[woodlandIsStarter,cropTreeCountIncreased]                          unknown=[] spotlight=lens:woodland buttonHighlight=absent baselineFrom=none  capturesThen=true  ring=true
4.  id=habitat       kind=read   checks=[]                                                                  unknown=[] spotlight=none          buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false
5.  id=competitors   kind=action checks=[woodlandIsStarter,competitionShownForCropTree]                     unknown=[] spotlight=focal-crop    buttonHighlight=true   baselineFrom=none  capturesThen=false ring=false
6.  id=mark          kind=action checks=[woodlandIsStarter,pendingFellPresent]                              unknown=[] spotlight=none          buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false
7.  id=wave1         kind=action checks=[woodlandIsStarter,cropTreesMarkedAndReleased]                      unknown=[] spotlight=focal-crop    buttonHighlight=absent baselineFrom=none  capturesThen=false ring=true
8.  id=reviewPlan    kind=read   checks=[]                                                                  unknown=[] spotlight=workplan      buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false
9.  id=execute1      kind=action checks=[woodlandIsStarter,quoteShown,fellExecutedSinceBaseline,workPlanEmpty] unknown=[] spotlight=workplan   buttonHighlight=absent baselineFrom=wave1 capturesThen=false ring=false
10. id=advance1      kind=action checks=[woodlandIsStarter,yearReachedReviewTarget]                         unknown=[] spotlight=none          buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false
11. id=compare1      kind=read   checks=[]                                                                  unknown=[] spotlight=none          buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false
12. id=historyFinale kind=read   checks=[]                                                                  unknown=[] spotlight=none          buttonHighlight=absent baselineFrom=none  capturesThen=false ring=false

allActionHaveCheck: true
allCheckIdsKnown: true
allBaselineFromResolve: true
cropHasAnchorOrFramework: false
lessonHasAnchorOrFramework: false
lessonHasThreeThinning: false
SCRIPT_EXIT:0
```

---

## 3. Requirement-by-Requirement Conformance Table

| Req | Step / Area | Status | Observed Evidence & Assessment |
|---|---|---|---|
| Step 1 | `observe` (read; Avg DBH + Basal Area baseline, plain-English density explanation) | **MET** | `01-reading-releasing.js:33-41`. `kind: 'read'`. Explains Average DBH (chest height ~1.3 m), Basal Area (m²/ha trunk cross-sections added together / how tightly packed), 5 m / 10 m ruler, and `#stand-chip` (`Avg DBH … · BA …`, verified in `multi.html:599`). |
| Step 2 | `trees` (read; Trees lens, diameter, height, stem form) | **PARTIAL** | `01-reading-releasing.js:42-52`. `kind: 'read'`, `spotlight: 'lens:trees'`, covers DBH, height, stem form. **Gap (F-05):** `how` instructs the player to inspect stem form (`straight and single-stemmed, or forked and heavy-branched`), which does not exist in `panels/inspector.js:126-158` or `#ccf-sitka` (`multi.html:109-130`) and is not disclosed as pending. |
| Step 3 | `crop` (action; verbatim prompt; no "anchor"/"framework"; 10–12 m → ~70–100/ha; only 1–2 immediate crown competitors felled today) | **MET** | `01-reading-releasing.js:53-66`. Verbatim prompt matches character-for-character (`"Pick one strong, healthy tree in Rack 1 as your first Crop Tree."`). Zero `"anchor"`/`"framework"` in step or file. Spacing/stocking/1–2 competitors present. Control label `Retain as Crop Tree` matches `MultiAreaContracts.cs:173` / `panels/inspector.js:197`. Arithmetic is consistent with `intro` (0.16 ha × 70–100/ha = 11.2–16 trees vs `"12 to 16 Crop Trees ... once the stand is mature"`). |
| Step 4 | `habitat` (new; read; verbatim prompt; CCF timber/ecology balance; wildlife/birds/bats/lichens; coarse/forked/Class C + Designate as Habitat Tree; permanent exemption, structural diversity, future standing deadwood) | **PARTIAL** | `01-reading-releasing.js:67-75`. Verbatim prompt matches (`"Designate one tree as a permanent Habitat Tree."`). Correctly `kind: 'read'` (no engine check). All required ecological/exemption points present, and `"Designate as Habitat Tree"` is honestly flagged as pending. **Gap (F-05):** `how` instructs finding a forked/heavy-branched/Class C stem in the Tree panel without noting that stem form / Class C grading is not yet modelled/shown at base. |
| Step 5 | `competitors` (action; direct crown rivals; scaffolded button highlight strictly this step) | **PARTIAL (runtime OUT OF FENCE)** | `01-reading-releasing.js:76-89`. Check `competitionShownForCropTree` valid; `buttonHighlight: true` is present strictly on Step 5. **Gap (F-03):** Nothing in `runner.js` or `main.js` consumes `buttonHighlight`; `main.js:706` highlights `#competition-content` (the list), not an action button. |
| Step 6 | `mark` (action; add 1–2 direct crown competitors; button highlight suppressed) | **NOT MET (in-fence label defect + out-of-fence highlight defect)** | `01-reading-releasing.js:90-100`. 1–2 competitors and `pendingFellPresent` check are valid; `spotlight` removed and `buttonHighlight` omitted. **In-fence defect (F-01):** `how` line 95 says `click Add Fell to Work Plan`, which is NOT the visible button label (`panels/fell-draft.js:149-151` renders `Add selected to Fell plan` / `Add selected N to Fell plan`). **Out-of-fence defect (F-03):** `main.js:707` still maps `mark` → `treeReleaseControl()` → `#add-button`, so the yellow-gold next-action button highlight is **NOT suppressed visually** in Step 6. |
| Step 7 | `wave1` (action; 4–6 Crop Trees across both racks, 1–2 competitors each) | **MET** | `01-reading-releasing.js:101-114`. Copy covers 4–6 Crop Trees across Rack 1 & Rack 2 and 1–2 competitors each; `WAVE1_TARGETS` (`minCrop: 4, minFells: 4`), `progress`, `spotlight: 'focal-crop'`, `ringWhileSelecting: true` preserved. |
| Step 8 | `reviewPlan` (new; read; verbatim prompt; 15–25% BA reduction; batch `"Prune All Eligible Crop Trees"` toggle skipping habitat trees; pruning for knot-free sawlogs) | **MET** | `01-reading-releasing.js:115-124`. Verbatim prompt matches (`"Review your Work Plan, prune crop trees, and check the quote."`). Correctly `kind: 'read'`. Covers 15–25% BA reduction, knot-free sawlogs, pending batch toggle skipping habitat trees, and real per-tree `Add to Prune plan` label (`MultiAreaContracts.cs:194`, `panels/inspector.js:230`). |
| Step 9 | `execute1` (action; explicit approve + execute in Work Plan modal) | **MET** | `01-reading-releasing.js:125-141`. Valid check (`quoteShown`, `fellExecutedSinceBaseline`, `workPlanEmpty`), `baselineFrom: 'wave1'` resolves cleanly across inserted `reviewPlan` (`runner.js:89-93,786-787` latches `quoteShown` during `wave1`), modal controls Approve / Execute / confirm match `panels/work-plan.js:472,521` & `multi.html:931,998-999`. |
| Step 10 | `advance1` (action; verbatim prompt; explicit 5-year review cycle button `"Advance 5 Years (Review Cycle)"`) | **NOT MET (in-fence hidden-control defect + out-of-fence 4-yr mismatch)** | `01-reading-releasing.js:142-151`. Verbatim prompt matches (`"Advance 5 years to let the woodland respond."`); planned 5-year button honestly disclosed in `note`. **In-fence defect (F-02):** `how` line 147 tells the player `Use Skip to review (it may read "Skip → Yr …") in the time controls`, but `#skip-review` is inside `⋯ Woodland details` (`multi.html:1138`) AND is hidden via `display: none !important` throughout Chapter 1 (`multi.css:1016` + `simplify: { chapter: 1 }`). **Out-of-fence gap (F-06):** `yearReachedReviewTarget` completes after **4 years** (`MultiAreaTimePacing.cs:31`, `SuggestedGapYears = 4`), not 5. |
| Step 11 | `compare1` (read; verbatim prompt; top-bar deltas example; select original Crop Tree for inspector growth line) | **MET** | `01-reading-releasing.js:152-160`. Verbatim prompt matches (`"Inspect your Crop Tree's growth curve and top-bar deltas."`). Exact example `"Avg DBH: 24.3 cm (+1.8 cm since Thinning 1)"` included and honestly disclosed as planned; inspector growth line disclosed as pending; `how` directs to existing `Then vs. Now` panel in Learn (`#learn-then-now`). |
| Step 12 | `historyFinale` (new; read; automatically prompt navigation to History Tab; tour multi-decade DBH curve, basal area stability, timber volume recovery) | **PARTIAL (highlight OUT OF FENCE)** | `01-reading-releasing.js:161-169`. Correctly `kind: 'read'` with `showMe: { focusId: 'history-open' }`. Honestly maps to real map-toolbar `History` button (`multi.html:550`) and existing Overview charts (`Basal area`, `Quadratic mean DBH`, `Timber from felling`, `panels/time-history.js:360-385`) without fabricating a standing-volume chart or multi-decade history after 1 thinning. **Out-of-fence gap (F-08):** `main.js` `NEXT_ACTION_BY_STEP` has no `historyFinale` entry, so `#history-open` is not highlighted automatically. **Nit (F-09):** `how` says `"mean DBH line"` instead of the exact chart title `"Quadratic mean DBH"`. |
| Consistency | One-thinning flow vs three-thinning claims | **MET in-fence / PARTIAL repo-wide** | Zero remaining three-thinning claims inside `01-reading-releasing.js`. **Out-of-fence (F-08):** `curriculum.js:151` (opening intro page 3) still says `"Guide the plantation through several thinnings, a few years apart"`, and `specs/multi-2d-tutorial-part1-v1/spec.md` still specifies 13 steps / three thinnings. |
| Fence | File fence & zero invented checks / zero UI/C#/3D/pointer edits | **MET** | Confirmed via `git diff --name-status origin/integration/2d-sim..HEAD` and independent `checks.js` import. |

---

## 4. Findings

| ID | Severity | Scope | Evidence (`file:line` / command) | What Is Wrong | Why It Matters | Minimal Correction | Owner / Follow-up |
|---|---|---|---|---|---|---|---|
| **F-01** | **MAJOR** | **In-fence** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:95`; `Docs/Handoffs/.../IMPLEMENTATION-HANDOFF.md:80`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js:149-151`; `git grep MultiAddToPlan` | Step 6 (`mark.how`) instructs the player to `"click Add Fell to Work Plan"`, and `IMPLEMENTATION-HANDOFF.md:80` claims `"Add Fell to Work Plan (MultiAddToPlan)"` was verified in source. In reality, `MultiAddToPlan` (`MultiAreaContracts.cs:161`) is unused in `src/Ui/multi/`; `#add-button` actually renders **`Add selected to Fell plan`** (or **`Add selected N to Fell plan`** once competitors are ticked). | Violates the lesson's own base-UI truthfulness rule (`01-reading-releasing.js:6`) and the handoff's verification claim; misnames the primary action button on the core competitor-marking step. | In `01-reading-releasing.js:95`, replace `Add Fell to Work Plan` with `Add selected to Fell plan` (e.g. `click Add selected to Fell plan (it shows how many you ticked)`), and correct `IMPLEMENTATION-HANDOFF.md:80`. | Lesson-cards lane (before merge) |
| **F-02** | **MAJOR** | **In-fence** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:31,147`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:595-605,1138`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1016`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:803-804` | Step 10 (`advance1.how`) leads with `"Use Skip to review (it may read 'Skip → Yr …') in the time controls"`. At base, `#skip-review` is **not** in the top-right time bar (only `#advance` **Advance Year** is); `#skip-review` lives inside `<dialog id="details-dialog">` (`⋯`) **and** `multi.css:1016` applies `body[data-tutorial-simplify] #skip-review { display: none !important; }` whenever Chapter 1's `simplify: { chapter: 1 }` is active. | Under default Chapter 1 play, the control named first in `advance1.how` does not exist visually anywhere on screen — even inside `⋯ Woodland details` — unless the player first clicks `Show all controls`. | Rewrite `01-reading-releasing.js:147` to lead with `Advance Year` in the top-right bar, and qualify `Skip to review` as available inside `⋯ Woodland details` only after clicking `Show all controls`. | Lesson-cards lane (before merge) |
| **F-03** | **MAJOR** | **Out-of-fence** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:660-673,702-722,737-744`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:529-545`; `01-reading-releasing.js:88,91-100` | Step 5/6 highlight semantics are **NOT MET visually at runtime**. Neither `runner.js` nor `main.js` consumes `step.buttonHighlight`. `main.js:706` (`competitors`) highlights `#competition-content` (list container, not a button), while `main.js:707` (`mark`) still maps to `viaPane('tree', treeReleaseControl())`, which returns `#add-button` and actively applies `.next-action` / `data-next-action="action"` / `"Next"` badge in Step 6. `IMPLEMENTATION-HANDOFF.md:77` missed this active Step 6 highlight. | Removing `spotlight` and omitting `buttonHighlight` in `01-reading-releasing.js` does **not** suppress the yellow-gold button highlight in Step 6 (`mark`), defeating the intended scaffolding fade-out. | In a follow-up UI/runner lane, consume `buttonHighlight` (or update `main.js:706-707` so Step 5 highlights the scaffolded action button and Step 6 returns `null` / suppresses `#add-button`). | Follow-up UI/runner lane (`main.js`, `runner.js`) |
| **F-04** | **MAJOR** | **Out-of-fence** | `tests/tutorial-part1-ui/drive-tutorial-part1.mjs:556,598-599,945-948`; `tests/floating-tutorial-ux/drive-floating-tutorial.mjs:11-12,408,444`; `tests/tutorial-flow-fix/drive-tutorial-flow.mjs:236,272,302,360`; `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs:44,511,526`; `tests/ui-redesign/drive-ui-redesign.mjs:551-600`; `tests/screen-polish-ui/drive-screen-polish.mjs` | Six existing browser harnesses assume the old 13-step flow and copy: hardcoded 13-step `CHAPTER_STEPS` (`wave2`/`advance2`/`wave3`/`finalReview`), direct `crop → competitors/mark` and `wave1 → execute1` transitions (now blocked by new read steps `habitat` and `reviewPlan`), `mark → #add-button` highlight assertion, exact Step 1 prompt `'Check the stand numbers and select a tree.'`, and `/habitat trees/i` regex in `mark` (now singular `'your Habitat Tree'`). | Merging this lane to `integration/2d-sim` without updating these drivers will cause the existing 2D tutorial regression suites to fail. | Update the affected browser harness drivers to the 12-step sequence, new read-step Continue clicks, updated copy checks, and new Step 5/6 highlight contract. | Follow-up test/UI lane (`tests/**`) |
| **F-05** | **MINOR** | **In-fence** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:47,72`; `panels/inspector.js:126-158`; `multi.html:109-130` | Steps 2 (`trees.how`) and 4 (`habitat.how`) instruct the player to look at a tree's stem form (`straight and single-stemmed, or forked and heavy-branched`) and locate a `coarse, forked or heavy-branched tree (a Class C stem)` in the Tree panel. Neither stem form nor Class C grading exists in the 2D Sitka model, SVG symbology (`#ccf-sitka`), or Tree inspector at base, and unlike the other pending UI features, this absence is not disclosed. | A learner inspecting Sitka trees in the starter plot will look for fork/branch/Class C readouts that do not exist. | Add a brief parenthetical in `trees.how` and `habitat.how` stating that visual stem form / Class C grading is a pending follow-up (and for Step 4, any non-Crop living tree can stand in for now). | Lesson-cards lane (before merge) |
| **F-06** | **MINOR** | **Out-of-fence** | `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaTimePacing.cs:31,150`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js:122-126`; `01-reading-releasing.js:145-149` | `advance1` copy tells the player to `"Advance 5 years"` on a 5-year review cycle, but `yearReachedReviewTarget` checks `source.ecologicalYear >= baseline.reviewTargetYear`, where `MultiAreaTimePacingConstants.SuggestedGapYears = 4` (locked gameplay calibration D-077). After Thinning 1 in Year 0, `advance1` auto-completes at **Year 4** (4 clicks), not Year 5. | Visible 1-year mismatch between the prompt ("Advance 5 years") and step auto-completion (4 years). (`IMPLEMENTATION-HANDOFF.md:140` left this unverified; confirmed in C# source.) | Align the 5-year review-cycle button / engine review gap or add an explicit 5-year check when implementing the `"Advance 5 Years (Review Cycle)"` follow-up lane. | Follow-up time-pacing / UI lane |
| **F-07** | **MINOR** | **Out-of-fence** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js:43-50,140-149,766-770`; `persistence.js:5,38`; `01-reading-releasing.js:19` | `schemaVersion` remains `1` while two new step IDs (`habitat`, `reviewPlan`) were inserted mid-lesson and four trailing IDs (`wave2`–`finalReview`) were removed. For existing `localStorage` (`ccf.multi.tutorial.v1`) progress: (a) players mid-way on `competitors`..`compare1` progress to `historyFinale`, click Continue, and then `completeStep()` (`runner.js:143-144`) wraps them **backwards** via `firstOpenStep()` to `habitat` (Step 4) and `reviewPlan` (Step 8) after the finale; (b) players on `wave2`–`finalReview` jump backwards to `habitat` → `reviewPlan` → `historyFinale`. | Disorienting post-finale jump for returning browser sessions that have mid-lesson progress saved from the 13-step version. | Handle step-schema migration (or clean reset/completion mapping for removed/inserted Chapter 1 IDs) in `persistence.js` / `runner.js`. | Follow-up runner/persistence lane |
| **F-08** | **MINOR** | **Out-of-fence** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:702-722`; `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js:151`; `specs/multi-2d-tutorial-part1-v1/spec.md:174,202-210,423,556,568` | Three cross-surface lag items outside the file fence: (1) `main.js` `NEXT_ACTION_BY_STEP` lacks `historyFinale` (so Step 12 does not highlight `#history-open` automatically), lacks `habitat`/`reviewPlan`, and keeps dead `wave2`/`advance2`/`wave3`/`finalReview`; (2) `curriculum.js:151` (opening intro page 3) still promises `"Guide the plantation through several thinnings, a few years apart"` (missed by builder handoff); (3) `spec.md` §5.5.1, §5.1.3, ruling B-2, and Appendix A.1 still document the old 13-step three-thinning lesson. | Opening dialog contradicts the 1-thinning Chapter 1 experience; Step 12 lacks a visual highlight on `#history-open`; canonical spec lags shipped code. | Update `main.js` `NEXT_ACTION_BY_STEP`, align `curriculum.js:151` to Chapter 1's single thinning + review, and sync `spec.md` in an authorised spec lane. | Follow-up UI lane + authorised spec-sync lane |
| **F-09** | **NIT** | **In-fence** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js:166`; `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs:529`; `panels/time-history.js:362` | `historyFinale.how` says `"read the mean DBH line"`, whereas History's chart heading is literally **`Quadratic mean DBH`**. | Minor label precision gap between `how` text and the rendered chart caption. | Change `"the mean DBH line"` to `"the Quadratic mean DBH line"` in `01-reading-releasing.js:166`. | Lesson-cards lane (optional polish with F-01/F-02) |

---

## 5. Protected Branches Confirmation

Verified via `git rev-parse` in the review worktree:

- `origin/main` is **untouched** at `bdeb6a324acaf4129c10fb0846faac8b64974360`.
- `origin/integration/2d-sim` is **untouched** at `4aa74016c134e4527628982646f6cdea01eb7f5d`.
- No merge, no PR, and no edits to code or the builder's handoff were performed by this reviewer.

---

## 6. What Was NOT Tested (`NOT TESTED`)

Consistent with the dispatch's static-verification scope, the following were **NOT TESTED** in this review:

- **Browser execution & rendered UI review (`NOT TESTED`):** The 12-step flow, step cards, spotlights, `.next-action` highlights, `Then vs. Now`, and Woodland History drawer were not rendered or clicked in a browser.
- **C# build / embedded-resource rebuild (`NOT TESTED`):** `SitkaP1.Ui` serves `multi/` modules as embedded resources; no `dotnet build` or `dotnet test` was run.
- **Unity Editor / runtime verification (`NOT TESTED`):** Out of scope for this 2D JS data lane.
- **Live engine review-year preview and live `localStorage` migration (`NOT TESTED`):** Findings F-06 and F-07 are established from static source inspection of `MultiAreaTimePacing.cs`, `checks.js`, `runner.js`, and `persistence.js`, not live runtime execution.

---

## 7. Verdict and Next Action

**Verdict: CHANGES REQUIRED.**

The structural refactor (12 steps in exact order, deep-frozen data-only module, zero invented checks, valid `baselineFrom: 'wave1'`, clean fence, passing module-graph and syntax gates) is solid, and the builder handled most pending affordances honestly. However, **two concrete in-fence MAJOR defects** (F-01: wrong visible button label `"Add Fell to Work Plan"` on `#add-button`; F-02: directing Chapter 1 players to `#skip-review`, which is inside `⋯` and `display: none !important` under Chapter 1 simplification) plus one in-fence MINOR truthfulness gap (F-05: unmodelled stem form / Class C) and one NIT (F-09) should be fixed in `01-reading-releasing.js` (and `IMPLEMENTATION-HANDOFF.md:80` corrected) before integration. Follow-up UI, runner, test-harness, and spec-sync lanes are required for out-of-fence findings F-03, F-04, F-06, F-07, and F-08.
