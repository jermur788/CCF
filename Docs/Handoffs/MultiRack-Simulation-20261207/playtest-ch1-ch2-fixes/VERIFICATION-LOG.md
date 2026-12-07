# Coordinator verification log — Chapter 1–2 playtest fixes

Observed by the coordinator (DeepSeek V4.1 Flash, read-only) on 2026-12-07 after the builder returned, against
`feat/multi-2d-playtest-ch1-ch2-fixes-v1` at `cdac7380cb328d3460f372c4c03da482cf842a44`
(code/test candidate `b4e982bf7d60f8fe39ce1f3983ea8193f400c03f`, base `accd5013a9843360e8aaf92f67d95966102d856b`).

Working directory: `/media/jer/Files/CCF-2d-worktrees/playtest-ch1-ch2-fixes-20261207`.

## Fence and integrity

```text
$ git log --oneline accd5013a9843360e8aaf92f67d95966102d856b..HEAD
2fb3d8c0 docs: record chapter playtest builder verification
b4e982bf test(ui): cover chapter playtest fixes
ce66976a fix(ui): make planted saplings easier to inspect
3e869c2b fix(ui): improve work plan layout and tutorial guidance

$ git status --porcelain          # (before the coordinator's docs commit)
?? Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/

$ git diff --name-only accd5013...HEAD
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/BUILDER-RESULT.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js
Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs
# Fence PASS: every path is inside the packet fence.

$ git diff --check accd5013...HEAD
# no output, exit 0

$ sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
```

## Gates

```text
$ dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)

$ node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag

$ node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs
INTRO-CONTRACT-SUMMARY checks=128 failed=0

$ node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs
52 tutorial-planting assertions PASS

$ node Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs
ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0

$ node Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs
PASS 27 checks

$ node Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs
PASS — Chapter 1–2 playtest static contracts (2.1–2.6)
```

The independent reviewer (Gemini 4 Neon) re-ran the same matrix on the same candidate and reported the same values; see
`REVIEW-RESULT.md`.

## What this log does and does not establish

Established directly: the fence, the build, all six required gate suites plus the new contract test, the whitespace check,
the pinned `.p0ref` hash, and a source-level read of every changed hunk against requirements 2.1–2.6.

Not established by any gate here: live browser rendering and real pointer hit-testing. Specifically `NOT TESTED`:
visual layout of the Work Plan at panel widths, the History drawer + tutorial card geometry at desktop and `<= 68rem`,
actual 2D/2.5D sapling clicks against a running server, engine-driven shelter expiry/promotion after real year advances,
and approval/execution of a plan with the pending list collapsed. Those need a player session and are named again in
`ORCHESTRATION-HANDOFF.md`.
