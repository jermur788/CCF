# Builder handoff: R5C repair of the remaining R5-1 batch-status defect

- **Branch:** `feat/multi-2d-ui-controls-and-floor-assets-v1`
- **Repair base:** `e588ef5e0953da8ba4d6f61d8df8da8e7f612a30`, the commit R5B reviewed
- **Review answered:** `INDEPENDENT-REVIEW-R5B.md` on `review/multi-2d-ui-controls-and-floor-assets-v1-r5b`. This repair covers only the open R5-1 finding. R5-2 and R5-3 were already closed.
- **Commits:**
  - `b9e345d5`: the fix (`src/Ui/multi/commands.js`, `src/Ui/multi/panels/fell-draft.js`)
  - `f2494055`: regression test UC-07o (`tests/view25d-management-graphics/drive-ui-controls.mjs`)
  - This handoff is the commit after them.
- **Status:** built and gated by the builder (Claude Opus 5.5). It has not had an independent review. Not merged. Unity was not run.

## Defect

On the unchanged-fence branch of `settleFellAfterBudgetReply`, the recovery read after a 503 Fell reply shows no Fell for the tree. Its fence is byte-identical to the fence the Fell was sent with. This is a confirmed non-commit, and the page goes on to `applyHabitatRestore` with `budgetReply: true`. The alert correctly said "the Fell was not added". However, the Add batch kept `result.unconfirmed`, so its header said "Stopped after 0 of 1 · unconfirmed R1-1" and Details said "Unconfirmed: R1-1". The two messages contradicted each other.

## Change

**`commands.js` (`settleFellAfterBudgetReply`).** On the same-fence branch, just before `applyHabitatRestore`, the original batch is resolved:
- `result.notCommitted = { treeId, detail }` is set. The detail reads: "the Work Plan was unchanged since the request (same plan-state revision N, no Fell of X), so the Fell was not added".
- `result.unconfirmed` is set to `null`.

The Habitat restore is still a separate command with its own outcome:
- A successful mark reports that the designation was restored.
- A refused mark goes through `reportRestoreRefused`, unchanged.
- A lost or 503 mark reply keeps the existing restore-uncertain lock. In that case the batch still says the Fell was not added. That is true, because the non-commit was established before the mark was sent.

**`panels/fell-draft.js`.**
- `batchSummary` gives `… : not added X (Work Plan unchanged).` for `notCommitted`.
- `renderBatchResult` gives the title `Stopped after 0 of 1 · not added X (Work Plan unchanged)` and a Details line: `Not added: X — <detail>.`
- Neither says "unconfirmed" or "no confirmed result" for this state.

**Unchanged:**
- The pending/approved, moved-fence and unreadable branches still return before the new code. They keep `result.unconfirmed` and their current-state or lock treatment.
- Every non-Habitat Add flow is unchanged. `notCommitted` is only ever set on this branch.

One limit: the screen-reader announcement of `batchSummary` is made inside `addSequence`, before recovery runs, so it still says "no confirmed result". The recovery's own alert and announcement that follow say the Fell was not added. The visible batch header and Details reflect the resolved state.

## Regression test: UC-07o

UC-07o reuses the `runFellBudget` harness with a new `blankReason` mode. It also adds two capture fields to the harness: the habitat/mark statuses and fences, and the submitted Fell fence.

**Setup.**
1. The page's own `pending/add` is forwarded to the real engine with only `reason` blanked. The fence is left exactly as submitted. The engine refuses it with a real HTTP 409 `WorkReasonRequired`.
2. That reply is replaced by the host's 503 `MultiViewPayloadBudgetExceeded` envelope.
3. No second client writes.

**Assertions:**
- The real reply was 409 `WorkReasonRequired`, with no other-client writes.
- The page mutation trace is exactly `habitat/unmark → pending/add → habitat/mark`.
- Exactly one mark was sent, it got HTTP 200, and its fence equals the submitted Fell fence. The comparison is canonical and ignores key order.
- Engine state: Habitat restored, no pending Fell, no approved Fell, no Crop, tree living.
- Outcome: `fellQueued === false`, `restored === true`, `fellCode` is the budget code, and commands are unlocked.
- The alert matches "Fell was not added" and "designation was restored in this woodland", and does not match `OWN_SUCCESS_CLAIM`.
- The batch has `unconfirmed === null` and `notCommitted.treeId` equal to the target tree. Its text does not match `/unconfirmed|no confirmed result/i`. It does match "not added" and "Work Plan was unchanged", and does not match `OWN_SUCCESS_CLAIM`.

**Observed (both viewports):**
- Restore HTTP `[200]` at plan-state revision 76 with the submitted fence.
- Batch text: "Stopped after 0 of 1 · not added R1-8 (Work Plan unchanged) … Not added: R1-8 — the Work Plan was unchanged since the request (same plan-state revision …".
- The custom reason stays in the picker, which is correct because no Fell was added.

No existing assertion was changed or weakened. The only edits outside UC-07o are the extra capture fields in `installFellBudget` and in `runFellBudget`'s page and sequence snapshot.

## Gates

Run from `Tools/MultiRackSitkaP1Lab` with Node 26.14.0, `DOTNET=/usr/bin/dotnet`, Playwright Chromium 1223 (SwiftShader), `SKIP_MG_DRIVE=1` and `SKIP_SELECTION=1`.

| Command | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | PASS, 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | PASS, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, acyclic, all reachable |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | PASS, 118 assertions |
| `run-mg-linux.sh` with `VIEWPORTS="1920x1080 1280x720"` → `r5c-controls-both` | **PASS, 85 passed, 0 failed** (UI controls 40/0 at each viewport) |
| `run-mg-linux.sh` with `VIEWPORTS=1920x1080` → `r5c-controls-1920-run2` | **PASS, 45 passed, 0 failed** (UI controls 40/0) |

| Case | 1920×1080 | 1280×720 | 1920×1080 repeat |
|---|---|---|---|
| UC-07e/f/g | PASS | PASS | PASS |
| UC-07h/h2 | PASS | PASS | PASS |
| UC-07i/i2 | PASS | PASS | PASS |
| UC-07j/k/l | PASS | PASS | PASS |
| UC-07m/n | PASS | PASS | PASS |
| **UC-07o (new)** | **PASS** | **PASS** | **PASS** |
| UC-11 | PASS · 89.99° / 40° | PASS · 89.99° / 40° | PASS · 89.99° / 40° |
| UC-11c | PASS | PASS | PASS |
| UC-13 (0 failed/404/external requests, 0 console errors, 0 CSP) | PASS | PASS | PASS |

Skipped as instructed: Core.Tests, Corridors.Tests, Phase1.Save.Tests, selftest, the full solution and Unity.

**Evidence:**
- `/media/jer/Files/CCF/Verification/CCF-2D-UI-R5-20261204/r5c-controls-both/`
- `/media/jer/Files/CCF/Verification/CCF-2D-UI-R5-20261204/r5c-controls-1920-run2/`

Each folder holds telemetry JSON, screenshots, build logs and the runner stdout as `r5c-stdout.log`.

## Residual risks

- **Restore-uncertain combination not driven in a browser.** UC-07o drives the restore-success path. Same fence followed by a lost or 503 mark reply (batch "not added" plus the restore-uncertain lock) is checked by inspection only.
- **Screen-reader announcement order.** The early `batchSummary` announcement still says "no confirmed result" before recovery completes (see Change).
- **No-commit proof rests on fence semantics.** As in R5B, the proof assumes every committing engine command advances `planStateRevision` or the source token. The R5B review confirmed this for Fell add and remove.
- **503 is substituted, not real.** It is still produced at the browser boundary. The refusal itself is real, triggered by blanking the forwarded reason.

## Path fence

Tracked changes since `e588ef5e`:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js`
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs`
- This handoff

No C# changed. Nothing changed under `src/Core`, lab `src/Ui/*.cs`, `Assets`, `Packages`, `ProjectSettings` or `Docs/Project`. `git diff --check` is clean. There was no merge, no force push and no history rewrite.
