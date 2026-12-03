# Implementation handoff — MULTI-2D-TUTORIAL-LESSON-CARDS-20261203

| Field | Value |
|---|---|
| Task | MULTI-2D-TUTORIAL-LESSON-CARDS-20261203 — Chapter 1 lesson cards, 12-step owner-approved sequence |
| Role | Implementation sub-agent (sole writer for this lane) |
| Base | `origin/integration/2d-sim` @ `4aa74016c134e4527628982646f6cdea01eb7f5d` |
| Branch | `feat/multi-2d-tutorial-lesson-cards-v1` |
| Lesson commit | `1895470a47ff6187c1b1fbdd6137cd2dcfb48f5c` |
| Handoff commit | `61923fa7edef17e5d75ffe125e0be2ebc63dc33e` |
| Review R1 | Gemini 4 Neon, `review/multi-2d-tutorial-lesson-cards-v1` @ `c32da02934c6031bd6603bc75cd22b603d827164`: **CHANGES REQUIRED** (0 BLOCKER, 4 MAJOR, 4 MINOR, 1 NIT) |
| Repair commit (lesson) | `7d20a30085c0a05331ac16c871e57ff71009649e` (F-01, F-02, F-05, F-09) |
| Repair commit (handoff) | the commit that updates this file (reported back to the coordinator with its SHA) |
| Status | **Repaired after independent review R1; static gates PASS; NOT re-reviewed, NOT browser-verified and NOT Unity-verified** |
| origin/main | **Not touched.** `origin/integration/2d-sim` not touched. No merge, no PR. |

## 1. Files changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js` | 13 → 12 steps, new copy, header comment, title/blurb/intro |
| `Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/IMPLEMENTATION-HANDOFF.md` | this handoff |
| `Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/module-graph.log` | gate 1 captured output |
| `Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/node-check.log` | gate 2 captured output |
| `Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/lesson-structure.log` | step/check structure check output |
| `Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/evidence/review-r1-strings.log` | review R1 repair string checks (added in the repair round) |

Nothing else was edited: not `checks.js`, `runner.js`, `curriculum.js`, `main.js`, any panel, any C#, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or `specs/**`. No `.meta` created.

## 2. Step table (old → new)

Old order (13): `observe, trees, crop, competitors, mark, wave1, execute1, advance1, compare1, wave2, advance2, wave3, finalReview`.

| # | New id | Kind | Check (all with `woodlandIsStarter`) | Old id | Notes |
|---|---|---|---|---|---|
| 1 | `observe` | read | — | `observe` | showMe `stand-chip` kept; Avg DBH / BA baseline, density explanation, 5 m / 10 m ruler kept |
| 2 | `trees` | read | — | `trees` | `lens:trees` spotlight, showMe, `lenses-tools` kept; stem form added |
| 3 | `crop` | action | `cropTreeCountIncreased` | `crop` | prompt verbatim; "anchor"/"framework" removed; 70–100/ha + 1–2 competitors; `capturesThen`, `ringWhileSelecting` kept |
| 4 | `habitat` | **read** | — (no engine check exists) | *new* | showMe `{pane:'tree'}` |
| 5 | `competitors` | action | `competitionShownForCropTree` | `competitors` | `focal-crop`, `hegyi-ci` kept; `buttonHighlight: true` added |
| 6 | `mark` | action | `pendingFellPresent` | `mark` | spotlight **removed** (was `workplan`); no `buttonHighlight`; 1–3 → 1–2 |
| 7 | `wave1` | action | `cropTreesMarkedAndReleased` (WAVE1_TARGETS 4/4) | `wave1` | id, progress, `focal-crop`, ring kept |
| 8 | `reviewPlan` | **read** | — (no prune check exists) | *new* | spotlight `workplan`, showMe `{pane:'plan'}` |
| 9 | `execute1` | action | `quoteShown` + `fellExecutedSinceBaseline` + `workPlanEmpty` | `execute1` | `baselineFrom: 'wave1'` kept (wave1 still exists) |
| 10 | `advance1` | action | `yearReachedReviewTarget` | `advance1` | prompt verbatim "Advance 5 years …" |
| 11 | `compare1` | read | — | `compare1` | prompt verbatim; showMe `learn-then-now` kept |
| 12 | `historyFinale` | read | — | *new* (replaces `finalReview`) | showMe `history-open` |
| — | removed | | | `wave2`, `advance2`, `wave3`, `finalReview` | three-thinning tail dropped |

## 3. Copy sources

- Verbatim owner prompts (from the dispatch): `crop`, `habitat`, `reviewPlan`, `advance1`, `compare1`.
- Owner-specified content for notes/whys (dispatch): crop spacing/stocking, habitat ecology and exemption, 15–25% basal-area reduction, pruning for knot-free sawlogs, 5-year review cycle, delta example "Avg DBH: 24.3 cm (+1.8 cm since Thinning 1)".
- Retained from the previous file (TUTORIAL-POLISH-20261202 / Appendix A.1): most `observe`, `trees`, `competitors`, `mark`, `wave1`, `execute1`, `compare1` wording, edited only where the new flow required it (e.g. "across all three thinnings" → "for judging Thinning 1"; `mark` 1–3 → 1–2; "Crop Tree" → real label "Retain as Crop Tree"; "Add to Work Plan" → real label "Add selected to Fell plan", corrected in the R1 repair).
- Implementer-written (owner review recommended): prompts for `observe`, `trees`, `competitors`, `mark`, `wave1`, `execute1`, `historyFinale` (shortened from the dispatch step titles) and the `historyFinale` note/how/why.
- Ecology boundary: 10–12 m spacing, 70–100 Crop Trees/ha, 15–25% basal-area reduction and the 5-year review are **owner teaching guidance, not engine rules** (recorded in the header comment, spec A-05). Arithmetic consistency only: square spacing of 10 m ≈ 100 trees/ha, 12 m ≈ 69 trees/ha; 0.16 ha × 70–100/ha ≈ 11–16 Crop Trees, consistent with the retained "12 to 16 … once the stand is mature" intro line.

## 4. Schema decisions

- **New steps are `read`.** `checks.js` has no habitat-tree, prune or History check. An action step with no known check renders "This step cannot be checked right now." and can never complete, so `habitat`, `reviewPlan` and `historyFinale` are reads (Continue button). No check id was invented and `checks.js` is unchanged.
- **Every check id used is in `CHECKS`** (see `evidence/lesson-structure.log`): `woodlandIsStarter`, `cropTreeCountIncreased`, `competitionShownForCropTree`, `pendingFellPresent`, `cropTreesMarkedAndReleased`, `quoteShown`, `fellExecutedSinceBaseline`, `workPlanEmpty`, `yearReachedReviewTarget`.
- **`baselineFrom: 'wave1'`** on `execute1` and the `wave1` id are load-bearing (runner `checkBaselineOf`, the inherited quote latch in `tutorialAfterRender`). Both kept. Inserting the read step `reviewPlan` between them does not break this: the runner looks up `entry.baselines['wave1']` by id, and `wave1`'s latch of `quoteShown` happens while `wave1` is active.
- **`capturesThen`** stays on `crop` (focal-crop halo and Then vs. Now). **`ringWhileSelecting`** stays on `crop` and `wave1`.
- **`buttonHighlight: true`** on `competitors` is forward-compatible metadata for a scaffolded action-button highlight active only in that step. `runner.js` has no schema validator and ignores unknown fields; **nothing consumes it yet** (runner/main.js are outside this fence). `mark` deliberately has neither `spotlight` nor `buttonHighlight`.
- Data-only module, no imports, `schemaVersion: 1`, every step and nested object `Object.freeze`d (deep-freeze verified), UTF-8 without BOM, LF only (0 CR bytes; module-graph enforces this).

## 5. Pending UI affordances (follow-up lanes)

None of these exist at base `4aa74016`. No `how` tells the player to click them; each is named as a pending follow-up.

| Affordance | Status at base | Step | Copy that depends on it |
|---|---|---|---|
| "Designate as Habitat Tree" control + habitat-tree engine state | missing | `habitat` | prompt "Designate one tree as a permanent Habitat Tree."; why "Habitat trees are permanently exempt from commercial felling and timber pruning" (today this is only a player convention) |
| Habitat-aware exemption (Fell/Prune refusal for habitat trees) | missing | `habitat`, `mark`, `reviewPlan` | "keep it out of the Work Plan"; "automatically skips Habitat Trees" |
| Engine check for a designated habitat tree | missing | `habitat` | step must stay `read` until one exists |
| "Prune All Eligible Crop Trees" batch toggle | missing | `reviewPlan` | how "The intended 'Prune All Eligible Crop Trees' batch toggle … is a pending follow-up"; prompt "prune crop trees" is satisfiable today via per-tree **Add to Prune plan** |
| Engine check for prunes queued | missing | `reviewPlan` | step stays `read` |
| "Advance 5 Years (Review Cycle)" button | missing | `advance1` | note "A single 'Advance 5 Years (Review Cycle)' button is planned"; prompt "Advance 5 years" |
| Top-bar change deltas, e.g. "Avg DBH: 24.3 cm (+1.8 cm since Thinning 1)" | missing (top bar shows `Avg DBH x cm · BA y m²/ha`) | `compare1` | prompt "… top-bar deltas."; note example |
| Per-tree growth line/curve in the side inspector | missing | `compare1` | prompt "Inspect your Crop Tree's growth curve …"; how points to the existing Then vs. Now panel instead |
| Next-action highlight for `habitat`, `reviewPlan`, `historyFinale` | `main.js` `NEXT_ACTION_BY_STEP` has no entry | those steps | no highlight appears on these steps (harmless); entries for `wave2`/`advance2`/`wave3`/`finalReview` are now dead |
| Consumer for `buttonHighlight` | missing | `competitors` | metadata only |

Real controls named in `how` (verified in source at base): Woodland/Trees lens buttons; top-bar `#stand-chip` ("Avg DBH … · BA …"); Tree panel **Retain as Crop Tree** (`MultiMarkCrop`); ranked competitor list with CI share, tick boxes and the add-form button **Add selected to Fell plan** / **Add selected N to Fell plan** (`#add-button`, `panels/fell-draft.js:149-151`; `MultiAddToPlan` is not used by `src/Ui/multi`); Pruning box **Add to Prune plan** (`MultiAddToPrunePlan`) with eligibility text; Work Plan pane with order remove buttons, **Approve**, **Execute** and the execute confirmation dialog; top-right time controls **Advance Year** (`#advance`, the only time control visible in Chapter 1); **Skip to review** (`#skip-review`, label may read "Skip → Yr N") sits in the Woodland details (⋯) dialog and is hidden by `body[data-tutorial-simplify] #skip-review` (`multi.css:1016`) until the player chooses **Show all controls**; Learn **Then vs. Now** (`#learn-then-now`); map-toolbar **History** (`#history-open`) opening "Woodland History" with **Overview charts**: Basal area, the DBH chart (titled by the engine's diameter metric, default "Quadratic mean DBH", `panels/time-history.js:362`; the lesson names it "Quadratic mean DBH line"), Living stems, Felled stems and natural deaths, and **Timber from felling** (cumulative sold / left as deadwood; Money On).

Stem form / Class C (`trees`, `habitat`): the prototype shows no stem-form grade or Class C; both `how` texts now say so and call it a pending follow-up (R1 F-05).

## 5a. Review R1 disposition

| Finding | Severity | Disposition |
|---|---|---|
| F-01 `mark.how` named "Add Fell to Work Plan" | MAJOR | **FIXED** in `7d20a300`: "Add selected to Fell plan (the button shows how many you have ticked)"; §5 controls list corrected |
| F-02 `advance1.how` led with hidden Skip to review | MAJOR | **FIXED** in `7d20a300`: leads with Advance Year in the top-right time controls; Skip to review mentioned only inside the details (⋯) dialog after Show all controls. Owner prompt and the planned 5-year button note unchanged |
| F-05 stem form / Class C presented as inspectable | MINOR | **FIXED** in `7d20a300`: pending-follow-up parentheticals in `trees.how` and `habitat.how`; habitat says any non-Crop living tree that looks coarse can stand in |
| F-09 "mean DBH line" | NIT | **FIXED** in `7d20a300`: "Quadratic mean DBH line" |
| F-03 `buttonHighlight` / `NEXT_ACTION_BY_STEP` highlight | MAJOR | OUT OF FENCE follow-up (runner/main.js); not fixed here |
| F-04 six browser harnesses still walk the old flow | MAJOR | OUT OF FENCE follow-up (`tests/**`); not fixed here (see §8) |
| F-06 engine suggested review gap is 4 years, copy says 5 | MINOR | OUT OF FENCE follow-up (engine/checks); not fixed here |
| F-07 localStorage step migration | MINOR | OUT OF FENCE follow-up (runner/persistence); not fixed here |
| F-08 stale `main.js` entries, `curriculum.js:151` "several thinnings", spec lag | MINOR | OUT OF FENCE follow-up; not fixed here |

The repair changed only five `how` strings (`trees`, `habitat`, `mark`, `advance1`, `historyFinale`); `evidence/review-r1-strings.log` confirms every other field, all five owner prompts, step order, ids, checks, `baselineFrom`, `capturesThen` and `ringWhileSelecting` are byte-identical to `61923fa7`.

## 6. Non-step copy changed (owner-review items)

| Field | Before | After |
|---|---|---|
| `title` | Transforming a Small Plantation (Three-Thinning Sequence) | Transforming a Small Plantation (First Thinning & Review) |
| `blurb` | Build a full Crop Tree framework across a small Sitka plot over three thinnings while watching average trunk width and stand density. | Choose your first Crop Trees and a Habitat Tree across a small Sitka plot, carry out one thinning, and watch average trunk width and stand density respond over a 5-year review. |
| `intro` | This 0.16-hectare Sitka spruce plot has two racks and about 288 trees. A good rule of thumb for conifers is to space Crop Trees roughly 10 to 12 metres apart—which works out to about 12 to 16 Crop Trees here (6–8 per rack). Over three thinning cycles, you will work through your first release step by step, then build out the whole plot while watching Average DBH and Basal Area in the top bar. You choose the trees—there is no single right cut. | This 0.16-hectare Sitka spruce plot has two racks and about 288 trees. A good rule of thumb for conifers is to space Crop Trees roughly 10 to 12 metres apart—which works out to about 12 to 16 Crop Trees here (6–8 per rack) once the stand is mature. In this lesson you will work through your first release step by step, extend Thinning 1 across both racks, then advance one 5-year review and read the response in the top bar and History. You choose the trees—there is no single right cut. |

Owner's em-dash (no spaces) and en-dash range style kept. The title is shown in the curriculum menu and step card eyebrow; `Docs/Handoffs/MultiRack-Simulation-20261201/screen-polish/IMPLEMENTATION-HANDOFF.md` and `tests/screen-polish-ui/drive-screen-polish.mjs` mention "Transforming a Small Plantation" (prefix unchanged).

## 7. Verification

All commands run from the worktree root `C:/Users/hp/.t3/worktrees/CCF-HP/feat-multi-2d-tutorial-lesson-cards-v1` (Git Bash, node v26.13.1).

**Path discrepancy:** the dispatch named `tools/module-graph.mjs`; the real gate is `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs`.

**Gate 1 — module graph: PASS** (`evidence/module-graph.log`)
```
$ node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[… tutorial/lessons/01-reading-releasing.js …]
exit=0
```

**Gate 2 — syntax: PASS** (`evidence/node-check.log`)
```
$ node --check Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
exit=0
```

**Gate 5 — structure: PASS** (`evidence/lesson-structure.log`; a throwaway script outside the repo imports the lesson and `checks.js`)
```
schemaVersion 1 | steps 12 | order matches true
deep frozen true
execute1 … baselineFrom=wave1(exists)
contains anchor/framework in crop: false
```
Every action step's check ids are in `CHECKS`; no action step lacks a check. BOM check: file starts `//`; CR count 0.

**R1 repair re-run (on `7d20a300`):** gates 1, 2 and 5 re-run; `module-graph.log`, `node-check.log` and `lesson-structure.log` output is identical, so they are unchanged. New `evidence/review-r1-strings.log`: BOM false, CR 0, all six F-01/F-02/F-05/F-09 string checks PASS, only the five `how` fields changed, five owner prompts unchanged.

**Gate 3 — fence** (after the lesson commit, before this handoff commit):
```
$ git diff --name-only origin/integration/2d-sim..HEAD
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
```
After the handoff commit the list adds only `Docs/Handoffs/MultiRack-Simulation-20261203/tutorial-lesson-cards/**`; the final output is reported to the coordinator.

**Gate 4 — clean tree:** `git status --short` after the final commit is reported to the coordinator (it cannot be captured inside the commit it describes).

## 8. Not verified

- **No browser run.** The lesson was not walked in the page; no rendered review of the step cards, spotlights or Then vs. Now.
- **No Unity, no C# build/test** (none needed for a JS data file, but the embedded-asset rebuild of the lab UI was not run either; UI edits are served from embedded resources, so a rebuild is needed before a browser check).
- **Existing browser harnesses will need updating (out of fence, not run):** they walk the old 13-step flow and expect `crop` → `competitors`/`mark` and `wave1` → `execute1` to auto-advance; the new read steps `habitat` and `reviewPlan` now need a Continue click in between, and `wave2`/`advance2`/`wave3`/`finalReview` no longer exist:
  - `tests/tutorial-part1-ui/drive-tutorial-part1.mjs` (explicit 13-id list, waves 2–3, `finalReview`)
  - `tests/floating-tutorial-ux/drive-floating-tutorial.mjs` (`waitStep('wave2')`)
  - `tests/tutorial-flow-fix/drive-tutorial-flow.mjs` (`mark`/`wave1` → `execute1` sequence)
  - `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs` (reads `observe`/`mark`/`compare1` copy; any phrase assertions will see new text)
  - `tests/screen-polish-ui/drive-screen-polish.mjs`, `tests/ui-redesign/drive-ui-redesign.mjs` (step walks; impact unchecked)
- **Saved progress** (localStorage) from the old lesson: the runner falls back to the first uncompleted step when `activeStepId` no longer exists, so a player mid-way may land on `habitat`; reasoned from `runner.js`, not observed.
- **"Advance 5 years":** `yearReachedReviewTarget` completes at the engine's own suggested review year, which review R1 (F-06) reports as 4 years, not 5; the copy says 5 years per owner instruction. Not checked against a live engine preview.

## 9. Residual items for the coordinator / owner

1. **Spec sync needed:** `specs/multi-2d-tutorial-part1-v1/spec.md` §5.5.1 (title, blurb, intro, 13-step list) and Appendix A.1 now lag this file; a separate authorised spec lane must bring them in line (also ruling B-2's "verbatim, never change the copy" text).
2. **Owner review:** title/blurb/intro (§6) and the implementer-written prompts and `historyFinale` copy (§3).
3. **Label discrepancy:** the dispatch called the single-step control "Advance one year"; its visible label at base is **Advance Year** (`multi.html` `#advance-label`). The lesson uses the real label.
4. **History wording:** History has no standing timber-volume chart; "timber volume recovery" is taught via the cumulative **Timber from felling** chart and the DBH/basal-area lines. History's DBH chart uses the engine diameter metric (default quadratic mean DBH), not the top bar's "Avg DBH".
5. Follow-up lanes in §5 (habitat control/state/check, batch prune, 5-year button, top-bar deltas, inspector growth line, `buttonHighlight` consumer, `NEXT_ACTION_BY_STEP` entries) and the harness updates in §8.
