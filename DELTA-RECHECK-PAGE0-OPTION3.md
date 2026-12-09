# Independent Delta Re-Check: Page 0 Title Placement Option 3 and Delta-Review Follow-Ups

## Review Metadata

| Field | Value |
|---|---|
| Feature branch | `origin/feat/multi-2d-intro-v2-title-ageheight-v1` (read-only) |
| Commit reviewed | `1fb6b7af89775c262a97b44d40e2e6114f7786ad` |
| Delta range | `1b725155b0e65cee336b77fc93fdc8f190c15f20..1fb6b7af89775c262a97b44d40e2e6114f7786ad` (1 commit, 4 files) |
| Prior delta review | `DELTA-REVIEW-PAGE0.md` on `origin/review/multi-2d-intro-v2-title-ageheight-v1` at `0f492078a3c471fd31e609aa4e79ef7dcf781233` (`APPROVE` for `1b725155`, 0 blocker / 0 major / 2 minor / 2 nit) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| `.p0ref/SitkaLab.Core.dll` | SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (copied read-only for build verification, then removed; `build-p0-core-ref.sh` not run) |

## Delta Re-Check Results (1–6)

### 1. Resolution of all 4 findings from `DELTA-REVIEW-PAGE0.md` (with scratch mutations) — **PASS**
- **Previous Minor 1 (tag-anchored title uniqueness regex):** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:82-83` now checks `count(dialog, /Continuous\s+Cover/g) === 1 && count(dialog, /Forester/g) === 1` instead of `<span>`-coupled patterns.
- **Previous Minor 2 (unscoped / prefix-only static CSS checks):** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:84-90` strips CSS comments (`cssBare = css.replace(/\/\*[\s\S]*?\*\//g, '')`) and extracts each rule body via `cssRule(selector)`, asserting `pointer-events:none` inside `.pv .title-screen::before`, `font-family:var(--fig)` + `text-transform:uppercase` inside both `.pv .title0 .t-kick` and `.pv .title0 .t-sub`, and `!includes('text-transform')` on `.pv .title0 .t-main`.
- **Previous Nit 3 (stale `(Option C)` in H1):** `Docs/Handoffs/MultiRack-Simulation-20261209/intro-v2-title-ageheight/BUILD-HANDOFF.md:1` now reads `# Build handoff: Opening Title Screen and updated three-page intro art`. Remaining `Option C` mentions (lines 18, 200, 201, 223) are accurate historical context describing what was replaced.
- **Previous Nit 4 (stale `layout-reference.html #p0` and `Option C` comments):** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:73,173` updated to `(owner-chosen painting and title lockup, option 3)` and `the owner-chosen opening title painting and the age-and-height pages 1-3`.
- **Scratch mutation re-runs against `check-intro-contract.mjs` (outside the repo; baseline `checks=142 failed=0`):**
  - Plain-text duplicate `The Continuous Cover Forester` inserted on page 1: **CAUGHT** (`exit=1`, `checks=142 failed=1`: `FAIL the title text appears only on page 0 and is not baked into any route name`).
  - Remove `text-transform:uppercase;` from `.pv .title0 .t-kick`: **CAUGHT** (`exit=1`, `checks=142 failed=1`: `FAIL the title shade is decorative only and the "THE" / "FORESTER" parts are tracked Figtree capitals`).
  - Comment out `pointer-events:none;` in `.pv .title-screen::before`: **CAUGHT** (`exit=1`, `checks=142 failed=1`: `FAIL the title shade is decorative only and the "THE" / "FORESTER" parts are tracked Figtree capitals`).
  - Additional check — remove `text-transform:uppercase` from `.pv .title0 .t-sub`: **CAUGHT** (`exit=1`, `checks=142 failed=1`).

### 2. New browser position and size checks match option 3 and are non-vacuous — **PASS**
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css:69-82` implements option 3: `.pv .title0` at `left:5.2cqw;bottom:12cqw`, `.t-kick` at `1.5cqw`, `.t-main` at `9.6cqw;line-height:.9;white-space:normal;width:min-content` (two-line `"Continuous / Cover"`), `.t-sub` at `2.55cqw`, and `.pv .title-screen::before` repositioned to `left:-1.8cqw;bottom:2.25cqw;width:74.2cqw;height:43.4cqw`.
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs:192-201` verifies:
  - Position: `left 5.2cqw` (±2 px), `bottom 12cqw` above stage bottom (±2 px), `t.y >= st.y + st.height * 0.25` (measured `35.05%`), `t.right <= st.x + st.width * 0.6` (measured `54.74%`).
  - Size: `.t-main` height in `1.9..2.3 * 9.6cqw * 0.9` (`16.42cqw..19.87cqw`; measured `17.28cqw` = `331.75 px` at 1920×1080 and `221.16 px` at 1280×720) and total lockup height in `20cqw..27cqw` (measured `24.54cqw` = `471.11 px` at 1920×1080 and `24.53cqw` = `314.05 px` at 1280×720).
- **Scratch browser mutation runs (rebuilt UI in isolated temp directory; baseline `PASS checks=188`):**
  - Mutate `.pv .title0` `bottom:12cqw` → `bottom:16cqw`: **CAUGHT** (`exit=1`, `INTRO-THREE-PAGE FAIL failed=2 of 188`, failing the stacked-down-the-left position assertion at both `1920x1080` and `1280x720`).
  - Mutate `.pv .title0 .t-main` `font-size:9.6cqw` → `font-size:7.6cqw`: **CAUGHT** (`exit=1`, `INTRO-THREE-PAGE FAIL failed=2 of 188`, failing the two-line `9.6cqw` / lockup-height assertion at both `1920x1080` and `1280x720`).

### 3. Decorative shade, Continue button clearance, overflow, and visual screenshot inspection — **PASS**
- Live Chromium CDP measurements on `1fb6b7af`:
  - **`1920x1080`**: `.pv .title-screen::before` computed `pointer-events: "none"`, `z-index: "1"`, `content: "\"\""`, rect `[-34.56, 203.53, 1390.06, 1036.80]`; `.title0` rect `[99.83, 378.50, 1051.09, 849.61]`; Continue button rect `[1638.97, 990.02, 1824.00, 1054.80]`; shade does not overlap Continue (horizontal clearance `248.91 px`; title-to-Continue horizontal clearance `587.88 px`); `document.elementFromPoint` at Continue center returns the Continue button (`true`). Overflow: `.title0` `951/951`, `.title-screen` `1920/1920`, `documentElement` `1920/1920`.
  - **`1280x720`**: `.pv .title-screen::before` computed `pointer-events: "none"`, `z-index: "1"`, `content: "\"\""`, rect `[-23.04, 135.68, 926.71, 691.20]`; `.title0` rect `[66.55, 252.36, 700.72, 566.41]`; Continue button rect `[1092.64, 660.00, 1216.00, 703.19]`; shade does not overlap Continue (horizontal clearance `165.93 px`; title-to-Continue horizontal clearance `391.92 px`); `document.elementFromPoint` at Continue center returns the Continue button (`true`). Overflow: `.title0` `634/634`, `.title-screen` `1280/1280`, `documentElement` `1280/1280`.
- Visual inspection of both rendered screenshots (`/tmp/introv2-recheck/evidence/intro-1920x1080-page-0-title.png` and `/tmp/introv2-recheck/evidence/intro-1280x720-page-0-title.png`) confirms the option 3 lockup (`THE` with gold rule, two-line `Continuous / Cover` in cream Newsreader, `FORESTER` between gold rules) sits cleanly down the left over the pine trunks with crisp legibility over the soft shade, fully on screen with zero clipping or overflow, and the muted-gold Continue button sits unobstructed in the lower right.

### 4. CSP and heading `textContent` unchanged — **PASS**
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` is untouched in `1b725155..1fb6b7af`: exactly `1` `<script>`, `0` `<style>`, `0` `style=`, `0` `onclick=`, and `0` CSP violations or CSP log entries across both Chromium viewports.
- `<h2 class="title0">` raw DOM `textContent` is `"The Continuous Cover Forester"` at both viewports; Chromium CDP `Accessibility.getFullAXTree` exposes a single level-2 heading (`role: "heading"`, `level: 2`) with accessible name `"THE Continuous Cover FORESTER"`.

### 5. Diff-scope fence, `origin/main`, and personal-name audit — **PASS**
- `git diff --name-status 1b725155..1fb6b7af` lists exactly the 4 expected files:
  - `Docs/Handoffs/MultiRack-Simulation-20261209/intro-v2-title-ageheight/BUILD-HANDOFF.md`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css`
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs`
- Zero changes in `src/Core/**`, `src/Ui/multi/map/view25d/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, or `.p0ref`.
- `origin/main` remains untouched at `bdeb6a324acaf4129c10fb0846faac8b64974360`.
- Commit metadata (`CCF Agent <ccf-agent@users.noreply.github.com>`), commit message, diff, and prose contain zero personal names.

### 6. Build handoff accuracy — **PASS**
- `Docs/Handoffs/MultiRack-Simulation-20261209/intro-v2-title-ageheight/BUILD-HANDOFF.md` accurately documents the option 3 lockup placement and typography (`left 5.2cqw`, `bottom 12cqw`, inside left 60%, below top 25%, two-line `9.6cqw` `"Continuous / Cover"`), the resolution of the 4 prior delta-review findings, and every observed gate count (`0/0` build, `41` modules graph, `142/0` contract, `188` browser checks at 2 viewports / 4 pages, `15/15` race, `27` theme, `9` helper assertions, `git diff --check` clean).

## Gate Outputs

All gates run from `Tools/MultiRackSitkaP1Lab` with `NODE_OPTIONS=--no-warnings` on detached HEAD `1fb6b7af89775c262a97b44d40e2e6114f7786ad`:

| Gate | Command | Output / Counts |
|---|---|---|
| Release build | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — `41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| Static intro contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=142 failed=0` |
| Browser intro suite (1920×1080 & 1280×720) | `DOTNET=/usr/bin/dotnet CHROME=<chromium-1223> node tests/intro-three-page/run-intro-three-page.mjs /tmp/introv2-recheck/evidence` | **PASS** — `INTRO-THREE-PAGE PASS viewports=2 pages=4 checks=188` |
| Browser startup race suite | `DOTNET=/usr/bin/dotnet CHROME=<chromium-1223> node tests/intro-three-page/run-intro-race.mjs /tmp/introv2-recheck/evidence` | **PASS** — `INTRO-RACE PASS checks=15` |
| Theme static test | `node tests/theme/theme.test.mjs` | **PASS** — `PASS 27 checks` |
| Intro opening helper test | `node tests/view25d-slice/test-intro-opening-helper.mjs` | **PASS** — `INTRO-OPENING-HELPER PASS: 9 assertions` |
| Diff hygiene | `git diff --check 1b725155..1fb6b7af` | **PASS** — clean (exit 0, no output) |

## Findings

### Blocker
None.

### Major
None.

### Minor
None.

### Nit
None.

DELTA DECISION: APPROVE
