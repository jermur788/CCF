# Independent review — 2D simulator three-page introduction

| Field | Verified value |
|---|---|
| Candidate | `feat/multi-2d-intro-three-page-v1` at `2ae6063c97b13cf340d3e1aac2d0cd5d5c15fc41` |
| Base | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e`, confirmed on `origin/integration/2d-sim` at review start |
| Review branch and starting HEAD | `review/multi-2d-intro-three-page-v1` at `3bce2e2b4e9759e883b18456c42f008a8f03fd60`, clean |
| Review clock | 2026-12-04, 22:16–22:26 UTC |
| Environment | Ubuntu WSL, .NET SDK 8.0.134, Node v26.14.0, Google Chrome for Testing 159.0.8154.6 in Linux headless mode |

The dispatch supplied the current review HEAD. The brief cites the candidate SHA as the review HEAD. `git diff --name-status 2ae6063c..3bce2e2b` emits one added path, this handoff's `REVIEW-BRIEF.md`. The gates ran against candidate-identical simulator and test files. The task packet SHA-256 was `bc1904fdbadfe3addcb07485ace404a7215327cca40a139b4250c022dfcd82a9`. The live coordination file was fetched from GitHub main and checked for the assigned task identifiers. This review follows the dispatched packet and uses the review branch as its sole tracked write lane.

## Gate matrix

Build and Node commands ran from `Tools/MultiRackSitkaP1Lab` in the review worktree with `DOTNET_ROOT=/home/jer/.dotnet` and the requested .NET and Vite+ bin directories first on PATH. The seeded `.p0ref/SitkaLab.Core.dll` matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The P0 builder was not run.

| Gate | Exact command | Result and observed output |
|---|---|---|
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS**, exit 0. `Build succeeded.`, `0 Warning(s)`, `0 Error(s)`, `Time Elapsed 00:00:44.78`. Built `src/Ui/bin/Release/net8.0/sitkap1-ui.dll`. |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS**, exit 0. `MODULE-GRAPH PASS: 32 modules, acyclic, all reachable from main.js, 1 module script tag`. The printed topological order included `intro/intro.js` before `main.js`. |
| Static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS**, exit 0. `INTRO-CONTRACT-SUMMARY checks=110 failed=0`. |
| Real server and Chromium | `node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence-review` | **PASS**, exit 0. `INTRO-THREE-PAGE PASS viewports=2 pages=3 checks=137`, `PASS server stopped cleanly on SIGINT`. All 6 asset routes returned 200 with the expected MIME and size, JS and CSS returned 200, the two unknown routes returned 404, and Chromium logged `PASS zero console errors`, `PASS zero Runtime.exceptionThrown`, `PASS zero CSP-violation log entries`, `PASS zero 404 responses` and `PASS zero requests outside the test server origin (data: ignored)`. Both viewports emitted `PASS …: no CSP violation event in the page`. |
| Candidate fence | `git diff --name-status c0fc3484..2ae6063c` and `git diff c0fc3484..2ae6063c -- Tools/MultiRackSitkaP1Lab/src/Ui/PlayerApi.cs` | **PASS**. The first command lists the 20 fenced paths described below. The second emits no output. |
| Handoff and bundled bytes | `sha256sum /mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff/runtime-webp/*.webp Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/{art/*.webp,fonts/*.woff2}` and `stat -c %s:%n Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/{art/*.webp,fonts/*.woff2}` | **PASS**. Hashes and exact lengths are listed below. All three source paintings and bundled copies matched pairwise. |
| Reference declarations | `diff -u <(sed -n '56,99p' /mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff/layout-reference.html) <(sed -n '20,63p' Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css)` | **PASS**, no diff. I separately compared custom properties, markup and all six rendered pages against the reference. |
| Font variable files | `for f in Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts/*.woff2; do fc-scan --format '%{family} %{style} %{weight} %{variable}\\n' "$f"; done` | **PASS**. Figtree reports Regular, Medium, SemiBold and Bold, plus `[50 210] True`. Both Newsreader faces report Regular or Italic and Medium or Medium Italic, plus `[40 205] True` for each variable face. These are fontconfig weight units. |
| Served hashes and normal Learn entry | `node /tmp/intro-three-page-evidence-review/review-startup-probe.mjs /tmp/intro-three-page-evidence-review` | **PASS** for these subchecks. The six `SERVED-SHA256` lines match the asset table. `NORMAL-AFTER-BEGIN {"introActive":"false","openDialogs":[],"focus":"map-heading","blankStart":"true"}` followed by `NORMAL-AFTER-LEARN {"introActive":"false","openDialogs":["tutorial-opening"],"focus":"tutorial-intro-next","blankStart":"true"}`. |
| Delayed first simulator render | Same startup probe, with the first simulator API request paused via CDP | **FAIL**, exit 1. `REVIEW-STARTUP-PROBE FAIL failed=1 of 12: legacy tutorial stays closed when the boot read completes after Begin`. Exact state below. |
| Supplemental whitespace check | `git diff --check c0fc3484..2ae6063c` | **FAIL**. `OFL-Figtree.txt:21: trailing whitespace.` and `OFL-Newsreader.txt:21: trailing whitespace.` at their full repository paths. Both files match their staged upstream licence copies byte for byte. |
| Other `/multi` browser drivers | No command, excluded by packet | **NOT TESTED**. |
| Core, Corridors, Save, 2.5D, compact-frame, selftest, full 2D gate, Unity | No command, excluded by packet | **NOT TESTED**. |
| Asset failure injection, extra viewports, Edge/Firefox, automated pixel diff | No command | **NOT TESTED**. |

## Findings

### BLOCKER — The legacy opening can take over after Begin

`src/Ui/multi/main.js:2381` opens the painted intro before the asynchronous simulator bootstrap. `src/Ui/multi/tutorial/runner.js:743` sets `ui.openingShown` only if a tutorial render observes `introActive === 'true'`, and `runner.js:763` returns while there is no simulator view. `src/Ui/multi/intro/intro.js:74` clears the flag as soon as the player clicks Begin. When the first view arrives afterward, the startup branch of `maybeOpenOpening()` still sees a fresh tutorial profile and opens `#tutorial-opening` at `runner.js:749`. This breaks the clean transition in A6 and takes focus away from the map after Begin.

I ran a disposable copy of the real-server CDP driver under `/tmp/intro-three-page-evidence-review` with its lab path pointed at the review checkout. At 1280×720 on a freshly launched local server, I first verified the normal Begin and Learn path, then reloaded with fresh tutorial-choice state. The probe enabled CDP `Fetch.enable` at request stage for `*/api/multi/*`, waited for the paused `/api/multi/stand` request and used mouse events for Next → Next → Begin. After checking that all dialogs had closed, it called `Fetch.disable` to release the request and waited for the tutorial dialog to open.

```text
HELD-BOOT-REQUEST http://127.0.0.1:46497/s/<capability>/api/multi/stand
DELAYED-BEFORE-BOOT-RELEASE {"introActive":"false","openDialogs":[],"focus":"map-heading","blankStart":"true"}
DELAYED-AFTER-BOOT-RELEASE {"introActive":"false","openDialogs":["tutorial-opening"],"focus":"tutorial-intro-next","blankStart":"true"}
FAIL legacy tutorial stays closed when the boot read completes after Begin :: {"introActive":"false","openDialogs":["tutorial-opening"],"focus":"tutorial-intro-next","blankStart":"true"}
```

The required driver explicitly pauses for the first simulator render at `tests/intro-three-page/run-intro-three-page.mjs:278`. Its settled-load PASS and the delayed-load FAIL describe different event orders.

### MINOR — Two verbatim licence files trigger the supplemental whitespace check

`src/Ui/multi/intro/fonts/OFL-Figtree.txt:21` and `src/Ui/multi/intro/fonts/OFL-Newsreader.txt:21` both end the line `fonts, including any derivative works, can be bundled, embedded, ` with a space. `cmp` against each identically named file in `/tmp/intro-fonts/` exited 0 with no output. This has no runtime effect and the copied licence provenance explains it.

### NOTES — Design, scope and evidence

- **Design and framing (A1–A3).** I compared `multi.html:1460–1510` with `layout-reference.html:115–152`. The titles, body and footer sentences, labels, lists, five steps and dotted SVG path and polygon match. Pips highlight the correct page and the straight `.ln` arrow is present. `intro.css:18–63` retains the reference colors, weights, sizes and styles, with the two intended font stacks declared at line 19. The `46.5/40.3/32.6cqw` anchors are at lines 39, 41 and 46. I viewed the six intro captures and both after-Begin captures, alongside all three 1920×1080 handoff reference captures. Both tested viewports show full-stage undistorted paintings and the lower text, controls and pips over water. The browser reports centred, full-viewport 16:9 geometry, matching paint and stage rectangles, in-stage footers and no horizontal overflow on all six pages. The rendered focus outline reflects which button is focused during capture.
- **Fonts and CSP (A4–A5).** `PlayerApi.cs:34` retains the original policy. `multi.html:11–12` links the external intro stylesheet and contains the single `multi/main.js` module script. There are no inline styles, scripts or event handlers in the intro markup. `intro.js:10–44` fetches same-origin assets and uses `FileReader.readAsDataURL` and loaded `FontFace` objects from array buffers. Newsreader exposes normal and italic 400/500. Figtree exposes normal 400/500/600/700. The pinned variable files, fontconfig instances and actual registered faces establish availability. The browser gate separately checks loaded face membership, computed families and `opsz` 38 on the title and 17 on the screen. Its `document.fonts.check` calls sample Newsreader 500 normal/italic and Figtree 500/700, so the gate does not individually probe every weight.
- **Simulation and tutorial (A6).** `intro.js:10–59,74–79` contains six presentation asset routes and no simulation reads, writes or API calls. The ordinary browser gate observed zero requests attributable to clicking Begin and the workspace remained visible. The additional normal-load probe verified exact map-heading focus and explicit Learn re-entry. `tutorial/runner.js:743` is the sole tutorial implementation hunk. The runner's Learn handlers and `openIntro()`, `INTRO_PAGES`, and all lesson files are byte-identical to base. The artwork intro replaces the old automatic opening on the settled startup path. The delayed path above violates that behaviour.
- **Fence (A8).** The candidate diff lists 3 handoff documents, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, 10 new files under `multi/intro/`, `multi/main.js`, `multi/multi.html`, `multi/tutorial/runner.js`, and 2 targeted tests. Its protected-path diff is empty for `PlayerApi.cs`, `src/Core/`, `map/view25d/`, `dialogs/woodland.js`, the tutorial lessons including 01/02, `build/2d-gate/module-graph.mjs`, `Assets/`, `Packages/`, `ProjectSettings/` and `Docs/Project/`. The full path diff shows no frozen baseline changes and no added PNG master, reference screenshot or painting source. The external handoff was accessed read-only. This is a source fence check for the frozen fixtures, with runtime suites excluded.
- **Commit hygiene.** `git log --format=medium c0fc3484..HEAD` shows `Executed-By: claudeAgent/claude-sonnet-5-5/high` on both `21dd745e2def732159d265283d871486fff3fd71` and `3df68d33b4abd1d3cd8b52c9f2119452cac87cae`. Packet `27fbf150`, coordinator evidence `2ae6063c`, and brief `3bce2e2b` are separate docs commits. `git status --porcelain` emitted no entries at start or after the tests.

### Adjudication of documented deviations

| Deviation | Disposition | Evidence |
|---|---|---|
| Page 3 has Back + Begin | Acceptable | `multi.html:1509–1510` matches `layout-reference.html:115–119` and the handoff page 3 screenshot. The reference footer adds Back for `pg > 1` and Begin on page 3. I followed this explicit layout reference where the packet's snippet comment says “Begin only.” |
| `data-blank-start` asserted unchanged | Acceptable | Base behaviour sets the marker on blank start at `main.js:792–803`. The required gate printed `data-blank-start on #workspace before/after Begin = true/true` at each viewport, testing attribute presence. The supplemental normal probe separately read the literal `"true"` after Begin, and the screenshots show the expected new/load/Learn prompt. Removing it would alter the existing startup state. Neither marker check alone proves all state is untouched. |
| `data-intro-error` uses space-separated kinds | Acceptable, with negative path untested | `intro.js:47–58` emits `art`, `fonts`, or both space-separated in whichever order the groups finish. No consumer requires a fixed order. `art|fonts` is consistent with the singular cases and leaves simultaneous failure unspecified. Success left the attribute unset. Live asset failure handling remains **NOT TESTED**. |
| Other `/multi` browser drivers omitted | Acceptable within this packet | `REVIEW-BRIEF.md` explicitly excludes these drivers. They remain **NOT TESTED**. Drivers that act before startup dismissal or expect the legacy opening automatically can require future changes. The delayed-boot failure was reproduced independently inside the feature's own workflow. |

## Runtime bytes and routes

`MultiRoutes.cs:147–156,190–191` registers eight explicit assets through the existing writer. `SitkaP1.Ui.csproj:122–129` embeds those files, with the two OFL texts stored alongside the fonts. The required route driver checked MIME and length. The supplemental probe separately hashed the actual HTTP bodies, with the same results as the committed assets.

| Asset | Bytes | SHA-256 |
|---|---:|---|
| `ccf-intro-page-1-2560x1440.webp` | 601140 | `9a369c2fc563233371c9d20124a457447d8034c90377bc9570a6f1e231d4cbac` |
| `ccf-intro-page-2-2560x1440.webp` | 639354 | `c3e430e7f16aa523024bfe98da09377b49bf8faef46c6a82db188f9dcbfe30d3` |
| `ccf-intro-page-3-2560x1440.webp` | 560132 | `522cd28761a137e91a388b8e8b0a12cf1c296b13f5188be0ddff738ab9d409eb` |
| `newsreader-latin-roman.woff2` | 132000 | `6e4f2958c3a7c4a80acde4e5a679abe7e01bc1e30b92be3c7a8b696ef401d101` |
| `newsreader-latin-italic.woff2` | 146872 | `5dfcd10d24af8c82927ba57f7983dd997f7b200594c09c35a1b1ed9fc4597506` |
| `figtree-latin.woff2` | 20156 | `4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd` |

Totals are 1,800,626 bytes WebP and 299,028 bytes WOFF2, for 2,099,654 runtime asset bytes (about 2050.4 KiB). The asset tests use GET against the built local .NET process with a scratch fixture, XDG data and browser profile. CDP input and screenshots come from the real Chromium process. The test stops both processes and removes its scratch directory in `finally`. The independent captures and supplemental probe are available in `/tmp/intro-three-page-evidence-review` on the review machine.

## Residual risks

Verification covered two 16:9 desktop viewports in one headless Chromium build. Other aspect ratios, Edge/Firefox, initial fallback-font timing, failed or corrupt asset responses, and automated pixel equivalence remain unverified. The other browser drivers and excluded simulation and Unity suites retain **NOT TESTED** status. Dashboard ingestion and publication of this review remain unverified and are outside the review branch write scope.

**Original integration decision: NEEDS CHANGES**

Executed-By: codex_3/gpt-6.2-sol/medium

## Re-review after repair

Repaired candidate `91a3594e2c22cf2a053d74585d30733365d2a823` on `feat/multi-2d-intro-three-page-v1`, base `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e`. The dispatch pins repair code SHA `0e1948a92477a31db7db76d6600416d61b882f6d`. Git shows that SHA is the repair-result documentation commit and its parent `d67c5667` contains the code and test changes. The review worktree started clean at `56aac32f295efa110eb57089d33aa2c83c0c2d32`, the dispatch's exact HEAD. The brief's older `59d436fe` identifies the original review. Live GitHub coordination was checked from `bdeb6a324acaf4129c10fb0846faac8b64974360` and the task packet supplied the review lane.

### Re-run gates

Commands ran from `/home/jer/Development/CCF-worktrees/intro-3page/Tools/MultiRackSitkaP1Lab` on Ubuntu WSL with `DOTNET_ROOT=/home/jer/.dotnet` and `/home/jer/.dotnet:/home/jer/.local/share/vite-plus/bin` prepended to PATH. SDK `8.0.134`, Node `v26.14.0`, Chrome for Testing `159.0.8154.6`. The seeded `.p0ref/SitkaLab.Core.dll` matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The P0 builder was not run. Full command output and screenshots are in `/tmp/intro-three-page-evidence-rereview` on the review machine.

| Gate | Exact command | Status and observed output |
|---|---|---|
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | **PASS**, exit 0. `Build succeeded.`, `0 Warning(s)`, `0 Error(s)`, `Time Elapsed 00:00:20.86`. Wrote `src/Ui/bin/Release/net8.0/sitkap1-ui.dll`. |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS**, exit 0. `MODULE-GRAPH PASS: 32 modules, acyclic, all reachable from main.js, 1 module script tag`. The topological order included `intro/intro.js` before `main.js`. |
| Static contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS**, exit 0. `INTRO-CONTRACT-SUMMARY checks=112 failed=0`. |
| Real server and Chromium | `node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence-rereview` | **PASS**, exit 0. `INTRO-THREE-PAGE PASS viewports=2 pages=3 checks=137`, `PASS zero console errors`, `PASS zero Runtime.exceptionThrown`, `PASS zero CSP-violation log entries`, `PASS zero 404 responses`, `PASS zero requests outside the test server origin (data: ignored)` and `PASS server stopped cleanly on SIGINT`. |
| Delayed-start real server and Chromium | `node tests/intro-three-page/run-intro-race.mjs /tmp/intro-three-page-evidence-rereview` | **PASS**, exit 0. `INTRO-RACE PASS checks=17`, `PASS before release: the stand request is still held (nothing has responded)`, `PASS after release: the stand request completed with HTTP 200`, `PASS after release: #tutorial-opening is still closed`, `PASS after release: focus is still #map-heading (or inside #workspace)`, `PASS Learn: the explicit Learn click opens #tutorial-opening` and `PASS server stopped cleanly on SIGINT`. |
| Supplemental exact focus | `node /tmp/intro-three-page-evidence-rereview/strict-focus-probe.mjs /tmp/intro-three-page-evidence-rereview/strict-focus` | **PASS**, exit 0. `PASS before release: focus is on #map-heading`, `PASS after release: focus is still #map-heading`, `PASS Learn: focus lands on tutorial-intro-next`, `INTRO-RACE PASS checks=17`. |
| Supplemental whitespace, whole candidate | `git diff --check c0fc3484..HEAD` | **FAIL**, exit 2. `OFL-Figtree.txt:21: trailing whitespace.` and `OFL-Newsreader.txt:21: trailing whitespace.` at their full repository paths. Accepted historical finding. |
| Supplemental whitespace, repair only | `git diff --check f4e04498..HEAD` | **PASS**, exit 0, no output. |
| Excluded suites and environments | No command, excluded by re-review brief | **NOT TESTED**. Core/Corridors/Save suites, 2.5D suites, `compact-frame`, `selftest.sh`, full `build/2d-gate.sh`, Unity, other `/multi` browser drivers, other viewports, Edge/Firefox, asset-failure injection and automated pixel comparison. |

### Focused assessment

- **Original blocker resolved.** `intro.js:105` sets `dialog.dataset.introShown = 'true'` immediately after `showModal()`. The assignment is the only write to that marker. Begin and close still clear only `introActive`. `tutorial/runner.js:747` returns from `maybeOpenOpening()` after marking the legacy opening as handled when either `introShown` or `introActive` is true. This covers the render that first arrives after Begin. The only runner change is that guard. The `openIntro()` function, Learn handlers, lessons, simulator files, art, stylesheet, asset routes and CSP policy are unchanged from `f4e04498`. `git diff --name-status f4e04498..HEAD` lists the two production modules, two targeted tests and two handoff documents. Post-gate status in the candidate worktree was clean.
- **Race test exercises the original ordering.** It starts the built .NET server and Chromium with a scratch fixture, XDG data and browser profile. CDP `Fetch.enable` at request stage pauses `*api/multi/stand*` before the gate sends real mouse input for Next → Next → Begin. It checks no stand response has arrived, then uses `Fetch.continueRequest`, verifies HTTP 200 and waits for changed workspace content. It checks zero open dialogs, the legacy dialog closed and focus still in the workspace. It then clicks `#learn-open` and checks that the legacy tutorial opens on page 1 with focus on `tutorial-intro-next`. The committed focus predicate also allows any element within `#workspace`. My scratch copy tightened those two predicates and logged snapshots. Both before and after release it reported `"openDialogs":[],"openingOpen":false,"focusId":"map-heading"`, with workspace length moving from `4095291` to `4098149`. Learn then reported `"openDialogs":["tutorial-opening"],"openingOpen":true,"focusId":"tutorial-intro-next"`.
- **Static contract retains the active-marker check and adds two checks.** All other assertions remain unchanged. The new guard pattern requires both marker comparisons and the mark-and-return sequence. The additional assertions check the ordering of `showModal()` and the durable assignment, exactly one direct assignment, and the absence of the tested clearing forms. One non-blocking test limitation surfaced in an in-memory check of the committed regex. Changing the guard's `||` to `&&` still matched, while removing the active comparison did not. Exact output was `{ changed: true, real: true, andMutant: true, noActive: false }`. The static guard pattern checks source shape. The real delayed-start test exercises the decisive case with `introShown=true` and `introActive=false`, where `&&` would reintroduce the takeover.
- **OFL minor accepted and unchanged.** `git diff --exit-code f4e04498..HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/fonts` exited 0 without output. For each of `figtree:Figtree` and `newsreader:Newsreader`, `curl -fsSL "https://raw.githubusercontent.com/google/fonts/main/ofl/${pair%:*}/OFL.txt" | cmp - "src/Ui/multi/intro/fonts/OFL-${pair#*:}.txt"` with pipefail returned 0. The respective SHA-256 values are `140d37233e7f3ce7313798befa9600893bcceaf41a55fa0fa5ad52f7f657a268` and `fdfad38143ec470553cae82a1e45320bdd1b9ec70415d37bd0171051d8a4ded8`. The two line-21 spaces preserve the upstream bytes.

All five required gates passed and the repaired candidate resolves the original blocker. Dashboard synchronization was outside this review lane and remains unverified.

INTEGRATION DECISION: APPROVE
