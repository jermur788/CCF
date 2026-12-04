# BUILDER PACKET — Scenario 1 Tutorial 288 → 252 Reconciliation

Status: `PACKET PREPARED — AUTHORIZED FOR THIS BOUNDED WRITE`
Task ID: `T-SCEN1-TUT252-20261204`
Decision ID: `dec-scen1-tut252-builder-1`
Attempt ID: `att-scen1-tut252-builder-1`
Role: Primary implementation worker (one writable lane)
Writer model: **Claude Sonnet 5.5** on provider instance `claudeAgent`, effort `medium`
Fallback (only if the primary route is unavailable; coordinator must authorise separately): Claude Opus 5.5, effort `medium`.

## Authorization envelope

The project owner supplied a one-shot orchestrator packet on 2026-12-04 authorising this
reconciliation, the exact writable paths below, the routing, and the verification set. The
authorised envelope is: **edit the Scenario 1 tutorial copy and tutorial test assertions from 288
to 252, run the listed verification, commit and publish the named feature branch, and stop before
any merge.** No product, ecology, save, Core, Unity, package or frozen-anchor change is authorised.

## Objective

The Year-0 central extraction-corridor clearance is already integrated in `origin/integration/2d-sim`
at `610d9296f3b1d4fa39750d4bd8776a3fe650557d`. The generated starter stand is now **252 living
stems** (288 nominal − 36 cleared), split **126 + 126** across the two racks. The tutorial copy and
two tutorial drivers still assert the pre-clearance **288 / 144** figures. Reconcile presentation and
test expectations to the authoritative 252 stems. **Do not change any forestry formula or Core
behaviour.**

## Canonical references

- Authoritative stem count: `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Year0RackClearanceTests.cs`
  at base `610d9296` asserts `252` total and `126` per rack.
- Base commit: `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`).
- Project workflow: `Docs/Project/AgentWorkflow.md`; repository rules: `AGENTS.md`.
- This packet is the complete implementation instruction for this task.

## Workspace and ownership

- Worktree (the ONLY place you may write): `/media/jer/Files/CCF-Multi-2D-Scen1Tutorial252-20261204`
- Branch: `feat/multi-2d-scen1-tutorial-252-reconcile-v1`
- Base/starting revision: `610d9296f3b1d4fa39750d4bd8776a3fe650557d`
- You are the only writer in this worktree. Do not touch any other worktree, especially
  `/media/jer/Files/CCF-Primary` (the coordination anchor has preserved unrelated user work).
- The review worktree is `/media/jer/Files/CCF-Multi-2D-Scen1Tutorial252-Review-20261204`; do not
  write there.

## Exact files you may modify

1. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
   - Replace the hard-coded starter count in the `intro` string.
   - Required result: the sentence reads
     `This 0.16-hectare Sitka spruce plot has two racks and 252 trees.`
     Keep the rest of the `intro` text unchanged.
2. `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
   - Line ~232: change the starter assertion from `livingCount === 288` to `livingCount === 252`.
3. `Tools/MultiRackSitkaP1Lab/tests/tutorial-part1-ui/drive-tutorial-part1.mjs`
   - Line ~270: `livingCount === 288` → `252`; label `'starter has 288 living trees'` →
     `'starter has 252 living trees'`.
   - Line ~271: `a.stand.livingCount === 144` → `126`; label `'two racks of 144'` →
     `'two racks of 126'`.
   - Line ~453: `livingCount === 288` → `252`; label `'R18 engine reports 288 living trees'` →
     `'R18 engine reports 252 living trees'`.
   - Line ~454: `a.stand.livingCount === 144` → `126`; label `'R18 two racks of 144'` →
     `'R18 two racks of 126'`.
4. `Docs/Handoffs/MultiRack-Simulation-20261204/scen1-tutorial-252/BUILDER-HANDOFF.md`
   - Create your handoff report here. Do **not** modify `BUILDER-PACKET.md` or
     `routing-ledger.jsonl`; the coordinator owns those files.

## Strictly forbidden

- `Tools/MultiRackSitkaP1Lab/src/Core/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/**`
- `Assets/**`, `Packages/**`, `ProjectSettings/**`
- `Docs/Project/**`
- `origin/main`
- Any of the nine frozen simulation anchors
- Any forestry formula, save schema, RNG behaviour, Core test, or legacy 288-tree behaviour.
- Broad reformatting, unrelated cleanup, new dependencies, stashing, resetting, cleaning, or
  absorbing unrelated work.

The legacy `288` figures in `tests/Core.Tests/Year0RackClearanceTests.cs` are **correct historical
behaviour** and must not be changed. Only the tutorial presentation and tutorial test expectations
move to 252.

## Required verification (run from `Tools/MultiRackSitkaP1Lab`)

1. Pinned .NET 8 Release build:
   `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`
   Required: **0 warnings, 0 errors**. `global.json` pins SDK 8.0.133.
2. Module graph gate:
   `node build/2d-gate/module-graph.mjs`
   Required: PASS and acyclic.
3. Target tutorial browser flow:
   `node tests/tutorial-flow-fix/drive-tutorial-flow.mjs /media/jer/Files/CCF/Verification/Multi2DScen1Tutorial252-20261204/tutorial-flow`
   Required: PASS, 0 failures, and the starter assertion confirms 252 living stems.
4. Static syntax check on both edited JS files:
   `node --check src/Ui/multi/tutorial/lessons/01-reading-releasing.js`
   `node --check tests/tutorial-flow-fix/drive-tutorial-flow.mjs`
   `node --check tests/tutorial-part1-ui/drive-tutorial-part1.mjs`
5. Stale-count check (must return no output for these three exact-count sites):
   `git grep -n "livingCount === 288\|racks of 144\|about 288 trees\|reports 288" -- src/Ui/multi/tutorial tests/tutorial-flow-fix tests/tutorial-part1-ui`

Write all command output/logs to
`/media/jer/Files/CCF/Verification/Multi2DScen1Tutorial252-20261204/`.
Do not write evidence into the repository.

Skipped by instruction: Core/Corridors suites, 2.5D suites, `selftest.sh`, Unity.

## Commit and publication

- Stage only your three code files plus `BUILDER-HANDOFF.md` (explicit paths; do not use `git add -A`).
- One commit. Subject suggestion:
  `fix(tutorial): reconcile Scenario 1 starter counts to 252`
- Required trailer in the commit message:
  `Executed-By: claudeAgent/claude-sonnet-5-5/medium`
- Push only the named feature branch:
  `git push -u origin feat/multi-2d-scen1-tutorial-252-reconcile-v1`
- Never force-push, never merge, never write `origin/main`.

## Handoff must report

- Exact HEAD SHA, branch, base.
- Files changed with a one-line reason each.
- Build result (warnings/errors), module-graph result, tutorial-flow result (pass/fail counts and the
  252 confirmation), syntax and stale-count results.
- Evidence log paths.
- Anything not directly verified.
- Confirmation that no forbidden path or frozen anchor changed.
- `Executed-By` trailer actually used.
- Readiness for independent review: Yes / No / Conditional.

## Stop conditions

Stop and report without guessing if:

- any required test fails for a reason that is not clearly the intended 288→252 reconciliation;
- the authoritative engine count differs from 252;
- the change would require touching a forbidden path, Core, save, RNG or a frozen anchor;
- the branch or worktree state is not the expected base;
- push credentials or the remote are unavailable (commit locally and report).
