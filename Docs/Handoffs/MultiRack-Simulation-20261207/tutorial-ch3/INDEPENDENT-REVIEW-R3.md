# Independent R3 review of Tutorial Chapter 3 repair R2

Reviewed head `638a49de87bf47f0a09eab119a873960ced29a84`, feature branch `feat/multi-2d-tutorial-ch3-timber-habitat-v1`. Prior reviewed head `d1fb10f8ca7bbaf936a0a1a86e0be57807215c68`. Integration base `1260a798008998fe7b6309b0f446e905d0850f62`. Project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`. Independent Codex GPT-6.2 Sol, medium effort, as requested and confirmed by the runtime. I used a detached checkout of the exact feature head because the feature branch was already checked out, and used the existing review worktree at `4a0c4873` for this report.

The repair diff has exactly three files, the lesson, its test and the implementation handoff. The six findings closed in R2 were outside this review. Source and test paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## R2 findings

| Finding | Outcome | Evidence |
| --- | --- | --- |
| #7 — MAJOR — Pre-fell time could satisfy the review step | **FIXED** | `runner.js:273–279` captures the baseline at activation. Lines 336–342 pass the completion snapshot to the next step, and lines 1173–1178 evaluate that next step on a subsequent frame. Lines 254–257 let Step 6 inherit Step 4's baseline while Step 7 reads its own. `checks.js:300–306` requires a newer work revision and an actual Fell event after the baseline revision. Lines 374–375 require History to be open in the current snapshot and lines 392–395 require a strictly later year. See finding #10 for the converse case. |
| #8 — MINOR — Step 2 assumed an empty Work Plan | **FIXED** | Lesson line 67 covers an empty plan, reused pending Fell rows and read-only approved destinations. The starter check ignores plan contents at `checks.js:249–258`. Money is on for this starter. `work-plan.js:101–116` renders the destination as a pill on approved rows and renders Sell, Keep and Deadwood buttons with full accessible names and tooltips on pending rows. |
| #9 — MINOR — Step 4 could advance before its destination instruction | **NOT FIXED** | Lesson lines 87–91 improve the clean-start sequence. In the runner probe, queuing the first Fell at one Crop Tree left Step 4 active. On a reused starter with two Crop Trees and no pending work, following the first sentence marks the third Crop Tree and queues a Fell. That queue action satisfies both checks and auto-transitions before the instruction to open the plan and inspect the row. Starting with two Crop Trees and an existing pending Fell, the mark itself advances the card. Step 5 still exposes the destination check before approval. The test only checks the order of phrases. |

## Runner probes and new finding

I drove the real `tutorialAfterRender` and Continue, Pause and Resume handlers in a scratch copy with the Chapter 2 DOM stand-in and synthetic snapshots.

| Sequence | Observed result |
| --- | --- |
| Advance from Year 25 to 26 before planning, approve, advance again before the Fell, then fell in Year 27 | Step 6 waited for execution. Step 7 captured Year 27. Opening History in Year 27 did not complete it. |
| From that Year 27 Fell, advance to Year 28 while History is closed and then open History | Step 7 waited for History and completed on opening. |
| Fell in Year 25 and jump to Year 30 with History open | Step 7 completed. No exact-target comparison. |
| Execute an already approved Fell while Step 4 is active, in Year 25, then advance to Year 26 and open History before finishing Steps 4–5 | Step 6 credited the Year 25 Fell, and Step 7 captured Year 26. The lesson stayed open until Year 27, even after clearing the later approved plan. |
| Supply a Fell frame during Step 5 without an observed approved frame | Step 5 still required approval. In the normal UI, approval publishes a frame before execution can proceed (`commands.js:863–872`, `api.js:817–842`), so Step 6 is normally active by execution. An early Fell remains eligible for Step 6 if Steps 4–5 are satisfied and the original baseline is retained. The missed-approval-frame behavior predates R2. |
| Pause on Step 6, fell in Year 25, advance to Year 30, open History, then Resume | Step 6 credited the Fell, but Step 7 required Year 31. |

10. **NEW MINOR — Step 7 can reject a completed post-Fell review.** The split fixes the false positive in #7, but uses the year when the runner observes Step 6 completion. A qualifying Fell can predate that snapshot. The early-Step-4 and Pause/Resume probes both had a later year and History open by Step 7 activation. Both required a further year. The handoff at line 209 correctly discloses that the named review year is unnecessary in normal sequencing. Its claim that one year past the Fell is sufficient omits these cases.

The seven unique IDs are `stand-economics`, `three-destinations`, `habitat-and-deadwood`, `propose-release`, `review-quote`, `execute-plan` and `advance-and-review`. Prompt lengths are 49 / 46 / 50 / 45 / 48 / 47 / 44, all within 55. All check IDs resolve. No additional engine-copy discrepancy surfaced in the changed lines. The new check assertions discriminate actual outcomes on their supplied snapshots. The Step 4 copy assertion does not exercise reused starter state, and the post-execution baseline fixture models immediate activation only.

## Independent gates

Node v26.13.1 on mapped `Z:`. WSL .NET SDK 8.0.134. The copied `.p0ref/SitkaLab.Core.dll` SHA-256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the build.

| Command | Observed result, exit 0 |
| --- | --- |
| `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node tests/intro-three-page/check-intro-contract.mjs` | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| `node tests/tutorial-planting/chapter2.test.mjs` | `52 tutorial-planting assertions PASS` |
| `node tests/tutorial-ch3/chapter3.test.mjs` | `PASS chapter3: 19 assertion groups` |
| `node tests/encyclopedia/encyclopedia.test.mjs` | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| `node tests/theme/theme.test.mjs` | `PASS 27 checks` |
| `git diff --check`, `git diff --check d1fb10f8..HEAD`, `git diff --check 1260a798..HEAD` | No output. Detached checkout clean. |

Node emitted its experimental localStorage warning in Chapter 2, Chapter 3 and encyclopedia tests.

## Mutation guards

Both mutations were run outside the lane in a Windows temp copy. The restored lesson and test hashes matched the detached checkout.

| Mutation | Before | With mutation | After restore |
| --- | --- | --- | --- |
| Added “The game awards 5 points for each Habitat Tree.” to Step 3 | Exit 0, 19 groups | Exit 1, line 103, `AssertionError [ERR_ASSERTION]: no fabricated score claim matching /\\bawards?\\b[^.]*\\bpoints?\\b/i` | Exit 0, 19 groups |
| Restored `baselineFrom: 'propose-release'` on `advance-and-review` | Exit 0, 19 groups | Exit 1, line 211, `AssertionError [ERR_ASSERTION]: advance-and-review uses its own post-execution baseline` | Exit 0, 19 groups |

A rendered browser playthrough and an engine-backed end-to-end pass remain unverified. The runner probes establish the state transitions on the supplied snapshots.

NEEDS CHANGES
