# Custom Woodland Builder — Audit, Repair & Browser Harness Hardening: Build Handoff

- Task: Custom Woodland Builder End-to-End Audit, Repair & Browser Harness Hardening
- Role: Builder (write role). Claude Opus 5.5, effort high, fast mode, worked alone (no subagents)
- Branch: `feat/multi-2d-custom-builder-audit-repair-20261220`, started at `04d98d117fdd85c71f767c7abbb0830246081281`
  (= `origin/integration/2d-sim`)
- Date: 2026-12-20
- Status: **ready for review. Not merged.** Only the feature branch was pushed. Nothing went to `integration/2d-sim` or
  `main`.
- Audit: [AUDIT-REPORT.md](AUDIT-REPORT.md) (Phase 1, committed before any Phase 2 change)

## Outcome in one paragraph

No Custom Woodland Builder product defect was reproduced on `04d98d11`, so **no product file changed**. The diff
touches only `tests/**` and this handoff folder; `src/**` is byte-identical to the base. The "cannot seat tree"
refusal had already been fixed by `1e596e84`. A fuzz run found 0 refusals in 70 226 valid recipes, and the same
fuzz refuses 204 of 2 578 with the ring search taken out. This branch adds:

- regression tests pinning three refused recipes;
- both deferred browser-harness fixes (A: per-call CDP evaluate time limit; B: UC-11c reads hover only after rendered
  frames);
- a new Custom Woodland Builder end-to-end suite, whose negative controls prove its key checks fail when the guarded
  bug is present.

One finding was about the audit's own evidence. The suite's control showed that the Phase 1 probe's whole-canvas pixel
rule could not detect a Scots pine flash. AUDIT-REPORT.md now says so, and cites the suite's two proven detectors for
item 2 instead.

## Commits (oldest first)

| Commit | What | Why |
|---|---|---|
| `d7a8c723` | `docs(multi-2d)`: AUDIT-REPORT.md, plus the opt-in `--builder-seat-fuzz` probe (`tests/Core.Tests/BuilderSeatFuzz.cs`, `Program.cs` switch) | Phase 1 audit of the 5 items, committed before repairs as the packet requires; the fuzz is the evidence for item 3 |
| `7a6e2833` | `test(multi-2d)`: harness fixes A and B | Deferred harness stability fixes (see below) |
| `4e1ac454` | `test(multi-2d)`: three Core regression tests for recipes the old seat search refused | Pins the `1e596e84` repair; proven to fail without it |
| `ffef7bd6` | `test(multi-2d)`: `tests/custom-woodland-builder-e2e/` suite and the audit correction | The focused E2E suite the packet asks for, with negative controls |
| (this commit) | `docs(multi-2d)`: BUILD-HANDOFF.md, routing-ledger.jsonl, audit summary row update | Deliverables |

Files changed vs `04d98d11` (all inside the fence):

```
Docs/Handoffs/MultiRack-Simulation-20261220/custom-builder-audit-repair/AUDIT-REPORT.md
Docs/Handoffs/MultiRack-Simulation-20261220/custom-builder-audit-repair/BUILD-HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261220/custom-builder-audit-repair/routing-ledger.jsonl
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/BuilderAuditTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/BuilderSeatFuzz.cs
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs
Tools/MultiRackSitkaP1Lab/tests/custom-woodland-builder-e2e/e2e.mjs
Tools/MultiRackSitkaP1Lab/tests/custom-woodland-builder-e2e/run.sh
Tools/MultiRackSitkaP1Lab/tests/shared/cdp-evaluate-timeout.mjs
Tools/MultiRackSitkaP1Lab/tests/shared/cdp-evaluate-timeout.test.mjs
Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/harness.mjs
Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs
Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/mg-cdp.mjs
```

Not touched: `src/Core/**` (so growth, mortality, spacing, economy, the 9 frozen anchors and built-in preset hashes are
unchanged by construction), `src/Ui/**` (so `MultiRoutes.cs` and `src/Ui/multi/**` are untouched),
`src/Core/Phase1/**`, `src/Ui/wwwroot/**`, `view25d/geometry*.js`, `.p0ref`, `Assets/**`, `Packages/**`,
`ProjectSettings/**` and `Docs/Project/**`.

## Defects: found / fixed / deferred

| # | Item | Found? | Fixed here? | Evidence |
|---|---|---|---|---|
| 1 | Six-species counts and rendering | No defect | n/a | Audit item 1. Suite CWB-01a–d: engine counts equal the server preview, each species within 3 points of 50/20/10/10/5/5, four asset models plus procedural birch and alder, every living tree drawn, none hidden |
| 2 | Stand-switch bare-ground flash | No defect | n/a | Suite CWB-02: 0 uncovered hidden-species frames and 0 odd frames in 6 switches per viewport, with the Scots pine pack held back 900 ms. The control proves both detectors fire (below) |
| 3 | "cannot seat tree" | Already fixed by `1e596e84` | Regression tests added | Fuzz 0 / 70 226; with the ring search removed, 204 / 2 578 refused and the 3 new tests plus 2 older seating tests fail (7/13 pass). Suite CWB-04 creates and draws all three recipes through the UI |
| 4 | Money / racks / gate / bank / hawthorn | No defect | n/a | Suite CWB-01d and CWB-03a–c on 3, 4, 6, 7 and 8 racks, Money Off and On |
| 5 | Return to builder, controls, Save v3 restart | No defect | n/a | Suite CWB-05 to CWB-07, including a real server stop and restart and the earned (not testing) unlock |
| — | Stand Inspection hidden | Owner decision 2026-12-18 | Not changed | Audit item 5 records it; nothing unhidden |
| — | Audit probe's pixel rule was blind | Evidence defect, not a product defect | Corrected | AUDIT-REPORT.md item 2 "Correction found in Phase 2" |

Deferred (owner decisions, not defects):

1. **Preloading the Scots pine and Sitka view packs** after the first stand is drawn. This would remove the
   "Preparing woodland…" veil on the first switch to such a stand (about 0.27 s plus a 0.22 s fade for pine, 0.9 s for
   Sitka on this host). The cost is extra memory, decode and GPU upload during play. It is a rendering and performance
   trade-off and needs `src/Ui/multi/map/view25d/adapter.js`, so it was not done without approval.
2. **Stand Inspection** stays hidden, per the owner decision of 2026-12-18.
3. The cosmetic note N-1 from the 2026-12-18 builder review is still parked for the owner's polish list. It is
   unchanged here.

## Harness fix A: bounded CDP page evaluations

- New `tests/shared/cdp-evaluate-timeout.mjs`. `boundedCdpCall()` races `Runtime.evaluate`, `Runtime.callFunctionOn`
  and `Runtime.awaitPromise` against a per-call limit: default 45 s, `CDP_EVALUATE_TIMEOUT_MS` to override,
  `timeoutMs` per call. On timeout it rejects with
  ``CDP evaluate timed out after N ms: Runtime.evaluate `<expression…>` `` and drops the pending reply. Other CDP
  methods pass through unchanged.
- Wired into both shared CDP clients:
  - `tests/tutorial-flow-fix/harness.mjs`: `send`, `js(expr, {timeoutMs})`, and `wait` bounding each poll by what is
    left of the wait, so a hung page fails with the wait's own label. Late replies are ignored.
  - `tests/view25d-management-graphics/mg-cdp.mjs`: `Cdp.send`, `evaluate`, `waitFor`, and a bounded alert read.
- Before: a page evaluation whose promise never settled hung the driver until the outer `timeout` killed it, with no
  message. After: it fails at its own limit with the method and expression named.
- Evidence:
  - `node tests/shared/cdp-evaluate-timeout.test.mjs`: 5 checks passed. A hung `Runtime.evaluate` rejects at its own
    limit and names the expression; `callFunctionOn` and `awaitPromise` are limited too; a settled evaluation keeps its
    value and its rejection; other CDP methods are never limited; the default is 45 s unless the env var sets one.
  - Live check in the new suite (`HARNESS-A`): `js('new Promise(() => {})', {timeoutMs: 1500})` rejects with
    "CDP evaluate timed out after 1500 ms" in under 5 s, at both viewports.

## Harness fix B: UC-11c reads hover after rendered frames

- `mg-cdp.mjs` exports `renderedFrames(cdp, count = 2)`, which resolves after `count` `requestAnimationFrame` ticks.
- `drive-ui-controls.mjs` UC-11c calls `await renderedFrames(cdp, 2)` before each of its four hover reads: before the
  snap, after overhead, after the move, and after the camera reset. The adapter resolves hover in an animation-frame
  callback (`runHover`), so a read in the same task as the pointer move could see the previous frame's hover.
- Asserts are unchanged; the fix only waits. UC-11c and UC-07i passed at both viewports before the fix on this host and
  still pass after it. No failure reproduced here, so this is hardening against the intermittent flake, not a repair
  of one observed on this machine.

## New suite: `tests/custom-woodland-builder-e2e/`

`e2e.mjs <viewport>` runs one viewport; `run.sh` runs 1920×1080 then 1280×720, never in parallel. It uses headless
Chromium over CDP with `CCF_ANGLE=gl` and fresh Release `sitkap1-ui` servers, each with its own XDG data folder, and
drives the real builder controls. It fails on any console error, exception, 404 or 5xx, failed load, CSP violation,
WebGL console/log warning, `webglcontextlost`, adapter `webglErrors`, the 2.5D notice, or horizontal overflow of the
page or any open dialog (builder dialogs included). It also fails if any server does not stop cleanly on SIGINT with
empty stderr.

The six stand switches cover the three outcomes that matter. Two switches (oak, Sitka) take the first-load veil. One
(Scots pine) has its pack held back 900 ms through CDP `Fetch`. Three (birch, Scenario 1, beech) use already-loaded
packs.

| Check | What it proves |
|---|---|
| HARNESS-A | Fix A works live |
| CWB-02 ×6 (+1) | Switches oak → pine (pack held 900 ms) → Sitka → birch → Scenario 1 → beech show no uncovered frame with a hidden species and no run of 2+ frames that differ from both the old and the settled stand (more than 12 of 576 signature cells with summed \|ΔRGB\| > 60). The held pine pack was covered by the veil |
| CWB-01a–d | Six-species engine counts equal the server preview for the same input, within 3 points of the mix; render paths; 5 racks, Money On, cash shown |
| CWB-03a–c ×5 | 3, 4, 6, 7 and 8 racks (Money Off/On alternating): racks planted and drawn; cleared 4 m racks; west gate on a cleared rack; bank and hawthorn wrap the plot and every rack end, grounded |
| CWB-04 ×3 | The refused recipes 2942, 2963 and 2976 create and draw every stem. The UI always asks for cleared racks: 2942 is too short to clear and 2963 is cleared, so both are exact; 2976 is drawn cleared, and its uncleared refused form is pinned in Core.Tests |
| CWB-05a–b | Builder reopens from a running custom stand ("Unlocked for owner testing"); Cancel and Back to the woodland return to the same session |
| CWB-06a–b | Quick-Mark → Approve → Execute felled trees; saved as a loadable Save v3 slot with Money On |
| CWB-07a–e | After a real server stop and restart on the same data folder, and without `?unlock`: the earned unlock opens the tile; Load restores Money, cash, recipe, rack trees, felled IDs and all species; all six species drawn; builder reopens with "Unlocked for good"; Cancel returns to the loaded stand |
| CONTROL ×3 | On a fresh server, with the veil removed by the test and the pine pack held: the sampler reports visible frames with Scots pine hidden, and the pixel rule reports a bare-ground run. A page made 400 px too wide fails the overflow check |

Negative-control numbers from the final run (the same rules the real checks use):

| Viewport | Control: hidden-pine frames shown | Control: odd frames / longest run / cells per frame | Real switches: hidden frames shown | Real switches: odd frames |
|---|---|---|---|---|
| 1920×1080 | 56 | 56 / 56 / 36 | 0 in 6 | 0 in 6 |
| 1280×720 | 55 | 55 / 55 / 34 | 0 in 6 | 0 in 6 |

The control also showed why the audit's first pixel rule was blind: hidden pine differs from settled pine by a
whole-canvas mean of only 3.2, below that rule's threshold of 6. Overflow control:
`CONTROL the overflow check reports a page 400 px wider than the window` passed at both viewports.

The "cannot seat tree" check can only fail against the bug inside Core, so its proof is in Core.Tests. With the ring
search removed, the 3 new tests fail (7/13 `--builder-audit` checks pass); restored, 13/13 pass.

## Acceptance checks: commands and results after the final code commit

All commands run inside `Tools/MultiRackSitkaP1Lab` unless noted, on Linux, .NET SDK 8.0.134 and Node v22. The env for
browser runs was `CCF_ANGLE=gl NODE_OPTIONS=--no-warnings DOTNET=<dotnet on PATH> CHROMIUM=/usr/bin/chromium-browser`.
The checks ran on `ffef7bd6`, the last commit that changes anything but this folder's docs. The docs-only commit that
follows changes no code; checks 6–9 were re-run after it.

| # | Check | Command | Result |
|---|---|---|---|
| 1a | Release build, solution | `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | **0 warnings, 0 errors** |
| 1b | Release build, UI | `dotnet build src/Ui -c Release --no-incremental` | **0 warnings, 0 errors** |
| 2 | Module graph | `node build/2d-gate/module-graph.mjs` | **PASS**: 48 modules, acyclic, 1 module script tag |
| 3a | Core.Tests | `dotnet run --project tests/Core.Tests -c Release --no-build` | **532/532 passed**, 0 failed (529 on base + 3 new) |
| 3b | Builder audit set | `... tests/Core.Tests ... -- --builder-audit` | **13/13 passed** |
| 3c | Phase1Save.Tests | `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release`, then `dotnet run --project ... --no-build` | **123/123 passed** |
| 3d | 9 frozen anchors | `git diff --stat 04d98d11...HEAD -- src` is empty | **unchanged by construction**: no `src/**` change. Not separately re-hashed |
| 4a | New suite, 1920×1080 | `bash tests/custom-woodland-builder-e2e/run.sh` | **61 passed, 0 failed**: 0 page/console/WebGL errors, 0 overflow |
| 4b | New suite, 1280×720 | (same run) | **61 passed, 0 failed**: 0 page/console/WebGL errors, 0 overflow |
| 5a | UI controls driver, 1920×1080 | `drive-ui-controls.mjs --viewport 1920x1080 --chrome /usr/bin/chromium-browser` on a fresh Release server | **39 passed, 0 failed**; UC-11c PASS, UC-07i PASS |
| 5b | UI controls driver, 1280×720 | same, `--viewport 1280x720` | **39 passed, 0 failed**; UC-11c PASS, UC-07i PASS |
| 5c | `tests/ui-smoke-multiarea.sh` | not run | Not required: neither `src/Ui/multi/**` nor `MultiRoutes.cs` was touched |
| 5d | CDP timeout unit checks | `node tests/shared/cdp-evaluate-timeout.test.mjs` | **5 passed** |
| 6 | Whitespace | `git diff --check 04d98d11...HEAD` (repo root) | **clean** |
| 7 | Fence | `git diff --name-only 04d98d11...HEAD` | **clean**: only `Tools/MultiRackSitkaP1Lab/tests/**` and this folder |
| 8 | Privacy | `git diff 04d98d11...HEAD` scanned for home paths, host user names and personal names/e-mail | **clean** |
| 9 | `.p0ref` | `sha256sum .p0ref/SitkaLab.Core.dll`; `git ls-files .p0ref` | **`9a99f781…934b3` unchanged; 0 tracked files** (ignored) |
| 10 | Processes and ports | `ps` for `sitkap1-ui`, Chromium and node drivers; listeners on 33767/43649/46593 | **none of mine left running**. One `sitkap1-ui` (Debug build from another checkout, started 2026-12-17) predates this task and was left alone. No run used a protected port; every server took a random free port and the suite asserts it is not protected |

## What was not verified

- Windows, WebView2, the native desktop launcher (`CCFSimulator.exe`) and Unity: not available on this Linux host.
  Nothing here claims behaviour there.
- The desktop "Walk this rack in 3D" path: the browser has no host, so Scenario 1 starts without its opening walk.
- Earning the builder unlock by playing Scenario 1 to the end. CWB-07 seeds the exact value the completion code writes
  (`tutorial/runner.js` `recordBuilderUnlock`) and checks that the page honours it after a restart. It does not play
  the scenario through.
- The 9 frozen anchors were not re-hashed separately. `src/**` is unchanged, and the Core.Tests run (532/532) includes
  the pinned anchor and digest tests.
- The audit's 4× CPU-throttled switching run was not repeated with the suite's new pixel rule.
- Real GPUs other than this host's GL driver through ANGLE (`CCF_ANGLE=gl`).
