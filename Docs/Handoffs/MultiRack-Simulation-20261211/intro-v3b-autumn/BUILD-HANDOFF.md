# Intro V3b early-autumn wiring — build handoff

Status: **BUILT AND PUSHED, NOT MERGED.** Feature branch `feat/multi-2d-intro-v3b-autumn-wiring-20261211-v1`.
Not reviewed yet. Unity is not involved (standalone 2D simulator at `Tools/MultiRackSitkaP1Lab`).

| | SHA |
|---|---|
| Base (`origin/integration/2d-sim` at branch time) | `261074a0ef766c20a7968a56d368b851952671a1` |
| `origin/main` (checked, unchanged, not pushed to) | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Feature code commit | `81f1f62c9b9d7238b4a7d6d987c04c6dd25653cf` |
| Feature HEAD | the commit that adds this handoff, directly on top of the code commit |

## What changed

1. **Art.** The page 1–3 intro paintings are replaced by the owner-approved V3b early-autumn WebPs: byte-identical
   copies of `runtime-webp/ccf-intro-page-{1,2,3}-2560x1440.webp` from `CCF-Intro-V3-Autumn-Handoff/` on the Files
   drive (its README status line: revision V3b, OWNER APPROVED 2026-12-11). The rejected V3a copies in that folder's
   archive were not used. The filenames are the same, so routes, embedded resources and `intro.js` are unchanged. The
   page 0 painting is untouched (689346 B, `cba3eb76…1b94`).
2. **Page 0 CSS** (`src/Ui/multi/intro/intro.css`, the owner-approved values from the same README):
   - `.pv .title0` `bottom:12cqw` → `bottom:14cqw` (edited in place, no override left behind).
   - `.pv .title-screen::before` (the title shade) `bottom:2.25cqw` → `bottom:4.25cqw` (edited in place).
   - New `.pv .title-screen .foot0{bottom:2.4cqw}` next to `.pv .foot0{justify-content:flex-end}`: Continue's foot bar
     is lifted 2.4cqw on page 0 only. Pages 1–3 keep `.pv .foot` (bottom 0, height 6cqw) unchanged.
   - The comment above the page 0 block explains the change in plain words.
   - No inline `style=`, no CSP change, no `multi.html`/`multi.css` edit needed.
3. **Tests** (`tests/intro-three-page/`):
   - `check-intro-contract.mjs`: page 1–3 sizes and SHA-256 re-pinned to V3b (page 0 pin unchanged); the existing
     lockup check now expects `bottom:14cqw`; three new checks (142 → 145): title/shade at 14cqw/4.25cqw with no
     12cqw/2.25cqw left in the uncommented CSS; the exact `.pv .title-screen .foot0{bottom:2.4cqw}` rule is present
     (and is the only extra `.foot0` rule); pages 1–3 keep the shared footer (`.pv .foot` bottom 0 / 6cqw, `.pv .foot0`
     has no bottom, and only one `.foot` rule sets a bottom).
   - `run-intro-three-page.mjs`: page 1–3 route byte sizes re-pinned (this runner pins bytes only, as before). Page 0:
     title bottom at 14cqw (was 12cqw); new checks for the shade's used bottom (4.25cqw), the foot bar lifted 2.4cqw,
     and Continue centred 5.4cqw up with its bottom edge at least 3.5cqw clear (was "inside the 6cqw foot bar", which
     the lifted button no longer satisfies). Pages 1–3: a new `sharedFooterChecks` asserts the foot bar is flush with
     the stage bottom, the buttons are centred 3cqw up (bottom edge under 2.5cqw clear), and page 0's Continue sits
     2.4cqw (±2 px) higher than those buttons. 188 → 210 checks (11 more per viewport). All other checks keep their
     intent and code.

## Footprint

| File | Old bytes (V2) | New bytes (V3b) | New KB | Delta | New SHA-256 |
|---|---:|---:|---:|---:|---|
| `art/ccf-intro-page-1-2560x1440.webp` | 527098 | 459434 | 448.7 | −67664 | `4893e4feb95e7f874d2df981b0719aa0dc272ad4b6cfb550f4f5a60b2da47d45` |
| `art/ccf-intro-page-2-2560x1440.webp` | 592166 | 465648 | 454.7 | −126518 | `fbd4ffed8765e378f087fad654a26197fb3b5eae457a0e557ef534e96b809ef3` |
| `art/ccf-intro-page-3-2560x1440.webp` | 526232 | 457026 | 446.3 | −69206 | `c9cb9f3d5039b332885cb17deabc37bd9e6999e7b2cd838619aed4dd8b48dcc5` |
| **WebP total** | 1645496 | 1382108 | 1349.7 | **−263388** | |

Old SHA-256: page 1 `3f874c69…6fe2`, page 2 `ecce89a4…8224`, page 3 `e7a8c5e3…15fd`.

Text files in the code commit: `intro.css` 7922 → 8279 (+357), `check-intro-contract.mjs` 23935 → 25427 (+1492),
`run-intro-three-page.mjs` 32080 → 34682 (+2602). **Net working-tree delta of the code commit: −258937 bytes.** This
handoff folder (two text files) adds a few KB on top. No masters, screenshots or helper scripts were committed.

## Commands and results

Toolchain: `/usr/bin/dotnet` (SDK 8.0.133 via `global.json`), Node on PATH, Playwright Chromium 1223. Run in
`Tools/MultiRackSitkaP1Lab` with `NODE_OPTIONS=--no-warnings DOTNET=/usr/bin/dotnet
CHROME=$HOME/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome`. The gitignored P0 reference `.p0ref` was copied
from a verified worktree (`SitkaLab.Core.dll` SHA-256 `9a99f781…34b3`, unchanged after all runs); it was not rebuilt
and is not committed.

| Command | Base `261074a0` | Feature |
|---|---|---|
| `/usr/bin/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | — | MODULE-GRAPH PASS (41 modules, acyclic) |
| `node tests/intro-three-page/check-intro-contract.mjs` | checks=142 failed=0 | **checks=145 failed=0** |
| `node tests/intro-three-page/run-intro-three-page.mjs <evidenceDir>` | PASS viewports=2 pages=4 checks=188 | **PASS viewports=2 pages=4 checks=210** |
| `node tests/intro-three-page/run-intro-race.mjs` | FAIL failed=1 of 15 | FAIL failed=1 of 15 (same check, pre-existing) |

The browser run covered 1920×1080 and 1280×720, all four screens at each ("four screens … at each of two viewports"
8/8), with zero console errors, zero exceptions, zero CSP violations (log and in-page event), zero 404s, zero
off-origin requests, and no horizontal overflow on any screen. Screenshots were written to a scratch folder under
`/tmp` (not committed). On viewing them, page 0 shows the raised title and Continue clear of the bottom edge, and
page 2 shows the V3b trees with the footer in its usual place.

**Pre-existing race failure (not caused by this change, not fixed here).** `run-intro-race.mjs` check "Starting Menu:
Start Guided Tutorial and the four tiles…" expects the tile list `New Woodland|Load Saved Woodland|…`, but the live
menu reads `Woodland Builder|Load Saved Woodland|Just Show Me the Controls|Encyclopedia` (the tile was renamed by
`d5b561b9`). It fails identically on the unmodified base `261074a0`. The other 14 race checks pass on both. A one-line
test update would fix it, but that is outside this task's intent, so it is left for the owner or coordinator.

`git diff --check origin/integration/2d-sim...HEAD`: clean.

## Mutation check

The old CSS was put back temporarily (title `bottom:12cqw`, shade `bottom:2.25cqw`, the `.title-screen .foot0` rule
removed) and the UI rebuilt:

- `check-intro-contract.mjs`: **checks=145 failed=3**: the lockup string check, the 14cqw/4.25cqw check and the
  lifted-foot-bar check.
- `run-intro-three-page.mjs`: **FAIL failed=14 of 210**: per viewport, page 0 title at 14cqw, shade at 4.25cqw, foot
  bar lifted, Continue position, and "page 0's Continue sits 2.4cqw higher" on pages 1, 2 and 3. The pages 1–3
  flush-footer checks still passed, as expected.

The change was then restored (`intro.css` SHA-256 `9c849d5c…07ae` before and after), rebuilt, and the final results
above were re-run on the restored tree. The mutation was never committed.

## Fence audit

`git diff --name-only origin/integration/2d-sim...HEAD` lists only:

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-{1,2,3}-2560x1440.webp`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css`
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs`
- `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs`
- `Docs/Handoffs/MultiRack-Simulation-20261211/intro-v3b-autumn/{BUILD-HANDOFF.md,routing-ledger.jsonl}`

All of these are inside the allowed paths. Nothing outside the fence was touched, including `multi.html`, `multi.css`,
`main.js`, `intro.js`, routes, the csproj, Core, Unity folders and `Docs/Project/**`. The art handoff folder was only
read.

## Not verified / open

- No independent review yet. The builder wrote the new checks, so a non-author reviewer should look at them.
- Not merged into `integration/2d-sim`, and no PR opened (as instructed).
- Skipped as instructed: Core.Tests, Demo1Rectangular.Tests, Phase1Save.Tests, 2.5D/view25d suites, `selftest.sh`,
  full `2d-gate.sh`, Unity.
- There was no owner visual walk-through in a real (non-headless) browser. The only visual check was viewing the
  headless screenshots.
- Pre-existing `run-intro-race.mjs` Starting Menu tile-name failure (above).
- From the art README, not changed here: page 0 stays more bronze than the early-autumn pages 1–3, by brief.
