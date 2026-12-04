# Scenario 1 Chapter 2 — R2 repair handoff (whole-woodland planting evidence)

Task: repair the High finding of the independent G2 review (`INDEPENDENT-REVIEW.md`, review ref `224ba3bb`) for Chapter 2,
"Bringing On the Next Generation".
Builder (R2): **Claude Sonnet 5.5**, model id `claude-sonnet-5-5`, effort **high** (as dispatched; the effort level is the
dispatch's, not something this session can read back). Same-route retry: the first attempt failed before model startup during
host worktree provisioning.
Branch: `feat/multi-2d-scen1-planting-chapter2-v1`. The R2 commit descends **directly** from the feature parent `854e30d2…`
(one commit, no rebase, no merge). The exact SHA of the commit that contains this document is reported in the dispatch reply
(a document cannot contain its own commit hash); `git log -1 origin/feat/multi-2d-scen1-planting-chapter2-v1` shows it.
UTC clock: work started **2026-12-04T19:40:23Z**; completion time is reported in the dispatch reply.

## Provenance and refs (verified live at start, after `git fetch`)

| Ref | SHA |
| --- | --- |
| base `origin/integration/2d-sim` | `cc6be7ad099b348eb5a38972ebb5eb6b229f9727` |
| feature parent `origin/feat/multi-2d-scen1-planting-chapter2-v1` | `854e30d202caf0f2f15a6e13f38e9a131592f90f` |
| R1 docs review ref `review/multi-2d-scen1-planting-chapter2-v1` | `224ba3bbcf003083412b28bb23509d27d5e35fa4` |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| canonical context (used by R1) | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`, confirmed an ancestor of the base |

The `main` coordination board (`Docs/Project/coordination/active-tasks.md`, 1,132 lines, newest entries dated 2026-11-24) has no
entry or lock naming Chapter 2, `scen1-planting-chapter2`, or any `tutorial/` file. R1 found the same.

**R1 provenance discrepancy (recorded, not resolved here).** The coordinator's original dispatch of the R1 builder described the
builder as Claude. The R1 implementation handoff (`SCEN1-PLANTING-CHAPTER2-IMPLEMENTATION-HANDOFF.md`, lines 3–10) credits
DeepSeek V4.1 Flash via OpenCode / T3 Code. The R1 reviewer (gpt-6.2-sol, medium) was independent of both and attributed
authorship to neither. This R2 builder does not know which is right and does not rely on either.

## The defect (from the review, confirmed independently from source)

On a stand of three or more racks the page holds only the focused rack plus neighbours (or one rack):
`api.js fetchMultiStandCFence` → `GET api/multi/stand?lanes=…`, and `MultiApi.Stand.cs FilterEcologyToLanes` filters
`ecology.planted` (and shelters/patches) to those racks, while `PendingPlanting`/`ApprovedPlanting` and `view.source` stay
whole-stand. R1's `captureBaseline` and `plantingCompletedSinceBaseline` compared saplings **as displayed**, so:

1. an older oak on a rack that was out of view at baseline counted as "new" once the player switched to that rack, after any
   unrelated work-revision advance (cancelled plan + Spot Clear-only execution) — false completion;
2. a genuinely new sapling on a rack out of view was invisible — delayed or missed completion.

## What changed (only the authorised files)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/checks.js` — pure, read-only, fail-closed:
  - `rackIdsOf(view)`: the engine's whole-stand rack list from `view.source.areaIds` (part of the unfiltered source token).
  - `buildWholeWoodlandEvidence(rackIds, reads)`: combines one decoded lane read per rack into an evidence record, or returns
    `null` unless **every** rack was read exactly once, all replies carry the same fence (session, year, annual and work
    revision, plan-state revision) and the same rack list, each reply has an ecology block with a real `planted` list, and every
    juvenile belongs to the rack it was read from. `null` is never interpreted as empty.
  - `evidenceMatchesView(evidence, view)`: evidence is usable only for a frame with the same session, year, annual revision, work
    revision and rack list.
  - `plantingCompletedSinceBaseline` now requires: work revision advanced past the baseline's; same session; baseline planted
    IDs **known** (an array); both planting order lists present **and** empty; whole-woodland evidence matching this frame; and
    at least one exact living planted Sessile oak / European beech ID in that evidence that is not in the baseline. It never reads
    `snapshot.ecology.planted` (the displayed racks).
  - `captureBaseline` records `plantedIds` from whole-woodland evidence, or `null` when none is available yet (previously `[]`),
    plus `annualRevision`.
  - `completedPlantedBaseline(baseline, snapshot)`: a baseline captured before the read arrived is completed later **only** from
    evidence read at the same session, year, annual revision and work revision, i.e. before any work was executed after the
    baseline. If the woodland has moved on, the baseline stays `null` and the check keeps failing closed.
  - `WHOLE_WOODLAND_CHECK_IDS`, `progressFigures('plantExecution')` made strict about missing order lists.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` — the existing fenced lane service, no new endpoint:
  - `readRackEvidence`: `GET api/multi/stand?lanes=<one rack>&sessionId&planStateRevision&ecologicalYear&annualRevision&workRevision`,
    exactly the request `api.js` makes. One rack per request, so a single reply cannot hit the payload budget. A column-table
    (`tablesCompacted`) reply is decoded with the page's own `expandCompactLanePayload`.
  - `ensureWholeEvidence` / `loadWholeEvidence`: runs only while an unfinished step of the active lesson still has a check in
    `WHOLE_WOODLAND_CHECK_IDS` (so it is read from step 1 on and the planting baseline is normally complete when taken). Any
    refusal (stale fence 409, budget 503, transport error), any incomplete or inconsistent reply discards the whole attempt.
    Retries back off 0.4 s, 1 s, 2.5 s, 5 s, then pause 30 s before a later render may start a new round. A newer woodland state
    supersedes an older in-flight attempt (token). Every attempt reads the *current* frame's fence, so a stale fence repairs
    itself.
  - `snapshotOf` adds `wholeWoodland` (null unless the evidence matches the frame); `tutorialAfterRender` fetches, completes an
    unread baseline, then evaluates; the card's render key includes whether evidence is present.
  - Lesson-agnostic: no lesson ids were added to the runner.
- `Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs` — the original 14 assertions kept (fixtures and the
  `captureBaseline` expectations adapted: `plantedIds` is now `null`, not `[]`, when no evidence exists), plus two evidence/baseline
  assertion groups, the **two required regressions**, and three timing/retry cases. 21 `ok` lines in total.
- `Docs/Handoffs/…/scen1-planting-chapter2/R2-REPAIR-HANDOFF.md` (this file) and `r2/mutation-replay.mjs` (repeatable mutation script).
- Not touched: `02-next-generation.js` (no baseline wiring change was needed), `curriculum.js` (R1's inherited three-line change
  stays, no R2 delta), and everything on the forbidden list.

## Trace (why the repair is shaped this way)

- **Partial frames.** Frame `ecology.planted` is lane-filtered; `pendingPlanting`/`approvedPlanting` and `view.source` (including
  `areaIds`) are not. The evidence therefore comes only from lane reads, and the order lists still come from the frame.
- **Render/command ordering.** `run()` awaits the command, then `refreshMultiStandFrame`, which publishes the frame and calls
  `renderAll` → `tutorialAfterRender`. At that moment the evidence for the new work revision does not exist yet, so the check is
  false, the runner starts the rack reads, and on completion `queueRender()` re-enters `tutorialAfterRender` with matching
  evidence. The step therefore completes one asynchronous round after execution, never earlier.
- **Snapshot identity/revision.** Evidence is keyed by (session, year, annual revision, work revision, rack list) and accepted
  only for a frame with exactly that identity; plan-state revision is part of the *request* fence (a stale one is refused 409 and
  retried) but not of the identity, because the planted list does not depend on it.
- **Baseline timing.** `choose-planting` captures the baseline when it activates; `review-plant-plan` reads it through
  `baselineFrom`. Evidence is prefetched from step 1, so the baseline is normally complete at capture. If not, it is stored as
  `null` and completed from evidence at the same work/annual revision. If the player executes work before any read could succeed
  (needs a read outage *and* a fast plan→approve→execute), the baseline can no longer be proven pre-execution, so the step stays
  closed (test "baseline can never be proven pre-execution"). That is a deliberate fail-closed limitation.
- **Retries.** Covered by the "baseline taken before the rack reads arrive" case (a 503 on one rack, back-off, completion).

## Gates run (exact, this session)

All on the worktree content that was committed (documents aside), from `Tools/MultiRackSitkaP1Lab` unless noted.

| Gate | Result |
| --- | --- |
| Pinned .NET 8 Release build, `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath=<R1 .p0ref>/SitkaLab.Core.dll --artifacts-path /tmp/r2-artifacts/dotnet-artifacts` (WSL, SDK **8.0.134** from `/home/jer/.dotnet`, MSBuild 17.8.64) | `Build succeeded.` · `0 Warning(s)` · `0 Error(s)`. The pipeline's own exit status was not captured by the wrapper; success is from the build summary. A first attempt passed the `.p0ref` *directory* and failed MSB3954 (`P0CorePath` takes the DLL path); the second is the recorded run. |
| DLL pin | `sha256sum …/.p0ref/SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches). `.p0ref` taken from `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Floor-20261204/Tools/MultiRackSitkaP1Lab/.p0ref` as R1 did. |
| `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag` · exit 0. (First run **failed** because I split the `runner.js` import over two lines; the gate requires single-line imports. Fixed, re-run passes.) |
| `node tests/tutorial-planting/chapter2.test.mjs` | `21 tutorial-planting assertions PASS` · exit 0 (prior 14 + both regressions + extras). Node v26.13.1. |
| File fences vs `854e30d2` and vs `cc6be7ad` | Run on the committed HEAD; results in the dispatch reply. |

Not run, by instruction: Core/Corridors/Save suites, 2.5D, `drive-tutorial-flow.mjs`, `compact-frame`, `selftest.sh`, Unity, browser.

## Replay of the two regressions against R1, and mutation replay (repeatable)

The two regressions drive the **real** `tutorial/runner.js` through a small DOM stand-in against a fake fenced stand service
that follows the real server's rules (lane-filtered `ecology.planted`, whole-stand order lists, stale-fence 409). With
`CHAPTER2_REGRESSIONS_ONLY=1` the file runs only those two cases and imports nothing that did not exist in R1, so it runs
unchanged against the R1 sources:

```sh
# from the repo root of the R2 checkout
R1=$(mktemp -d); mkdir -p $R1/Tools/MultiRackSitkaP1Lab/tests/tutorial-planting
git archive 854e30d202caf0f2f15a6e13f38e9a131592f90f Tools/MultiRackSitkaP1Lab/src/Ui | tar -x -C $R1
cp Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs $R1/Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/
cd $R1/Tools/MultiRackSitkaP1Lab && CHAPTER2_REGRESSIONS_ONLY=1 node tests/tutorial-planting/chapter2.test.mjs   # exit 1 on R1
```

Observed on R1 (`854e30d2`), exit 1, **both fail for the reviewed reasons**:

```text
not ok - Chapter 2: a pre-existing oak on another rack, a cancelled planting plan and a Spot Clear-only execution do not complete planting
  the older oak on another rack is not new planting     (actual 'advance-regen', expected 'review-plant-plan')
not ok - Chapter 2: genuine planting on rack A is recognised while the display is filtered to rack B and the chapter advances cleanly
  the new sapling on the hidden rack completes the step and the chapter advances   (actual 'review-plant-plan', expected 'advance-regen')
0 tutorial-planting assertions PASS, 2 FAILED (regression replay only)
```

Note: an earlier draft of regression 1 started on rack A, which put the older oak into R1's baseline and made it pass on R1; the
review's scenario focuses rack B from the start. The committed case does, and was verified to fail on R1 only after that fix.
On R2 both pass (`exit 0`).

Mutation replay (writes only under the OS temp dir):

```sh
node Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/r2/mutation-replay.mjs .
```

Observed: `PASS control` plus `CAUGHT` for all 8 mutants — M1 displayed racks decide again; M2 unread baseline read as empty;
M3 evidence at another work revision accepted; M4 evidence from fewer racks accepted; M5 runner never reads; M6 baseline never
completed; M7 baseline completed from a later woodland state; M8 open order lists ignored — then `ALL MUTANTS CAUGHT, control
green`. (A ninth draft mutant, "null baseline IDs become an empty set", was removed: with M2's guard in place it is an
equivalent mutant, not a gap.)

## Limitations and honest unknowns

- **No browser or live-server verification.** The regressions use the real runner against a *fake* service modelled on
  `MultiApi.Stand.cs`; the C# route, real payload sizes and real column-table decoding were not exercised. `tablesCompacted`
  replies go through the existing `expandCompactLanePayload` but no test feeds one.
- Cost: N lane reads (one per rack) per woodland-state change while Chapter 2's planting steps are unfinished. They are GETs and
  never lock the page. For a stand of R racks that is R requests at the baseline and R again after execution; request size
  was not measured.
- A baseline persisted by R1 in a player's browser has no `annualRevision`/`plantedIds`; it cannot be completed and the step
  holds closed until the chapter is restarted from Learn. Only relevant to existing R1 test profiles.
- `view.source.areaIds` is read as the engine's comma-joined string (also accepted as an array). If a future server omits it, the
  evidence is `null` and the step cannot complete (fail closed) rather than guessing the rack list from the display.
- Review finding 2 (Low: timing guidance "about 4 to 5 years" and "Show all controls") is **not** addressed: it is a copy change
  in `02-next-generation.js`, outside this task's "both high findings" scope.
- The runner file's `lessonNeedsWholeEvidence` reads a lesson's check ids from lesson data; no new lesson/module was added.

## Next step

Independent review of R2 at the exact pushed SHA (coordinator writes the routing ledger and orders it). Browser playthrough of
Chapter 2 on a 3-rack woodland remains open.
