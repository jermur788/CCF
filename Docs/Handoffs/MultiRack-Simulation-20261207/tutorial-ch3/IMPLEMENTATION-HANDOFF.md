# IMPLEMENTATION HANDOFF — Tutorial Chapter 3: Timber, Costs & Woodland Habitat

**Lane:** `tutorial-ch3` · **Task id:** `multi-2d-tutorial-ch3-timber-habitat-v1` · **Decision id:** `tch3-20261207-d1`
**Builder:** Claude Opus 5.5 (effort `medium`) · **Date:** 2026-12-07
**Branch:** `feat/multi-2d-tutorial-ch3-timber-habitat-v1` · **Base:** `1260a798` (origin/integration/2d-sim) + coordinator packet `e793fae9`
**Worktree:** `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialCh3-20261207`
**Status:** built and gated locally; pushed to the feature branch only. **Not merged. Not independently reviewed. Not browser-verified.**

## 1. What changed and why

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js` | Replaced the outline stub with the written six-step chapter (`availability: 'available'`, `chapterLabel: 'Chapter 3'`, Chapter 1's starter, `lenses`, six steps). Data only; imports nothing; filename unchanged. |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js` | Comment only: a two-line note above the existing `LESSON_03` import saying Chapter 3 is now written and that startability comes from `availability` + steps (no separate status field). No import, order or code change. |
| `Tools/MultiRackSitkaP1Lab/tests/tutorial-ch3/chapter3.test.mjs` | New plain-Node suite (18 assertion groups) modelled on `tests/tutorial-planting/chapter2.test.mjs`. |
| `Docs/Handoffs/MultiRack-Simulation-20261207/tutorial-ch3/IMPLEMENTATION-HANDOFF.md` | This file. `TASK-PACKET-BUILDER.md` and `routing-ledger.jsonl` were not touched. |

### Lesson content

- **Starter (D2):** Chapter 1's exact recipe, `economyEnabled: true` (the test asserts deep equality with `CHAPTER1.starter`).
- **Lenses:** `['woodland', 'trees', 'regeneration', 'harvesting', 'habitat']`. Regeneration kept visible for continuity with Chapter 2 (the packet's preferred option). No `simplify` flag.
- **Completion:** no `completion` block. The runner supports `completion` only with a real `nextLessonId` button; Chapter 4 is still an outline, so the chapter ends on the runner's default "Lesson complete" text.
- **Steps (ids, kinds, prompts — all ≤ 55 characters):**
  1. `stand-economics` — read — "Inspect your starting budget and available hours." — showMe `{ pane: 'plan' }`
  2. `three-destinations` — read — "Select a competitor and inspect its destination." — showMe `{ pane: 'plan', lens: 'harvesting' }` (see §5, deviation 1)
  3. `habitat-and-deadwood` — read — "Switch to Habitat and identify an ecological stem." — showMe `{ lens: 'habitat' }`
  4. `propose-release` — action — "Mark a thinning that covers contractor costs." — check `all[woodlandIsStarter, cropTreeCountAtLeast{min:3}, pendingFellPresent]`
  5. `review-quote` — action — "Review the financial quote and approve the plan." — check `all[woodlandIsStarter, quoteShown, planApproved]`
  6. `execute-and-review` — action — "Execute, advance to the review year, open History." — check `all[woodlandIsStarter, fellExecutedSinceBaseline, yearReachedReviewTarget, historyOpened]`, `baselineFrom: 'propose-release'`, `progress: { kind: 'planExecution', params: { minimum: 15 } }`
- Every step carries the packet's headline as `title`, plus `note`, `how`, `why`.

### Engine facts the copy relies on (checked in source, not assumed)

- €12,000 opening cash — `src/Core/MultiArea/Economy/EconomyModels.cs` `DefaultOpeningCashCents = 1_200_000L`.
- 40 landowner hours a year — same file, `DefaultAnnualLandownerAllowanceMinutes = 2_400` ("40.0 h/year").
- €2,500 minimum per executed felling Work Plan — same file, `MinimumHarvestJobCents = 250_000L`.
- Same contractor job, rate and floor for all three destinations — `Economy/Dispositions/FellingDisposition.cs` ("Every disposition is felled and handled by the same grouped contractor job at the engine-derived stage rate and the same single €2,500 floor") and `MultiAreaContinuation.Commands.Economy.cs` ("The contractor cost is the same for all three").
- On-screen labels `Sell & Extract`, `Keep for Own Use`, `Leave as Deadwood` — `panels/work-plan.js` `DISPOSITION_OPTIONS`; Work Plan row text "Left on site as fallen deadwood" — `work-plan.js` `fellDispositionRow`. A new Fell order defaults to Sell & Extract (`stemDispositionInfo` fallback).
- Harvesting = key 4, Habitat = key 5 — `store.js` lens table.
- Habitat Tree rules (exempt from felling and pruning, not also a Crop Tree, competitors not thinned) — reused from Chapter 1's owner-approved copy.

The copy never claims a modelled biodiversity or habitat score (it says explicitly that there is none), labels the 15–20% basal-area band as teaching guidance, and says felling is never free. "Dead and dying wood supports insects, fungi and nesting birds" is the general ecological statement the packet supplied; no further ecological facts were added. I deliberately did **not** use the packet's "no haulage" wording for Keep for Own Use, because I could not confirm it in the engine; the copy says only that it keeps the engine-graded timber and brings no cash.

## 2. Owner decisions as applied

- **D1 — steps 1–3 are reads with no check.** Applied: `stand-economics`, `three-destinations` and `habitat-and-deadwood` are `kind: 'read'` with no `check` key; the suite asserts the absence. **The dispatch's requirement that the lens, the Fell destination and the Habitat Tree be engine-checked is NOT met**: no check in `checks.js` reads the active lens, a Fell order's disposition or a Habitat designation, and `checks.js` is outside the fence. These steps advance on Continue only, so a player can skip them without doing anything.
- **D2 — Chapter 1's starter recipe.** Applied verbatim with Money on. Starting Chapter 3 replaces the current woodland (the runner's existing discard confirmation covers this).

## 3. Gate results (real output)

Node gates were run from `Z:\home\jer\Development\CCF-HP-Worktrees\CCF-Multi-2D-TutorialCh3-20261207\Tools\MultiRackSitkaP1Lab` after `cmd /c "net use Z: \\wsl.localhost\Ubuntu /persistent:no"`.

1. `wsl.exe -d Ubuntu -- bash -lc 'cd ~/Development/CCF-HP-Worktrees/CCF-Multi-2D-TutorialCh3-20261207/Tools/MultiRackSitkaP1Lab && ~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release'`
   ```
   Build succeeded.
       0 Warning(s)
       0 Error(s)
   ```
2. `node build/2d-gate/module-graph.mjs` → `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` (exit 0)
3. `node tests/intro-three-page/check-intro-contract.mjs` → `INTRO-CONTRACT-SUMMARY checks=128 failed=0` (exit 0)
4. `node tests/tutorial-planting/chapter2.test.mjs` → `52 tutorial-planting assertions PASS` (exit 0)
5. `node tests/tutorial-ch3/chapter3.test.mjs` → `PASS chapter3: 18 assertion groups` (exit 0)
6. `node tests/encyclopedia/encyclopedia.test.mjs` → `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` (exit 0; Node's usual localStorage ExperimentalWarning on stderr)
7. `node tests/theme/theme.test.mjs` → `PASS 27 checks` (exit 0)
8. Hygiene: `git diff --check` exit 0; `sha256sum .p0ref/SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged); `git status --porcelain` before commit showed only the three fence paths above; `git ls-remote origin refs/heads/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched).

Skipped per packet: browser screenshot matrices, Edge suites, Core.Tests, `selftest.sh`, Unity.

### What the new suite covers

Lesson contract (id, schema, availability, title/blurb/intro, six ids in order, kinds); starter equals Chapter 1's; no `simplify`; lenses include harvesting and habitat; prompts ≤ 55; note/how/why present; no `SPEC-`/`TUT-`/`§`/URLs; no biodiversity-score claim (any "biodiversity/habitat/ecological score|points|rating|value" sentence must be a negation); real destination labels and the shared job/rate/floor; €12,000 / 40 hours / €2,500; 15–20% labelled as guidance; steps 1–3 have no check; steps 4–6 checkable, starter-bound and using only allowed ids; the step 4/5/6 specs evaluated through the real `evaluateCheck` on synthetic snapshots (positive and negative cases, including Money off, another woodland, unbound starter check, latched `quoteShown`, revision not moved, execution that felled nothing, before/at/after review year, History closed); registration (`lessonById`, `isStartable`, exactly once, immediately after Chapter 2, curriculum import, served by `MultiRoutes.cs` and embedded by `SitkaP1.Ui.csproj`, module imports nothing).

The suite mirrors the runner's private `bindCheck` (which injects `lesson.starter` into `woodlandIsStarter`) because it is not exported; if the runner's binding changes, the mirror must follow.

## 4. Honest gaps

- **Steps 1–3 are not engine-checked** (D1). Lens choice, destination choice and Habitat designation are taught but never verified.
- **Net cash is not gated.** Step 4's prompt says "covers contractor costs", but no check reads net cash; a plan that loses money still completes steps 4 and 5. The copy says the quote shows whether the plan pays and asks the player to read net cash before approving.
- **The 15–20% band is not gated** at step 5. Step 6 shows the existing `planExecution` progress (15% minimum display) but its check does not include `thinningReductionReached`, per the packet's check list.
- **The dispatch's `status: 'planned'` curriculum attribute does not exist** in this codebase. Startability is `availability === 'available'` plus a non-empty `steps` array; registration was completed by the lesson module itself. No parallel status system was invented.
- **Step 6 reads the review year from step 4's baseline** (`baselineFrom: 'propose-release'`, as the packet specified). The runner fills `reviewTargetYear` lazily only into the *current* step's own baseline, so step 4's baseline must receive it while step 4 is active. `api.js` sets `state.reviewPreview` from every overview payload, so this should happen within step 4's first frames, but it was not observed in a running page. If it ever stays null, step 6's year check fails closed (it cannot complete) rather than passing wrongly.
- **Leave as Deadwood availability.** The engine refuses Leave as Deadwood on a session without Stage 4 deadwood tracking. I did not confirm in a running page that the starter woodland has it; the copy offers the option without hedging.

## 5. Deviations from the packet (please review)

1. **Step 2 `showMe` is `{ pane: 'plan', lens: 'harvesting' }`, not `{ pane: 'tree' }`.** In the real UI the three destination buttons are on each Fell row in the Work Plan (`work-plan.js` `fellDispositionRow`), not in the Tree panel. The Tree panel's "Leave as fallen deadwood" option (`inspector.js`) belongs to the windthrow-salvage control, not to felling destinations, so the copy does not attribute that wording to the Tree panel. The runner's `onShowMeHow` supports `lens` and `pane` together.
2. **Keep for Own Use: "no haulage" omitted** (not confirmed in the engine; see §1).
3. Step 4 `showMe` is `{ pane: 'tree', focusId: 'crop-button' }` and steps 4–6 reuse Chapter 1's `explainId`s (`crop-tree`, `work-plan-gate`); step 5 uses `spotlight: 'workplan'`. All already exist and are used by Chapter 1.

## 6. What remains unverified

- No browser run, no rendered playthrough, no screenshot: the card text, lens bar limit, Show me how targets and starter creation have not been seen on screen.
- No engine-backed run of steps 4–6: checks were exercised only on synthetic snapshots.
- Copy length/layout on the Learn card and top bar not visually checked.
- No independent review yet (the reviewer owns the review branch).

---

## REPAIR R1 (2026-12-08)

Builder: Claude Opus 5.5, medium. Input: `INDEPENDENT-REVIEW.md` (review branch `review/multi-2d-tutorial-ch3-timber-habitat-v1` @ `1ab8e766`, verdict NEEDS CHANGES) and the owner decision on finding 2 (fix inside the fence). Started from `190dace2`. Code commit: `ac65f620`. Changed files: `src/Ui/multi/tutorial/lessons/03-timber-habitat.js` and `tests/tutorial-ch3/chapter3.test.mjs` only, plus this handoff. No shared file (runner.js, checks.js, curriculum.js, MultiRoutes.cs, csproj) and no Chapter 1/2 test was touched.

Checkout note: the packet asked for a new worktree at `CCF-Multi-2D-TutorialCh3-Repair-20261207`, but `git worktree add` refused because the branch is already checked out at `CCF-Multi-2D-TutorialCh3-20261207`. That worktree was clean at `190dace2` with the same `.p0ref` (sha256 `9a99f781…34b3`, identical to the Integration-Recovered copy, same provenance file), so the repair was made there instead of forcing a second checkout of one branch.

### Findings and changes

1. **BLOCKING — Habitat Tree copy.** Step 3's note no longer says "permanently exempt" or "competitors are not thinned around it". It now says: while a tree is designated, the game refuses to fell or prune that stem; you can remove the designation; a Habitat Tree cannot also be a Crop Tree; the game does not automatically protect the trees around it, because release is planned around Crop Trees, so the forester decides deliberately which neighbours to leave. Step 3's how names the **Remove Habitat Designation** button. Sources: `MultiAreaContinuation.Commands.Habitat.cs` (mark/unmark, session-only), `.Plan.cs` (`HabitatTreeRetained`, `HabitatTreePruneExcluded`), `inspector.js` `renderHabitatControl`.
2. **MAJOR — Step 6 stall / wrong-year credit (owner decision: fix inside the fence).** Step 6's check is now `woodlandIsStarter` + `fellExecutedSinceBaseline` + **`yearAdvancedSinceBaseline`** + `historyOpened`; `yearReachedReviewTarget` is removed. `baselineFrom: 'propose-release'` is kept, so both the execution evidence and the year compare against the pre-work state. **The engine check is now "time has moved past the year the thinning was planned in", not "reached the engine's review target".** (The packet called it the 5-year target; the review cites the engine's four-year rule in `MultiAreaTimePacing.cs`. I did not re-derive the interval, so no number is claimed here.) Reason: the engine's suggested review year changes when the fell is executed (the reviewer's probe saw it move from Year 29 to Year 32), so a target captured before the work could stall the step or credit the wrong year. The copy still tells the player to open the Advance Year menu and advance to the review year it names ("Skip to Review · Year …"); the check is deliberately more lenient than that instruction (one year advanced is enough).
3. **MAJOR — Starting the chapter.** Intro and step 1 no longer claim starting replaces the woodland. The intro says the chapter offers a button to create the starter if the open woodland is not it, and that a matching starter already open is used as it is, so its year and cash may differ. Step 1's note ties €12,000 to a newly created starter and warns that a reused one may differ; its how says to click **Create the starter woodland** first if offered. The lesson header comment was corrected to match. No runner code changed.
4. **MAJOR — Step 2 impossible ask.** Prompt changed to "Read the three destinations for a felled stem." (46 chars). The how says the Work Plan is still empty, that the destination buttons live on each Fell row in the Work Plan tab, shown compactly as Sell, Keep and Deadwood with the full names in the accessible name and tooltip, and points forward to step 4. The "Left on site as fallen deadwood" quotation (alternate renderer only) was removed. Step 4's how now carries the hands-on instruction: open the Work Plan, inspect a Fell row's destination buttons, optionally switch a small poor stem to Deadwood or Keep.
5. **MINOR — Progress panel.** Step 6's `progress: planExecution` block is removed, so the shared 15–25% chrome no longer contradicts step 5's 15–20% teaching band. Step 4's note now says the timber "contributes towards the visit"; step 2's why says "Selling contributes towards the visit". The quote remains what establishes whether the sale covers it.
6. **MINOR — Test.**
   - Removed the "permanently exempt" / "competitors are not thinned" pins; asserts the corrected Habitat wording and that neither "permanent" nor "competitors are not thinned" appears.
   - Added a hard-ban list of fabricated score phrasings (`awards … points`, `+N points`, `N points`, `biodiversity points`, `habitat score`, `scores the habitat`, `points for each habitat/deadwood/snag`) with no negation exception, plus a self-test that the guard catches the reviewer's mutation and the other named phrasings. To keep the ban absolute, step 2's "does not give a felled stem a habitat score" became "does not rate a felled stem for its wildlife value".
   - Relabelled the step 4 group to "a non-empty pending list", with a comment that `pendingFellPresent` checks list length only.
   - Step 6: check ids updated; `yearReachedReviewTarget` removed from the allowed list and asserted absent from every step; baseline comes straight from `captureBaseline` with no hand-inserted `reviewTargetYear`; new negative cases (same year, earlier year, no baseline, null baseline year, executed but no year advanced) and a case showing completion is identical whether the baseline target is null, 29 or 32.
   - Asserts no step has a `progress` block, plus the new start-path, step 2/4 and "contributes towards" wording.
   - Comment that the `MultiRoutes.cs` / csproj substring checks are registration-by-inspection, not a served-page test.
   - Group count stays 18 (assertions were added inside existing groups); no other assertion was weakened.

### Gates (run at `ac65f620`)

Node v26.13.1 from the mapped `Z:` drive; dotnet via `~/.dotnet/dotnet` in WSL.

| Command | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` `0 Warning(s)` `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node tests/intro-three-page/check-intro-contract.mjs` | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| `node tests/tutorial-planting/chapter2.test.mjs` | `52 tutorial-planting assertions PASS` |
| `node tests/tutorial-ch3/chapter3.test.mjs` | `PASS chapter3: 18 assertion groups` |
| `node tests/encyclopedia/encyclopedia.test.mjs` | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| `node tests/theme/theme.test.mjs` | `PASS 27 checks` |
| `git diff --check` | clean |
| `.p0ref/SitkaLab.Core.dll` sha256 after build | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged) |

**Mutation guard.** With "The game awards 5 points for each Habitat Tree." injected after step 3's first sentence in the working tree, the suite failed (exit 1): `AssertionError [ERR_ASSERTION]: no fabricated score claim matching /\bawards?\b[^.]*\bpoints?\b/i`. After `git checkout --` of the lesson the tree was clean and the suite passed again (`PASS chapter3: 18 assertion groups`, exit 0).

### Still unverified

- No browser or rendered playthrough; no engine-backed run of steps 4–6. The step 6 change is proven only on synthetic snapshots through the real `evaluateCheck`; the runner's baseline handoff was not re-probed.
- Step 6 now completes once one year has passed after execution with History open, even if the player stops short of the review year the copy names. This is the accepted trade-off of the owner decision.
- The "Skip to Review · Year …" label in step 6's how matches `time-history.js` source; not seen on screen.
- Earlier §4 note on Leave as Deadwood availability: the independent review traced that the Money-on starter path initialises Stage 4, so the option should be accepted; still not observed in a running page.
- Earlier §4 note on `reviewTargetYear` filling lazily no longer applies to step 6, which does not read it.
- Not independently re-reviewed.

## REPAIR R2 (2026-12-08)

Builder: Claude Opus 5.5, medium. Input: `INDEPENDENT-REVIEW-R2.md` (review branch @ `4a0c4873`, verdict NEEDS CHANGES: one MAJOR, two MINOR) and the owner's in-principle acceptance of splitting Step 6. Started from `d1fb10f8` in the existing lane worktree `CCF-Multi-2D-TutorialCh3-20261207`, which was clean and matched origin. `.p0ref/SitkaLab.Core.dll` sha256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after. Changed files: `src/Ui/multi/tutorial/lessons/03-timber-habitat.js`, `tests/tutorial-ch3/chapter3.test.mjs` and this handoff. No change to runner.js, checks.js, curriculum.js, MultiRoutes.cs, the csproj or any other chapter.

### Findings and changes

1. **MAJOR (R2 #7): Step 6 credited time advanced before the fell. The step is now split.** The single `execute-and-review` step has been replaced by two steps:
   - **`execute-plan`** (action, "Financial Settlement & Stand Response", prompt "Execute the approved plan and settle the money.", 47 chars). Check: `woodlandIsStarter` + `fellExecutedSinceBaseline`, with `baselineFrom: 'propose-release'`, so the fell is still proven against the pre-work revision. showMe `{ pane: 'plan' }`, explainId `work-plan-gate`. The copy covers executing, watching cash and basal area change, and what happens to timber marked sold, kept or left as deadwood.
   - **`advance-and-review`** (action, "Reading the Results in History", prompt "Advance to the review year and open History.", 44 chars). Check: `woodlandIsStarter` + `yearAdvancedSinceBaseline` + `historyOpened`. It has **no** `baselineFrom`. showMe `{ focusId: 'advance' }`. The copy tells the player to open the Advance Year menu, which names the review year after the thinning ("Skip to Review · Year …"), advance to that year, then open History.
   - **Why it is split:** the engine's suggested review year moves when the fell is executed (29 -> 32), so the engine target cannot be used. Any single-step "year > baseline" test can also be satisfied by a year advanced *before* the work. With no `baselineFrom`, `advance-and-review` reads its own baseline. `runner.js` `activateStep` captures that baseline when the step opens, from the same snapshot that completed `execute-plan`. Only time advanced after execution therefore counts. This reasoning is now in the lesson header and in a comment above the two steps. This route needs no runner or checks.js change.
2. **MINOR (R2 #8): Step 2 assumed an empty Work Plan.** Step 2's how now says that a Fell row *that is still pending* shows the Sell/Keep/Deadwood buttons. It covers both cases: if the Work Plan is empty, no Fell row appears until one is queued in step 4; if it already holds orders, the player opens it and inspects them. It also says that once a plan is approved, each Fell row shows its destination read-only.
3. **MINOR (R2 #9): Step 4 could advance before its own instruction.** The inspect instruction now comes before the repeat instruction. Step 4's how tells the player to inspect the first Fell row's destination buttons as soon as it is added, before marking the remaining Crop Trees, and only then to repeat until at least three Crop Trees are marked. It also says the step ends as soon as three are marked and a Fell is queued. The note keeps the 3–5 Crop Trees / 1–2 rivals goal. Step 5's "check each Fell row's destination" is unchanged.
4. **Test.**
   - `EXPECTED_STEPS` is now the 7 ids, the count is 7 and the kinds are `read×3, action×4`.
   - The check ids, titles and showMe for both new steps are asserted.
   - `execute-plan.baselineFrom === 'propose-release'`, and `advance-and-review` is asserted to have **no** `baselineFrom`.
   - Step 2 is asserted not to say "Work Plan is still empty" or "each Fell row in the Work Plan". It is asserted to state the pending-row scope, the empty case, the reused case and the read-only approved case.
   - Step 4 is asserted to place the inspect instruction before "Then repeat for the other Crop Trees" and to keep the marking goal. Step 5 is asserted to still say "check each Fell row's destination".
   - New negative cases for `execute-plan`:
     - advanced to Year 26 with the plan kept and nothing executed → false;
     - never executed by Year 30 → false;
     - another woodland → false;
     - no baseline → false.
   - R2 reproduction for `advance-and-review`:
     1. The pre-work baseline is at Year 25.
     2. The player advances to Year 26 with no execution, and `execute-plan` stays false.
     3. A fell in Year 26 completes `execute-plan`.
     4. `captureBaseline` at that post-fell snapshot gives year 26 and revision 4.
     5. History open in an unchanged Year 26 makes `advance-and-review` **false**.
     6. The same snapshot against the pre-work baseline would have been **true**, which shows why the split matters.
     7. Year 30 with History open → true. Without History, on another woodland, or with no baseline → false.
     8. These results are the same for `reviewTargetYear` null, 29 and 32.
   - The previous `fellExecutedSinceBaseline` and `yearAdvancedSinceBaseline` primitive negatives remain. The fabricated-score ban and its self-test are unchanged. Group count is 19, up from 18.

### Gates (working tree before the R2 commit; the committed tree is identical)

Node v26.13.1 from the mapped `Z:` drive (`net use Z: \\wsl.localhost\Ubuntu`). dotnet via `~/.dotnet/dotnet` in WSL. All runs exited 0.

| Command | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` `0 Warning(s)` `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node tests/intro-three-page/check-intro-contract.mjs` | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| `node tests/tutorial-planting/chapter2.test.mjs` | `52 tutorial-planting assertions PASS` |
| `node tests/tutorial-ch3/chapter3.test.mjs` | `PASS chapter3: 19 assertion groups` |
| `node tests/encyclopedia/encyclopedia.test.mjs` | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| `node tests/theme/theme.test.mjs` | `PASS 27 checks` |
| `git diff --check` | clean |
| `.p0ref/SitkaLab.Core.dll` sha256 before/after build | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged) |
| Prompt lengths | 49 / 46 / 50 / 45 / 48 / 47 / 44 (max 55) |

The Chapter 3 and encyclopedia suites emitted Node's experimental localStorage warning. Only the lesson and the test differed from `d1fb10f8` before this handoff was appended.

**Mutation guard.** Both mutations were run in a scratch copy of the lab tree in Windows `%TEMP%` (excluding `bin`, `obj` and `.p0ref`). The scratch copy was deleted afterwards. The lane worktree was never mutated.
- Fabricated score: the baseline run passed (`PASS chapter3: 19 assertion groups`, exit 0). With "The game awards 5 points for each Habitat Tree." injected after step 3's first sentence, the run failed (exit 1) at test line 103: `AssertionError [ERR_ASSERTION]: no fabricated score claim matching /\bawards?\b[^.]*\bpoints?\b/i`. After restoring the lesson the run passed again (exit 0).
- Split guard (extra): with `baselineFrom: 'propose-release'` re-added to `advance-and-review`, the run failed (exit 1) at test line 211: `AssertionError [ERR_ASSERTION]: advance-and-review uses its own post-execution baseline`. After restoring the lesson the run passed again (exit 0).

### Still unverified

- **The split was tested only on synthetic snapshots** through the real `evaluateCheck` and `captureBaseline`. The real runner was not driven: no `tutorialAfterRender` probe was run. The claim that `advance-and-review`'s baseline is captured from the post-fell snapshot comes from reading `runner.js` (`activateStep` → `captureBaseline(snapshot)` and `checkBaselineOf` with no `baselineFrom`), not from executing it.
- There was no browser or rendered playthrough and no engine-backed run of steps 4–7. The "Skip to Review · Year …" label and the read-only destination label on approved rows come from source and were not seen on screen.
- `advance-and-review` still completes after one year past the fell with History open, even if the player stops short of the named review year. This is the accepted lenient trade-off.
- `historyOpened` is not latched. If History is open when the year advances, the step completes on that render; if not, the player opens it afterwards. Neither path has been observed.
- Chapter 1's "permanent" Habitat wording (R2 note) is outside this lane and unchanged.
- R2 has not been independently re-reviewed.

## REPAIR R3

Base `638a49de`. Source: `INDEPENDENT-REVIEW-R3.md` on the review branch at `9534cb5f` (NEEDS CHANGES). This is a copy-only change. No change was made to `checks.js`, `runner.js`, curriculum, engine or any shared file. Check ids, step ids, prompts and step order are unchanged.

### Findings

- **#9 (MINOR, NOT FIXED in R2) — Step 4's destination instruction could still be overtaken.** On a reused starter that already has two Crop Trees, step 4 completes as soon as a third Crop Tree and a pending Fell exist. The runner then auto-advances before the player reaches step 4's "open the Work Plan and inspect the destination" sentence. **Fixed by moving the destination inspection into step 5.** Step 5 ends only on an explicit Approve, which is the last action in its copy, so the instruction cannot be overtaken.
  - Step 4 (`propose-release`) `how` now covers only marking: Retain as Crop Tree, tick its rivals, Add to Fell plan, and repeat until at least three are marked. It adds a forward pointer: "New Fell rows start on Sell & Extract; you will choose each row's destination in the next step, before you approve." The destination-inspection sentence is removed. The `note`, with 3–5 Crop Trees, 1–2 direct crown competitors and commercial volume on Sell & Extract, is unchanged.
  - Step 5 (`review-quote`) `how` now runs in this order. First, inspect the destination on each Fell row (Sell, Keep or Deadwood); optionally switch a small, poor stem to Deadwood or Keep. Then read the quote and the projected basal-area reduction, adjusting trees or destinations if the net cash looks poor. Only then click Approve. The `note` now opens "Open the Work Plan, decide where each felled stem goes, and then read the quote as a whole".
- **#10 (NEW MINOR) — Step 7 can ask for one more year.** Recorded, not redesigned. A year advanced between the fell and step 7 opening is already inside step 7's baseline. Examples are a fell executed early while step 4 is active, or Pause on step 6, fell, advance, then Resume. That year does not count, so the player may need to advance one more year. This is the accepted cost of the owner-approved post-execution baseline. It fails closed: step 7 can never complete early and never credits time advanced before the fell. The lesson's header comment now states this. **This replaces the R2 "Still unverified" line saying one year past the fell is always enough:** it is enough only when step 7 opens before any further advance.

### Test changes (`tests/tutorial-ch3/chapter3.test.mjs`)

- Removed the R2 assertions that pinned step 4's old inspect-before-repeat wording and its indexOf ordering.
- Added negative checks: step 4's prompt and `how` must not ask the player to inspect a destination (`/inspect[^.]*destination/i`), and step 4 must not carry the "switch a small, poor stem" choice. The marking-goal assertion now also requires Sell & Extract in the step 4 note, and step 4 must still name Retain as Crop Tree and Add to Fell plan.
- Added a positive ordering check: step 5's `how` contains "First inspect the destination on each Fell row (Sell, Keep or Deadwood)" before "Then read the quote", which comes before "click Approve". It also carries the optional Deadwood/Keep switch.
- No negative case was weakened or deleted. The fabricated-score ban and its self-test, and the `baselineFrom` split guard, are unchanged. The group count stays at 19.

### Gates (working tree before the R3 commit; the committed tree is identical)

Node v26.13.1 from mapped `Z:`. dotnet via `~/.dotnet/dotnet` in WSL. All runs exited 0.

| Command | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` `0 Warning(s)` `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node tests/intro-three-page/check-intro-contract.mjs` | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| `node tests/tutorial-planting/chapter2.test.mjs` | `52 tutorial-planting assertions PASS` |
| `node tests/tutorial-ch3/chapter3.test.mjs` | `PASS chapter3: 19 assertion groups` |
| `node tests/encyclopedia/encyclopedia.test.mjs` | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| `node tests/theme/theme.test.mjs` | `PASS 27 checks` |
| `git diff --check` | clean |
| `.p0ref/SitkaLab.Core.dll` sha256 before/after build | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged) |
| Prompt lengths | 49 / 46 / 50 / 45 / 48 / 47 / 44 (unchanged, max 55) |

Node's experimental localStorage warning appeared in the Chapter 3 and encyclopedia suites.

**Mutation guards.** These ran in a scratch copy of the lab tree in Windows `%TEMP%`, excluding `bin`, `obj`, `.p0ref` and `node_modules`. The copy was deleted afterwards, and the lesson hash after restore matched the original. The lane worktree was never mutated.

| Mutation | Before | With mutation | After restore |
| --- | --- | --- | --- |
| "The game awards 5 points for each Habitat Tree." appended to step 3's `why` | exit 0, 19 groups | exit 1, line 103: `no fabricated score claim matching /\bawards?\b[^.]*\bpoints?\b/i` | exit 0, 19 groups |
| `baselineFrom: 'propose-release'` re-added to `advance-and-review` | exit 0, 19 groups | exit 1, line 217: `advance-and-review uses its own post-execution baseline` | exit 0, 19 groups |
| (extra) R2-style "inspect that row's destination buttons" sentence re-added to step 4 | exit 0, 19 groups | exit 1, line 130: `step 4 does not ask the player to inspect a destination (it can be overtaken)` | exit 0, 19 groups |

### Still unverified

- No rendered browser playthrough and no engine-backed run of steps 4–7. The R3 reviewer's runner probes are the only exercise of real runner transitions; this repair did not re-run them.
- Step 5's destination ordering is copy only. Nothing gates on the player actually inspecting or changing a destination, because no engine check reads a Fell row's destination.
- Finding #10 is still present by design and was not tested with a new fixture.
- R3 has not been independently re-reviewed.
