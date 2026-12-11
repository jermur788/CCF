# Intro V3b early-autumn wiring — independent review

- **Reviewed feature branch:** `feat/multi-2d-intro-v3b-autumn-wiring-20261211-v1`
- **Reviewed feature HEAD SHA:** `8d852831a1ebf7a3c04b2c8f78f080273e7a7f17` (code commit `81f1f62c9b9d7238b4a7d6d987c04c6dd25653cf`, followed by handoff-docs commit `8d852831a1ebf7a3c04b2c8f78f080273e7a7f17`)
- **Base (`origin/integration/2d-sim`):** `261074a0ef766c20a7968a56d368b851952671a1` (verified unchanged)
- **Protected (`origin/main`):** `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified unchanged)
- **Reviewer:** `antigravity` / `gemini-4-neon` / `high` (fresh read-only review worktree; fallback after `gpt-6.2-sol` failed with HTTP 429 before producing output)
- **Date:** 2026-12-11

## Commands run and exact results

Toolchain: `/usr/bin/dotnet` (`8.0.133` via `Tools/MultiRackSitkaP1Lab/global.json`), `node` on PATH with `NODE_OPTIONS=--no-warnings`, `DOTNET=/usr/bin/dotnet`, `CHROME=$HOME/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome`. The gitignored P0 reference assembly `.p0ref/SitkaLab.Core.dll` was copied read-only (never rebuilt, never committed) and verified at SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after all runs.

| Command | Context | Exact result |
|---|---|---|
| `git rev-parse origin/main origin/integration/2d-sim origin/feat/multi-2d-intro-v3b-autumn-wiring-20261211-v1` | Repo root | `bdeb6a324acaf4129c10fb0846faac8b64974360`, `261074a0ef766c20a7968a56d368b851952671a1`, `8d852831a1ebf7a3c04b2c8f78f080273e7a7f17` |
| `sha256sum` & `stat -c '%s %n'` on `src/Ui/multi/intro/art/*.webp` vs `CCF-Intro-V3-Autumn-Handoff/runtime-webp/` on the Files drive | Repo root | All 4 byte-identical (details under Requirement 1) |
| `git diff --name-status origin/integration/2d-sim..HEAD` & `git diff --check origin/integration/2d-sim..HEAD` | Repo root | 8 files total, all inside fence; `git diff --check` clean (0 issues) |
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Tools/MultiRackSitkaP1Lab` (feature) | `Build succeeded. 0 Warning(s), 0 Error(s)` |
| `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` | `Tools/MultiRackSitkaP1Lab` (feature) | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `NODE_OPTIONS=--no-warnings node tests/intro-three-page/check-intro-contract.mjs` | `Tools/MultiRackSitkaP1Lab` (feature) | `INTRO-CONTRACT-SUMMARY checks=145 failed=0` |
| `NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet CHROME=... node tests/intro-three-page/run-intro-three-page.mjs <tmpDir>` | `Tools/MultiRackSitkaP1Lab` (feature) | `INTRO-THREE-PAGE PASS viewports=2 pages=4 checks=210` (1920×1080 and 1280×720, all 4 screens, 0 console errors, 0 Runtime exceptions, 0 CSP violations, 0 404s, 0 off-origin requests, no horizontal overflow) |
| `sha256sum <tmpDir>/intro-1920x1080-page-0-title.png` vs `reference-screenshots/ccf-intro-page-0-title-reference-1920x1080.png` | Feature screenshot vs handoff reference | Byte-identical (`12fe1995c3bcd432db8b5170a523b18bcba93fddc2bc7e6282e6d6afb6653a24`, 2,874,161 B) |
| `NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet CHROME=... node tests/intro-three-page/run-intro-race.mjs <tmpDir>` | `Tools/MultiRackSitkaP1Lab` (feature) | `INTRO-RACE FAIL failed=1 of 15: Starting Menu: Start Guided Tutorial and the four tiles, no legacy dialog and no pagination` (14/15 PASS) |
| Temporary detached worktree at unmodified base `261074a0ef766c20a7968a56d368b851952671a1`: Release build + `run-intro-race.mjs` (worktree removed afterwards) | Temp base worktree | Build: `0 Warning(s), 0 Error(s)`; `INTRO-RACE FAIL failed=1 of 15: Starting Menu: Start Guided Tutorial and the four tiles, no legacy dialog and no pagination` — identical failure (`tiles: ["Woodland Builder","Load Saved Woodland","Just Show Me the Controls","Encyclopedia"]`, renamed in `d5b561b9`) |
| Independent temporary CSS mutation check (reverted `bottom:4.25cqw`→`2.25cqw`, `bottom:14cqw`→`12cqw`, removed `.pv .title-screen .foot0{bottom:2.4cqw}`, rebuilt, ran contract & browser tests, then restored `intro.css` verified at SHA-256 `9c849d5c5d95bdad62d4e4b964f89a98c259d2fc1ad08d3e341de460a59207ae` and rebuilt) | `Tools/MultiRackSitkaP1Lab` (temp, never committed) | Contract caught regression: `INTRO-CONTRACT-SUMMARY checks=145 failed=3`; browser caught regression: `INTRO-THREE-PAGE FAIL failed=14 of 210` (7 failures per viewport across 1920×1080 and 1280×720) |

Scope exclusions honoured: did not run Core.Tests, Demo1Rectangular.Tests, Phase1Save.Tests, 2.5D/view25d suites, `selftest.sh`, full `2d-gate.sh`, or Unity.

## Requirements assessment

### 1. Owner-approved V3b paintings (pages 1–3) and unchanged page 0 — **PASS**

- Verified byte sizes and SHA-256 checksums of all four WebPs in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/` against both `CCF-Intro-V3-Autumn-Handoff/runtime-webp/` on the Files drive and `README-constraints.md` (`revision V3b, OWNER APPROVED 2026-12-11`):
  - `ccf-intro-page-1-2560x1440.webp`: `459434` B, `4893e4feb95e7f874d2df981b0719aa0dc272ad4b6cfb550f4f5a60b2da47d45` (match)
  - `ccf-intro-page-2-2560x1440.webp`: `465648` B, `fbd4ffed8765e378f087fad654a26197fb3b5eae457a0e557ef534e96b809ef3` (match)
  - `ccf-intro-page-3-2560x1440.webp`: `457026` B, `c9cb9f3d5039b332885cb17deabc37bd9e6999e7b2cd838619aed4dd8b48dcc5` (match)
  - `ccf-intro-page-0-title-2560x1440.webp`: `689346` B, `cba3eb764eba3b9b2874ff83e7b8d999c7060992d062de1e35e8987972591b94` (unchanged; empty `git diff` vs base)
- No files from `archive-v3a-late-autumn/` exist anywhere in the repository; `src/Ui/multi/intro/art/` contains strictly those four WebPs.

### 2. Owner-approved page 0 CSS changes — **PASS**

- Verified in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css` against `README-constraints.md` and `layout-reference.html` in `CCF-Intro-V3-Autumn-Handoff/` on the Files drive:
  - `.pv .title-screen .foot0{bottom:2.4cqw}` added (scoped to page 0 only).
  - `.pv .title0` updated in place from `bottom:12cqw` to `bottom:14cqw`.
  - `.pv .title-screen::before` updated in place from `bottom:2.25cqw` to `bottom:4.25cqw`.
  - Shared `.pv .foot` (`bottom:0;height:6cqw`) and `.pv .foot0{justify-content:flex-end}` are untouched, leaving pages 1–3 footers unchanged.
- Rendered 1920×1080 page 0 screenshot matches `reference-screenshots/ccf-intro-page-0-title-reference-1920x1080.png` byte-for-byte; visual inspection of page 0 and page 2 screenshots confirms the raised title/Continue button and V3b early-autumn/tree-height changes with pages 1–3 footers flush at bottom.
- Zero inline `style=` attributes added, zero CSP changes, zero edits to HTML/JS/routes.

### 3. Intro test pins and geometry guards — **PASS**

- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs` (142 → 145 checks):
  - Re-pins page 1–3 byte sizes and SHA-256 hashes; page 0 pin untouched.
  - Updates lockup assertion to `bottom:14cqw` and adds three checks verifying `bottom:14cqw` / `bottom:4.25cqw` with no surviving `12cqw` / `2.25cqw` in comment-stripped CSS, the exact `.pv .title-screen .foot0{bottom:2.4cqw}` rule, and unchanged `.pv .foot` (`bottom:0;height:6cqw`, single `.foot` bottom declaration).
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs` (188 → 210 checks):
  - Re-pins page 1–3 route byte lengths; page 0 untouched.
  - Updates page 0 title target to `14cqw` (±2 px), adds computed `::before` `shadeBottom` check (`4.25cqw` ±2 px), adds page 0 `.foot` lift check (`2.4cqw` ±2 px), tightens Continue geometry check (centre `5.4cqw` up ±2 px, bottom edge ≥`3.5cqw` clear, top inside lifted `6cqw` bar), and adds `sharedFooterChecks` across pages 1–3 asserting flush footer (`≤1` px), `3cqw` button centre, and relative `2.4cqw` (±2 px) vertical separation from page 0's Continue.
- Test-merit judgement: no existing check was weakened beyond the required geometry shift; the Continue check and cross-page footer checks are materially stricter than before. Independent CSS reversion mutation failed 3/145 static checks and 14/210 browser checks (7 per viewport), confirming regressions are reliably caught.

### 4. File fence — **PASS**

- `git diff --name-only origin/integration/2d-sim..8d852831a1ebf7a3c04b2c8f78f080273e7a7f17` lists exactly 8 paths:
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-1-2560x1440.webp`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-2-2560x1440.webp`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-3-2560x1440.webp`
  - `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css`
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs`
  - `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs`
  - `Docs/Handoffs/MultiRack-Simulation-20261211/intro-v3b-autumn/BUILD-HANDOFF.md`
  - `Docs/Handoffs/MultiRack-Simulation-20261211/intro-v3b-autumn/routing-ledger.jsonl`
- Zero changes outside the three allowed path prefixes (`multi.html`, `multi.css`, `main.js`, `tutorial/**`, `panels/**`, `dialogs/**`, `map/**`, `src/Core/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref` all untouched).
- `git diff --check` is clean.

### 5. Hygiene, commit trailers, and routing ledger — **PASS**

- Automated scan over `git diff` and `git log --format=fuller` for `261074a0..8d852831` found zero personal names and zero absolute paths containing an account name.
- Both commits (`81f1f62c9b9d7238b4a7d6d987c04c6dd25653cf` and `8d852831a1ebf7a3c04b2c8f78f080273e7a7f17`) carry `Executed-By: claudeAgent/claude-opus-5-5/high`.
- `Docs/Handoffs/MultiRack-Simulation-20261211/intro-v3b-autumn/routing-ledger.jsonl` exists and validly logs coordinator and builder entries (reviewer entry appended on this review branch).

## Findings

- **Blocker:** None.
- **Major:** None.
- **Minor:** None.
- **Nit (pre-existing, out of scope for this branch):** `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-race.mjs` fails 1 of 15 checks (`Starting Menu: Start Guided Tutorial and the four tiles, no legacy dialog and no pagination`) because the assertion expects `"New Woodland"` while the live Starting Menu tile was renamed to `"Woodland Builder"` in `d5b561b9`. Independently reproduced identically on unmodified base `261074a0ef766c20a7968a56d368b851952671a1` (`failed=1 of 15`, same check). Leaving `run-intro-race.mjs` untouched was appropriate for this scoped task; recommend a separate one-line test update on `integration/2d-sim`.

INTEGRATION DECISION: APPROVE
