# Independent Delta Review: Page 0 Painting and Title Lockup Revision

## Review Metadata

| Field | Value |
|---|---|
| Feature branch | `origin/feat/multi-2d-intro-v2-title-ageheight-v1` (read-only) |
| Commit reviewed | `1b725155b0e65cee336b77fc93fdc8f190c15f20` |
| Delta range | `8dc17e2cc44aaf2d7b8a82fd50be569789f04d11..1b725155b0e65cee336b77fc93fdc8f190c15f20` (1 commit, 6 files) |
| Prior full review | `origin/review/multi-2d-intro-v2-title-ageheight-v1` at `923e84431ea5fafce8f0a46448e5881402b2f959` (`APPROVE` up to `8dc17e2c`) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (untouched) |
| `.p0ref/SitkaLab.Core.dll` | SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (copied read-only for build verification, then removed; `build-p0-core-ref.sh` not run) |

## Delta Checks (1–8)

### 1. Page 0 art pins, format, dimensions, and size budget — **PASS**
- Committed file `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp`:
  - Byte size: `596974` bytes (`583.0 KiB`, within the `300–800 KB` budget).
  - SHA-256: `6b282d90bb96da4b82d29b1b3eeb4354f70bec7810ce29dc33b0b48cfd43c2c9`.
  - Container/codec/dimensions: `RIFF/WEBP`, `VP8 `, `2560x1440` (verified both by binary header inspection and in Chromium `naturalWidth === 2560 && naturalHeight === 1440`).
  - Provenance: byte-identical (matching SHA-256) to the read-only workshop source `CCF-Intro-Page0-C3-Workshop-20261209/renders/final_c3g/ccf-intro-page-0-title-2560x1440.webp`.
- Test pins match the committed file exactly:
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:167` pins `596974` and `6b282d90bb96da4b82d29b1b3eeb4354f70bec7810ce29dc33b0b48cfd43c2c9`.
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs:23` pins `596974` bytes and verifies live `200 image/webp` delivery.
- Pages 1–3 WebP hashes are unchanged (`3f874c69...`, `ecce89a4...`, `e7a8c5e3...`).

### 2. Heading accessible name, `textContent`, and wording — **PASS**
- Markup in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1677`:
  `<h2 class="title0"><span class="t-kick">The </span><span class="t-main">Continuous Cover </span><span class="t-sub">Forester</span></h2>`.
- Raw DOM `textContent` verified in Chromium at both `1920x1080` and `1280x720`: `"The Continuous Cover Forester"` (exact match, single spaces preserved, no concatenated words, no changed words).
- Chromium CDP `Accessibility.getFullAXTree` exposes a single level-2 heading (`role: "heading"`, `level: 2`) with accessible name `"THE Continuous Cover FORESTER"`: exact same four words and single-space boundaries, with decorative `::before`/`::after` rules contributing no text (`content: ""`). The uppercase rendering of `THE` and `FORESTER` in Blink's layout-based AccName computation comes directly from CSS `text-transform: uppercase` on `.t-kick` and `.t-sub` (standard CSS styling rather than hardcoded uppercase HTML).

### 3. CSP and page policy — **PASS**
- `Tools/MultiRackSitkaP1Lab/src/Ui/PlayerApi.cs`, `MultiRoutes.cs`, and `SitkaP1.Ui.csproj` have zero changes in `8dc17e2c..1b725155`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`: exactly `1` `<script>` tag (`<script type="module" src="multi/main.js"></script>`), `0` `<style>` tags, `0` `style=` attributes, `0` `onclick=` attributes.
- Browser run recorded `0` CSP violation events and `0` CSP log entries across both viewports.

### 4. Decorative `.pv .title-screen::before` shade, Continue button clearance, and overflow — **PASS**
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css:68-69`: `.pv .title-screen::before` sets `content:""`, `position:absolute`, `z-index:1` (behind `.title0` `z-index:2`), and `pointer-events:none`.
- Live Chromium CDP measurements:
  - `1920x1080`: computed `pointer-events: "none"`, `z-index: "1"`, shade rect `[-34.56, -65.28, 1847.03, 520.31]`; Continue button rect `[1638.97, 990.02, 1824.00, 1054.80]`; vertical clearance `469.70 px`; `document.elementFromPoint` at button center returns the Continue button (`true`). Overflow checks: `.title0` `1260/1260`, `.title-screen` `1920/1920`, `documentElement` `1920/1920`.
  - `1280x720`: computed `pointer-events: "none"`, `z-index: "1"`, shade rect `[-23.04, -43.52, 1231.35, 346.87]`; Continue button rect `[1092.64, 660.00, 1216.00, 703.19]`; vertical clearance `313.13 px`; `document.elementFromPoint` at button center returns the Continue button (`true`). Overflow checks: `.title0` `840/840`, `.title-screen` `1280/1280`, `documentElement` `1280/1280`.
- Visual inspection of rendered screenshots (`intro-1920x1080-page-0-title.png` and `intro-1280x720-page-0-title.png`) confirms the three-part title lockup sits cleanly in the upper left over the soft shade with legible cream/gold typography, the autumn forest-road painting fills the 16:9 stage cleanly, and the muted-gold Continue button sits unobstructed in the lower right with no pips, subtitle, or tagline.

### 5. Test coverage changes and scratch mutation checks — **PASS** (with 2 minor findings)
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs`: no assertions dropped; total checks increased from `186` to `188` (+1 per viewport). Replaces the two-line `5.4cqw` height assertion with two stronger assertions covering the three-part lockup (`t-kick,t-main,t-sub`, Figtree uppercase + Newsreader non-uppercase) and both `t-main` single-line `8.2cqw` height and total lockup height (`11cqw–16cqw`), plus updates `opsz` from `60` to `72` and the upper-left width bound from `60%` to `75%` (measured right edge is `70.8%` of stage width).
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs`: total checks remain `141`. Two minor static-assertion loosenings were identified by mutation testing (Findings 1 and 2 below).
- Scratch mutation results against `check-intro-contract.mjs` (outside the repo; baseline `141/0`):
  - Title word typo (`Forester` -> `Forestry`): **CAUGHT** (`failed=2`)
  - Remove `<span class="t-main">` wrapper: **CAUGHT** (`failed=1`)
  - Wrong page 0 art bytes (+1 byte): **CAUGHT** (`failed=2`: byte length + SHA-256)
  - Drop `pointer-events:none` from `intro.css`: **CAUGHT** (`failed=1`)
  - Remove `.pv .title-screen::before` rule: **CAUGHT** (`failed=1`)
  - Change `"opsz" 72` to `"opsz" 60`: **CAUGHT** (`failed=1`)
  - Remove trailing space inside `.t-kick` (`The ` -> `The`): **CAUGHT** (`failed=1`)
  - Duplicate plain text `The Continuous Cover Forester` onto page 1: **ESCAPED** static contract (see Minor Finding 1)
  - Remove `text-transform:uppercase` on `.t-kick`: **ESCAPED** static contract (caught at runtime by `run-intro-three-page.mjs:196-198`; see Minor Finding 2)
  - Comment out `pointer-events:none` in `intro.css`: **ESCAPED** static contract (see Minor Finding 2)

### 6. Diff-scope fence and `origin/main` — **PASS**
- `git diff --name-status 8dc17e2c..1b725155` lists exactly 6 modified files:
  - `Docs/Handoffs/MultiRack-Simulation-20261209/intro-v2-title-ageheight/BUILD-HANDOFF.md`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs`
- Zero changes in `src/Core/**`, `src/Ui/multi/map/view25d/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, or `.p0ref`.
- `origin/main` is untouched at `bdeb6a324acaf4129c10fb0846faac8b64974360`.

### 7. Personal-name audit — **PASS**
- Checked commit `1b725155` author/committer (`CCF Agent <ccf-agent@users.noreply.github.com>`), commit message, CSS/test comments, HTML UI copy, and `BUILD-HANDOFF.md`.
- Zero personal names appear in commit metadata, commit message, code comments, UI copy, or handoff prose (only standard OS mount/home directory paths appear in external path references).

### 8. Build handoff accuracy — **PASS** (with 1 nit)
- `Docs/Handoffs/MultiRack-Simulation-20261209/intro-v2-title-ageheight/BUILD-HANDOFF.md` accurately documents the changed files, the new page 0 art size (`596974` bytes, `583.0 KB`), SHA-256 (`6b282d90...`), four-image total (`2,242,470` bytes, `+441,844` vs V1), the "Page 0 revision" section, and all gate check counts (`141/0` contract, `188` browser checks, `15/15` race, `27` theme, `9` helper assertions, `0 warnings / 0 errors` build).
- One stale H1 title still mentions `(Option C)` (Nit Finding 3).

## Gate Outputs

All gates run from `Tools/MultiRackSitkaP1Lab` with `NODE_OPTIONS=--no-warnings` on detached HEAD `1b725155b0e65cee336b77fc93fdc8f190c15f20`:

| Gate | Command | Output / Counts |
|---|---|---|
| Release build | `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** — `0 Warning(s)`, `0 Error(s)` |
| Module graph | `node build/2d-gate/module-graph.mjs` | **PASS** — `41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| Static intro contract | `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `INTRO-CONTRACT-SUMMARY checks=141 failed=0` |
| Browser intro suite (1920×1080 & 1280×720) | `DOTNET=/usr/bin/dotnet CHROME=<chromium-1223> node tests/intro-three-page/run-intro-three-page.mjs /tmp/introv2-delta/evidence` | **PASS** — `INTRO-THREE-PAGE PASS viewports=2 pages=4 checks=188` (screenshots inspected at both viewports) |
| Browser startup race suite | `DOTNET=/usr/bin/dotnet CHROME=<chromium-1223> node tests/intro-three-page/run-intro-race.mjs /tmp/introv2-delta/evidence` | **PASS** — `INTRO-RACE PASS checks=15` |
| Theme static test | `node tests/theme/theme.test.mjs` | **PASS** — `PASS 27 checks` |
| Intro opening helper test | `node tests/view25d-slice/test-intro-opening-helper.mjs` | **PASS** — `INTRO-OPENING-HELPER PASS: 9 assertions` |
| Diff hygiene | `git diff --check 8dc17e2c..1b725155` | **PASS** — clean (exit 0, no output) |

## Findings

### Blocker
None.

### Major
None.

### Minor

1. **Tag-anchored title uniqueness regex misses plain-text duplication on pages 1–3**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:82-83`
   - **Detail:** Replacing `count(dialog, /Cover Forester/g) === 1` with `count(dialog, /Continuous Cover </g) === 1 && count(dialog, />Forester</g) === 1` couples the check to `<span>` boundaries. Scratch mutation testing showed that inserting plain text `The Continuous Cover Forester` into page 1 passes `check-intro-contract.mjs` (`141/0`). Checking `count(dialog, /Forester/g) === 1` or matching against tag-stripped dialog text would close this gap without affecting the new lockup markup.

2. **Static CSS check for `pointer-events:none` and `.t-kick`/`.t-sub` declarations is unscoped / prefix-only**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:84-89`
   - **Detail:** `css.includes('pointer-events:none')` matches anywhere in `intro.css` (including a comment) rather than specifically inside the `.pv .title-screen::before{...}` rule, and `.pv .title0 .t-kick{` / `.pv .title0 .t-sub{` only check selector prefixes. Mitigated at runtime by `run-intro-three-page.mjs:196-198` (which verifies computed Figtree + `text-transform: uppercase` on `t-kick` and `t-sub`) and real CDP clicks on Continue.

### Nit

3. **Stale `(Option C)` reference in handoff document H1**
   - **Location:** `Docs/Handoffs/MultiRack-Simulation-20261209/intro-v2-title-ageheight/BUILD-HANDOFF.md:1`
   - **Detail:** Line 1 still reads `# Build handoff: Opening Title Screen (Option C) and updated three-page intro art`, while lines 18 and 199–202 document that Option C was replaced.

4. **Stale Option C / `layout-reference.html` comments in static contract script**
   - **Location:** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs:73,166`
   - **Detail:** Line 73 still references `(layout-reference.html #p0)` and line 166 still reads `the Option C opening title`.

DELTA DECISION: APPROVE
