# Builder handoff — CCF Multi 2D intro/launch fix, Page 2 arrow removal, single-page Learn entry

```text
IMPLEMENTATION HANDOFF
Task:            CCF Multi 2D — intro/launch fix (Fix 1), Page 2 loop arrow removal (Fix 2), single-page Learn entry (Fix 3)
Worker:          Claude Opus 5.5 (single writable builder)
Role:            Primary
Branch:          feat/multi-2d-intro-launch-fix-v1
Base:            origin/integration/2d-sim 9ece9c519ce26366177fac5e228fdc935ee5b018
Context commit:  9d69b0eaee81f1d222ff6c139ecb2ab885afde1d (latest canonical-context commit reachable from the base)
HEAD (code):     757efc994a776e9f7527686ea122ac655c4b63cf (the docs commit that adds this file follows it)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261204/intro-launch-fix/BUILDER-HANDOFF.md (+ EVIDENCE.md)
EXTERNAL EVIDENCE ARCHIVE: /home/jer/Development/CCF-IntroLaunchFix-Evidence-20261205 (outside the repository)
origin/main:     bdeb6a324acaf4129c10fb0846faac8b64974360, untouched. No merge, PR, tag or force push.
```

## Root cause, in plain English

### (i) The error pop-up right after the opening introduction

- **Not reproduced in a real browser at the base.** I tried in headless Edge 158 at six viewports and in one headed (visible)
  Edge window, with both Debug and Release builds. I covered a fresh profile, saved returning-player progress, Begin pressed before the first
  render, a page reload in the same session, a 15 s held start-up read and a 6 s slow starter create. Every
  run showed zero exceptions, zero console errors and an empty alert strip after Begin. New, Saves and Learn all responded.
  The owner's browser storage is per origin and the port changes on every launch, so each real launch starts with a fresh
  profile. That makes the clean-profile run the representative case.
- **The only error that appears at that exact moment is in the test harness, not the product.** The DOM stand-in in
  `tests/ui-smoke-multiarea.sh` had no `Element.dataset`. So `intro/intro.js:100` (`dialog.dataset.introActive = 'true'`)
  threw `TypeError: Cannot set properties of undefined (setting 'introActive')` inside `initIntro()`. That stopped
  `main.js` at line 2381 before its first read. This is baseline failure J99. I fixed it by adding a faithful `dataset` to
  `FakeElement` (camelCase ⇄ `data-*` over the existing attribute map; `document.documentElement` included, so
  `store.js` now applies the theme in the stand-in too). No assertion was changed, skipped, reordered or removed.
- If the owner sees the pop-up again on this branch, its exact text or a screenshot is needed. Nothing in the product code
  at the base produced it under any condition I could create.

### (ii) The frozen/blank screen after Learn → Start Guided Tutorial

- **Product defect found and fixed.** `tutorial/runner.js` `createStarterQuietly()` began with
  `if (!starter || !state.view || state.busy || state.batch || state.queueRunning) return;`. The painted introduction and
  Learn's start dialog both work before the page's own start-up read (`GET api/multi/stand`/`view`) has answered. If the
  player chose **Start Guided Tutorial** during that read:
  - the dialog closed and nothing was sent;
  - the map stayed blank, with an empty Learn pane and no loading note, while the read was in flight;
  - afterwards the map was still blank, with only a Step 1 card offering "Create the starter woodland".

  I reproduced this in Edge by holding the first `api/multi/stand` with CDP Fetch (`out-bs-slowboot`: 0 crowns, blank
  start, retry button). The fix shows the loading note and waits (at most 30 s) until the page has a woodland read and no
  other command is running. It keeps a starter woodland that is already open, then posts `api/multi/woodland/new`
  exactly once. Re-run: 252 crowns at Step 1 (`observe`), 2 racks, seed 20261130, no retry, no New Woodland dialog.
  A mutant with the old guard put back fails the new gate G5.
- **Not proven to be the owner's exact trigger.** On this host the start-up read answers in well under a second, so a
  player normally reads three intro pages long after it finishes. The defect matches the reported symptom (blank map,
  nothing happens), but whether the owner's start-up read was slow is unverified. I found no stuck busy-lock, unhandled
  rejection or broken starter wiring otherwise. Normal-speed starts loaded the starter woodland at Step 1 at the base too.

## The two baseline ui-smoke failures

Baseline at 9ece9c51 (unmodified, Debug build): **298 passed, 2 failed** (300 assertions run).

| Baseline failure | Disposition |
|---|---|
| **J99**: `TypeError … setting 'introActive'` at `intro/intro.js:100`, from `initIntro` ← `main.js:2381` | **Resolved.** The cause was the stand-in's missing `dataset` (above). Fixing it lets the page witness run on. That exposes three J failures that already existed underneath, which the crash had hidden. They are not caused by this branch: the harness fix alone on base product code gives the same three. **J01** times out waiting for the first view: since blank start (56e05607) nothing is drawn until a woodland is chosen. **J02** start-up request order: the painted intro (21dd745e) fetches its paintings and fonts first, and the stand-in also sees `inspection/current`. **J99** (new text) reads `byId('area-switch')`, which the full-screen layout (7309c0ab) removed. I left all three alone. Repairing them means changing what the witness asserts, which the packet forbids. |
| **M09**: "all 21 required inline SVG `<defs>` IDs" | **Unrelated, unchanged.** `#ccf-log` was deliberately removed in 526a7196 (Lane E repair 1, F-006: "legacy #ccf-log symbol removed"), but M09's ID list still names it. Every other ID is present. |

Final at HEAD 757efc99: **298 passed, 4 failed** (M09, J01, J02, J99 `area-switch`; 302 assertions run). The smoke is
**not green**, so trunk gate G2 fails, as it already did at the base.

## Fix 2 and Fix 3 confirmations

- **Fix 2:** I deleted the page 2 `<svg class="over">` block (the dashed `<path>` and the `<polygon>` arrow head) from `multi.html`. A grep
  showed the overlay was the only user of `.pv .over`, so I removed that rule from `intro/intro.css`. Edge at 1920x1080 and 1280x720: page 2
  has 0 svg, 0 path, 0 polygon, its painting loads (naturalWidth 2560), and the five steps and Back/Next are unchanged. Paintings, fonts, pages 1 and 3,
  and all live text and navigation are untouched (static contract 120/120). `multi.html` keeps no BOM, no CR and no trailing LF.
- **Fix 3:** Learn opens `#tutorial-opening` directly on "How would you like to start?" with exactly Start Guided Tutorial,
  Just Show Me the Controls and Explore on My Own. Focus is on the first choice, and there is no page counter, Back or Next. I removed the two legacy pages,
  `INTRO_PAGES`, the pager strings and the illustration loader from `tutorial/curriculum.js`/`runner.js`. The dialog
  uses its own `multi.html` elements again at the default 32rem width. The startup suppression under the painted intro
  (`maybeOpenOpening`, `introShown`/`introActive`) is unchanged. I relabelled the Learn-menu link from "Read the introduction"
  to "Choose how to start", because it now opens the choice. The legacy `multi/tutorial/assets/intro/page-1..3.png` files and their
  routes and csproj entries are **left in place** (assets are never deleted unasked). They are now unused, which is a possible follow-up.

## Files changed (10, all under `Tools/MultiRackSitkaP1Lab/`)

- `src/Ui/multi/multi.html` (Fix 2), `src/Ui/multi/intro/intro.css` (Fix 2)
- `src/Ui/multi/tutorial/curriculum.js` (Fix 3), `src/Ui/multi/tutorial/runner.js` (Fix 3 + Fix 1)
- `tests/ui-smoke-multiarea.sh` (stand-in `dataset`)
- `tests/intro-three-page/check-intro-contract.mjs`, `run-intro-three-page.mjs`, `run-intro-race.mjs`
- `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`, `run-tutorial-polish.sh`
- No forbidden path touched: no `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `src/Core/`, `src/Ui/wwwroot/` or
  `map/view25d/` changes. No package, dependency, LFS, `.meta` or serialized Unity file. All file modes match HEAD.

Commits: `8f89a5da` (Fix 2 + Fix 3 + tests), `757efc99` (Fix 1 + harness + tests), then this docs commit. All pushed to
`origin/feat/multi-2d-intro-launch-fix-v1`.

## Gate table (exact commands and output in EVIDENCE.md)

| # | Gate | Command | Result |
|---|---|---|---|
| 1 | Release build | `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — 0 Warning(s), 0 Error(s) |
| 2 | Module graph | `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs <out.json>` | **PASS** — 32 modules, acyclic, all reachable |
| 3 | ui-smoke-multiarea | `NODE=$(command -v node) bash tests/ui-smoke-multiarea.sh <ev>` | **FAIL** — 298 passed, 4 failed (M09, J01, J02, J99 area-switch). Both baseline failures explained above: J99 TypeError resolved, M09 unrelated. |
| 4a | Intro static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — checks=120 failed=0 |
| 4b | Intro three-page browser runner | `node tests/intro-three-page/run-intro-three-page.mjs <ev>` | **NOT RUN (prerequisite missing)** — 6 route checks passed, then "Timeout waiting for Chromium CDP": there is no Linux Chromium on this host |
| 4c | Intro race browser runner | `node tests/intro-three-page/run-intro-race.mjs <ev>` | **NOT RUN (prerequisite missing)** — same: no Linux Chromium |
| 4d | Tutorial-polish Linux runner | `bash tests/tutorial-playtest-polish/run-tutorial-polish.sh <ev>` | **NOT RUN** — `STOP: browser not found at /usr/bin/chromium` (exit 2) |
| 4e | Tutorial-polish driver on Windows Edge 158 | Windows `node.exe drive-tutorial-polish.mjs --url … --viewport {1920x1080,1280x720} --phase {main,recovery,slowboot}` with `EDGE=msedge.exe` against fresh WSL servers | **G0, G1, G2, G4, G5, G6 PASS at both viewports. G3 FAIL at both** (pre-existing: the driver still expects the Step 1 prompt "Check the stand numbers and select a tree.", but the lesson says "Walk the plot and read the stand numbers." since 1895470a, and one Step 5 wording check fails; no lesson file was changed here) |
| 5 | Chapter 2 regression | `node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 40 tutorial-planting assertions |
| 6 | Full trunk gate | `bash Tools/MultiRackSitkaP1Lab/build/2d-gate.sh --p0ref-dir /home/jer/Development/CCF-Recovery-20261205/p0ref-seed --browser <ev>` | **FAIL (exit 1)** — G0 PASS, G1 PASS (P0 pre-seeded and verified 9a99f781…), G2 FAIL (Core.Tests 404/404 PASS, Phase1.Save.Tests 104/104 PASS, ui-smoke FAIL as row 3), G3–G7 and B NOT RUN. It did not refuse with exit 3, so the `--headless-only` rerun was not triggered. |
| 7 | Hygiene | `git diff --check`; `git status` | **PASS** — clean; the tree is clean after each commit; no stray process of mine |

## What is unverified

- The owner's actual pop-up and freeze. (i) was never reproduced; (ii) is a real, fixed defect, but it is not proven to be what
  the owner hit.
- The two intro-three-page browser runners and the Linux tutorial-polish runner were not run (no Linux Chromium). The
  tutorial-polish *driver* was run on Windows Edge instead. The coordinator's Windows-Edge browser tier is still needed.
- Trunk gate stages G3–G7 and B were never reached (G2 stops on the smoke, as at the base). `build/2d-gate/selftest.sh` was not run.
- Other suites that still click the removed Learn pagination were not updated or run: `tests/tutorial-flow-fix`,
  `tests/floating-tutorial-ux` and `tests/ui-redesign`. They also expect the old startup dialog, so they are already stale against the painted intro.
- A narrow window (900x600 tested) has `#woodland-open` covered by the status bar at the base too. That is a layout issue, not in scope.

## Unrelated work preserved / safety notes

- An Edge process (PID 16720, profile `C:\Users\hp\AppData\Local\Temp\ccf-edge-probe-profile`, started 08:55:47, before this
  session) was running. It is not mine and was left alone.
- **Rule deviation, reported:** my out-of-repo reproduction driver deleted its own just-created temporary Edge profile
  folders with a recursive `rmSync` for its first runs. I removed that once I noticed. No other recursive delete was run by me. The
  repository's own test scripts (smoke, tutorial-polish driver) delete their own scratch directories by design.
- Leftover temp folders of mine, not deleted: `%TEMP%\ccf-ilf-edge-14376-…`, `%TEMP%\ccf-ilf-edge-17600-…`,
  `%TEMP%\ccf-tutorial-polish-13836-…`, `%TEMP%\ccf-ilf\` (scripts and screenshots), and the per-run `srvfx-*` server copies inside
  the evidence directory. Every server I started was stopped by its exact fixture path.
- Storage triage before each push and before the trunk gate: 0 stornvme/disk/Ntfs events, C: free about 24.2 GB, P0 DLL hash
  unchanged (9a99f781…).

```text
WORKER ASSESSMENT:
Ready for review: Conditional — Fix 2 and Fix 3 verified in Edge; the Fix 1 product defect is fixed and gated (G5, mutant
killed), and the harness TypeError is fixed. The owner's pop-up was not reproduced, and the smoke/trunk gate stays red on
pre-existing, unrelated assertions (M09, J01, J02, J99 area-switch) that this packet does not allow me to change.
RECOMMENDED NEXT STEP:
- Coordinator: run the Windows-Edge browser tier (intro-three-page runners, tutorial-polish) on 757efc99 or later.
- Manager: decide who repairs the stale smoke assertions (M09 #ccf-log; J01/J02/J99 for blank start, the intro and the removed
  #area-switch) and the stale G3 copy expectations, so G2 and later trunk-gate stages can run again.
- Owner: replay the intro on this branch; if a pop-up still appears, capture its text.
```
