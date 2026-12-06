# TASK PACKET — UI Redesign Slice 2: Starting Menu, Floating Layout, Wider Right Panel, Lens/Tutorial Rule

Status: **AUTHORISED — ONE-SHOT IMPLEMENTATION**
Prepared by: coordinator (DeepSeek V4.1 Flash), read-only coordination.
Builder route: Claude Opus 5.5, effort `high` (primary). No substitution unless the primary route is unavailable.

## 1. Authority, base and workspace

- Repository: `https://github.com/jermur788/CCF` (subtree `Tools/MultiRackSitkaP1Lab`).
- Live trunk base: `origin/integration/2d-sim` = `2b2dc8413424ae4c00869b77bc8fb07d2bfa9aea`
  (includes UI Visual Foundation Slice 1: `mist-ink` default, Newsreader + Figtree, Fable's design handoff).
- Protected `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` — must remain untouched.
- Feature branch: `feat/multi-2d-ui-redesign-slice2-v1` (already created; tracks `origin/integration/2d-sim`).
- **Your only writable worktree:**
  `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Redesign-Slice2-20261205`
  (`core.autocrlf=false`, LF only, clean at base, identical to `2b2dc84`).
- Do not touch the main checkout `.../Development/CCF-HP` (it holds unrelated dirty Unity work) or any other worktree.
- `.p0ref/SitkaLab.Core.dll` is already installed with the pinned SHA-256
  `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Do not rebuild it
  (a rebuild under SDK 8.0.134 changes the hash and fails the Core reference check).
- Never edit `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `src/Core/**`,
  `src/Ui/wwwroot/**`, or any of the nine frozen baselines.
- **Parallel-lane fence:** a separate Linux-laptop lane owns
  `src/Ui/multi/map/view25d/**` and `tests/view25d-slice/**`. Do not read-modify-write, reformat, move or
  delete anything under those two paths. Do not run `tests/view25d-slice/**`.

## 2. Read before coding (mandatory)

1. `Docs/Handoffs/MultiRack-Simulation-20261205/ui-blend-design/DESIGN-HANDOFF.md` — read sections 3, 4 and 6
   in full (layout table, top bar, lenses/tools, tutorial, right panel, starting menu, type/shape/colour roles,
   colour tokens, current-code facts).
2. Visually inspect these reference renders (read-only, outside the repo):
   `C:\Users\hp\Documents\CCF-UI-Encyclopedia-Variations-20261205\design-renders\`
   - `blend-main-1920-mist-and-ink.jpg`
   - `blend-main-1280-mist-and-ink.jpg`
   - `blend-start-1920-mist-and-ink.jpg`
   - `blend-workplan-1920-mist-and-ink.jpg`
3. Current code: `src/Ui/multi/multi.html`, `multi.css`, `main.js`, `store.js`, `panels/**`, `tutorial/**`,
   `intro/**`, `MultiRoutes.cs`, `SitkaP1.Ui.csproj`, `src/Ui/PlayerApi.cs` (page policy).

Do not improvise an alternative layout. Fable's blend is the locked blueprint; measurements below come from it.

## 3. Deliverables (locked)

Keep all forestry, spacing, timber and money maths inside `.NET` (`src/Core/**` untouched). All new UI state is
presentation only. CSP `style-src 'self'` must stay clean: **zero `style="..."` attributes** in `multi.html`
(dynamic widths use CSS classes or `element.style.setProperty`, never inline attribute strings). Keep
**exactly one** `<script>` element in `multi.html`. New JS/CSS modules under `src/Ui/multi/` must be added to both
`MultiRoutes.cs` and the `EmbeddedResource` list in `SitkaP1.Ui.csproj`.

### 3.1 Centred Starting Menu (retire `blank-start-prompt` and `tutorial-opening` pop-up)

Replace the bare post-intro screen and the old start-choice pop-up with Fable's centred Starting Menu over the
first introduction painting:

- Panel `660 × 499` at 1920×1080, `580 × 412` at 1280×720; `22 px` / `18 px` corners.
- Headline "Where would you like to begin?"; main butter button (`#F2D472` / `#12302B`)
  **Start Guided Tutorial** with subtitle "Scenario 1 · Transforming a Sitka Plantation".
- Four tiles: **New Woodland**, **Load Saved Woodland**, **Just Show Me the Controls**, **Encyclopedia**.
  Encyclopedia may open a clean, non-blocking "In-Game Encyclopedia — coming in next update" notice (or the
  existing short explanations) for this slice.
- Footer: **Settings & Controls** and **Replay the introduction**. Settings & Controls houses the existing
  colour-scheme switcher (`Mist & Ink`, `Ink`, `Charcoal`, `Spruce`) — move it cleanly out of the top status bar.
- The **Menu** button in the top-left status bar returns to this Starting Menu cleanly (no lost work prompt
  regressions; existing guard rules still apply).
- Intro Page 3 → Starting Menu. "Just Show Me the Controls" opens the controls lesson and the floating layout
  with all lenses visible (Free Play-style control exposure).

### 3.2 Full-screen map and floating rounded bars (delete old stacked chrome)

The map fills the viewport. Everything floats over it:

- **Top-left status pill:** Menu, woodland name (hidden at 1280×720), readings **Year, Cash, Time,
  Avg diameter, Basal area** in plain words. `894 × 46` at 1920×1080; `647 × 42` at 1280×720.
- **Top-right panel-button pill:** Work Plan (live pending badge), History, Learn, Encyclopedia.
  `447 × 46` at 1920 (labels); icons with hover tooltips at 1280 (`196 × 42`).
- **Top-right corner Action button:** butter-yellow **Advance Year** pill with split-menu arrow.
  Menu: **Advance Year** ("All racks · does not execute work") and **Skip to Review · Year 5**
  ("Stops early if the Work Plan is still open"). Preserve existing `advance` behaviour and id.
- **Left tools rail** (under status bar, `14 px` corners, `80 × 174` / `66 × 160`): square icon+label buttons
  **Select Tree**, **Inspect Cell**, plus **Plant** and **Spot Clear** only when the Regeneration lens is active.
  Armed tool = butter yellow (clearly distinct from lenses).
- **Bottom lens pill** (centred on free map space, fully rounded, `741 × 52` / `610 × 46`): neutral cream
  (`#EEF3E6` / `#12302B`) marker for the active lens; **2D Map / 2.5D Stand** switch; **Overlays** button wired to
  the existing overlay / crop / habitat / single-rack toggles; **Map Key** toggle. Preserve `lens-bar` id and
  `data-lens-btn` selectors so tutorial spotlights keep working.
- **Zoom & mini-map pill** beside it (`150 × 52` / `150 × 46`), preserving `woodland-minimap`.
- Preserve `mist-ink` ~97% bar opacity and light blur (`4–6 px`), not the mock-up's 16 px.

### 3.3 Floating right-hand panel (`400 px` desktop / `320 px` laptop) + Work Plan tab

- Right edge, from under the top bar to the foot: `400 px` wide, `22 px` corners, `16 px` margin at 1920×1080;
  `320 px`, `18 px` corners, `12 px` margin at 1280×720. Panel height ≈ full available height (`992` / `648`).
- Three tabs: **Tree**, **Work Plan**, **More** (More houses the existing Navigator, Trees, Results, Details so no
  feature is lost).
- **Tree tab** per Fable §3.5: label (`Crop Tree · Rack 1`), name/ID, species (encyclopedia link), life state;
  3-up Diameter / Height / Crown radius; stem form, crown position, bole; Crop/Habitat designation;
  top-5 competitors with crowding bars (CSS class or JS-set custom property, no inline `style=`); fixed foot with
  `Add N to Fell plan` (butter), `Clear`, and the draft safety note. When marked, the foot shows the
  "N trees are in the Work Plan… View Work Plan" state.
- **Work Plan tab** replaces the old full-screen overlay sheet:
  - state heading + four stage pills **Mark → Quote → Approve → Execute** (always these names);
  - marked trees list preserving per-row **Sell / Keep / Deadwood**, per-row remove, rack grouping and eligible
    Crop Tree pruning controls;
  - live quote: timber volume, contractor cost, timber income, net cash, basal area before → after;
  - fixed foot: **Approve plan** (blue) → **Execute work…** (brown) with the existing confirmation dialog and all
    safety rules: Approve fells nothing, Execute never advances the year.
- Keep element ids used by tutorial/tests where they still exist (`crop-button`, `competition-content`, `add-form`,
  `execute`, `history-open`, `stand-chip`, `advance`, `work-plan` ids). If a control must move or rename, update
  every reference in the same change.

### 3.4 Floating tutorial card + locked owner lens/tutorial rule

- **Tutorial card** (`16 px` corners, beside the tools rail, `400 × 350` / `300 × 369`): chapter & step header,
  segmented progress strip, Newsreader instruction heading, plain note, `Show me how` (unfolds inline + highlights
  target), `Why does this matter?`, status line, one-click **Minimise / Reopen** strip (`384 × 53` / `274 × 53`),
  and the Lessons List (card heading or top-bar `Learn`).
- The woodland map must frame so the card **never overlaps Scenario 1 trees** at 1920×1080 or 1280×720. Keep the
  existing `tutorial-dock` id (or update every reference in the same change).
- **Locked owner rule (overrides Fable's "always 5 lenses") for Scenario 1:**
  - Visible in Scenario 1 Chapter 1: **Woodland**, **Trees**.
  - Visible in Scenario 1 Chapter 2: **Woodland**, **Trees**, **Regeneration** (introduced by the Chapter 2
    `regen-lens` step; keep it hidden in Chapter 1).
  - Hidden throughout Scenario 1: **Harvesting**, **Habitat** — Scenario 1 does not use or teach them.
  - Nothing else may sit on the lens bar unexplained: every visible lens must be actively used and explained by at
    least one Scenario 1 tutorial step (tighten plain-English step guidance where needed).
  - Free Play, "Just Show Me the Controls" and the lessons-list **Show all controls** expose all five lenses.
  - Keyboard number shortcuts must not switch to a hidden lens in Scenario 1.
- Update every highlight target/selector referenced by `tutorial/lessons/**`, `tests/intro-three-page/**`,
  `tests/tutorial-*`, `tests/theme/**`, `tests/ui-redesign/**`, `tests/fullscreen-layout-ui/**`,
  `tests/map-first-lenses-ui/**` and `tests/floating-tutorial-ux/**` so nothing breaks.

## 4. File fence (writable)

- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` except `map/view25d/**`.
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` and `SitkaP1.Ui.csproj` only if you add a module.
- `Tools/MultiRackSitkaP1Lab/tests/**` except `tests/view25d-slice/**`.
- `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice2/**`.
- Anything else is forbidden. Do not delete assets. Do not add packages or dependencies.

## 5. Verification (required, real environment)

Environment facts (verified by the coordinator):

- WSL: `dotnet` 8.0.134 via `DOTNET_ROOT=/home/jer/.dotnet`; pinned SDK range 8.0.133/8.0.134.
- WSL `node` is the Windows binary `C:\Program Files\nodejs\node.exe` — it cannot resolve a package scope over
  the `\\wsl.localhost` UNC root. Static modules that import only `node:` builtins run fine; suites that import
  `src/Ui/multi/*.js` must run from a Windows-side mirror (copy `src/Ui/multi`, `src/Ui/*.cs`,
  `src/Ui/SitkaP1.Ui.csproj` and the test folder to `C:\Users\hp\AppData\Local\Temp\opencode\...` and run
  `node.exe` there). A ready gate script does exactly this: `/home/jer/.ccf-orch/scripts/slice2-gates.sh <worktree> <label>`.
- Microsoft Edge: `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`.
- Proven reuse material (outside the repo, read-only starting point):
  `/home/jer/.ccf-orch/ui-encyclopedia-capture-20261205/scripts/server.sh` (WSL server on an isolated scratch
  fixture copy) and `.../scripts/drive.mjs` (Windows-node CDP driver for headless Edge; real mouse/keyboard input,
  screenshots, console/network capture). Do not install Playwright or any package.

Required gates:

1. `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` → **0 warnings, 0 errors**.
2. `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` → **PASS** (acyclic, all reachable, 1 script tag).
3. `tests/theme/theme.test.mjs`, `tests/intro-three-page/check-intro-contract.mjs`,
   `tests/tutorial-planting/chapter2.test.mjs`, plus every layout/tutorial suite you update → **100% PASS**.
4. Real Windows Microsoft Edge at **1920×1080** and **1280×720** against a real WSL-served build:
   - map canvas full-bleed; floating top/bottom pills;
   - right panel `400 px ±2` / `320 px ±2`, rounded corners, outer gap;
   - zero horizontal overflow;
   - tutorial card does not overlap Scenario 1 trees (probe tree-screen bounds vs card rect);
   - zero console errors, zero CSP violations, zero 404/5xx, zero inline `style=` in served HTML;
   - functional flows: Intro Page 3 → Starting Menu → Start Guided Tutorial → lens visibility rule (unused lenses
     hidden in Chapter 1; every visible lens covered by a tutorial step) → select a Crop Tree → tick competitors →
     Add to Work Plan → Work Plan tab (Mark → Quote → Approve → Execute confirmation) → colour scheme switch via
     Settings & Controls.
5. File fence and cleanliness: diff only inside writable paths (no `view25d`, no `src/Core`); `git diff --check`
   clean; leave no stray server/Edge process. Kill only PIDs you started — **never** machine-wide `taskkill`.
   Leave ports `:33767`, `:43649`, `:46593` untouched.
6. Skip: `Core.Tests`, `Phase1.Save.Tests`, `Corridors`, `tests/view25d-slice/**`, `2d-gate.sh`, `selftest.sh`,
   Unity.

Evidence (outside the repo, required):

- `/home/jer/.ccf-orch/evidence/ui-redesign-slice2-20261205/screenshots/` — real Edge captures at both sizes for:
  Starting Menu, Scenario 1 main view, Work Plan tab, minimised tutorial (8 files, `1920x1080-*.png` /
  `1280x720-*.png`).
- `/home/jer/.ccf-orch/evidence/ui-redesign-slice2-20261205/logs/` — gate logs, geometry JSON, console/network JSON.

## 6. Handoff, commit and stop

- Write `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice2/IMPLEMENTATION-HANDOFF.md` covering: what
  changed; lens visibility matrix and which tutorial step teaches each visible lens; measurements observed at both
  sizes; each gate result verbatim; files changed; anything not verified; screenshot paths.
- Commit on `feat/multi-2d-ui-redesign-slice2-v1` (LF, no CRLF; commit as `CCF Agent <agent@ccf.local>`; do not add a
  personal name anywhere). Push the branch to `origin`.
- **Do not** merge into `integration/2d-sim` or `main`, do not open a PR, do not tag. After the push: stop and report.

## 7. Stop conditions

Stop and report (do not guess, do not widen scope) if: the file fence blocks a required change; the parallel
`view25d` lane's files are needed; a gate cannot run in this environment; storage warnings appear on `C:`; or the
blueprint is materially ambiguous in a way that changes user-visible behaviour.
