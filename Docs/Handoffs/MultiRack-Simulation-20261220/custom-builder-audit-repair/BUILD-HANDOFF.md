# Custom Woodland Builder — Audit, Repair & Browser Harness Hardening: Build Handoff

- Task: Custom Woodland Builder End-to-End Audit, Repair & Browser Harness Hardening
- Role: Builder (write role). Claude Opus 5.5, effort high, fast mode, worked alone (no subagents)
- Branch: `feat/multi-2d-custom-builder-audit-repair-20261220`, started at `04d98d117fdd85c71f767c7abbb0830246081281`
  (= `origin/integration/2d-sim`)
- Date: 2026-12-20
- Status: **repair round 2 done, ready for re-review. Not merged.** Only the feature branch was pushed. Nothing went to
  `integration/2d-sim` or `main`. The review of `02b04989` returned five blocking findings, fixed in
  [Repair round 1](#repair-round-1). The re-review of `c5f097cf` left two test blockers, fixed in
  [Repair round 2](#repair-round-2) at the end. Where a later section differs from the suite description and check
  counts above it, the later section supersedes them.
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
- Earning the builder unlock by playing Scenario 1 to the end. Since repair round 1, CWB-07 stores completed Scenario 1
  lesson records only (never the unlock record) and requires the page's own runner to write the unlock after a reload.
  The five 50-year stages are not played through.
- The 9 frozen anchors were not re-hashed separately. `src/**` is unchanged, and the Core.Tests run (532/532) includes
  the pinned anchor and digest tests.
- The audit's 4× CPU-throttled switching run was not repeated with the suite's new pixel rule.
- Real GPUs other than this host's GL driver through ANGLE (`CCF_ANGLE=gl`).

## Repair round 1

The independent review (GPT-6.3 Astra, high) of `02b049891fc2332c8fe57a83eef508bae08f2b64` returned
`INTEGRATION DECISION: NEEDS CHANGES`. The report is `REVIEW.md` on `review/multi-2d-custom-builder-audit-repair-20261220`
at `22e2aaed`; that branch was read, not merged. All five blocking findings were about tests that could pass while
the thing they check was broken. No product file changed in this round either: `src/**` is still byte-identical to
`04d98d11`.

Commits (oldest first):

| Commit | Finding | What |
|---|---|---|
| `b17353fb` | 5 | Bounded CDP evaluations in `custom-woodland-ui/drive-custom.mjs` and `woodland-builder-parity-unlock/browser-check.mjs`, plus a unit check |
| `9827eccd` | 1–4 | E2E suite: real occlusion test, overflow at open dialogs and panes, five-rack controls, runner-written unlock, three veil controls, a dialog-overflow control, and the `CWB_E2E_FAULTS` fault switch |
| `48f21e40` | 5 (follow-up) | `drive-custom.mjs`: the Re-read wait now states its real budget (150 s); the driver deletes its browser profile |
| (this commit) | — | This section, the routing-ledger line |

Reproduction **before** means on `02b04989` (unless stated otherwise). **After** means on `48f21e40`, all at
1280×720 with `CCF_ANGLE=gl`. Every "after" fault run exits non-zero; the clean run passes.

### Finding 1: an invisible loading veil hid flashes from both detectors

- **Before.** I ran the review's own script (veil kept in the page but `display:none`, intercepted clicks, wide child in the
  save dialog) on `02b04989`. An independent observer counted **60 frames over 972 ms** with Scots pine hidden and the
  canvas on top. The suite still reported **61 passed, 0 failed, exit 0**: the frames counted as "covered" just because
  a veil node existed, and `veilFrames` counted the node, not what it painted.
- **Fix.** A frame is covered only where an element really paints over the canvas. The sampler walks
  `document.elementsFromPoint` at nine points from the top down to the canvas, looks through transparent layers, and
  takes the first element that is visible, has an opaque background of its own and has an effective opacity (its own
  times every ancestor's) of at least 0.98. `veilFrames` now counts frames where the veil itself is that element at all
  nine points. The node-removal control is kept, and two new controls run, each on its own fresh server: veil
  `display:none`, and veil transparent (`opacity:0`, no transition).
- **After.**
  - `CWB_E2E_FAULTS=invisible-veil`: **FAIL, exit 1** (113 passed, 4 failed). CWB-02 on the Scots pine switch reported
    58 hidden-pine frames and an odd run of 58; on Sitka, 18 hidden frames; on oak, an odd run of 17; and the
    "pine pack covered by the veil" check found 0 covering frames.
  - Clean run: real switches show 0 hidden frames and 0 odd frames at both viewports. The real veil covers 61–62 frames
    while the pine pack is held 900 ms.
  - Controls (final run): veil removed caught 56 / 56 hidden-pine frames at 1920 / 1280; `display:none` caught 58 / 56;
    transparent caught 56 / 58. Each control also reports an odd run equal to its hidden-frame count.
- Limits: the rule reads computed `visibility`, `opacity` and `background-color`. A veil drawn only by a background image
  over a transparent colour, or hidden by `filter: opacity()`, would count as see-through. That errs strict: the frame is
  treated as visible and sampled.

### Finding 2: dialog and pane overflow went unasserted

- **Before.** In the same review script on `02b04989`, the suite's own overflow check returned `ok: false` with the save
  dialog **1 208 px** wider inside than its box, while the page itself was 1 280 px wide. The run still passed 61/61
  (exit 0), because nothing checked fit while the dialog was open.
- **Fix.**
  - `NO_OVERFLOW` measures the page, every open `<dialog>`, every shown side pane (`[id^="pane-"]`), the Quick-Mark card
    and the tutorial dock.
  - Fit is asserted at every builder preview (each `createCustom`), the reopened builder, Quick-Mark open, Extend open, the
    Work Plan open and approved, the save dialog open and after saving, the load dialog, the load confirmation, the
    builder over the loaded stand, and each stand.
  - A new control overflows the open save dialog while the page itself fits; it must fail the check. Every checkpoint goes
    through `check()`, so any FAIL makes the run end with exit 1.
- **After.**
  - `CWB_E2E_FAULTS=dialog-overflow`: **FAIL, exit 1** (113 passed, 4 failed). The save dialog open, the save dialog listing
    the new slot, the load dialog and the load confirmation each report `saves-dialog` over by 1 208 px, with the page
    at 1 280 = innerWidth.
  - Clean run: every checkpoint passes. The dialog control reports `ok: false` with the page fitting, at both viewports.

### Finding 3: the mixed-stand controls were missing

- **Before.** With clicks on `#overlay-moisture` and `#extend-tab` swallowed, the `02b04989` suite passed 61/61, exit 0.
  The five-rack layout's gate, cleared strips and bank were never checked.
- **Fix.** Five racks (75 × 85 m) are now in the CWB-03 layouts, so the gate, the four cleared strips, the bank wrap,
  grounding and hawthorn are checked. CWB-05/06 run on a five-rack stand (75 × 85 m, seed 73517, mix
  23/18/17/15/14/13, Money On):
  - CWB-06a/b: Soil Moisture off (custom cells 0, hidden) and back on (cells > 0).
  - CWB-06c/d: a real crown click selects the tree, and "Inspect in the stand" stays hidden (`STAND_INSPECTION_ENABLED`
    false, per the owner decision of 2026-12-18; nothing unhidden).
  - CWB-06e: right-click Crop Tree, with no Fell added.
  - CWB-06f–h: Quick-Mark staged; the Extend pane opens ready; Extend Treatment stages work and crop marks in other
    racks.
  - CWB-06i/j: the Money On quote is shown; approve and execute fell trees in more than one rack.
  - CWB-06k: Save v3.
  - Each wait is a `waitCheck`, which turns a timeout into a FAIL rather than a hang.
- **After.**
  - `CWB_E2E_FAULTS=intercept-controls`: **FAIL, exit 1** (113 passed, 4 failed).
    - CWB-06a: the cells stayed at 1 020, not hidden.
    - CWB-06g: the Extend pane never opened.
    - CWB-06h: work staged in MA-A only.
    - CWB-06j: felling happened in 1 rack.
  - Clean run: all CWB-06 checks and five-rack CWB-03a–c pass at both viewports.

### Finding 4: the tutorial unlock test supplied its own result

- **Before.** `02b04989` lines 560–567 put the unlock record into the fresh profile with
  `Page.addScriptToEvaluateOnNewDocument` before any page script ran. CWB-07a then read back the value the test had
  written. If `recordScenarioOneUnlock` (`tutorial/runner.js`) never wrote it, the test would still pass. Code read;
  the review also demonstrated it.
- **Fix.** Page B starts from a fresh profile with no unlock record and no `?unlock`:
  - CWB-07a: the tile is locked.
  - CWB-07b/c: the test stores completed Scenario 1 lesson records only, the same shape as the parity driver: every real
    step id, through the page's own `curriculum.js`. The unlock record is still absent.
  - CWB-07d: after a reload, the page itself must write `scenario-1-complete`.
  - CWB-07e: the tile unlocks.
  - CWB-07f/g: Load restores the save signature, which now also covers crop marks, every tree id, position and living
    flag.
  - CWB-07h/i: the builder opens "Unlocked for good" from the loaded stand, and Cancel returns to it unchanged.
- **After.** `CWB_E2E_FAULTS=no-runner-unlock` blocks the page from storing the unlock record: **FAIL, exit 1** (114
  passed, 3 failed). CWB-07d, CWB-07e and CWB-07h fail; the builder showed its lock card. Clean run: CWB-07a–i pass at
  both viewports.

### Finding 5: two builder drivers could wait forever on a lost DevTools reply

- **Before.** A lost-reply probe lifts each driver's own `send`/`evaluate` code and gives it a silent socket, with
  `CDP_EVALUATE_TIMEOUT_MS=30`. On the `02b04989` drivers, both evaluations were **still pending at 250 ms**, with 1
  pending entry left each.
- **Fix.** Both drivers route `Runtime.evaluate` through `boundedCdpCall`, delete the pending entry on timeout, and bound
  each poll of their waits by the time left. In `browser-check.mjs` the wait is now time-based, not an iteration count.
  The new `tests/shared/cdp-builder-drivers-bounded.test.mjs` makes the probe a repeatable check.
- **After.**
  - The probe: both evaluations reject with "CDP evaluate timed out after 30 ms: Runtime.evaluate `1`", 0 pending entries.
  - The unit check passes (2/2). Run against the `02b04989` drivers it fails (exit 1, "still pending").
- **Follow-up found while running the drivers.**
  - With bounded evaluations, `run-custom-edge.sh` failed one check at both viewports: "money-deadwood-null: a clean
    Re-read clears the alert…".
  - The base driver passed it 42/42 twice. Instrumented, the base driver showed the page answering normally for about 1.6 s
    after that Re-read click, then its main thread stalling; the "15 s" wait ended **108 s** after the click. The old
    driver only passed because one unbounded evaluation sat out the stall, so its 15 s budget was never enforced.
  - The wait now states a 150 s budget, with the measurement in a comment.
  - The stall happens under this driver's software WebGL (ANGLE SwiftShader). I did not establish whether it also happens
    on a GPU; it is recorded for the owner, not repaired (product files are outside this task's fence).
- **Also fixed:** the driver left its ~100 MB browser profile in the RAM-backed `/tmp` after every run. Repeated runs
  filled it to 80%, and one UI server aborted with "unknown error, write". The driver now deletes its profile. I deleted
  only the profiles and scratch folders my own runs created today; older temp folders from other sessions were left
  alone.

### Acceptance checks after the last code commit (`48f21e40`)

All commands run in `Tools/MultiRackSitkaP1Lab`, one at a time, with
`NODE_OPTIONS=--no-warnings CCF_ANGLE=gl DOTNET=<dotnet on PATH>`, with `CHROMIUM` and `BROWSER` set to
`/usr/bin/chromium-browser`.

| Check | Command | Result |
|---|---|---|
| Release build, solution | `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental` | **0 warnings, 0 errors** |
| Release build, UI | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | **0 warnings, 0 errors** |
| Debug build, UI (for `run-custom-edge.sh`) | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS**, 48 modules |
| CDP timeout unit checks | `node tests/shared/cdp-evaluate-timeout.test.mjs` | **5 passed** |
| Builder-driver bound checks | `node tests/shared/cdp-builder-drivers-bounded.test.mjs` | **2 passed** |
| New E2E suite, 1920×1080 | `bash tests/custom-woodland-builder-e2e/run.sh` | **117 passed, 0 failed**: 0 page/console/WebGL errors, 0 overflow |
| New E2E suite, 1280×720 | (same run) | **117 passed, 0 failed**: 0 page/console/WebGL errors, 0 overflow |
| UI controls driver, 1920×1080 | `drive-ui-controls.mjs` on a fresh Release server | **39 passed, 0 failed**; UC-11c PASS, UC-07i PASS |
| UI controls driver, 1280×720 | same | **39 passed, 0 failed**; UC-11c PASS, UC-07i PASS |
| Parity/unlock driver (finding 5), 1920×1080 | `node tests/woodland-builder-parity-unlock/browser-check.mjs <dir> 1920x1080` | **54 passed, 0 failed** |
| Parity/unlock driver, 1280×720 | same, `1280x720` | **54 passed, 0 failed** |
| Custom builder driver (finding 5), both viewports | `NODE=<linux node> EDGE=/usr/bin/chromium-browser bash tests/custom-woodland-ui/run-custom-edge.sh <dir>` | **83 passed, 0 failed** (full and restart-load, 1920×1080 and 1280×720). Ran on the file content committed as `48f21e40` |
| `tests/ui-smoke-multiarea.sh` | not run | Not required: `src/Ui/multi/**` and `MultiRoutes.cs` untouched |
| Core.Tests / Phase1Save.Tests | not re-run this round | No `src/**` or Core.Tests change since the last run (532/532 and 123/123 on `ffef7bd6`) |
| Whitespace, fence, privacy, `.p0ref`, processes | see the final checks after the docs commit | all clean (below) |

Fault runs (`CWB_E2E_FAULTS=<fault> node tests/custom-woodland-builder-e2e/e2e.mjs 1280x720` on `9827eccd`, whose suite
is identical to `48f21e40`):

| Fault | Result |
|---|---|
| `invisible-veil` | FAIL, exit 1: 113 passed, 4 failed (CWB-02 ×3 and the veil-cover check) |
| `intercept-controls` | FAIL, exit 1: 113 passed, 4 failed (CWB-06a, g, h, j) |
| `dialog-overflow` | FAIL, exit 1: 113 passed, 4 failed (save, save-listed, load, load-confirm fit) |
| `no-runner-unlock` | FAIL, exit 1: 114 passed, 3 failed (CWB-07d, e, h) |

### Not verified in this round

- Whether the ~90 s main-thread stall after the `drive-custom` Re-read also happens with GPU WebGL, or only under
  SwiftShader. It is not a regression from this branch; the base driver shows it too.
- The review's exact fault script was re-run only on `02b04989`, the "before". Its line-number splices no longer fit the
  restructured suite, so the "after" uses the equivalent built-in `CWB_E2E_FAULTS` switch.
- Fault runs were done at 1280×720 only; clean runs at both viewports.
- Everything listed under "What was not verified" above still applies: Windows, WebView2, the launcher, Unity, playing
  Scenario 1 through, and GPUs other than this host's GL driver through ANGLE.

## Repair round 2

The re-review of `c5f097cf` (`REREVIEW.md` at `79896149`, read and not merged) found findings 3–5 fixed. It left two
blocking findings, both about tests that passed while the thing they check was broken. The owner authorised one final,
bounded round for those two only. No production file changed: `src/**` is still byte-identical to `04d98d11`. Two items
stay deferred to separate tasks by owner decision: the five-rack approve caption that still says "two-rack", and
preloading the Scots pine and Sitka packs in `adapter.js`.

Commits (oldest first):

| Commit | Finding | What |
|---|---|---|
| `4a2be53b` | 1, 2 | E2E suite: filters, blend modes, clip paths and masks on the veil or an ancestor make coverage unproven; `#plan-sheet-body` is measured; two new veil controls, a Work Plan body control and two new `CWB_E2E_FAULTS` faults |
| (this commit) | — | This section, the routing-ledger line |

**Before** means the re-review's own script (`rr-probe1.sh`, its splices unchanged) on `c5f097cf`. **After** means on
`4a2be53b`, at 1280×720 with `CCF_ANGLE=gl`. This time the re-review's script was also re-run for the "after". Only
its line numbers changed: each splice point moved down by exactly 22 lines, and I checked that every spliced line has
the same text.

### Finding 1: a see-through CSS filter on the veil hid flashes from both detectors

- **Before.** The script gives the veil `filter: opacity(0)`. An independent observer counted **59 frames over 957 ms**
  with Scots pine hidden behind a veil that showed nothing. CWB-02 still credited the veil with 63 covering frames
  (0 hidden-pine frames, 0 odd frames). The suite reported **117 passed, 0 failed, exit 0**.
- **Fix.** The occlusion walk now also checks the covering element and every ancestor. Coverage is unproven, so the frame
  counts as seen and is sampled, when any of them has:
  - a `filter` other than `none`;
  - a `mix-blend-mode` other than `normal`;
  - a `clip-path`;
  - a mask (`mask-image` or `-webkit-mask-image`).

  The existing rules still apply. `visibility` must be `visible` and the background must be opaque (alpha ≥ 0.98). The
  product of `opacity` up the ancestor chain must be ≥ 0.98. The element must be hit-testable, which leaves out
  `display:none`, zero-sized boxes and `transform: scale(0)`.
- **Not modelled.** These are treated as covering if everything above holds, as the suite header says:
  `background-clip` tricks, SVG or canvas occluders, `content-visibility`, and 3D transforms that turn the element away
  from the viewer. `backdrop-filter` only changes what shows through behind an element, so it cannot make an opaque one
  see-through.
- **New controls**, each on its own fresh server: the veil gets `filter: opacity(0)` (`filter-opacity`), and the view host,
  the veil's parent, gets `filter: opacity(0)` while the veil is up (`ancestor-filter`).
- **After.**
  - Re-review script on `4a2be53b`: **FAIL, exit 1** (124 passed, 8 failed). The observer again saw 58 exposed frames over
    938 ms. Now CWB-02 reports them: on Scots pine, 58 hidden-pine frames and an odd run of 58; on Sitka, 20; on oak, an
    odd run of 17. The pine-pack cover check found 0 covering frames. The other 4 failures come from the same script's
    Work Plan injection (finding 2).
  - `CWB_E2E_FAULTS=veil-filter`: **FAIL, exit 1** (128 passed, 4 failed). The four failures are CWB-02 oak (odd run 17),
    Scots pine (58 hidden, odd 58), Sitka (18 hidden, odd 18) and the pine-pack cover check (0 frames).
  - Clean run: every real switch shows 0 hidden frames and 0 odd frames at both viewports. On the pine switch the real
    veil covers 62 frames (1920) and 63 frames (1280).
  - Controls in the final clean run, hidden-pine frames caught (1920 / 1280). Each also reports an odd run of the same
    length:

    | Control | 1920 | 1280 |
    |---|---|---|
    | removed | 56 | 56 |
    | display-none | 57 | 56 |
    | transparent | 56 | 59 |
    | filter-opacity | 58 | 58 |
    | ancestor-filter | 56 | 58 |

### Finding 2: the Work Plan check missed overflow in its scrolling body

- **Before.** The script sets `#plan-metrics` to `min-width: 900px`. `#plan-sheet-body` was visible with
  `clientWidth` 288 and `scrollWidth` 922. The page and `#pane-plan` still fitted, so the suite reported
  **117 passed, 0 failed, exit 0**.
- **Fix.** `#plan-sheet-body` is added to the boxes the overflow check measures. A visible box fails when
  `scrollWidth − clientWidth > 1`. The check runs at every checkpoint, including "Work Plan pane open" and "approved
  Work Plan". Only the explicit selector was added, not every descendant: inner `.plan-area` tables have their own
  `overflow-x: auto` by design.
- **New control** (in the veil-removed server, after the dialog control): open the Work Plan and give
  `#plan-sheet-body` a child 900 px wide. The check must fail, with the document and `#pane-plan` fitting
  (`over ≤ 1`) and `#plan-sheet-body` overflowing (`over > 1`). Then remove the child and check the pane fits again.
- **After.**
  - Re-review script on `4a2be53b`: **FAIL, exit 1** (part of the 124 passed, 8 failed above). "Work Plan pane open",
    "approved Work Plan", "save dialog open" and "save dialog listing the new slot" each report
    `plan-sheet-body over 634` with `pane-plan over 0` and the document at 1280.
  - `CWB_E2E_FAULTS=plan-body-overflow`: **FAIL, exit 1** (127 passed, 5 failed). Those four checkpoints fail, plus
    "Quick-Mark card open"; each reports `plan-sheet-body over 634` and `pane-plan over 0`.
  - Clean run: 0 overflow at every checkpoint, at both viewports.

### Acceptance checks after the last code commit (`4a2be53b`)

All commands run in `Tools/MultiRackSitkaP1Lab`, one at a time, with
`NODE_OPTIONS=--no-warnings CCF_ANGLE=gl DOTNET=<dotnet on PATH> CHROMIUM=/usr/bin/chromium-browser`.

| Check | Command | Result |
|---|---|---|
| New E2E suite, 1920×1080 | `bash tests/custom-woodland-builder-e2e/run.sh` | **132 passed, 0 failed**: 0 page/console/WebGL errors, 0 overflow |
| New E2E suite, 1280×720 | (same run) | **132 passed, 0 failed**: 0 page/console/WebGL errors, 0 overflow |
| UI controls driver, 1920×1080 | `drive-ui-controls.mjs` on a fresh Release server | **39 passed, 0 failed**; UC-11c PASS, UC-07i PASS |
| UI controls driver, 1280×720 | same | **39 passed, 0 failed**; UC-11c PASS, UC-07i PASS |
| CDP timeout unit checks | `node tests/shared/cdp-evaluate-timeout.test.mjs` | **5 passed** |
| Builder-driver bound checks | `node tests/shared/cdp-builder-drivers-bounded.test.mjs` | **2 passed** |
| Core.Tests, Phase1Save.Tests, module graph, Unity | not run | Skipped as the owner instructed; no `src/**` change |
| Whitespace, fence, privacy, `.p0ref`, processes | see the final checks after the docs commit | all clean |

The count went from 117 to 132 because of 15 new checks (I compared the check names in the before and after logs):

- 2 new veil controls × 6 checks each = 12. The six are: the sampler check, the pixel check, two builder-dialog
  overflow checks, page health, and the server stop.
- 3 Work Plan body control checks: the pane fits when opened, the control fires, and the pane fits again after.

Measuring `#plan-sheet-body` added no checks of its own: it runs inside the existing overflow checkpoints.

Fault runs (`CWB_E2E_FAULTS=<fault> node tests/custom-woodland-builder-e2e/e2e.mjs 1280x720` on `4a2be53b`):

| Fault | Result |
|---|---|
| `veil-filter` (new) | **FAIL, exit 1**: 128 passed, 4 failed (CWB-02 ×3 and the veil-cover check) |
| `plan-body-overflow` (new) | **FAIL, exit 1**: 127 passed, 5 failed (Quick-Mark card, Work Plan open, approved Work Plan, save dialog, save dialog listing) |
| `invisible-veil`, `intercept-controls`, `dialog-overflow`, `no-runner-unlock` | not re-run: the code they exercise did not change (results above, from round 1) |

### Not verified in this round

- Fault runs and the re-review's script ran at 1280×720 only; the clean runs ran at both viewports.
- The occlusion rule does not model the cases listed under finding 1 ("Not modelled").
- Owner-deferred items stay open: the "two-rack" approve caption, and preloading the Scots pine and Sitka packs.
- Whether the ~90 s `drive-custom` Re-read stall also happens with GPU WebGL (that driver was not touched or re-run here).
- Core.Tests, Phase1Save.Tests, the module graph and Unity were skipped on the owner's instruction.
- Windows, WebView2, the launcher, playing Scenario 1 through, and GPUs other than this host's GL driver through ANGLE.
