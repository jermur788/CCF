# Independent R4 review of Tutorial Chapter 3

Reviewed `6b0e3cfcf2df1aa8862e539a2d060fca30f846f6` on `feat/multi-2d-tutorial-ch3-timber-habitat-v1`, following R3 at `638a49de87bf47f0a09eab119a873960ced29a84`. The integration base was `1260a798008998fe7b6309b0f446e905d0850f62`, and protected `origin/main` was `bdeb6a324acaf4129c10fb0846faac8b64974360`. Independent Codex GPT-6.2 Sol, medium effort. The feature branch already had a checkout, so I ran the gates in the requested worktree at the detached, pinned head and used the clean existing review worktree for this report.

## Findings

- **#9 MINOR ? FIXED.** Step 4 teaches marking and points forward to choosing destinations. With three Crop Trees and a pending Fell, it can advance immediately and carry the player to the destination instruction. Step 5's card and Show me how put destination inspection ahead of reading the quote and projected basal-area reduction, followed by Approve. A quoted draft still waits for approval.
- **#10 MINOR ? FIXED by documenting the accepted limitation.** The lesson header and implementation handoff accurately describe a year advanced after the Fell but before step 7 opens. Step 6 proves a recorded Fell since step 4's work revision. Step 7 captures the state when step 6 completes, so a year already present at capture earns no credit. The player may need to advance one more year, and History must be open for completion. In a synthetic check, step 6 refused an advance alone and accepted a recorded Fell. With step 7 opening at Year 27 and History already open, step 7 refused Year 27 and passed Year 28. The prior R3 runner probes reproduced the early execution and Pause/Resume paths. The current repair preserves those checks and baselines.

Step 5 can itself be overtaken if approval arrives before its check runs, including approval while paused followed by Resume. A frozen quote satisfies `quoteShown`, and `planApproved` only checks the current state. The runner may move straight to step 6, and the approved row destinations are read-only. A frozen quote alone cannot satisfy approval. Approval also clears pending Fells, so a plan already approved when step 4 is evaluated cannot satisfy step 4's pending requirement. The synthetic checks returned step 4 true and step 5 false on a quoted draft, then step 4 false and step 5 true on the approved plan with a frozen quote. The lesson header and implementation handoff overstate the guarantee when they say step 5 cannot be overtaken. This is a minor documentation caveat for #9. The existing completion rule accepts prior approval and the lane permits destination inspection as teaching copy. I found no new blocking, major or minor gameplay regression.

## Diff and tests

The diff `638a49de..6b0e3cfc` has exactly three files, with 78 additions and 13 deletions. The Chapter 3 lesson, Chapter 3 test and implementation handoff are the only changes. Checks, runner, curriculum, engine and shared files are byte-identical across the two commits.

The seven unique step IDs and their order are unchanged: `stand-economics`, `three-destinations`, `habitat-and-deadwood`, `propose-release`, `review-quote`, `execute-plan`, `advance-and-review`. Prompt lengths are 49 / 46 / 50 / 45 / 48 / 47 / 44, within the 55-character limit. The real check IDs resolve and match R3. The copy assertions for the retired Step 4 wording were replaced with destination-instruction exclusions and a Step 5 presence and ordering check. Presence is asserted before comparing positions, so missing phrases cannot pass the order check. Existing negative cases remain intact.

## Independent gates

Node v26.13.1 on mapped `Z:`. WSL .NET SDK 8.0.134 at `~/.dotnet/dotnet`. All gates exited 0.

| Command | Observed output |
| --- | --- |
| `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node tests/intro-three-page/check-intro-contract.mjs` | `INTRO-CONTRACT-SUMMARY checks=128 failed=0` |
| `node tests/tutorial-planting/chapter2.test.mjs` | `52 tutorial-planting assertions PASS` |
| `node tests/tutorial-ch3/chapter3.test.mjs` | `PASS chapter3: 19 assertion groups` |
| `node tests/encyclopedia/encyclopedia.test.mjs` | `ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0` |
| `node tests/theme/theme.test.mjs` | `PASS 27 checks` |
| `git diff --check`, `git diff --check 638a49de..HEAD`, `git diff --check 1260a798..HEAD` | No output. Detached checkout clean. |

Node emitted its experimental localStorage warning in Chapter 2, Chapter 3 and encyclopedia tests. The copied `.p0ref/SitkaLab.Core.dll` produced SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the build.

## Scratch mutations

Both mutations ran in a Windows temp copy outside the feature and review worktrees. After restoration, the lesson and test hashes matched the detached checkout.

| Mutation | Before | With mutation | After restore |
| --- | --- | --- | --- |
| Add ?The game awards 5 points for each Habitat Tree.? to step 3's `why` | Exit 0, 19 groups | Exit 1, line 103, `AssertionError [ERR_ASSERTION]: no fabricated score claim matching /\bawards?\b[^.]*\bpoints?\b/i` | Exit 0, 19 groups |
| Restore `baselineFrom: 'propose-release'` on `advance-and-review` | Exit 0, 19 groups | Exit 1, line 217, `AssertionError [ERR_ASSERTION]: advance-and-review uses its own post-execution baseline` | Exit 0, 19 groups |

A rendered browser playthrough and an engine-backed end-to-end pass remain unverified. The add-on R4 probes exercised the real checks on synthetic snapshots.

READY FOR INTEGRATION

PASS
