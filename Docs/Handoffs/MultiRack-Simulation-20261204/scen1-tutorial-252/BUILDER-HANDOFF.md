# BUILDER HANDOFF — Scenario 1 Tutorial 288 → 252 Reconciliation

Task: `T-SCEN1-TUT252-20261204`
Branch: `feat/multi-2d-scen1-tutorial-252-reconcile-v1`
Base: `610d9296f3b1d4fa39750d4bd8776a3fe650557d`
HEAD: the exact candidate SHA is reported in the completion message; this handoff is committed together with the code.
Executed-By trailer used: `claudeAgent/claude-sonnet-5-5/medium`

## Status

**Tutorial-flow gate NOT MET.** The reconciliation itself is done and verified, but
`drive-tutorial-flow.mjs` reports OVERALL FAIL (40 passed / 6 failed). The six failures are
pre-existing on the unmodified base (see Base comparison). This is not silently passed.

## Files changed

1. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js` — intro now says "two racks and 252 trees."
2. `Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs` — starter assertion `livingCount === 288` → `252`.
3. `Tools/MultiRackSitkaP1Lab/tests/tutorial-part1-ui/drive-tutorial-part1.mjs` — starter/R18 assertions and labels 288 → 252 and 144 → 126.

Plus this handoff file.

## Verification results

Evidence directory: `/media/jer/Files/CCF/Verification/Multi2DScen1Tutorial252-20261204/`

| Check | Result | Evidence |
|---|---|---|
| P0 reference hash `.p0ref/SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | PASS (matches expected) | `p0ref-hash.log` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, 0 warnings, 0 errors | `build.log` |
| `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, acyclic | `module-graph.log` |
| `node --check` on the three edited JS files | PASS | `syntax.log` |
| Stale-count `git grep` | PASS, empty | `stale-grep.log` |
| `drive-tutorial-flow.mjs` | **OVERALL FAIL, 40 passed / 6 failed** | `tutorial-flow.log` |

Tutorial flow detail: the 252 starter assertion ("Start Guided Tutorial creates the 2-rack
starter and opens Step 1") PASSED at 1920x1080 and 1280x720 in both single and multi modes. The
base engine summary shows `livingCount` 252. The six failures are all FATAL timeouts:
- `intro` (both resolutions): waiting for `[data-pane-button="learn"]` visible and usable.
- `single` and `multi` (both resolutions): waiting for step "mark".

## Base comparison

Unmodified `610d9296` was exported outside the repository (`git archive` to
`/tmp/opencode/base-610d9296`), built and run with the same driver. Result: OVERALL FAIL,
36 passed / 10 failed. The same six timeouts are present, plus four base-only failures of the old
`=== 288` starter assertion, which this change fixes. Therefore the six timeouts are
pre-existing and out of scope. Evidence: `base-build.log`, `base-tutorial-flow.log`.

Cause of the six timeouts was not investigated (run used Node v26.14.0).

## Not verified

- Tutorial-flow 0-failure acceptance (not met, pre-existing).
- `drive-tutorial-part1.mjs` was edited and syntax-checked but not run.
- Core/Corridors suites, 2.5D suites, `selftest.sh`, Unity: skipped by instruction.

## Forbidden-path confirmation

No change to `src/Core/**`, `src/Ui/multi/map/view25d/**`, `Assets/**`, `Packages/**`,
`ProjectSettings/**`, `Docs/Project/**`, `origin/main` or any frozen anchor. Legacy 288 figures in
`tests/Core.Tests/Year0RackClearanceTests.cs` are untouched. `BUILDER-PACKET.md` and
`routing-ledger.jsonl` were not modified. No forestry formula, save or RNG change.

## Remaining gate

Tutorial-flow 0-failure acceptance is not met. The pre-existing regression needs a separate
authorised task. No merge performed.

Readiness for independent review: Conditional (review the 252 reconciliation; the six timeouts are
a separate pre-existing issue).
