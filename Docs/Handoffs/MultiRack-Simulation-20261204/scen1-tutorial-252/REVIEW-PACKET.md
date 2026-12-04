# INDEPENDENT REVIEW PACKET — Scenario 1 Tutorial 288 → 252 Reconciliation

Task ID: `T-SCEN1-TUT252-20261204-REVIEW`
Decision ID: `dec-scen1-tut252-review-1`
Attempt ID: `att-scen1-tut252-review-1`
Role: **Independent read-only reviewer** (no implementation, no code edits)
Reviewer model: **Codex GPT-6.2 Sol** on provider instance `codex`, effort `medium`
Fallbacks only if the coordinator authorises separately: Codex GPT-6.1 Sol, then Gemini 4 Neon.

## What you are reviewing

- Candidate branch: `feat/multi-2d-scen1-tutorial-252-reconcile-v1`
- Candidate HEAD: `481d54382615fdc2a275df060b28e5d0d24ae6fd`
- Base: `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`)
- Candidate worktree (read-only for you): `/media/jer/Files/CCF-Multi-2D-Scen1Tutorial252-20261204`
- Review worktree (your only writable place): `/media/jer/Files/CCF-Multi-2D-Scen1Tutorial252-Review-20261204`
- Review branch: `review/multi-2d-scen1-tutorial-252-reconcile-v1`

The change reconciles Scenario 1 tutorial presentation and tutorial test expectations from the
pre-clearance `288 / 144` figures to the integrated Year-0 corridor-clearance result of **252 living
stems (126 + 126)**. The engine already generates 252; no formula, save, RNG or Core behaviour is
meant to change.

## Exact candidate diff (three code files + one handoff)

1. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
   - Intro copy: "two racks and about 288 trees" → "two racks and 252 trees".
2. `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
   - Starter assertion `livingCount === 288` → `252`.
3. `Tools/MultiRackSitkaP1Lab/tests/tutorial-part1-ui/drive-tutorial-part1.mjs`
   - Starter/R18 assertions and labels `288` → `252`, `144` → `126`.
4. `Docs/Handoffs/MultiRack-Simulation-20261204/scen1-tutorial-252/BUILDER-HANDOFF.md`
   - Builder handoff documenting the results and the unmet flow gate.

No other tracked file is in `610d9296..481d5438`.

## Known gate result (do not rediscover as if new)

- Release build: PASS, 0 warnings / 0 errors.
- Module graph: PASS, 31 modules, acyclic.
- `node --check`: PASS.
- Stale-count grep: PASS, empty.
- Starter count: **252 confirmed** at 1920x1080 and 1280x720, in single and multi modes.
- Tutorial flow `drive-tutorial-flow.mjs`: **OVERALL FAIL, 40 passed / 6 failed**.
  - Six FATAL timeouts: `[data-pane-button="learn"]` in `intro`; step `mark` in `single` and `multi`.
  - Unmodified base `610d9296` under the same driver: **OVERALL FAIL, 36 passed / 10 failed**, with the
    same six timeouts plus four old `=== 288` assertion failures that this change fixes.
  - The owner accepted publication with this failure documented. The flow gate is **NOT MET** and
    must not be reported as passed.

Evidence root: `/media/jer/Files/CCF/Verification/Multi2DScen1Tutorial252-20261204/`
(`build.log`, `module-graph.log`, `p0ref-hash.log`, `syntax.log`, `stale-grep.log`,
`tutorial-flow.log`, `base-build.log`, `base-tutorial-flow.log`).

## Your independent checks

Run what you need, but keep it bounded and read-only with respect to source:

1. Inspect `git diff 610d9296..481d5438` and confirm the exact three code changes and no unrelated edit.
2. Confirm no change under `src/Core/**`, `src/Ui/multi/map/view25d/**`, `Assets/**`, `Packages/**`,
   `ProjectSettings/**`, `Docs/Project/**`, or any frozen anchor. Confirm legacy 288 figures in
   `tests/Core.Tests/Year0RackClearanceTests.cs` are untouched.
3. Confirm the copy and assertions use 252 and 126, and that no stale `288`/`144` tutorial assertion
   remains in the three paths.
4. Re-run, from the candidate worktree's `Tools/MultiRackSitkaP1Lab`:
   - `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (expect 0 warnings / 0 errors)
   - `node build/2d-gate/module-graph.mjs` (expect PASS, acyclic)
   - the stale-count grep from the packet
   Do not edit tracked files. Ignored `bin/obj` output is acceptable; leave no tracked change.
5. Spot-check the candidate and base flow logs for the 252 confirmation, 40/6 vs 36/10, and the same
   six timeouts. You may re-run `drive-tutorial-flow.mjs` if you judge it necessary, but the gate is
   already known red; do not spend the whole review re-running it.
6. Confirm the commit trailer `Executed-By: claudeAgent/claude-sonnet-5-5/medium` and the pushed
   remote ref at `481d5438`.

## Decision you must make

The question is **not** whether the six pre-existing timeouts are green — they are not. The question is
whether the 288→252 reconciliation itself is correct, complete for its stated scope, free of
forbidden/unrelated change, and safe to carry forward to a later integration decision with the flow
gate explicitly outstanding.

Write exactly one file in the review worktree:

`Docs/Handoffs/MultiRack-Simulation-20261204/scen1-tutorial-252/INDEPENDENT-REVIEW.md`

It must contain:

- Reviewed branch, HEAD, base, and your reviewer identity/model.
- The exact diff scope you observed.
- Each check you ran and its result (PASS / FAIL / NOT TESTED); do not claim checks you did not run.
- The gate matrix, including the pre-existing 40/6 flow failure and the 252 confirmation.
- Any finding, with file/line references.
- Exactly one explicit line:
  `INTEGRATION DECISION: APPROVE`
  or
  `INTEGRATION DECISION: NEEDS CHANGES`
- If APPROVE, state the outstanding flow gate and any conditions on integration.
- If NEEDS CHANGES, state the required fixes precisely.
- Confirmation that you did not modify candidate code, merge, or touch `origin/main`.

## Commit and publication

- Stage only `INDEPENDENT-REVIEW.md` by explicit path.
- One commit, subject `review(tutorial): independent review of 252 reconciliation`, trailer:
  `Executed-By: codex/gpt-6.2-sol/medium`
- Push only: `git push -u origin review/multi-2d-scen1-tutorial-252-reconcile-v1`
- Never force-push, never merge, never touch `origin/main`.

## Stop conditions

Stop and report without guessing if the candidate HEAD differs from `481d5438`, the diff contains a
forbidden or unrelated path, the 252 evidence cannot be reproduced from the candidate, or the review
worktree is not at the expected base. Do the review yourself; start no subagents.
