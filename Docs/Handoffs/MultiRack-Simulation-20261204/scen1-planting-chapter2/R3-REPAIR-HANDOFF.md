# Scenario 1 Chapter 2 — R3 repair handoff (stale baselines and a pre-work read that work overtakes)

Task: repair both **High** findings of the independent R2 review (`INDEPENDENT-REVIEW-R2.md`, review ref
`review/multi-2d-scen1-planting-chapter2-v1-r2` = `9af8440cab4fcac864c860482c99ffe8805ae414`) for Chapter 2, "Bringing On the Next
Generation".
Builder (R3): **Claude Sonnet 5.5**, model id `claude-sonnet-5-5`, effort **high** (as dispatched; the effort level is the dispatch's
and is not something this session can read back). Runtime: Claude Code in a T3 Code thread.
Branch: `feat/multi-2d-scen1-planting-chapter2-v1`. The R3 commit descends **directly** from the R2 commit `e62a9232…` (one commit,
no rebase, no merge). The exact SHA of the commit that contains this document, and the publication and readback UTC times, are
reported in the dispatch reply (a document cannot contain its own hash); `git log -1 origin/feat/multi-2d-scen1-planting-chapter2-v1`
shows it.
UTC clock: work started **2026-12-04T21:37:09Z**.

## Provenance and refs (verified live at start, `git ls-remote` then `git fetch`)

| Ref | SHA |
| --- | --- |
| `origin/integration/2d-sim` | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| feature parent (R2) `origin/feat/multi-2d-scen1-planting-chapter2-v1` | `e62a9232fdceb419b0849ce9c1084adbe67d0166` |
| R2 review ref `review/multi-2d-scen1-planting-chapter2-v1-r2` | `9af8440cab4fcac864c860482c99ffe8805ae414` |
| `origin/main` (read only) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| merge base of integration and feature | `cc6be7ad099b348eb5a38972ebb5eb6b229f9727` |
| canonical context stamp (used in R2) | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |

**Stamp confirmed applicable.** It is an ancestor of `cc6be7ad`, of live `integration/2d-sim` and of `e62a9232`; `git diff --stat` of
`Docs/Project` from the stamp to `c0fc3484` and to `e62a9232` is empty, so the canonical docs have not moved. It is not an ancestor of
`main` (a different line; read only here). The live `main` coordination board (`Docs/Project/coordination/active-tasks.md`, 1,132
lines, fetched at the SHA above) has no entry or lock naming Chapter 2, `scen1-planting-chapter2` or any `tutorial/` file.

**Git author name.** The checkout's configured `user.name` is `DeepSeek V4.1 Flash orchestrator`, which is not truthful for this work.
The R3 commit overrides it per command (`git -c user.name=… -c user.email=…`, the existing configured email) and no git config was
changed. The runtime fact is the `Executed-By: claude/claude-sonnet-5-5/high` trailer. R1's builder provenance discrepancy recorded in
the R2 handoff is unchanged and not resolved here.

## The two defects (confirmed from source, then reproduced)

1. **Stale R1 baseline.** R1 stored `plantedIds` read from the racks *on display* and no `annualRevision`. R2 accepted any stored
   array. With one older oak on hidden rack A and the baseline taken on rack B, a same-session player who queued a beech, cancelled and
   executed Spot Clear alone saw the oak count as new planting. R2's handoff said such a baseline "holds closed until restart"; that
   was wrong.
2. **Work overtakes the pre-work read.** R2's rack reads carried the page's full five-member fence. A routine Queue or Approve changes
   `planStateRevision`, so a read still on its way is refused 409 `PlayerPlanStateStale`; the retry waits out a back-off; and an
   immediate approve and execute moves the work revision first. Once the work revision has moved, the pre-work saplings cannot be read
   at all, the baseline stays `null`, and R2 held the step closed forever although genuine planting happened.

## What the real service and engine offer (trace, before choosing an approach)

- `GET api/multi/stand?lanes=…` checks **each fence member only if the request carries it** (`MultiApi.Stand.cs:201-216`: session,
  then year/annual/work revision as `PlayerSourceStale`, then plan state as `PlayerPlanStateStale`). `planStateRevision` is therefore
  optional on this route, and the planted list does not depend on the Work Plan.
- A planted row (`MultiAreaEcologyPlanted`, `MultiAreaEcology.cs:43`) has `PlantingYear` but **no work revision and no order link**, and
  juvenile IDs are one running counter (`PJnnnn`, `Phase2Planting.cs:15`). So a post-work read alone cannot say which saplings are new.
- The engine **does** record it: on execute, `Phase2Planting.cs:140-146` writes a `Phase2WorkRecord` per Plant order with the
  `JuvenileId` it created and the `WorkRevision`. It is exposed by an existing read-only route, `POST api/multi/history/year`
  (`MultiApi.History.cs:181`; `MultiAreaHistoryQuery.cs:555-567` builds `workByArea[].plantingWork[]`), which takes the page's normal
  full fence. The page already calls it for its history drawer (`time-history.js:533`, through `jsonCall`); the runner uses the
  page's read-only POST helper `readOnlyPost` (`api.js:19`), which never locks the page.
- The engine's execution result carries a `MultiAreaWorkEvent` whose per-rack changes are fells only (`MultiAreaContracts.cs:48-53`;
  the page's `WORK_EVENT` shape in `api.js:250-261` likewise), so `view.events` is not an execution signal for planting. The HTTP
  reply of the execute command itself was not inspected beyond that contract.

Rejected approaches: an immediate retry on a stale fence (still a race: nothing guarantees a pre-work read before an immediate
execute); inferring "new" from `PlantingYear`, ID order or an ID's absence from a later read (a later ID would be reclassified as
pre-work, which the task forbids); matching a queued order's position to a sapling (credits from the plan queue).

## What changed (only the authorised files)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js` (pure, read-only, fail-closed):
  - `hasWholeWoodlandProvenance(baseline)`: a stored baseline is trusted only if it has `annualRevision`, `workRevision` and `year` as
    counts and `plantedIds` that is `null` or an array of strings. R1 never wrote `annualRevision`; every R2 or R3 capture does.
    R2-written baselines therefore remain valid (preserved), R1-shaped ones never are. The check, `completedPlantedBaseline` and the
    runner all require it.
  - `buildPlantingWorkLog` / `plantingLogMatchesView` / `plantingLogWanted`: the engine's executed-planting record, built only from a
    complete, well-formed history of every year from the baseline year to now (at most 6 years), keyed to session, current year and
    work revision. Anything missing, malformed or for another state is `null`, never "no planting".
  - `plantingCompletedSinceBaseline` now requires a trusted baseline, an advanced work revision, the same session, **empty** pending
    and approved planting lists (a missing list is not an empty one), whole-woodland evidence for exactly this frame, and a living
    oak/beech that is genuinely new: when `plantedIds` is an array, its ID was not in it; when `plantedIds` is `null` (the pre-work
    read never arrived), the engine's record lists it as planted by work *after* the baseline work revision.
  - `buildWholeWoodlandEvidence` no longer requires the replies to agree on `planStateRevision`; session, year, annual and work
    revision, the rack list and per-rack attribution are still required.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` (no lesson ids added; no new endpoint, no new module):
  - Evidence reads send `sessionId`, `ecologicalYear`, `annualRevision` and `workRevision` but **not** `planStateRevision`, so a
    Work Plan edit neither refuses a read nor discards evidence; any change of session, year or either revision still does.
  - `untrustedBaselineStep` / `restartFromStep`: a same-session stored baseline without provenance, among the baselines the current
    step reads (its own, and the one it inherits through `baselineFrom`), is **rejected explicitly**: the earliest such step is
    restarted with a fresh whole-woodland capture, steps completed before it keep their completion, and the restarted steps appear
    again. Different-session baselines are still handled by the ordinary re-capture.
  - `loadPlantingLog` / `ensurePlantingLog`: `POST api/multi/history/year` with `fenceOfView(view)`, one request per year, only when
    `plantingLogWanted` (trusted baseline with unknown pre-work saplings, planting finished since). A refusal, budget error, transport
    failure or malformed year discards the attempt; the next attempt uses the then-current frame.
  - A small shared read slot (`newReadSlot`, `beginRead`, `noteReadFailure`, `noteReadSuccess`) now serves both reads.
  - **Retry pause (the review's Medium observation) resolved by the shared mechanism:** after the four quick retries the pause now
    also schedules its own render, so the first attempt after the pause starts without an unrelated render.
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs`: the 21 prior cases are kept, plus 12. Checked with
  `git diff e62a9232 -- <file>`: the only original lines removed are header comments, the fake service's `execute` and `fetch`, the
  `startCase` signature and storage-seed line, and the bottom run-selection block; no assertion of a prior case was changed.
  Test-infrastructure changes only: the fake service now checks a read's fence member by member as the real server does (R2's fake
  treated an absent member as stale, which no longer matches the contract), serves the real `history/year` shape, can hold one read
  until released, and logs executed work; `startCase` takes an optional stored-progress seed. `02-next-generation.js` needed no
  change. `curriculum.js` keeps R1's inherited edit with **no R3 delta**.
- This handoff and `r3/mutation-replay.mjs`.

## Behaviour after R3

| Situation | Result |
| --- | --- |
| Stored R1 baseline, same session | Rejected; planting steps restarted from a fresh whole-woodland baseline; an older oak is never new |
| Valid R2 or R3 baseline with pre-work IDs | Decides by IDs, as in R2; no extra request |
| Pre-work read never arrived (slow, refused, overtaken by work) | The engine's work log decides: a living oak/beech it records as planted after the baseline revision |
| Plan-only edit while a read is in flight | The read is not refused; evidence is kept |
| Spot Clear only, or a cancelled plan, with unknown pre-work saplings | Not credited (no Plant row after the baseline; the older oak's row is earlier) |
| History route unavailable (refused, over budget, transport) | Fails closed; retries on the back-off |
| Planting orders still pending or approved | Never credited |

## Gates run (exact, this session)

All against the worktree content that was committed (documents aside). Node v26.13.1 on Windows; the build in WSL.

| Gate | Result |
| --- | --- |
| Pinned .NET 8 Release build: `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath=<DLL> --artifacts-path /tmp/r3-artifacts/dotnet-artifacts` in WSL; SDK **8.0.134** (the 8.0.133 pin rolls forward), MSBuild 17.8.64 | `Build succeeded.` · `0 Warning(s)` · `0 Error(s)` · **exit status captured: 0** (`BUILD_EXIT=0` written by the wrapper immediately after the build) |
| DLL pin | `sha256` of `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Floor-20261204/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches), passed as the DLL file path |
| `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` · exit 0 |
| `node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs` | `33 tutorial-planting assertions PASS` · exit 0 (21 prior + 12) |
| `CHAPTER2_REGRESSIONS_ONLY=1` (the R2 replay mode) on R3 | 2 PASS · exit 0 |
| `CHAPTER2_R3_ONLY=1` on R3 | 2 PASS · exit 0 |
| `CHAPTER2_R3_ONLY=1` on the exact parent `e62a9232` | **2 FAILED at the intended assertions** · exit 1 (below) |
| Mutation replay (`r3/mutation-replay.mjs`) | control green (33) and **all 14 mutants caught** (below) |
| File fences | see the next section |

Not run, by instruction: Core/Corridors/Save suites, 2.5D, `drive-tutorial-flow.mjs`, `compact-frame`, `selftest.sh`, Unity, browser.

## Exact replay on the parent (from the repo root of the R3 checkout; any POSIX shell with git, tar, node)

```sh
P=$(mktemp -d); mkdir -p $P/Tools/MultiRackSitkaP1Lab/tests/tutorial-planting
git archive e62a9232fdceb419b0849ce9c1084adbe67d0166 Tools/MultiRackSitkaP1Lab/src/Ui | tar -x -C $P
cp Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs $P/Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/
cd $P/Tools/MultiRackSitkaP1Lab && CHAPTER2_R3_ONLY=1 node tests/tutorial-planting/chapter2.test.mjs   # exit 1 on the parent
# the same command from the R3 checkout (no archive) exits 0
```

Observed on `e62a9232` (exit 1). Both reach the behaviour assertion, not a setup assertion:

```text
not ok - Chapter 2 R3: a stored R1 baseline cannot credit an older oak on another rack after a cancelled plan and a Spot Clear-only execution
  Spot Clear alone does not complete planting, whatever an old baseline says (rack B in view)
  + actual 'advance-regen'   - expected 'review-plant-plan'
not ok - Chapter 2 R3: a slow first read refused after the work moved on, then an immediate approve and execute, still recognises genuine planting
  genuine planting is recognised although no pre-work read ever succeeded
  + actual 'review-plant-plan'   - expected 'advance-regen'
0 tutorial-planting assertions PASS, 2 FAILED
```

The two required cases, and why they are not the tests the task warned against:

- **Blocker 1** seeds the stored progress exactly as the review did (the literal key set R1's `captureBaseline` wrote, taken on rack B,
  with the older oak on hidden rack A, same session), then drives the real runner through queue, approve, cancel, Spot Clear, execute
  and rack switches. The behaviour assertions run first; the provenance assertions (baseline replaced, `annualRevision` present, IDs
  `['PJ0001']`, no history request needed) run after.
- **Blocker 2** holds the first rack read, queues a beech (a plan-only edit), then releases the read **and** approves and executes
  before it lands, so the server answers it `409 PlayerSourceStale` through the real fence rules. It asserts that no read ever
  succeeded at the pre-work revision and that the stored baseline stayed `null`, i.e. nothing was pre-seeded, no pre-work retry
  happened, and the real runner order and fence were used. It then requires the chapter to advance and to stay there.

Extra cases: a plan-only edit while the first read is in flight (no refusal, pre-work IDs kept, no history read needed); the same
slow read with only a Spot Clear (the older oak's earlier Plant row is not credited, a later genuine planting is); a stale baseline met
mid-chapter, and with nothing queued (the restart); retry exhaustion resuming by itself. Five unit groups cover provenance, plan-only
tolerance of the evidence builder, the log builder, the log-based decision and `plantingLogWanted`.

## Mutation replay (`node Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/r3/mutation-replay.mjs .`)

Writes only under the OS temp dir. Observed: `PASS control — 33`, then `CAUGHT` for all 14: M1 any stored baseline trusted; M2 stale
baselines never restarted; M3 log path ignores the baseline revision; M4 unknown pre-work IDs read as an empty set; M5 plan-state
sent again; M6 plan-state equality required again; M7 the log is never read; M8 pause schedules no render; M9 open planting orders
ignored; M10 record from another session; M11 record from another work revision; M12 a restart keeps the restarted step's completion;
M13 Spot Clear rows count as planting; M14 the displayed racks decide again. Honest notes: M12 initially **survived** and exposed a
real gap, now covered by its own case; the first draft of M12 deleted later baselines, which is dead code (every route into a step
captures a fresh one), so that loop was removed rather than defended; M13 is caught only incidentally (the mutated builder returns
`null` and the suite throws a `TypeError`), so it is weak evidence for that one property.

## File fences

Results are recorded in the dispatch reply for the exact pushed SHA; the expected sets are:

- `git diff e62a9232..<R3>`: exactly `tutorial/checks.js`, `tutorial/runner.js`, `tests/tutorial-planting/chapter2.test.mjs`,
  `R3-REPAIR-HANDOFF.md` and `r3/mutation-replay.mjs`. Zero edits to `02-next-generation.js`, `curriculum.js`, `src/Core`, Chapter 1,
  `view25d`, `multi.css`, `multi.html`, `woodland.js`, `build/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`.
- `git diff c0fc3484...<R3>` (feature side from the merge base) is the R1 and R2 feature diff plus the same five paths. The direct
  `c0fc3484`-to-feature tree diff also shows the integration-only Scots Pine 2.5D changes, which stay outside this repair and were not
  reconciled, rebased or merged.

## Limitations and honest unknowns

- **No browser or live-server verification.** Both regressions use the real runner against a fake service modelled on
  `MultiApi.Stand.cs` and `MultiApi.History.cs`. The C# routes, real payload sizes and the real column-table path were not exercised.
- **`history/year` payload size is unmeasured.** It returns the whole Decision → Outcome detail for a year, not just planting rows.
  It is bounded by the server's own budget (503 over it, which fails closed here) and is read only in the rescue path (unknown pre-work
  saplings, planting finished), once per executed year state. A very large stand could exceed the budget and then never complete this
  step by that route; the step stays closed rather than guessing.
- **The evidence read now depends on the server accepting a partial fence** on `GET api/multi/stand?lanes=` (true in
  `MultiApi.Stand.cs:206-216`). If a future server required all five members, every evidence read would be refused and the planting
  step would fail closed.
- **A restart discards progress in the planting steps without telling the player.** Only existing R1 browser profiles are affected;
  no user-facing copy was added because `curriculum.js` and the lesson copy are outside this repair's fence. If such a player had
  already executed planting under R1, they must plant again, because the pre-work state cannot be reconstructed.
- **The retry pause now polls.** While the step is unfinished and the service keeps failing, a fresh round starts every 30 s after the
  four quick retries. That is bounded (a round is at most five attempts) but it is autonomous traffic.
- **The history span is capped at 6 years** between the baseline year and now; beyond that the log is not read and the step fails
  closed.
- The original "baseline can never be proven" runner case keeps its name and body; it now means "no execution record is available"
  (the fake's `historyAvailable` defaults to `false`). With the real server, the same situation is recognised from the work log.
- Cost: N rack reads per woodland-state change while the step is unfinished (unchanged from R2), plus one `history/year` read per
  executed year in the rescue path only.
- R1's timing-copy finding (about "4 to 5 years" and "Show all controls") remains out of scope.

## IMPLEMENTATION HANDOFF (standard block)

```text
IMPLEMENTATION HANDOFF
Task: Scenario 1 Chapter 2 R3 — fix both High R2 review blockers
Worker: Claude Sonnet 5.5 (claude-sonnet-5-5), effort high
Role: sole authorised builder
Branch: feat/multi-2d-scen1-planting-chapter2-v1
Base: integration/2d-sim c0fc3484b9adcf0b05f19916143ecce24a6b4b9e (merge base cc6be7ad…); direct parent e62a9232fdceb419b0849ce9c1084adbe67d0166
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d (confirmed applicable, see above)
HEAD: reported in the dispatch reply (a document cannot contain its own hash)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/R3-REPAIR-HANDOFF.md
GITHUB HANDOFF COMMIT: same commit as HEAD
EXTERNAL EVIDENCE ARCHIVE: none (build log and mutation output were in OS temp storage; summaries are above)
WHAT CHANGED: baseline provenance and explicit restart of untrusted baselines; whole-woodland reads without the plan-state revision;
  an engine-work-log fallback for unknown pre-work saplings; shared retry slot whose pause schedules its own render
FILES CHANGED: checks.js, runner.js, chapter2.test.mjs, R3-REPAIR-HANDOFF.md, r3/mutation-replay.mjs
SERIALIZED UNITY FILES TOUCHED: none
PLAYER-FACING RESULT: Chapter 2's planting step no longer credits an older sapling and no longer stalls when work overtakes the read
SIMULATION / SAVE IMPACT: none (read-only browser code; no Core, save or API change)
ASSETS ADDED OR MODIFIED: none
MUST-NOT-CHANGE HASHES / ANCHORS: not applicable (no Core or simulation file touched)
INTENTIONALLY CHANGED HASHES / ANCHORS: none
VERIFICATION RUN: pinned .NET 8 Release build; module-graph gate; chapter2.test.mjs (full, R2 replay mode, R3 replay mode); R3 replay on the
  exact parent; mutation replay; file fences
VERIFICATION RESULTS: all PASS as tabled above; the parent replay FAILS at the intended assertions, as required
SPEC CONFORMANCE (SPEC REQUIRED only): NOT APPLICABLE (packet only)
REMAINING VERIFICATION GATES: independent review of the pushed SHA; browser playthrough of Chapter 2 on a 3-rack woodland against the
  real server (payload size of history/year, real column-table replies, an actual slow network)
KNOWN LIMITATIONS: see the section above
UNRELATED WORK PRESERVED: primary checkout and other worktrees untouched; integration, main and review refs untouched; no ledger edit
DECISIONS NEEDED: whether a restart of a stale R1 profile should carry player-facing copy (needs a curriculum.js change, outside this fence)
WORKER ASSESSMENT:
Ready for review: Yes
RECOMMENDED NEXT STEP: independent review of the exact pushed SHA, then the browser playthrough above
```
