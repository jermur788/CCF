# R4 repair handoff — Scenario 1 Planting and Regeneration, Chapter 2

Task: fix the R3 **High** blocker (`INDEPENDENT-REVIEW-R3.md`): the history-year fallback validated the caller's fence against
`active.Adapter.Read()` and then, separately, took `active.Session.ReadHistoryYear(year)`. A Save v2 load restores the **same**
session object in place (new root, new session id), so it could land between the two and the runner would credit the replacement
root's `Plant` row to the original frame.

Builder: Claude Sonnet 5.5 (`claude-sonnet-5-5`), effort requested "high". No delegation. The coordinator alone writes the routing
ledger; this file does not.

## Result in one paragraph

`ReadMultiHistoryYearAsync` (`Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs`) now takes **one** `multiHost.SyncLock`
acquisition that covers capturing the active woodland (`multiHost.Current`), reading its view, the whole fence validation and
`ReadHistoryYear`. Every path that can replace the root, the session id or the active instance already runs under that same lock,
so a 200 now always carries the history of exactly the root the fence was checked against. **No Core change was needed** and none
was made. Statuses, refusal codes, bodies and the 200 payload are unchanged (checked byte for byte, below). The JavaScript is
unchanged. The history year payload still has no session or fence member added, so other consumers see the identical contract.

## What I traced (the synchronization actually in the code)

| Operation | Lock(s) it takes | Source |
| --- | --- | --- |
| `Adapter.Read()` → `Session.ReadView()` | Core private `sync` for the call only | `MultiAreaContinuation.cs:506` |
| `Session.ReadHistoryYear(year)` | Core `sync` once, to snapshot the immutable root; the rest is pure | `MultiAreaHistoryQuery.cs:1005` |
| `Session.Restore(fence, v2)` (Save v2 load) | **host lock**, then Core `sync`; replaces `root` and `sessionId` in place | `MultiApi.Saves.cs:194,210`, `MultiAreaContinuation.cs:1066-1098` |
| Save v3 load, Money-mode switch | host lock, then `SwapLocked` (swaps the active instance) | `MultiApi.Saves.cs:228`, `MultiApi.Commands.cs:153` |
| New woodland | host's own lock inside `AtomicReplace` | `MultiSessionHost.cs:71-86` |
| Execute, Advance, plan edits, planting, prune, crop, … | `MultiCommandAsync` → host lock around `command(active, request)` | `MultiApi.Commands.cs:23-30` |
| Multi-year skip | host lock around `AdvanceYears` | `MultiApi.History.cs` (`SkipMultiYearsAsync`) |
| Save, Recover | host lock, then the slot lock (order host → slot only) | `MultiApi.Saves.cs:122-143,272-277` |
| **History year (before R4)** | **none**: two separate Core snapshots with a gap | `MultiApi.History.cs:181-237` at `5ecbc320` |

So the existing primitive is enough: Core already makes each read atomic and the host lock already serialises every mutator. The
only missing piece was that this one handler did not hold the host lock across its **pair** of reads. The sibling
`ReadMultiEconomyHistoryYearAsync` and the timeline/projection handlers already did exactly this. A host-only lock is sufficient
**here** precisely because Restore, which mutates in place, takes the host lock first (it is not reachable through any other
lock). The contract test below pins that coverage so a future mutator outside the lock fails the suite.

## The change

One locked step computes `status`, the refusal view/notice or the immutable `HistoryYearDetail`; serialization (the only slow part)
happens after the lock is released, as in the sibling handlers. Branch order and content are unchanged: fence refusal, negative
year, year beyond current, `ReadHistoryYear` refusal (reports a fresh view), no recorded data, then 200.

Not changed: `ValidateFenceNotice` (strict full-fence semantics, including plan-state), the request member list, the payload
records, `ReadMultiHistoryIndexAsync` and `ReadMultiStructureAsync` (a single Core call each, so nothing is paired there).

### Proof against the interleavings

Let `H` be the handler's locked step and `X` any operation that changes `root`, `sessionId` or the active instance.

1. `H` and `X` both hold the host lock for their whole critical section (table above), so they cannot overlap: one is wholly
   before the other.
2. `X` before `H`: `H` reads the new root; the caller's fence names the old session id (Restore and the swaps mint or install a
   new one) → **409 `PlayerSessionMismatch`**. Execute/Advance/skip/plan edits keep the session id but change a revision →
   409 `PlayerSourceStale` / `PlayerPlanStateStale`. No history is returned.
3. `X` after `H`: `H` already returned the history of the root its fence matched. `HistoryYearDetail` is built only from that
   immutable root snapshot, so serialising it after the lock is released cannot observe `X`.
4. Within `H` nothing can interleave, so the root validated by `ValidateFenceNotice` is the root `ReadHistoryYear` snapshots.
   A same-session-id match with a different root is impossible: Restore always mints a fresh random id, and every other mutator
   moves a revision that is part of the fence.
5. Active slot replacement (`SwapLocked`/`AtomicReplace`): `multiHost.Current` is now read inside `H`, so the instance and its
   session/revision fence come from one state; a swap is either wholly before or wholly after.
6. Lock order: `H` takes only the host lock (no slot lock), so host → slot ordering is unaffected and no new deadlock exists. `H`
   now waits behind a long `Advance`/skip, like every other host-locked read.

What the runner may therefore assume (and always did) is now true: a 200 for a fence it sent describes that fence's root.

## Evidence

All commands ran in the provisioned workspace (a Git worktree of this repository, branch `r4/scen1-planting-chapter2` at the
exact R3 parent `5ecbc320180b1ab7ccb0c1f231bf6cf7a3889af6` plus this commit). Build and the C# harness ran in WSL; artifacts are
outside the tracked tree.

### Required gates

| Gate | Result |
| --- | --- |
| Release build `src/Ui/SitkaP1.Ui.csproj`, pinned SDK **8.0.133**, MSBuild 17.8.60, `-p:P0CorePath` = the read-only Core DLL | **0 warnings, 0 errors, exit 0** (2026-12-04T22:49:33Z–22:49:47Z) |
| Core DLL SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (verified, matches) |
| `node build/2d-gate/module-graph.mjs` | **31 modules**, acyclic, all reachable from `main.js`, one module script; exit 0 (Windows Node 26.13.1 and WSL Node 26.14.0) |
| `node tests/tutorial-planting/chapter2.test.mjs` | **40 PASS, exit 0** = the prior **33** unchanged + **7** new (WSL Node 26.14.0 and Windows Node 26.13.1) |
| `git diff --check` | exit 0 |

The test diff removes only the fake service's own helper lines that were split to add the models below; no prior assertion was
removed or weakened. The test fixture's default (`historyModel: 'atomic'`, no hooks) behaves exactly as before, which is why the
earlier 33 pass unchanged.

### New tests (`chapter2.test.mjs`, `CHAPTER2_R4_ONLY=1` runs just these)

1. **Source contract on the real C#**: the handler has exactly one host-lock acquisition; `multiHost.Current`,
   `Adapter.Read()`, `ValidateFenceNotice(`, `ReadHistoryYear(` and `GenesisStemCount` are inside it and nowhere else; no `await`
   inside it; the request is read before it; and the replacement paths (`Restore`, both `SwapLocked`, the command route's
   `command(active, request)`, `AdvanceYears`, `AtomicReplace`) are each inside a host-lock span.
2. **Mutation witnesses**: the R3 candidate's handler (embedded byte for byte from `5ecbc320`) and three mutants of the repaired
   one (lock removed; lock on a different object; a second history read outside the lock) are each reported as violating it.
3. **Control (the defect, reproduced)**: the real runner against a fake route in the **split** model (R3 behaviour) with a Save
   v2 restore landing between the fence check and the read. The route answers 200 with the restored root's `Plant` row for a
   rack-A oak `PJ0001` at work revision 4 and the runner advances to `advance-regen` on a Spot Clear-only original action. This
   is what makes the next two meaningful. It is a model of the route, not a claim about the C#.
4. **Atomic, restore before the request**: 409 `PlayerSessionMismatch` on the retry and on every later retry; the step stays at
   `review-plant-plan`; completed steps unchanged.
5. **Atomic, restore after the answer**: the 200 describes the original root (a `SpotClear` row and the older `Plant` row at
   revision 2); not credited; step stays.
6. **Genuine same-root planting** for `sessile-oak` and `beech` with the pre-work saplings unknown: 200 answers, advances to
   `advance-regen` exactly once, stays advanced when other racks are shown.

Cases 3–5 use the production-shaped ordering of the review: the rack evidence of the original root is already in the runner's
hands (the first history attempt fails transiently with 503 and is retried) and the page tab keeps the frame it holds. My first
version of the control fired the restore before any rack evidence existed and did not reproduce the defect; that is why the
transient failure is in the scenario. Otherwise the cases could not distinguish the two routes.

How the regression catches the old behaviour (replay, `r4/replay-node-witness.sh`): the same file run against a scratch copy with
the R3 candidate's `MultiApi.History.cs` (WSL Node 26.14.0).

| History file under test | Result |
| --- | --- |
| this commit | 7 of 7 R4 cases pass, exit 0 |
| R3 candidate `5ecbc320` | contract case **FAILS**: `expected exactly one host-lock acquisition in the handler, found 0` (exit 1). The mutation case also fails there, only because its anchor text does not exist in the old source. The 4 runner cases still pass: they model the route and the runner is unchanged. |

### Production handler, executed (`r4/replay-csharp-witness.sh`, harness `r4/HistoryYearAtomicityHarness.cs.txt`)

The harness compiles the **real** Ui sources into a scratch copy (only `Program.cs` replaced) and calls the real
`PlayerApi.HandleAsync` on an in-memory `HttpContext`: production Host/capability/route/Origin/body guards, the real handler, the
real serializer, a real `MultiAreaContinuation` (MA-1-MIXED, Phase 2). The same harness is built twice, once with this commit's
handler and once with the R3 candidate's. Scenario: one woodland, two divergent year-0 branches with the **same year and same work
revision**: a Plant branch (oak, `PJ0001`) and a Spot Clear-only branch, captured as real Save v2 files and restored with the real
`Restore` under the host lock, exactly as `MultiLoadAsync` does. Harness build: 0 warnings, 0 errors (the harness build sets
`TreatWarningsAsErrors=false`; the product gate above does not).

- **Contract**: 12 request shapes (200; plan-state stale, source stale, other session id, negative year, year beyond current; 400
  missing year, missing fence, unknown member, duplicate member; economy history year; a woodland whose year 0 has no work). The
  status, the normalised body hash and the planting kinds are **byte-identical** between the R3 and the repaired handler.
  Representative lines: `200 valid fence year 0 | 200 | ae2bf9423f5cc180(4953B) | SpotClear`,
  `409 recorded-year-less woodland | 409 | f7cc8dba81af4900(60552B)`.
- **Gate (deterministic)**: the host lock is held, a valid history request for the original (Spot Clear-only) root is posted, a
  Save v2 `Restore` of the Plant branch is performed under that lock, then the lock is released.
  - R3 handler: `handler waited for the host lock: False` → 200, `[SpotClear]` (it ignores the lock the restore relies on).
  - Repaired handler: `handler waited for the host lock: True` → **409 `PlayerSessionMismatch`**, no history.
- **Race**: a thread loops `lock(host){ Restore }` alternating the two branches (each new session id is mapped to its branch)
  while a client thread posts `{fence from adapter.Read(), year 0}`. A mismatch is a **200 whose history describes the other
  branch than the fence's root**. 20 s per run:

| Handler | Restorer pause | Restores | 200 answers | 409 answers (all `PlayerSessionMismatch`) | **Mismatches** |
| --- | --- | ---: | ---: | ---: | ---: |
| R3 candidate | 0–4 ms | 6,771 | 98,578 | 1,437 | **301** |
| repaired | 0–4 ms | 6,825 | 88,564 | 1,773 | **0** |
| R3 candidate | 0–12 ms | 2,916 | 125,087 | 755 | **188** |
| repaired | 0–12 ms | 2,898 | 137,016 | 1,096 | **0** |

The first mismatch the R3 handler produced was "fence belonged to the SPOT-CLEAR-ONLY root, the 200 body held [Plant]". The
race is statistical, not a proof; the proof is the lock argument above. Its job is to show the harness can see the defect and the
repaired handler does not exhibit it.

Two harness mistakes were found and fixed on the way, recorded because they affected what a pass meant: (1) an early gate used
`await` inside a `Monitor` region (the exit ran on another thread); (2) an early race read a heavy composite snapshot per request,
which was always stale by the time it reached the repaired handler, so that run showed 0 mismatches **and 0 successful answers**.
It was vacuous and was discarded. The final race counts successful answers and shows tens of thousands.

## Scope and fences

Touched, and only these: `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs`, `Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs`
and, in `Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/`: this file, `r4/HistoryYearAtomicityHarness.cs.txt`,
`r4/replay-csharp-witness.sh`, `r4/replay-node-witness.sh`. No `src/Core`, Chapter 1, view25d, `multi.css`/html, `woodland.js`,
`build/**`, Assets, Packages, ProjectSettings, `Docs/Project`, lesson or curriculum edits. `runner.js` and `checks.js` are untouched.

| Ref | SHA |
| --- | --- |
| `integration/2d-sim` (fetched live) | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` |
| feature parent `feat/multi-2d-scen1-planting-chapter2-v1` | `5ecbc320180b1ab7ccb0c1f231bf6cf7a3889af6` |
| R3 review `review/…-r3` | `19d68f9337f3a35d57be129268ffc6470f9618e4` |
| `main` (read only) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| merge base (integration, feature) | `cc6be7ad099b348eb5a38972ebb5eb6b229f9727` |

History is preserved: no rebase, no merge; this is one fast-forward commit on top of `5ecbc320`. The final feature SHA, the push
time and the live readback are reported in the dispatch receipt (a file cannot contain its own commit id).

## Limitations and not verified

- **Not live HTTP.** The C# route was executed in-process through `PlayerApi.HandleAsync` with an in-memory `HttpContext`, not over
  a Kestrel socket, and not in a browser. No rendered playthrough was done.
- The Node runner cases run the real runner against a **fake** service. They show how the runner treats each kind of answer; they
  do not execute the C#. The C# is covered by the source contract (a textual check, not a compiler analysis) and by the harness.
- The race is probabilistic evidence; correctness rests on the lock argument.
- The source contract is deliberately narrow: it pins this handler and the five replacement paths named above. A **new** mutator
  added later outside the host lock is not discovered by it automatically.
- Throughput: the handler now queues behind the host lock (for example behind a long multi-year skip), like the other aux reads.
- Six-year span limit of the rescue, a response over the byte budget stalling an individual year, and the unannounced R1 restart
  are unchanged from R3 and remain as the R3 review described them.
- Skipped as scoped: Core/Corridors/Save test suites, 2.5D, legacy `drive-tutorial-flow.mjs`, compact-frame, `selftest.sh`, Unity.

## Replay

```bash
# Production handler (build + contract diff + gate + race), outside the tree:
REPO=<checkout> CORE=<…/.p0ref/SitkaLab.Core.dll, sha256 9a99f781…e1934b3> DOTNET=<8.0.133 dotnet> \
  OLD_HISTORY_FILE=<5ecbc320's MultiApi.History.cs> OUT=/tmp/r4 RACE_SECONDS=20 \
  bash Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/r4/replay-csharp-witness.sh
# Does the committed test catch the R3 handler?
REPO=<checkout> OLD_HISTORY_FILE=<same> OUT=/tmp/r4-node \
  bash Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/r4/replay-node-witness.sh
# Just the new cases:   CHAPTER2_R4_ONLY=1 node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs
```

## Provenance and timing

Builder: Claude Sonnet 5.5, model id `claude-sonnet-5-5`, as stated by the running session; run through the T3 Code harness.
The requested effort was "high"; effort is not something the session can read back, so it is reported as requested, not verified.
First UTC clock reading of this task: **2026-12-04T22:44:06Z** (work start). Gate runs: build 22:49:33Z–22:49:47Z; harness replay
22:59:03Z–23:01:28Z; Node replay 23:11:43Z; full suite 23:11:26Z and 23:12:01Z. Commit, push and readback times are in the
dispatch receipt.

Context read: `AGENTS.md` and `CLAUDE.md` (project instructions); the live `integration/2d-sim` `Docs/Project/coordination/active-tasks.md`
(fetched this session; no row names Chapter 2, `scen1-planting-chapter2` or any `tutorial/` file, so no lock to respect);
`INDEPENDENT-REVIEW-R3.md` in full at `19d68f93`; the head of `R3-REPAIR-HANDOFF.md` (provenance, defects, trace); and from
`Docs/Project/AgentWorkflow.md` the pre-write checks, roles, review gates, live task locks, standard worker handoff and durable
handoff publication sections. I did not read the whole of `AgentWorkflow.md`, `decision-log.md`, `current-milestone.md`,
`game-brief.md` or `unity-project-overview.md`; this task changes no gameplay, ecology, save format or Unity asset.
Canonical context stamp `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` (the one R3 used): verified an ancestor of `cc6be7ad`,
`c0fc3484`, `5ecbc320` and the later integration tip below, and `git diff --stat` of `Docs/Project`, `AGENTS.md` and `CLAUDE.md`
from the stamp to each of them is empty. No canonical file was touched.

**Git author.** The checkout's configured name is `jermur788`. Each commit overrides it per command to the truthful task name
`Claude Sonnet 5.5` with the existing configured email; no git config was changed. Commits carry
`Executed-By: claude/claude-sonnet-5-5/high`.

## Something that moved during the task (reported, not acted on)

`integration/2d-sim` was `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` when I started (verified with `git ls-remote`, 22:44Z) and
was **`41453697c243e443cf00b69b54991f318b7f47d8`** at my last check (2026-12-04T23:14Z): ten commits for the three-page opening
introduction (`intro/**`, `multi.html`, `main.js`, tests, and **7 inserted lines in `tutorial/runner.js`**), none of which touch
`MultiApi.History.cs`, `chapter2.test.mjs` or anything else R4 changes. The merge base of the feature and either integration tip is
still `cc6be7ad099b348eb5a38972ebb5eb6b229f9727`, so the pinned `git diff c0fc3484...candidate` comparison is unchanged. I did not
rebase or merge. R3 already changed `runner.js` (+218) on the feature side, so the integrator will need to combine those two
`runner.js` changes; R4 does not touch that file and does not add to the conflict. The feature, R3 review and `main` refs were
unchanged at that check.

## Standard worker handoff

```text
IMPLEMENTATION HANDOFF
Task: Chapter 2 R4: make the history-year fallback atomic with its fence (R3 High blocker)
Worker: Claude Sonnet 5.5 (claude-sonnet-5-5), effort requested "high" (not readable back)
Role: Primary (sole authorised R4 builder)
Branch: feat/multi-2d-scen1-planting-chapter2-v1 (existing; fast-forward only)
Base: 5ecbc320180b1ab7ccb0c1f231bf6cf7a3889af6 (direct parent); integration c0fc3484… at start, 41453697… at last check
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d (verified current for Docs/Project, AGENTS.md, CLAUDE.md)
HEAD: reported in the dispatch receipt (a file cannot contain its own commit id)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261204/scen1-planting-chapter2/R4-REPAIR-HANDOFF.md
GITHUB HANDOFF COMMIT: the same commit as HEAD
EXTERNAL EVIDENCE ARCHIVE: none required; raw logs were kept outside the tree and are summarised above
WHAT CHANGED:
- ReadMultiHistoryYearAsync: fence check, active-instance capture and ReadHistoryYear in one multiHost.SyncLock step
- chapter2.test.mjs: 7 new cases (source contract, mutation witnesses, split-route control, atomic before/after, genuine oak and beech)
- r4/: C# harness, two replay scripts
FILES CHANGED:
- Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs
- Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs
- this handoff and r4/HistoryYearAtomicityHarness.cs.txt, r4/replay-csharp-witness.sh, r4/replay-node-witness.sh
SERIALIZED UNITY FILES TOUCHED: none
PLAYER-FACING RESULT: none directly; Chapter 2 can no longer be credited with a restored woodland's planting by a concurrent Save load
SIMULATION / SAVE IMPACT: none (no Core, no save format, no RNG); one UI read route now holds the host lock across a pair of reads
ASSETS ADDED OR MODIFIED: none
MUST-NOT-CHANGE HASHES / ANCHORS: Core DLL sha256 9a99f781…e1934b3 (verified unchanged)
INTENTIONALLY CHANGED HASHES / ANCHORS: none
VERIFICATION RUN: pinned Release build; module-graph; chapter2 suite (WSL and Windows Node); R4-only; harness build, contract diff, gate, race; Node replay against the R3 handler; git diff --check
VERIFICATION RESULTS: all pass as tabulated above (build 0 warnings 0 errors; 31 modules acyclic; 40 PASS = 33 + 7; contract byte-identical; gate waits and refuses; race 0 mismatches vs 301 and 188 for R3)
SPEC CONFORMANCE: not applicable (repair of a review finding)
REMAINING VERIFICATION GATES: independent review of this round; live HTTP and rendered browser playthrough; integration with the moved integration tip (runner.js combination)
KNOWN LIMITATIONS: see "Limitations and not verified"
UNRELATED WORK PRESERVED: primary checkout and other worktrees untouched; the existing local branch of the same name in another worktree (at 854e30d2) was left alone, work was done on r4/scen1-planting-chapter2
DECISIONS NEEDED: none for R4; the integrator must reconcile runner.js with the intro merge
WORKER ASSESSMENT:
Ready for review: Yes
RECOMMENDED NEXT STEP: independent re-review of the history route and the runner cases, then integration
```
