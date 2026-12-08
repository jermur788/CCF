# Independent re-review of Tutorial Chapter 3 repair R1

NEEDS CHANGES

Reviewed head: `d1fb10f8ca7bbaf936a0a1a86e0be57807215c68` on `feat/multi-2d-tutorial-ch3-timber-habitat-v1`. Repair `ac65f620`, previously reviewed head `190dace2`, integration base `1260a798008998fe7b6309b0f446e905d0850f62`. Independent Codex GPT-6.2 Sol, medium effort, per the runtime. I reviewed the pinned head in a detached worktree because the feature branch was already checked out elsewhere. The report is appended on the existing review branch.

The `190dace2..d1fb10f8` diff contains exactly the lesson, its test and the implementation handoff. References beginning with `src/` or `tests/` are relative to `Tools/MultiRackSitkaP1Lab`. **FIXED** below refers to the defect described in the first review. New defects are numbered separately.

## Previous findings

| # | Result | Evidence |
| --- | --- | --- |
| 1 — Habitat Tree protections | **FIXED** | The revised lesson at `src/Ui/multi/tutorial/lessons/03-timber-habitat.js:72` correctly scopes Fell and Prune refusal to the designated stem. `src/Core/MultiArea/MultiAreaContinuation.Commands.Plan.cs:150` and line 168 check the target by area and tree ID. `src/Core/MultiArea/MultiAreaContinuation.Commands.Fell.cs:27` allows an otherwise eligible neighbour to be queued independently. `src/Core/MultiArea/MultiAreaContinuation.Commands.Habitat.cs:34` clears the Crop mark and line 47 removes the Habitat mark. `src/Core/MultiArea/MultiAreaContinuation.Commands.Crop.cs:24` clears Habitat when marking Crop. The sentence at lesson line 73 is literal. `src/Ui/multi/panels/inspector.js:267` changes the same living-tree button to **Remove Habitat Designation**. `src/Ui/multi/commands.js:238` routes its click to unmark when marked, and line 286 handles the separate confirm-to-unmark-and-fell path. Crop-based competitor selection stays distinct from direct Fell selection. |
| 2 — Late or stale review preview | **FIXED** | Lesson lines 112–116 use the inherited pre-work baseline for work revision and year. `src/Ui/multi/tutorial/runner.js:254` prefers the earlier baseline in the same session and otherwise falls back to the current step. Lines 1148–1159 recapture the current baseline on session change and refill its preview target only. `src/Ui/multi/tutorial/checks.js:300` requires a newer revision with a Fell event. Line 392 compares the current year strictly against the baseline year and never reads the preview. The real runner completed with the inherited target still null. It also completed at Year 29 with a live target of Year 32. That is early completion under the authorized relaxed gate. `IMPLEMENTATION-HANDOFF.md:108` expressly discloses completion before the named target. Its after-execution claim at line 142 has a separate counterexample in finding 7. |
| 3 — Starting from Learn | **FIXED** | Lesson lines 38 and 52–53 describe the explicit starter button, reuse, and the potential year/cash differences. `src/Ui/multi/tutorial/runner.js:313` starts lesson progress and queues rendering. Lines 629 and 715–730 supply the button on a mismatch. Lines 964–968 keep a matching starter and route unsaved work to the confirmation flow in `src/Ui/multi/dialogs/woodland.js:704`. `src/Ui/multi/tutorial/checks.js:249` matches recipe and Money without comparing current year, cash or Work Plan state. |
| 4 — No Fell row to inspect in Step 2 | **FIXED** | On a fresh starter Step 2 asks the player to read, optionally select a tree, and learn where the destination controls will appear. Step 4 now carries queue and inspection instructions (lesson lines 61–63 and 81–83). The pending Fell table uses **Sell**, **Keep**, and **Deadwood** with full option names in `aria-label` and `title` at `src/Ui/multi/panels/work-plan.js:98` and lines 106–116. The order and scope of two new statements are covered in findings 8–9. |
| 5 — Conflicting progress guidance | **FIXED** | The Step 6 progress block is gone at lesson lines 104–119. `src/Ui/multi/tutorial/runner.js:736` gates progress rendering on `step.progress`, and line 612 gates the separate thinning warning on `planExecution`. Chapter 3 specifies neither. The shared 15–25% strings remain in `src/Ui/multi/tutorial/curriculum.js:39` and lines 43–54. Lesson line 96 retains 15–20% as guidance, and lines 64 and 82 say sales contribute towards the visit. |
| 6 — Test coverage and claims | **FIXED** | `tests/tutorial-ch3/chapter3.test.mjs:103` rejects the injected score sentence in the full suite. Lines 138–145 assert the four Habitat clauses and the removal control. Line 228 says “non-empty pending list,” which is what the check proves. Line 251 uses `captureBaseline` directly. Lines 289–290 supply alternate preview targets only to prove independence from them. The fixture assertions remain meaningful, including same-year, missing-baseline, no-Fell and no-History cases. |

## New findings

7. **MAJOR — Step 6 can credit a year advanced before the fell.** Enter Step 4 at Year 25 with an empty Work Plan, advance once before queuing work, then queue, approve and execute the fell in Year 26. Open History in Year 26. The real runner completed in the synthetic probe with no post-fell advance and a live review target of Year 30. Single-year advance with no pending work is allowed by `src/Ui/multi/commands.js:1007`. Lesson lines 109–116 and `src/Ui/multi/tutorial/checks.js:300` and line 392 require the two facts independently against the Year 25 baseline. The handoff at line 142 describes one year after execution, and the test's ordering cannot catch this case. Require a year after the qualifying Fell if that chronology is intended, or explicitly describe and test the pre-work-baseline behavior if the owner accepts it.
8. **MINOR — Step 2 describes every reused starter as if its plan were empty.** Lesson line 63 says the Work Plan is “still empty” immediately after the new intro promises that matching starters are reused as-is. The starter check at `src/Ui/multi/tutorial/checks.js:249` ignores Pending and Approved work. `src/Ui/multi/panels/work-plan.js:101` gives approved Fell rows a read-only disposition label, so “each Fell row” also overstates where buttons can be found. Scope the empty-plan sentence to a fresh starter and the buttons to pending Fell rows. The assertion at test line 118 currently requires the unqualified empty-plan phrase.
9. **MINOR — Step 4 can advance before its new destination instruction.** Lesson line 83 tells the player to repeat for three Crop Trees and *then* inspect a Fell row. With a Fell already queued from an earlier Crop Tree, marking the third Crop Tree alone satisfies the Step 4 check at lines 85–87. The real runner switched to Step 5 in that state, as expected from the automatic transition at `src/Ui/multi/tutorial/runner.js:1173`. Step 5 still lets the player check or change destinations before approval. Put the Step 4 instruction immediately after the first queued Fell so the player can read it while that card is active.

All six prompts fit within 55 characters (49/46/50/45/48/50). Every check ID resolves. Chapter 1 still calls the designation “permanent” and says foresters do not thin neighbours at `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:131`–132. Chapter 3's repaired copy matches the engine. The continuity discrepancy comes from Chapter 1's existing wording, outside R1's fence.

## Independent gates

Node v26.13.1 on mapped `Z:`. WSL .NET SDK 8.0.134. The copied `.p0ref/SitkaLab.Core.dll` hash before and after the build was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

| Command | Observed output, exit 0 |
| --- | --- |
| `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node tests/intro-three-page/check-intro-contract.mjs` | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| `node tests/tutorial-planting/chapter2.test.mjs` | `52 tutorial-planting assertions PASS` |
| `node tests/tutorial-ch3/chapter3.test.mjs` | `PASS chapter3: 18 assertion groups` |
| `node tests/encyclopedia/encyclopedia.test.mjs` | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| `node tests/theme/theme.test.mjs` | `PASS 27 checks` |
| `git diff --check`, `git diff --check 190dace2..HEAD`, `git diff --check 1260a798..HEAD` | No output |

Chapter 2, Chapter 3 and the encyclopedia suite emitted Node's experimental localStorage warning.

**Mutation.** Copied the lab tree to Windows local temp on `C:`, excluding generated `bin` and `obj`. Injected “The game awards 5 points for each Habitat Tree.” after Step 3's opening sentence. The suite exited 1 at test line 103 with `AssertionError [ERR_ASSERTION]: no fabricated score claim matching /\bawards?\b[^.]*\bpoints?\b/i`. Restored the scratch lesson and reran the suite, which exited 0 with `PASS chapter3: 18 assertion groups`.

**Runner probes.** In the scratch copy I drove the real `tutorialAfterRender` and read-step Continue handlers using the Chapter 2 DOM stand-in and synthetic game snapshots. The late-preview case stayed open at the fell year and with History closed after advancing. The completion output was:

| Case | Step 4 year | Inherited preview target | Step 6's own preview target | Fell year | Completed year | Live review target |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Preview first arrives after Step 4 | 25 | null | 29 | 25 | 26 | 29 |
| Pre-fell Year 29 target becomes Year 32 | 28 | 29 | 29 | 28 | 29 | 32 |
| Advance before queuing and felling | 25 | null | 29 | 26 | 26 | 30 |

The detached worktree stayed clean. The probes verify tutorial state transitions on supplied snapshots. A rendered browser playthrough and engine-backed end-to-end lesson remain unverified.
