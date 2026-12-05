# IMPLEMENTATION HANDOFF — UI Redesign Slice 2: Starting Menu, floating layout, wider right panel, lens/tutorial rule

Builder: Claude Opus 5.5 (Claude Code, T3 Code), implementation sub-agent. Date: 5 December 2026.
Task packet: `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice2/TASK-PACKET.md` (committed with this change).
Blueprint: `Docs/Handoffs/MultiRack-Simulation-20261205/ui-blend-design/DESIGN-HANDOFF.md` §3, §4, §6 and the four
reference renders named in the packet (viewed).

```text
VERDICT
  Work state:  IMPLEMENTED on feat/multi-2d-ui-redesign-slice2-v1 (base 2b2dc8413424ae4c00869b77bc8fb07d2bfa9aea =
               origin/integration/2d-sim). Not merged, no PR, no tag.
  Acceptance:  every required gate PASS (verbatim below); real Microsoft Edge flow 49/49 PASS at 1920x1080 and 49/49 PASS
               at 1280x720 on the same Release build.
  NOT TESTED:  independent review; the Playwright/chromium browser suites I updated (see "Not verified"); Unity.
```

## 1. What changed (presentation only)

No forestry, spacing, timber or money arithmetic moved into JavaScript; `src/Core/**` is untouched. New UI state is
presentation only (`state.lensLimit`, `state.sessionResets`, menu open/closed). No new module, route, package or
dependency; `MultiRoutes.cs` and `SitkaP1.Ui.csproj` are unchanged.

1. **Starting Menu** (`#start-menu`, a full-window `<section>`, not a `<dialog>`, so the New Woodland and Saves dialogs
   open on top of it). Intro Page 3 → Begin → Starting Menu (intro.js dispatches `intro-begin`; main.js opens the menu).
   Backdrop = the first introduction painting (intro.js copies its data: URL to `[data-intro-art-copy="1"]`). Butter
   **Start Guided Tutorial** ("Scenario 1 · Transforming a Sitka Plantation"); tiles **New Woodland** (`#woodland-open`),
   **Load Saved Woodland** (`#saves-open`), **Just Show Me the Controls**, **Encyclopedia** (non-blocking "In-Game
   Encyclopedia — coming in next update" note); footer **Settings & Controls** (holds `#theme-select`, the four schemes,
   plus a keyboard-shortcuts button) and **Replay the introduction**. The status bar's **Menu** returns here; when a
   woodland is open the menu offers **Back to the woodland** (Escape does the same). The menu closes by itself after a
   successful New Woodland or Load (store `resetSessionUiState` increments `state.sessionResets`). The old
   `blank-start-prompt` and the `tutorial-opening` pop-up are deleted; the runner records the choice through
   `chooseOpening(key)` with the unchanged stored keys (`guided`, `controls`, `none`), so saved progress stays valid.
2. **Full-bleed map with floating rounded bars.** `#side` is now absolutely positioned, so `#map-pane` is the whole window.
   Top-left status pill (Menu, woodland name — "Tutorial woodland" for the guided starter, hidden below 1600 px — Year,
   Cash, Time, Avg diameter, Basal area in plain words); top-right panel pill (Work Plan with live pending badge, History,
   Learn, Encyclopedia; icon-only with tooltips below 1600 px); butter **Advance Year** pill (`#advance` kept) with a
   split menu holding **Advance Year** ("All racks · does not execute work") and **Skip to Review · Year N**
   (`#skip-review` kept, moved out of the Woodland details dialog). Left tools rail (`#mode-*` kept; armed tool = butter).
   Bottom lens pill (`#lens-bar` and `data-lens-btn` kept; cream active marker), 2D/2.5D switch, **Overlays** pop-up
   (overlay picker, Crop/Habitat candidates + stepper, single-rack focus, lenses-vs-tools `?`) and **Map Key** pop-up
   (legend bar, full-legend and keys links, scale). Zoom pill (`#map-nav`; pan pad kept in the DOM but not shown, the map
   pans by drag) with the mini-map (`#woodland-minimap`) above it. Old stacked chrome (`.ov-actions`, theme picker in the
   status pill, bottom-left legend stack) removed. Bars use the scheme's `--ov-bg` (Mist & Ink 97%) and a 5 px blur.
   Inline SVG line icons replace emoji glyphs (presentation attributes only; no `style=`).
3. **Floating right-hand panel** 400 px / 22 px corners / 16 px gap (1920×1080) and 320 px / 18 px / 12 px (1280×720),
   full available height (992 / 648). Tabs **Tree**, **Work Plan**, **More** (More menu: Navigator, Trees, Results,
   Details, Learn, Woodland details…). **Tree tab**: label "Crop Tree · Rack 1 · Sitka spruce", name/id, designation chip,
   3-up Diameter / Height / Crown radius, stem form line, Crop/Habitat actions, top-5 competitors with crowding bars
   (width via CSSOM `style.setProperty('--share', …)`, scaled to the largest share shown; shares are the engine's
   `sharePercent`), sticky foot **Add N to Fell plan** (butter) + Clear + "N chosen · draft only. Adding them proposes work.
   Approve and Execute are separate steps."; once trees are queued and nothing new is ticked the foot reads "N trees are in
   the Work Plan. Nothing is cut until you approve and execute." + **View Work Plan**. **Work Plan tab** (replaces the
   full-screen sheet; backdrop, Close button and focus trap removed): state heading ("2 trees marked to fell", "Plan
   approved · N orders", "Work carried out · recorded in History"), stages **Mark → Quote → Approve → Execute**
   (done/now/todo), marked rows as compact cards keeping Sell / Keep / Deadwood and per-row Remove, rack grouping, Prune
   All Eligible Crop Trees, the live quote metrics, fixed foot with Approve (blue) and Execute (brown, existing
   confirmation dialog). Approve fells nothing; Execute never advances the year (both verified in Edge).
4. **Floating tutorial card** beside the rail (`#tutorial-dock` kept): bar "Chapter 1 · Step 6 of 12" (opens the lessons
   list), segmented progress strip, Newsreader instruction, note, Show me how, Why does this matter?, status line;
   one-click minimise to a strip (384×53 / 274×53) and Reopen. Pause this lesson and Show all controls / Simplify again
   moved to the lessons list (Learn). The map is framed so no living-tree crown is under the card, rail or panel:
   `renderer-svg.js` measures the floating groups (status bar, rail, card, panel, lens bar, zoom/mini-map corner) and fits
   the woodland into the free space; minimised at ≥1600 px the map keeps the card's room (nothing jumps), below 1600 px it
   moves into the freed space below the strip.
5. **Locked lens rule.** Lesson data gains `lenses` (and a `chapterLabel`); the runner sets `state.lensLimit` while that
   lesson runs, is not completed and Show all controls is off; main.js hides the other lens buttons, falls back to a
   visible lens if the current one is hidden, and ignores number keys for hidden lenses (announces why).
6. Lesson wording tightened to the new control locations (lens bar at the foot, Overlays, tools rail, Work Plan tab,
   Advance Year menu, status bar names). Woodland and Trees are explicitly taught by Chapter 1 steps `observe` and `trees`.

### Lens visibility matrix

| Context | Woodland | Trees | Regeneration | Harvesting | Habitat | Keys 1–5 |
|---|---|---|---|---|---|---|
| Scenario 1 Chapter 1 (`01-reading-releasing`) | shown | shown | hidden | hidden | hidden | 3/4/5 ignored |
| Scenario 1 Chapter 2 (`02-bringing-on-next-generation`) | shown | shown | shown | hidden | hidden | 4/5 ignored |
| Free Play / New Woodland / Load (no lesson running) | shown | shown | shown | shown | shown | all |
| Just Show Me the Controls (`controls`) | shown | shown | shown | shown | shown | all |
| Show all controls (lessons list) during Ch. 1/2 | shown | shown | shown | shown | shown | all |

| Visible lens | Teaching step |
|---|---|
| Woodland | Chapter 1 `observe` ("Keep Woodland selected in the lens bar at the foot of the map…"; Show me how switches to it) |
| Trees | Chapter 1 `trees` ("Choose Trees in the lens bar at the foot of the map…"; spotlight `lens:trees`) |
| Regeneration | Chapter 2 `regen-lens` ("Choose Regeneration in the lens bar at the foot of the map, or press 3") |

Chapter 2 previously declared no `simplify` and therefore showed all five lenses; it now limits lenses only (no
`simplify` key, so the chapter2 suite's "no simplify flag" check still holds and Plant / Spot Clear stay available).

## 2. Measured geometry (real Edge, from `logs/verify-*.json`)

| Part | 1920×1080 measured (x, y, w × h, radius) | Blueprint | 1280×720 measured | Blueprint |
|---|---|---|---|---|
| Starting Menu panel | 630, 289, 660 × 501.5, 22px | 660 × 499, 22 | 350, 154, 580 × 412, 18px | 580 × 412, 18 |
| Status bar | 16, 14, 928 × 46, pill | 16, 14, 894 × 46 | 12, 10, 664 × 42, pill | 12, 10, 647 × 42 |
| Panel buttons | 1206, 14, 484 × 46 | 1247, 14, 447 × 46 | 915, 10, 176 × 42 (icons) | 887, 10, 196 × 42 |
| Advance Year | 1700, 14, 204 × 46 | 1704, 14, 200 × 46 | 1099, 10, 169 × 42 | 1091, 10, 177 × 42 |
| Tools rail | 16, 76, 80 × 104 (Ch. 1: one tool), 14px | 16, 76, 80 × 174 | 12, 62, 66 × 94, 14px | 12, 62, 66 × 160 |
| Tutorial card | 108, 76, 400 × 416, 16px | 108, 76, 400 × 350 | 86, 62, 300 × 467, 16px | 86, 62, 300 × 369 |
| Tutorial minimised | 108, 76, 384 × 53 | 384 × 53 | 86, 62, 274 × 53 | 274 × 53 |
| Lens bar (Ch. 1, 2 lenses) | 521, 1012, 446 × 52, pill | 374, 1012, 741 × 52 (5 lenses) | 299, 662, 339 × 46 | 163, 662, 610 × 46 |
| Zoom pill | 1350, 1012, 138 × 52 | 1338, 1012, 150 × 52 | 814, 662, 122 × 46 | 786, 662, 150 × 46 |
| Right panel | 1504, 72, 400 × 992, 22px | 1504, 72, 400 × 992 | 948, 60, 320 × 648, 18px | 948, 60, 320 × 648 |
| Map canvas | 0, 0, 1920 × 1080 | full-bleed | 0, 0, 1280 × 720 | full-bleed |
| Woodland drawn | 820 px wide (609–1429) | 790 | 404 px (492 minimised) | 444 (456) |
| Page overflow | scrollWidth 1920 = innerWidth | none | 1280 = 1280 | none |

Differences from the blueprint are content-driven: Cash shows cents ("€12,000.00"), the lens bar holds only the lenses the
chapter shows (two in Chapter 1), the card height follows the step's real text, the rail holds only the tools the lens and
chapter allow. Crowns under the card / rail / panel: 0 / 0 / 0 at every probe (observe, mark, minimised, controls lesson)
at both sizes (252 living crowns probed each time).

## 3. Gate results (verbatim)

Gate script `bash ~/.ccf-orch/scripts/slice2-gates.sh <worktree> builder`, log
`~/.ccf-orch/evidence/ui-redesign-slice2-20261205/logs/builder-20261205T235451Z.log` (run on the final code):

```text
== dotnet 8.0.134
== p0ref
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .../.p0ref/SitkaLab.Core.dll
== release build
Build succeeded.
    0 Warning(s)
    0 Error(s)
build-exit=0
== module graph
MODULE-GRAPH PASS: 34 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[...]
module-graph-exit=0
== static fixture checks (diff --check)
DIFF-CHECK OK
== theme suite
theme-exit=0            (PASS 27 checks)
== intro contract
intro-exit=0
INTRO-CONTRACT-SUMMARY checks=128 failed=0
== chapter2 suite
chapter2-exit=0         (40 tutorial-planting assertions PASS, 0 not ok)
```

Real Edge (headless Microsoft Edge, Windows node CDP driver, real mouse/keyboard input, fresh WSL-served Release build on an
isolated scratch fixture copy and isolated XDG dirs; `logs/verify-1920x1080.json`, `logs/verify-1280x720.json`):

```text
1920x1080 SUMMARY {"passed":49,"failed":0}
1280x720  SUMMARY {"passed":49,"failed":0}
```

Checks include: exact viewport; served HTML has 0 `style=` and exactly 1 `<script>`; Intro Page 3 → Begin → Starting Menu
(size, corners, centred, no dialog open); Settings & Controls switches Mist & Ink → Ink (stored as `ccf-theme`) and back;
Encyclopedia notice; Start Guided Tutorial; Chapter 1 lens bar = Woodland + Trees; keys 3 and 5 ignored, key 2 works; map
full-bleed; panel width/corners/gap; zero horizontal overflow; pills rounded; blur 5 px; no crown under card/rail/panel;
Trees lens by real click; real crown click → Retain as Crop Tree → tick 2 competitors → foot "Add 2 to Fell plan";
crowding bars; Add → Work Plan tab: four stage names, done/done/now/todo, "2 trees marked to fell", Sell/Keep/Deadwood +
Remove, no overlay sheet/backdrop/Close; Approve fells nothing and keeps the year; stages → Execute next; Execute opens the
existing confirmation; Confirm executes, year unchanged, all stages ticked; minimised strip size + no crown under it; Menu →
Starting Menu → Back to the woodland; Advance Year split menu contents; Escape closes it; lessons-list Show all controls →
5 lenses, Simplify again → 2; Chapter 2 → Woodland + Trees + Regeneration, keys 4/5 ignored, Regeneration shows Plant and
Spot Clear; Just Show Me the Controls → 5 lenses; zero console errors, zero uncaught exceptions, zero CSP violations,
zero 404/5xx.

Extra regression witness (not a required gate): `NODE=~/.local/node/bin/node bash tests/ui-smoke-multiarea.sh`
(DOM stand-in + real server), log `logs/ui-smoke-multiarea.log`: `OVERALL: FAIL (298 passed, 4 failed)`. The four
failures are pre-existing staleness, confirmed against the base `multi.html` (`git show 2b2dc84:…`): M09 requires a
`#ccf-log` symbol the base page does not have; J01/J02 expect the pre-intro, pre-blank-start boot order; J99 reads
`#area-switch`, which the base page no longer has. A first run also exposed one real defect of this slice
(`document.addEventListener` missing in the stand-in, J99), fixed with a guard before the final run.

## 4. Files changed

Product (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/`): `multi.html`, `multi.css`, `main.js`, `store.js`,
`intro/intro.js`, `map/renderer-svg.js`, `panels/work-plan.js`, `panels/fell-draft.js`, `panels/inspector.js`,
`panels/time-history.js`, `tutorial/runner.js`, `tutorial/curriculum.js`, `tutorial/lessons/01-reading-releasing.js`,
`tutorial/lessons/02-next-generation.js`, `tutorial/lessons/controls.js`.

Tests (`Tools/MultiRackSitkaP1Lab/tests/`): `theme/theme.test.mjs`, `intro-three-page/check-intro-contract.mjs`,
`intro-three-page/run-intro-three-page.mjs`, `intro-three-page/run-intro-race.mjs`,
`fullscreen-layout-ui/drive-fullscreen-layout.mjs`, `map-first-lenses-ui/drive-map-first-lenses.mjs`,
`floating-tutorial-ux/drive-floating-tutorial.mjs`, `ui-redesign/drive-ui-redesign.mjs`,
`screen-polish-ui/drive-screen-polish.mjs`, `tutorial-part1-ui/drive-tutorial-part1.mjs`,
`tutorial-playtest-polish/drive-tutorial-polish.mjs`, `ui-smoke-multiarea.sh`, `phase1-time-history-ui/drive-step2.mjs`,
`s0c-parity/drive-parity.mjs` (wording pins "Add N to Fell plan", "Skip to Review · Year N"), new
`shared/start-menu.mjs` (helper: close the Starting Menu with "Back to the woodland").

Docs: this file and the task packet. Nothing under `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`,
`src/Core/`, `src/Ui/wwwroot/`, `src/Ui/multi/map/view25d/` or `tests/view25d-slice/` was touched (checked with
`git status`). `MultiRoutes.cs` / `SitkaP1.Ui.csproj` unchanged (no new module). `git diff --check` clean. LF only.

## 5. Not verified / known limits

- **Browser suites updated but not run here:** `tests/intro-three-page/run-intro-*.mjs`, `ui-redesign`, `tutorial-flow-fix`,
  `floating-tutorial-ux`, `screen-polish-ui`, `tutorial-playtest-polish` need Playwright or Linux chromium, which this
  host does not have; `fullscreen-layout-ui`, `map-first-lenses-ui` and `tutorial-part1-ui` have Edge runners but several
  of their phases were already stale before this slice (they never dismiss the painted introduction, or read
  `#tutorial-intro-*` / `.topbar` / `#area-switch`). I updated the assertions this slice affects (selectors, widths,
  overlay → tab gates, start-choice dialog → Starting Menu, moved controls opened through their new containers); each
  file passes `node --check`. Their full pass/fail is **NOT TESTED**. `tutorial-flow-fix` was left as it was (it tests the
  retired paginated intro end to end).
- **Cross-lane impact (fenced, not changed):** `tests/view25d-slice/**` uses `tests/shared/intro-opening.mjs`, which
  closes the painted introduction; after Begin the Starting Menu now covers the page, so those drivers will need to close
  it (for a woodland created through the API before navigation: click `#start-resume`; `tests/shared/start-menu.mjs`
  provides `closeStartMenuToWoodland(cdp)`). The 2.5D canvas now spans the full window under the floating panel. Not run
  (fence).
- 2.5D Stand view, Overlays and Map Key pop-ups were not screenshot-reviewed in Edge (the pop-ups were exercised only by
  the updated suites' code paths); the encyclopedia itself is a placeholder notice by design.
- Pale Mist & Ink ground in 2.5D and on the mini-map, keyboard-only and screen-reader behaviour, screens below 1280×720,
  more than two racks: not assessed.
- No independent review. Unity not involved.

## 6. Evidence (outside the repository)

Screenshots (real Edge, `~/.ccf-orch/evidence/ui-redesign-slice2-20261205/screenshots/`):
`1920x1080-01-starting-menu.png`, `1920x1080-02-scenario1-main.png`, `1920x1080-03-work-plan-tab.png`,
`1920x1080-04-tutorial-minimised.png`, `1280x720-01-starting-menu.png`, `1280x720-02-scenario1-main.png`,
`1280x720-03-work-plan-tab.png`, `1280x720-04-tutorial-minimised.png`.

Logs (`…/logs/`): `builder-20261205T235451Z.log` (gates), `verify-1920x1080.json`, `verify-1280x720.json` (checks,
geometry, console/network/CSP capture), `ui-smoke-multiarea.log`. Scripts used (`…/scripts/`): `server.sh` (adapted copy
of the capture recipe; isolated scratch fixture and XDG; stops only its own PID), `verify.mjs` (adapted CDP driver),
`rebuild-restart.sh`. Edge was started with its own profile directory and stopped by PID/profile; ports 33767, 43649 and
46593 were not used.

Re-run: build Release, `bash scripts/server.sh start <tag>`, start headless Edge with `--remote-debugging-port=<p>`, then
`node scripts/verify.mjs <p> 1920x1080 <tag>` (and `1280x720`).
