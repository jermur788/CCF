# Independent Review: Opening Title Screen (Page 0) and V2 Age-and-Height Intro Art

## Review Metadata

| Field | Value |
|---|---|
| Reviewed branch | `origin/feat/multi-2d-intro-v2-title-ageheight-v1` |
| Reviewed HEAD SHA | `8dc17e2cc44aaf2d7b8a82fd50be569789f04d11` (`4e69e2308afb12c975e2feca6c3bb9c337adc3fc` + handoff wording fix) |
| Base (`origin/integration/2d-sim`) | `503556ee737b166789fbb439a58581877d40197c` |
| Protected (`origin/main`) | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| Review branch | `review/multi-2d-intro-v2-title-ageheight-v1` |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged; `build-p0-core-ref.sh` not run) |

## Verification Summary

All required checks were run independently in this checkout (Linux host, `/usr/bin/dotnet` SDK 8.0.133, `node` v26.14.0 with `NODE_OPTIONS=--no-warnings`, Playwright Chromium 1223).

| Check | Exact Command | Result |
|---|---|---|
| Release build | `cd Tools/MultiRackSitkaP1Lab && /usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| Module graph | `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | **PASS** — 41 modules, acyclic, all reachable from `main.js`, 1 module script tag (`module-graph.mjs` unchanged) |
| Static intro contract | `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=141 failed=0` |
| Headless browser (1920×1080 & 1280×720) | `cd Tools/MultiRackSitkaP1Lab && DOTNET=/usr/bin/dotnet CHROME=/home/jer/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome NODE_OPTIONS=--no-warnings node tests/intro-three-page/run-intro-three-page.mjs /tmp/review-intro-evidence` | **PASS** — `INTRO-THREE-PAGE PASS viewports=2 pages=4 checks=186` (all 4 WebP routes `200 image/webp` exact bytes, unknown routes `404`, CSP clean, keyboard Enter & Escape, replay, visual check of rendered PNGs) |
| Startup race suite | `cd Tools/MultiRackSitkaP1Lab && DOTNET=/usr/bin/dotnet CHROME=/home/jer/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome NODE_OPTIONS=--no-warnings node tests/intro-three-page/run-intro-race.mjs /tmp/review-intro-evidence` | **PASS** — `INTRO-RACE PASS checks=15` (see Open Question & Finding 1 for coverage caveat) |
| Shared helper mock test | `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/view25d-slice/test-intro-opening-helper.mjs` | **PASS** — `INTRO-OPENING-HELPER PASS: 9 assertions` |
| Theme static test (bonus) | `cd Tools/MultiRackSitkaP1Lab && NODE_OPTIONS=--no-warnings node tests/theme/theme.test.mjs` | **PASS** — `PASS 27 checks` |
| Syntax check on 6 widened drivers | `for f in tests/floating-tutorial-ux/drive-floating-tutorial.mjs tests/screen-polish-ui/drive-screen-polish.mjs tests/tutorial-flow-fix/drive-tutorial-flow.mjs tests/tutorial-part1-ui/drive-tutorial-part1.mjs tests/tutorial-playtest-polish/drive-tutorial-polish.mjs tests/ui-redesign/drive-ui-redesign.mjs; do NODE_OPTIONS=--no-warnings node --check "$f"; done` | **PASS** — all 6 valid |
| Diff hygiene | `git diff --check origin/integration/2d-sim..HEAD` | **PASS** — clean (zero whitespace/conflict issues) |
| Diff-scope fence audit | `git diff --name-status origin/integration/2d-sim..HEAD` | **PASS** — 21 files total: 13 inside original fence + 8 inside owner-approved test-only widening (`tests/shared/intro-opening.mjs`, `tests/view25d-slice/test-intro-opening-helper.mjs`, 6 page-clicking drivers); zero edits to `src/Core/**`, `src/Ui/multi/map/view25d/**`, `main.js`, `multi.css`, `module-graph.mjs`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, or `.p0ref`; CSP (`PlayerApi.cs`) untouched; `multi.html` has 1 `<script type="module">`, 0 `<style>`, 0 `style=` |
| Runtime art SHA-256 & provenance | `sha256sum Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/* /media/jer/Files/CCF/Media/CCF-Intro-V2-AgeHeight-Handoff/runtime-webp/*` and `git ls-files` | **PASS** — all 4 WebPs are byte-identical to `runtime-webp/` and match the handoff SHA-256 table; nothing from `masters-png/`, `reference-screenshots/`, `archive-page0-draft-A/`, or `tools/` is in Git |
| Personal-name audit | Inspected commits (`4e69e230`, `8dc17e2c`), full diff, and `BUILD-HANDOFF.md` | **PASS** — no owner personal name in commits, comments, UI copy, or docs |
| `.p0ref` invariant | `sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | **PASS** — `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` unchanged; gitignored |
| Post-run ports & process hygiene | `ss -tlnp \| grep -E ':(33767\|43649\|46593)\b'` and `pgrep -fa 'sitkap1-ui\|chromium-1223'` | **PASS** — ports `:33767`, `:43649`, `:46593` free; zero leftover servers or Chrome processes; scratch dirs removed |
| External handoff folder unmodified | `sha256sum /media/jer/Files/CCF/Media/CCF-Intro-V2-AgeHeight-Handoff/runtime-webp/*` and `find /media/jer/Files/CCF/Media/CCF-Intro-V2-AgeHeight-Handoff -mmin -120` | **PASS** — zero files modified |

**Skipped per review brief:** full `2d-gate.sh`, `2d-gate --browser` Stage B (WSL/Windows-only), `Core.Tests`, `Phase1Save.Tests`, 2.5D suites, `selftest.sh`, and Unity.

## Explicit Review Confirmations

1. **Page 1 navigation wording vs code:** **Confirmed.** `Docs/Handoffs/MultiRack-Simulation-20261209/intro-v2-title-ageheight/BUILD-HANDOFF.md:26-27` states that page 1 offers only **Next** (no Back button) and **Escape** on page 1 returns to the title. This matches `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1682-1694` (page 1 has only `<button class="btn" type="button" data-intro-next>Next</button>`) and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.js:121-125` (`Escape` prevents default and runs `if (current > 0) showPage(current - 1)`, which is a no-op on page 0 and navigates 1→0, 2→1, 3→2).
2. **Page 0 title heading level (`<h2>`):** **Confirmed and reasonable.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1677` uses `<h2 class="title0">The Continuous <br>Cover Forester</h2>`. The document already has its single `<h1>` at `multi.html:20` (`<h1 id="page-title" class="sr-only">Woodland Rack Map</h1>`), other modal/overlay headings use `<h2>` (`#start-menu-title` at `multi.html:1240`, `#shortcuts-title` at `multi.html:1656`), and intro pages 1–3 use `<h3 class="title">`. The single space before `<br>` also keeps `textContent` / screen-reader output as `"The Continuous Cover Forester"` rather than `"The ContinuousCover Forester"`, with no visual side effect on left-aligned text (verified in both 1920×1080 and 1280×720 screenshots).
3. **Starting Menu backdrop:** **Confirmed.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1236` retains `<img class="start-menu-art" data-intro-art-copy="1" ...>`, and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.js:40` copies page 1's loaded `data:image/webp` URL into `[data-intro-art-copy="1"]`. Visually verified in `intro-1920x1080-after-begin.png` that the Starting Menu backdrop renders the updated V2 page 1 painting.

## Answer to the Open Question (Race Guard & Mutation Probe)

> **Question:** Does `tests/intro-three-page/run-intro-race.mjs` actually catch the Starting Menu or tutorial opening wrongly when the delayed stand response arrives while the 4-screen intro is still showing, including during page 0?

**Answer: No — `run-intro-race.mjs` does not catch that failure mode (nor does it catch removal of the `maybeOpenOpening()` guard at all), though the production guard itself works properly during page 0.**

Two scratch-copy mutation probes were run outside the repository (in `/tmp/race-probe`, deleted afterward; no repo files modified):

1. **Mutation Probe 1 — Unmodified `run-intro-race.mjs` vs guard-removed build:**
   - Removed the `introShown` / `introActive` guard at `src/Ui/multi/tutorial/runner.js:1133-1136` in a scratch copy and rebuilt `sitkap1-ui.dll`.
   - Ran the unmodified `tests/intro-three-page/run-intro-race.mjs` against the mutated DLL.
   - **Result:** `INTRO-RACE PASS checks=15`.
   - **Why it missed the mutation:**
     - `run-intro-race.mjs:185-202` clicks `Continue -> Next -> Next -> Begin` **before** calling `Fetch.continueRequest`, so it never tests releasing `api/multi/stand` while the intro is still open (neither on page 0 nor on pages 1–3).
     - After UI Redesign Slice 2 (`da172537`, pre-existing on `origin/integration/2d-sim`) removed `#tutorial-opening` and made `Begin` open `#start-menu`, releasing `api/multi/stand` *after* `Begin` while sitting on `#start-menu` main screen causes a guardless `maybeOpenOpening()` → `openOpening()` → `hooks.openStartMenu()` to re-show the already-open `#start-menu`, leaving every assertion (`openingOpen === false`, `openDialogs.length === 0`, `startMenuOpen === true`, `focusId !== 'tutorial-intro-next'`) passing.

2. **Mutation Probe 2 — Delayed `api/multi/stand` released while page 0 is still open:**
   - Held `api/multi/stand` with CDP `Fetch.enable`, waited for page 0 (`#intro-screen[open]`, `visiblePages: ["0"]`), then released `api/multi/stand` **without clicking Continue**, waited for the first workspace render plus 1200 ms, and snapshotted DOM state.
   - **Unmutated candidate DLL (`8dc17e2c`):**
     - `introOpen: true`, `visiblePages: ["0"]`, `startMenuOpen: false`, `bodyStartMenuAttr: null`, `mapPaneInert: false`, `focusText: "Continue"`, `openDialogs: ["intro-screen"]`.
     - **Confirms the production guard works correctly during page 0.**
   - **Mutated DLL (guard removed from `runner.js:1133-1136`):**
     - `introOpen: true`, `visiblePages: ["0"]`, **`startMenuOpen: true`**, **`bodyStartMenuAttr: "open"`**, **`mapPaneInert: true`**, `openDialogs: ["intro-screen"]`.
     - **Confirms the failure is real and directly observable during page 0** (`#start-menu` opens behind the modal intro dialog and marks workspace regions `inert`), proving `run-intro-race.mjs` has a genuine test blind spot.

## Findings

### Blocker
None.

### Major

1. **Pre-existing test blind spot: `run-intro-race.mjs` does not catch a broken `maybeOpenOpening()` guard during page 0 or after `Begin`**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-race.mjs:185-215` (and `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs:327-329`)
   - **Provenance:** Pre-existing on `origin/integration/2d-sim` since UI Redesign Slice 2 (`da172537`), not introduced by this branch. The production guard in `src/Ui/multi/intro/intro.js:130,135` + `src/Ui/multi/tutorial/runner.js:1129-1140` is intact, statically enforced by `check-intro-contract.mjs:57-61`, and dynamically verified working during page 0 by Mutation Probe 2 above.
   - **Failure scenario:** If a future change breaks `introActive`/`introShown` or `maybeOpenOpening()`, a delayed `api/multi/stand` arriving while page 0 (or pages 1–3) is open silently unhides `#start-menu` (`data-start-menu="open"`, `#map-pane` becomes `inert`), and a delayed `api/multi/stand` arriving after `Begin` once the player has opened `#start-settings` or another view yanks them back to `#start-menu-main`. Both `run-intro-race.mjs` (15/15 PASS even with lines 1133–1136 of `runner.js` deleted) and `run-intro-three-page.mjs:329` (which checks `modalCount === 1 && !tutorialOpen` without checking `!startMenuOpen`) would stay green.
   - **Recommended follow-up (non-blocking for this branch):** Add a sub-case in `run-intro-race.mjs` that releases `api/multi/stand` while page 0 is still open and asserts `startMenuOpen === false` and `body[data-start-menu]` unset; and in the post-Begin sub-case, navigate to `#start-settings` (or leave `#start-menu-main`) before releasing `api/multi/stand` and assert `#start-menu-settings` remains visible.

### Minor

2. **Concurrent art wait in `run-intro-three-page.mjs` only awaits pages 0 and 3, and does not assert Starting Menu backdrop decode in the browser**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs:321-323` and `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs:390-408`
   - **Failure scenario:** `loadAssets()` fetches all 4 WebPs concurrently via `Promise.allSettled`. If page 3 finishes before page 1 or 2 under heavy CPU/IO load, `run-intro-three-page.mjs` could click to page 1 slightly early and fail a flaky `paintingChecks` decode check; separately, if `intro.js` stopped copying page 1's `data:image/webp` to `[data-intro-art-copy="1"]`, the static contract (`check-intro-contract.mjs:89`) only checks the HTML attribute, not runtime `src` population on `.start-menu-art`.

3. **Negative asset-leak regex omits `archive-page0-draft-A` and `tools`**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:195`
   - **Failure scenario:** The regex `!/masters-png|reference-screenshots|painting-source/.test(csproj + routes)` would not explicitly flag a non-WebP embedded resource under `archive-page0-draft-A` or `tools` in `.csproj` or `MultiRoutes.cs` (though lines 199–204 already pin `src/Ui/multi/intro/art/` to the exact 4 runtime WebPs and exact count `4`).

### Nit

4. **Stale comment wording in widened test driver**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/tutorial-playtest-polish/drive-tutorial-polish.mjs:4`
   - **Failure scenario:** Documentation drift only — line 4 still reads `"the page opens on the painted three-page #intro-screen"` while line 7 was updated to `"Continue (opening title), Next, Next, Begin"`.

5. **Pre-existing host-specific default tool paths in intro browser runners**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs:18-19`, `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-race.mjs:20-21`
   - **Failure scenario:** Running either script without setting `DOTNET` and `CHROME` env vars fails on hosts where `/home/jer/.dotnet/dotnet` or `chromium-1255` is absent (pre-existing on base; overrides work as documented).

## Verdict

Product code, assets, routes, CSP preservation, markup/CSS fidelity, fence compliance, build cleanliness, and all required verification suites are sound, and the production delayed-start race guard was verified working during page 0. The sole Major finding is a pre-existing test coverage blind spot in `run-intro-race.mjs` (dating from `da172537` on base) that does not reflect a defect in this branch and can be tightened in a focused follow-up.

INTEGRATION DECISION: APPROVE
