# IMPLEMENTATION HANDOFF — UI Redesign Slice 3: Overlays menu, Map Key, More views, Ground / Plant / Spot Clear, utility controls

Builder: Claude Opus 5.5 (Claude Code, T3 Code), implementation sub-agent. Date: 6 December 2026.
Task packet: `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice3/TASK-PACKET.md` (committed before this work).
Design authority: `Docs/Handoffs/MultiRack-Simulation-20261205/ui-blend-design/DESIGN-HANDOFF.md` §3–§6 and the Slice 2 token
system. Slice 2 lessons applied: `ui-redesign-slice2/IMPLEMENTATION-HANDOFF.md` §7 (nothing reported as PASS without a run).

```text
VERDICT
  Work state:  IMPLEMENTED on feat/multi-2d-ui-redesign-slice3-v1, product/test commit e2fe057a (base a1513604 + packet
               4bac72c7). Not pushed, not merged, no PR, no tag. origin/main and origin/integration/2d-sim untouched.
  Gates:       Release build 0 warnings / 0 errors; MODULE-GRAPH PASS (35 modules, 1 script tag); theme PASS 27 checks;
               intro contract checks=128 failed=0; Chapter 2 40 assertions PASS; git diff --check clean.
  Chromium:    Linux Chromium (/usr/bin/chromium, reports Chrome/156.0.8078.79), headless, raw CDP, real mouse/keyboard
               input, on the Release build of the committed HEAD e2fe057a:
               1920x1080 133/133 PASS, 1280x720 133/133 PASS.
  NOT TESTED:  real Windows Microsoft Edge (not available on this host); independent review; Unity; see section 7.
  REPAIR 1:    independent review NEEDS CHANGES (R1 MAJOR, R2-R4 MINOR) repaired in 31c258b6 + a47239e0; Linux Chromium
               183/183 at both sizes; see section 10 and REPAIR-PACKET.md.
  REPAIR 2:    independent re-review NEEDS CHANGES (R5-R8 MINOR) repaired in f1c902cb; Linux Chromium 290/290 at both
               sizes; see section 11 and REPAIR-PACKET.md.
```

## 1. What changed (presentation only)

No forestry, spacing, timber or money arithmetic moved into JavaScript; every number shown still comes from the server.
`src/Core/**` is untouched. No new module, route, package or dependency, so `src/Ui/MultiRoutes.cs` and `SitkaP1.Ui.csproj`
are unchanged. The only new UI state is `state.moistureHidden` (presentation; reset with the session).

### 3.1 Floating Overlays menu (`#overlays-panel`)

- A rounded floating card above the lens bar: 14 px corners, the scheme's floating-bar surface (`--ov-bg`, Mist & Ink
  `rgba(16, 35, 31, .97)`), the Slice 2 5 px blur, 360 px wide at 1920 (320 px at 1280). It lives in `.ov-foot`, which stops
  short of the right-hand panel, so it can never overlap it (measured below).
- **Ground**: a radio group of option cards (None, Light Guide, Undergrowth, Natural Seedlings) plus a **Soil Moisture**
  switch. Each is shown only when the current woodland and lens can draw it, read from what the server sent: Light Guide needs
  the Stage 4 ground readings; Undergrowth and Natural Seedlings also need the ecology cells; Soil Moisture needs moisture
  data in the woodland (custom moisture cells or a non-uniform site) and a lens that draws it (Woodland, Regeneration,
  Habitat — the same rule the map already used). Switching Soil Moisture off removes the zones from the map and the
  `moisture-zones` entry from the lens key (presentation only). The old `<select id="overlay-select">` is kept, hidden, as
  the programmatic hook the older drivers (including the fenced `tests/view25d-slice/**`) use; it stays in step.
- **Scouting**: Show Crop Candidates / Show Habitat Candidates as switches (each with the map's halo colour as a small ring);
  the `< Prev | Next >` stepper appears while either is on (IDs `cand-*` kept).
- **Racks shown**: one Single rack | Adjacent racks switch (`#lane-mode-toggle` kept; `aria-pressed` = single rack; `M` still
  toggles it). A one-rack woodland gets a plain note instead.
- **Badge**: a small cream count on the Overlays button while any overlay draws (ground overlay, Soil Moisture, Crop and
  Habitat candidates); the button's accessible name says how many are on.
- **Dismiss**: `Esc` (focus returns to the Overlays button), a click outside, or the Overlays button again. Overlays and Map
  Key open one at a time. Clicks in the lens bar itself (lens, 2D/2.5D) keep an open card open so its contents follow the lens.

### 3.2 Floating contextual Map Key (`#map-key-panel`)

- Same card family (420 px at 1920, 380 px at 1280). Default: the symbols of the active lens in two columns with their full
  names (Woodland: species crowns, Crop Tree, PENDING, APPROVED, rack boundary; Trees adds Selected tree and Ref · R /
  Comp. 1–5; Regeneration: seedlings, recruits, plant, shelters, spot clear, clear undergrowth, browse). The context line
  reads "Woodland lens symbols" and follows lens switches while the card is open.
- **Show all symbols** (`#legend-toggle`, now a switch with `aria-expanded`) swaps the lens symbols for every symbol with its
  description. The full list (`#legend-panel`, `#legend`) moved inside the card; `#legend-hide` is kept but hidden.
- The rack-boundary sample in the compact key used to render as a black square (unstyled outside `.legend`); it now uses the
  same surround and floor tokens as the full legend.
- The mini-map no longer shrinks and drops its heading when every symbol is shown (that only made room for the old legend
  sheet, which now lives in the card).
- Readable in all four schemes: label and context-line contrast measured ≥ 4.5 : 1 in Mist & Ink, Ink, Charcoal and Spruce.
- `Esc` / outside click / its button close it. "Keys ?" in its header opens the shortcuts card.

### 3.3 More views (Navigator, Trees, Results, Details)

- A segmented strip `Navigator | Trees | Results | Details` (`#more-subtabs`) appears under the tabs whenever one of the four
  is open; the More menu itself is unchanged (Learn and Woodland details… stay there). The strip's buttons are ordinary pane
  buttons, so the tutorial's simplified layout hides the same ones it hides in the menu, and the tutorial's next-action cue
  points at the strip when the player is already inside the More views.
- Newsreader headings (1.55 rem at 1920, 1.25 rem at 1280), Figtree body, rounded 12 px section cards and tables, pill
  buttons. The legacy blue surfaces are gone in every scheme: the Navigator's current rack/tree was `--blue` (`#2c4f70`) and is
  now `--panel-3` with a cream edge; the `?` buttons' blue hover is cream; the Results skip summary's fixed `#142a34` is the
  panel surface. Navigator cycling (`[` `]` and the Prev/Next buttons), the visible-vs-whole-woodland scope tags and all
  wording are unchanged. The Trees table is compacted (species may wrap); its X / Z columns still scroll sideways inside the
  table's own scroll region, as before.

### 3.4 Inspect Cell, Plant, Spot Clear

- Tree-tab card hierarchy: eyebrow, Newsreader title, round × close (the "Exit … mode" words stay as screen-reader text).
- Inspect Cell: the 2.5 m cell as one readout card (light swatch, light word, "2.5 m × 2.5 m", then the readings as rows).
- Plant: the species selector, two-line toggles "Add 8-year shelter — Protects the sapling from browsing" and "Spot-clear
  ~1 m² — 0.564 m ring preview around the point".
- The queue action (Clear undergrowth / Queue to Work Plan / Queue Spot Clear) sits in a fixed foot at the bottom of the panel
  as a butter pill with the existing notes; `#cell-actions` moved below the readings for that reason (IDs unchanged).
- Unchanged behaviour: server results and refusals are rendered by the same code (the run shows the server's own
  `Phase2DuplicateOrder` refusal verbatim); orders are only queued as Pending; Mark → Quote → Approve → Execute is unchanged.

### 3.5 Utility controls

- **Money On/Off**: still `#economy-toggle` in Woodland details; also in Settings & Controls (Starting Menu) while a woodland
  is open, opening the same existing confirmation ("fresh Year-0 session", asks first). Hidden with no woodland open.
- **Keyboard shortcuts**: Settings & Controls → "Keyboard shortcuts ?"; the `?` key opens the card from anywhere — the
  woodland, the blank start and the Starting Menu — but never while typing in a field or while another dialog is open. `Esc`
  closes it (native dialog). It still does nothing during a survey inspection (unchanged).
- **Inspect a real woodland**: a footer link in the Starting Menu. It opens the existing survey catalogue; loading a survey
  closes the menu; if no woodland was open before, leaving the survey returns to the Starting Menu (focus inside it) instead
  of revealing the start-up woodland nobody chose. The three footer links now use 24 px rows (WCAG 2.5.8 target size) instead
  of the 44 px button height they inherited, so the panel keeps its Slice 2 size.

## 2. Measured geometry (Linux Chromium, `logs/verify-<size>.json`, `logs/start-menu-geometry-<size>.json`)

| Part | 1920×1080 | 1280×720 |
|---|---|---|
| Overlays card (Chapter 1, 2 lenses) | 564, 559.6, 360 × 444.4, bottom 1004; 14px, `rgba(16, 35, 31, 0.97)`, `blur(5px)` | 308, 253.2, 320 × 400.8, bottom 654; same radius, surface, blur |
| Lens bar (Chapter 1) | 521.2, 1012, 445.7 × 52 | 298.6, 662, 338.8 × 46 |
| Card bottom vs lens bar top | 1004 ≤ 1012 (8 px gap) | 654 ≤ 662 (8 px gap) |
| Card right vs panel left | 924 ≤ 1504 | 628 ≤ 948 |
| Map Key card (lens symbols) | 534, 732.8, 420 × 271.2 | 278, 412.8, 380 × 241.2 |
| Right-hand panel | 1504, 72, 400 × 992, 22px | 948, 60, 320 × 648, 18px |
| Inspect Cell fixed foot | top 909.5, bottom 1063 (panel bottom 1064) | top 555.5, bottom 707 (panel bottom 708) |
| Plant fixed foot | bottom 1063 (panel 1064) | bottom 707 (panel 708) |
| Starting Menu, fresh (with Inspect link) | 630, 289.3, 660 × 501.5 | 350, 154, 580 × 412 |
| Starting Menu, woodland open (3 links) | 660 × 524.6 (Slice 2 simulation, 2 links at 44 px: 660 × 540.6) | 580 × 431.8 (Slice 2 simulation: 580 × 447.8) |
| Settings & Controls (with Money row) | 660 × 499 | 580 × 412 |
| Page overflow | scrollWidth = 1920 at every probe | scrollWidth = 1280 at every probe |

The fresh Starting Menu is exactly the Slice 2 size (660 × 501.5 and 580 × 412, the figures in the Slice 2 handoff). With a
woodland open it is shorter than Slice 2's own open state, which was measured by a probe-only CSSOM simulation (Inspect link
hidden, footer links at 44 px); it stays above the caption line in both states.

## 3. Gate results (verbatim; `logs/gates-final.log`, run on the committed HEAD)

```text
== 2026-12-06T13:18:45Z HEAD e2fe057a075f9cbe27c015a31d274a5348367cdd branch feat/multi-2d-ui-redesign-slice3-v1
== dotnet 8.0.133
== p0ref
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
== release build
Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:17.13
build-exit=0
== module graph
MODULE-GRAPH PASS: 35 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/vie
module-graph-exit=0
== theme suite
theme-exit=0
ok lines: 27
not ok lines: 0
PASS 27 checks
== intro contract
intro-exit=0
INTRO-CONTRACT-SUMMARY checks=128 failed=0
== chapter2 suite
chapter2-exit=0
ok lines: 40
not ok lines: 0
40 tutorial-planting assertions PASS
== git diff --check (working tree and against the base)
DIFF-CHECK-CLEAN
```

Extra regression witness (not a required gate): `DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh` (Debug build, DOM
stand-in + real server), `logs/ui-smoke-multiarea.log`: `OVERALL: FAIL (298 passed, 4 failed)` — the same count and the
same four IDs as the Slice 2 base (M09 `#ccf-log` symbol, J01/J02 pre-intro boot order, J99 `#area-switch`). Because J99
throws at the stale `#area-switch` lookup, the witness stops before its overlay steps, so it does **not** exercise the
Slice 3 overlay code; it only shows nothing earlier regressed.

## 4. Chromium qualification (exact results)

Driver `scripts/verify.mjs` (raw CDP over Node's global WebSocket; real `Input.dispatchMouseEvent` / `dispatchKeyEvent`),
one fresh Release server per size on a scratch copy of `fixtures/derived/p1d-30m-sitka-adult-v1.sitkap1fx.json` with
isolated `XDG_DATA_HOME` / `XDG_CONFIG_HOME`, one fresh headless Chromium profile per size. Theme switches use the Settings
& Controls select's own `change` event.

```text
1920x1080 SUMMARY {"size":"1920x1080","passed":133,"failed":0}
1280x720  SUMMARY {"size":"1280x720","passed":133,"failed":0}
Browser (CDP Browser.getVersion): Chrome/156.0.8078.79 — the /usr/bin/chromium build on this host, headless
```

All 133 checks, identical at both sizes (names as logged):

1. Served HTML: zero inline `style=`; exactly one `<script>`; viewport size.
2. Starting Menu: Slice 2 size (fresh), centred, Inspect link inside the footer, no overflow; `?` opens the shortcuts card
   (≥ 8 rows) and `Esc` closes it with the menu still open; Money row hidden with no woodland; Settings → Keyboard shortcuts
   opens the card, `Esc` closes it; Inspect a real woodland → catalogue → survey opens and the menu steps aside → leaving the
   survey returns to the Starting Menu with focus inside it.
3. Chapter 1: lens bar = Woodland + Trees. Overlays: opens; above the lens bar; clear of the panel; 14 px; 97% Mist & Ink
   surface; 5 px blur; ground overlays = None, Light Guide, Undergrowth, Natural Seedlings; Soil Moisture not offered (no
   moisture data); no badge; Light Guide on (radio + hidden select hook) and draws ground cells; card stays open; badge 1;
   Crop candidates on; stepper shown; badge 2; Next → "1 / N"; card still open; Prev; Single rack on / Adjacent racks back;
   `Esc` closes and focus returns to the button; reopen; outside click closes; re-click closes; badge persists while overlays
   are on; badge hidden when all off.
4. Map Key: opens above the lens bar, clear of the panel, one card at a time; Woodland symbols (species, Crop Tree, pending,
   approved; no competitor marks); context line names the lens; label contrast ≥ 4.5 in Mist & Ink; Show all symbols shows
   the full list (≥ 16 entries) and hides the lens chips; switch reads on; card fits the window; mini-map keeps its heading;
   switch back; `Esc` closes; outside click closes; stays open across a lens switch and follows it (Trees adds Selected tree
   and Ref · R / Comp. 1–5; context line "Trees lens…"); its button closes it.
5. `?` in the woodland opens the card; `Esc` closes it; `?` typed in the tree-label field does not; `?` with Woodland details
   open does not; Money On/Off present in Woodland details; `Esc` closes Woodland details.
6. Ink, Charcoal, Spruce: Map Key labels and context line ≥ 4.5 : 1; Overlays option names ≥ 4.5 : 1; no overflow.
7. Free Play: five lenses; after Advance Year, More → Navigator shows the strip; panel 400 / 320 px with 22 / 18 px corners;
   for each of Navigator, Trees, Results, Details: opened from the strip, Newsreader heading, Figtree body, **no legacy
   dark-blue surface in Mist & Ink** (computed background and border colours of every visible element scanned; provenance
   pills excluded as semantic chips), no sideways overflow; Navigator Next rack moves the active rack; scope summary and
   "Whole woodland" scope tag present; Results lists the year per rack; no overflow.
8. Chapter 2: lens bar = Woodland + Trees + Regeneration; Regeneration opens on Light Guide (badge 1); Inspect Cell readout
   card (≥ 6 readings, Newsreader title), fixed foot at the panel bottom, butter Clear undergrowth; Plant: draft placed and
   Queue enabled, shelter toggle, spot-clear toggle, species Sessile oak + European beech, fixed foot with butter Queue; queue
   → server result in the panel, Work Plan count rose; second queue at the same point → the server's own refusal shown
   verbatim ("Refused: Plant (nothing queued) · Phase2DuplicateOrder — two orders of one kind name the same point: P2W0004 ·
   Not attempted: Shelter, SpotClear."); Spot Clear: draft, fixed foot, Queue enabled, server result shown; Work Plan stages
   still Mark → Quote → Approve → Execute; Approve offered, Execute not; no overflow.
9. Free Play Regeneration: five lenses; rail = Select Tree, Inspect Cell, Plant, Spot Clear; Inspect Cell readout and fixed
   foot; Plant panel and fixed foot; `Esc` returns to Select Tree.
10. Starting Menu with a woodland open: same width, inside the window, clear of the caption; Money On/Off offered in Settings
    & Controls; Settings page clear of the caption; the Money button opens the existing confirmation; Cancel keeps the
    woodland; no overflow.
11. Soil Moisture (New Woodland → "0.64 ha Mixed Scots Pine & Sitka (Dry Ridge & Moist Slope)"): offered and on by default
    with moisture zones drawn; badge 1; off removes every zone and clears the badge; back on; not offered in the Trees lens;
    no overflow.
12. Zero console errors, uncaught exceptions, CSP violations (`securitypolicyviolation` listener + log), 404 and 5xx. The
    only 4xx in the run is the deliberate duplicate Plant above (`409 …/api/multi/plant/add`); Chromium logs every 4xx as
    "Failed to load resource", so exactly that one line is excepted, by URL, and recorded in the JSON `notes`.

## 5. Files changed

Product (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/`): `multi.html`, `multi.css`, `main.js`, `store.js`,
`map/renderer-svg.js`, `map/minimap.js`, `dialogs/woodland-inspection.js`.
Tests (`Tools/MultiRackSitkaP1Lab/tests/`): `crown-ui/drive-crown-ui.mjs` (collapses the full legend with `#legend-toggle`,
since `#legend-hide` is now hidden), `tutorial-part1-ui/drive-tutorial-part1.mjs` (audits the Overlays and Map Key cards one
at a time, since they no longer open together). Both pass `node --check`; neither was run (waived Edge suites).
Docs: this file. Nothing under `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `src/Core/`, `src/Ui/wwwroot/`,
`src/Ui/multi/map/view25d/` or `tests/view25d-slice/` changed; `MultiRoutes.cs` and `SitkaP1.Ui.csproj` unchanged. LF only;
`multi.css` and `multi.html` keep ending without a trailing LF, as on the base.

## 6. Deviations and decisions to note

- Overlays and Map Key open one at a time, and a click in the lens bar keeps an open card open (so the Map Key follows the
  lens). The packet lists outside click as a dismissal; the lens bar the cards are anchored to is treated as part of the card.
- Soil Moisture is a show/hide switch over the existing lens rule rather than a fourth exclusive ground choice, because the
  map draws moisture alongside the other ground overlays, not instead of them. It is on by default (today's behaviour).
- The overlay count badge counts view aids that draw on the map (ground overlay, Soil Moisture, candidates); the
  Single rack / Adjacent racks view is a view mode and is not counted.
- `?` now works on the blank start and over the Starting Menu as well (guarded as required); it still does nothing in survey
  inspection mode, where all map hotkeys are off.
- `tests/shared/start-menu.mjs` needed no change: `#legend-panel` now sits inside `#map-key-panel`, which its `revealFor()`
  already opens.

## 7. NOT TESTED / known limits

- **Real Windows Microsoft Edge is NOT TESTED.** This host has no Edge binary and no linked Windows environment; the owner
  approved Linux Chromium as the substitute (packet). Nothing here may be reported as an Edge PASS.
- Independent review: not done (this is the builder's handoff).
- Waived suites not run: legacy Edge/Playwright drivers (including the two driver files updated above), Core.Tests,
  Phase1.Save.Tests, Corridors, `tests/view25d-slice/**`, `2d-gate.sh`, `selftest.sh`, Unity.
- The 2.5D Stand view with the new cards open was not screenshot-reviewed; the cards are 2D-DOM overlays and the 2.5D
  adapter (fenced) still toggles `#legend-panel` / `#legend-toggle` the same way, but this is unverified in 2.5D.
- Keyboard-only use beyond the checks above (Esc focus return, `?`, typing guard), screen readers, screens below
  1280 × 720, and the light schemes (Introduction / All Mist, not in the build) were not assessed.
- (Superseded by Repair 1, section 10: at laptop widths both cards now start right of the tutorial card.)
  At 1280 × 720 the Overlays card (400.8 px tall in Chapter 1) overlaps the lower part of the tutorial card while open; it is a
  temporary card drawn on top, and it never overlaps the right-hand panel. The Trees table's X / Z columns need a sideways
  scroll inside the table at both sizes (unchanged behaviour).
- Results were checked after one Advance Year only; long histories were not reviewed.
- The tutorial next-action cue's new path (highlighting the More strip button when a step needs another More view while one
  is already open) is code-reviewed only; no current lesson step reaches it and no run exercised it.

## 8. Evidence (outside the repository: `~/.ccf-orch/evidence/ui-redesign-slice3-20261205/`)

Screenshots (`screenshots/`, 25 per size, `<size>-NN-name.png`): `01-starting-menu`, `02-shortcuts-from-hotkey`,
`03-settings-and-controls-fresh`, `04-inspect-catalogue-from-menu`, `05-inspection-from-menu`, `06-overlays-open`,
`07-overlays-active-badge-stepper`, `08-map-key-mist-ink`, `09-map-key-all-symbols`, `10-map-key-ink`, `11-more-navigator`,
`12-more-trees`, `13-more-history`, `14-more-details`, `15-ground-inspector-chapter2`, `16-plant-chapter2`,
`17-plant-queued`, `18-spot-clear-chapter2`, `19-work-plan-after-planting`, `20-ground-inspector-free-play`,
`21-plant-free-play`, `22-starting-menu-woodland-open`, `23-settings-money`, `24-money-confirmation`,
`25-overlays-soil-moisture`. Exploration shots from development (not qualification): `explore/`.

Logs (`logs/`): `gates-final.log` (required gates on the committed HEAD), `gates-precommit.log`, `verify-1920x1080.json`
and `verify-1280x720.json` (every check with its detail, geometry, notes), `verify-<size>.log` (console output),
`start-menu-geometry-<size>.json`, `ui-smoke-multiarea.log`, `s1920/`, `s1280/` (session info and server stderr).

Scripts (`scripts/`): `session.mjs` (scratch fixture + isolated XDG + Release server + headless Chromium; refuses ports
33767 / 43649 / 46593; stops only its own two processes), `restart.sh` (start/stop one session by its PID file), `cdp.mjs`
(raw CDP client), `flows.mjs` (player flows), `verify.mjs` (qualification), `measure-start.mjs` (Starting Menu geometry),
`gates.sh` (required gates), `explore.mjs` (development screenshots).

## 9. How to re-run

```text
cd <worktree>/Tools/MultiRackSitkaP1Lab
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
node tests/theme/theme.test.mjs
node tests/intro-three-page/check-intro-contract.mjs
node tests/tutorial-planting/chapter2.test.mjs
git diff --check

E=~/.ccf-orch/evidence/ui-redesign-slice3-20261205/scripts
bash $E/restart.sh s1920 1920 1080 && node $E/verify.mjs $E/../logs/s1920 1920x1080 $E/.. ; bash $E/restart.sh s1920 1920 1080 stop
bash $E/restart.sh s1280 1280 720  && node $E/verify.mjs $E/../logs/s1280 1280x720  $E/.. ; bash $E/restart.sh s1280 1280 720 stop
```

`restart.sh` expects the worktree path set inside it (`lab=`); `verify.mjs` prints `SUMMARY {"size":…,"passed":…,"failed":…}`
and writes `logs/verify-<size>.json` and the screenshots.

## 10. Repair after independent review

The independent review (Codex GPT-6.2 Sol, on `8fb69bbf`) returned `INTEGRATION DECISION: NEEDS CHANGES` with one MAJOR finding
and three MINOR findings. All four are fixed on the same branch in two commits:

- `31c258b6`: R1–R4 (`main.js`, `multi.css`, `multi.html`).
- `a47239e0`: R4 follow-up. Tighter laptop legend rows keep the expanded Map Key below the one-line map status pill, which the
  card's new left-anchored position had started to reach.

Finding → fix → evidence table: `REPAIR-PACKET.md`. Not pushed, not merged, no PR, no tag.

### 10.1 What changed

- **R1 (keyboard focus path).** Opening Overlays or Map Key moves focus to the card, a `<section tabindex="-1">` that shows the
  focus ring after a keyboard opening. Each card behaves as if it sat right after its button. With the card open, Tab on the
  button enters the card. Shift+Tab from the card's start returns to the button. Tab past the card's last control moves on to
  whatever follows the button. Esc, re-click and an outside click return focus to the button. An outside click does so when the
  click left focus on the page body, as on the bare map. A click on another control keeps the focus that control took.
  `aria-expanded` is still driven by `setPopup()`.
- **R2 (radio group).** The ground choices use a roving tabindex, so the group is one Tab stop on the checked choice, or on the
  first offered choice if the checked one is not offered. The arrow keys move the selection and wrap, and Home/End jump to the
  ends. All of these go through the existing `setOverlay()`. Soil Moisture stays a separate switch.
- **R3 (Escape layer).** The expanded-legend Escape layer applies only while the Map Key is visible. A dismissed card keeps its
  Show all symbols choice but no longer takes an Escape.
- **R4 (laptop placement).** At 1024–1599 px, both cards start right of the tools rail and tutorial card instead of centring
  on the lens bar. They stay inside `.ov-foot`, above the lens bar and clear of the right-hand panel and mini-map. The
  1920×1080 placement is unchanged.

Files changed by the repair: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js`, `multi.css`, `multi.html`; docs
`REPAIR-PACKET.md` and this section. Nothing else. Presentation only, `src/Core/**` untouched, no new module, route or
dependency. LF only. `multi.css` and `multi.html` still end without a trailing LF, as on the base.

### 10.2 Required gates (verbatim; `logs/gates-repair1.log`, run on the committed repair HEAD)

```text
== 2026-12-06T13:52:00Z HEAD a47239e00ef2fd51c48d44c5254fa956d4a8806f branch feat/multi-2d-ui-redesign-slice3-v1
== dotnet 8.0.133
== p0ref
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
== release build
Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:25.36
build-exit=0
== module graph
MODULE-GRAPH PASS: 35 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/vie
module-graph-exit=0
== theme suite
theme-exit=0
ok lines: 27
not ok lines: 0
PASS 27 checks
== intro contract
intro-exit=0
INTRO-CONTRACT-SUMMARY checks=128 failed=0
== chapter2 suite
chapter2-exit=0
ok lines: 40
not ok lines: 0
40 tutorial-planting assertions PASS
== git diff --check (working tree and against the base)
DIFF-CHECK-CLEAN
```

### 10.3 Linux Chromium (exact results)

The same driver was extended with section "2b", which holds the R1–R4 regression checks. Its run tag `r1` writes new logs and
captures, so the original 50 captures and logs are not overwritten. Each size used a fresh Release server, scratch fixture and
headless profile.

```text
1920x1080 SUMMARY {"size":"1920x1080","passed":183,"failed":0}
1280x720  SUMMARY {"size":"1280x720","passed":183,"failed":0}
Browser (CDP Browser.getVersion): Chrome/156.0.8078.79 (/usr/bin/chromium), headless
```

183 = the original 133 checks, unchanged, plus 50 repair checks: R1 ×14, R2 ×10, R3 ×6, R4 ×20. They are described in
`REPAIR-PACKET.md` and `logs/verify-<size>-r1.json`. The run had zero console errors, exceptions, CSP violations, 404 responses
or 5xx responses. The only 4xx was the deliberate `409 …/api/multi/plant/add` (`Phase2DuplicateOrder`), shown verbatim in the panel.

Discrimination: the same updated probe, run against a disposable Release build of the unrepaired `8fb69bbf` at 1280×720,
gave `92 passed, 24 failed`. It failed for each of R1, R2, R3 and R4, then the driver lost state
(`explore/repair1-baseline/verify-1280x720-base.log`).

Extra witness (not a gate): `DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh` gave
`OVERALL: FAIL (298 passed, 4 failed)` (`logs/ui-smoke-multiarea-r1.log`). These are the same four IDs as the base and the
original candidate: M09, J01, J02 and J99.

### 10.4 New evidence (`~/.ccf-orch/evidence/ui-redesign-slice3-20261205/`)

- Screenshots: 29 per size, `screenshots/<size>-r1-NN-name.png`. The repair captures are `<size>-r1-10-repair-overlays-keyboard-open`,
  `-11-repair-overlays-radio-arrow`, `-12-repair-map-key-all-symbols` and `-13-repair-map-key-compact`. The other 25 are the
  original flows rerun with the repair, numbered 01–09 and 14–29. The original 50 `<size>-NN-*.png` are untouched.
- Logs: `logs/gates-repair1.log`, `logs/verify-<size>-r1.json` / `.log`, `logs/ui-smoke-multiarea-r1.log`; development
  and baseline runs under `explore/repair1-dev/` and `explore/repair1-baseline/`.
- Scripts: `scripts/verify.mjs` takes an optional 4th argument, the run tag, and adds section 2b. `scripts/cdp.mjs` adds arrow,
  Home and End keys and passes modifiers through, which Shift+Tab needs. The pre-repair copies are kept as
  `scripts/verify.v1-original.mjs` and `scripts/cdp.v1-original.mjs`.
- Re-run:
  `bash $E/restart.sh r1s1280 1280 720 && node $E/verify.mjs $E/../logs/r1s1280 1280x720 $E/.. r1; bash $E/restart.sh r1s1280 1280 720 stop`.
  Use the same command for 1920 1080 / 1920x1080.

### 10.5 NOT TESTED / residual risk

- **Real Windows Microsoft Edge is NOT TESTED.** It is not available on this host. The owner-approved Linux Chromium
  substitution applies, and nothing here is an Edge PASS.
- Independent re-review of this repair: not done.
- Screen readers were not assessed. Only the DOM focus order and ARIA attributes were checked.
- Widths 1024–1279 px were not run. There the left-anchored cards narrow to fit between the tutorial card and the panel.
  Screens below 1024 px use the older non-floating layout and were not assessed.
- The top-centre status column can hold multi-line alerts (up to 40vh). A tall open card can still be drawn over a long alert
  there, as before the repair. Only the one-line map status pill is checked.
- When the Overlays card is open and the tutorial card is hidden (Free Play), the card is left-anchored at laptop widths
  rather than centred on the lens bar. This is a deliberate single placement for simplicity.
- The 2.5D Stand view with the cards open, the legacy Edge/Playwright drivers, `tests/view25d-slice/**`, Unity and the other
  waived suites were not run, as in section 7.

## 11. Repair 2 after the independent re-review

The independent re-review of `bfa201cd` (`REREVIEW-SLICE3.md`, review worktree) returned `INTEGRATION DECISION: NEEDS CHANGES`.
R2 and R3 were confirmed FIXED, and R4 was FIXED at the two requested sizes. Four MINOR findings remained: R5 (the rest of
R1's reverse path), R6 and R7 (regressions from Repair 1) and R8 (pre-existing, 1600×900). All four are fixed in one product
commit, `f1c902cb`. Finding → fix → evidence table: `REPAIR-PACKET.md`, "Repair 2". Not pushed, not merged, no PR, no tag.

### 11.1 What changed

- **R5 (reverse Tab into an open card).** `wireFootCardFocus()` in `main.js` adds a capture-phase `keydown` listener for each
  card. While the card is open, Shift+Tab from the control that follows its button moves focus to the card's last control.
  That control is the Map Key button after Overlays, and the first control after the lens bar after the Map Key. It uses the
  same `tabbableIn()` rule as the forward step, so the virtual order is the same both ways: button → card controls → next
  control.
- **R6 (status pill).** The card `max-height` now also subtracts `--s2-pill-row: 2.25rem`, the one-line status pill row under
  the panel top. A taller card scrolls inside. The Map Key footer, which holds the Show all symbols switch and the scale, is
  pinned with `position: sticky` to the card's bottom edge. Its doubled `--ov-bg` background keeps scrolled symbols from showing
  through in the translucent schemes. The Repair 1 laptop row tightening is kept, and its comment is updated.
- **R7 + R8 (placement).** One rule applies from 1024 px up and replaces the 1024–1599 px rule. A card's left edge is
  `max(clear, (100% − card width) / 2)`, so it is centred on the lens bar where that clears the tools rail and tutorial card,
  and otherwise starts just right of them. Its `max-width` stops one card gap short of the mini-map. The new
  `--s2-minimap-w` (200 / 150 px) also sets the mini-map width, replacing the two literal widths. Card widths moved into
  `--pop-w` (360 / 420 px, 320 / 380 px at laptop widths) so the centring term can use them. At 1920×1080 the centred
  term wins, so the cards keep Overlays 564–924 and Map Key 534–954. 1600×900 now uses the left-anchored position (520).
  At 1152×720 the cards narrow to 256 px.

Files changed: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` (+11), `multi.css` (+25 −14). Docs: `REPAIR-PACKET.md`
and this section. `multi.html` is untouched. Presentation only, with no change to `src/Core/**`, no new module, route or
dependency, and LF only.

### 11.2 Required gates (verbatim; `logs/gates-repair2.log`, run on the committed product HEAD)

```text
== 2026-12-06T14:34:08Z HEAD f1c902cbfb6c5463e9d6f0dd7aed306f098082c1 branch feat/multi-2d-ui-redesign-slice3-v1
== dotnet 8.0.133
== p0ref
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
== release build
Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:18.07
build-exit=0
== module graph
MODULE-GRAPH PASS: 35 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/vie
module-graph-exit=0
== theme suite
theme-exit=0
ok lines: 27
not ok lines: 0
PASS 27 checks
== intro contract
intro-exit=0
INTRO-CONTRACT-SUMMARY checks=128 failed=0
== chapter2 suite
chapter2-exit=0
ok lines: 40
not ok lines: 0
40 tutorial-planting assertions PASS
== git diff --check (working tree and against the base)
DIFF-CHECK-CLEAN
```

### 11.3 Linux Chromium (exact results)

Section "2c" of the same driver holds the R5–R8 checks, run with tag `r2`. A fresh Release server, scratch fixture and headless
profile were used for each size. The geometry checks resize the viewport inside each run (1152/1240/1280 × 720,
1600 × 900, 1920 × 1080) and then restore it.

```text
1920x1080 SUMMARY {"size":"1920x1080","passed":290,"failed":0}
1280x720  SUMMARY {"size":"1280x720","passed":290,"failed":0}
Browser (CDP Browser.getVersion): Chrome/156.0.8078.79 (/usr/bin/chromium), headless
```

290 = the 183 Repair 1 checks, unchanged, plus 107 new checks: R5 ×13, R6 ×31, R7 ×37, R8 ×25, and 1 cleanup check.
There were zero console errors, exceptions, CSP violations, 404 responses or 5xx responses. The only 4xx was the deliberate
`409 …/api/multi/plant/add` (`Phase2DuplicateOrder`).

Key measurements (CSS px):

| State | Card | Neighbour | Result |
|---|---|---|---|
| 1280×720 full Map Key + Light Guide / Undergrowth / Natural Seedlings | 394–774 × 112–654 | pill 687.8–896 × 66–93.6 | 0 intersection (was top 76) |
| 1280×720 Overlays / compact / full Map Key | 394–714 / 394–774 / 394–774 | mini-map 786–936 | 0 intersection |
| 1240×720 Overlays / Map Key | 394–714 / 394–738 | mini-map 746–896 | 0 intersection (was 28 px) |
| 1152×720 Overlays / Map Key | 394–650 / 394–650 | mini-map 658–808 | 0 intersection (was 56 / 116 px) |
| 1600×900 Overlays / Map Key | 520–880 / 520–940 | tutorial ends 508, mini-map 968 | 0 intersection (was 404 / 374 start) |
| 1920×1080 Overlays / Map Key | 564–924 / 534–954 | tutorial ends 508, mini-map 1288 | unchanged |

Discrimination: the same probe, run against a disposable Release build of the unrepaired `bfa201cd` at 1280×720, gave
`263 passed, 27 failed`. Every failure was an R5–R8 check, and all 183 earlier checks passed
(`explore/repair2-baseline/verify-1280x720-base.log`).

Extra witness (not a gate): `DOTNET=/usr/bin/dotnet bash tests/ui-smoke-multiarea.sh` gave `OVERALL: FAIL (298 passed, 4 failed)` (`logs/ui-smoke-multiarea-r2.log`). The four IDs are M09, J01, J02 and J99, the same as the base, the original candidate and Repair 1.

### 11.4 New evidence (`~/.ccf-orch/evidence/ui-redesign-slice3-20261205/`)

- Screenshots: 39 per size, `screenshots/<size>-r2-NN-name.png` (78 new; the previous 108 captures are untouched). The
  Repair 2 captures are `-14-r5-overlays-reverse-entry`, `-15-r5-map-key-reverse-entry`, `-16-r6-1280-map-key-all-light-scrolled`,
  `-17-r6-1280-map-key-all-light`, `-18-r7-1152-overlays`, `-19-r7-1152-expanded-map-key`, `-20-r7-1240-overlays`,
  `-21-r7-1240-expanded-map-key`, `-22-r8-1600-overlays` and `-23-r8-1600-expanded-map-key`. The others are the earlier
  flows rerun on `f1c902cb`.
- Logs: `logs/gates-repair2.log`, `logs/verify-<size>-r2.json` / `.log`, `logs/ui-smoke-multiarea-r2.log`, and the baseline
  run under `explore/repair2-baseline/`.
- Scripts: `scripts/verify.mjs` adds section 2c. The Repair 1 probe is kept as `scripts/verify.r1-repair1.mjs`.
  `scripts/r2-measure.mjs` is the exploration script used to measure before writing the checks.
- Re-run:
  `bash $E/restart.sh r2s1280 1280 720 && node $E/verify.mjs $E/../logs/r2s1280 1280x720 $E/.. r2; bash $E/restart.sh r2s1280 1280 720 stop`.
  Use the same command for 1920 1080 / 1920x1080.

### 11.5 NOT TESTED / residual risk

- **Real Windows Microsoft Edge is NOT TESTED.** It is not available on this host, and the owner-approved Linux Chromium
  substitution applies.
- Independent re-review of Repair 2: not done.
- Screen readers were not assessed. Only the DOM focus order and ARIA attributes were checked.
- Widths below 1152 px were not run. The same rule keeps the cards clear of the mini-map there, but they become narrower
  than 256 px. Below 1024 px the older non-floating layout applies.
- Only the one-line status pill row is reserved. A multi-line alert or the temporary Encyclopedia notice in the top-centre
  column can still be taller than that reserved row.
- The pinned Map Key footer has a slightly more opaque background than the rest of the card in the translucent schemes. This
  is intentional so that scrolled symbols do not show through, and it is visible only as a faint tint.
- The 2.5D Stand view with the cards open, the legacy Edge/Playwright drivers, `tests/view25d-slice/**`, Unity and the
  other waived suites were not run, as in section 7.

## 12. Repair 3 after re-review round 3

Re-review round 3 of `3ebbb00f` (`REREVIEW2-SLICE3.md`, review worktree) returned `INTEGRATION DECISION: NEEDS CHANGES`. It
confirmed R6, R7 and R8 FIXED and found two MINOR items. R9 is the rest of R5: Shift+Tab from a card's own button left the open
card. R10 is new: at 1024×720 both cards were 128 px wide with clipped labels. Both are fixed in one product commit,
`dea2a8a1`. Finding → fix → evidence table: `REPAIR-PACKET.md`, "Repair 3". Not pushed, not merged, no PR, no tag.

### 12.1 What changed

- **R9 (Shift+Tab from the button).** In `wireFootCardFocus()` (`main.js`), the button's `keydown` handler now covers both
  directions while its card is open. Tab goes to the card's first control, and Shift+Tab goes to its last control. Both use
  `tabbableIn()`. The handler ignores an event that another handler has already taken. The virtual order is now complete in
  both directions: from the button, Tab enters at the first control and Shift+Tab enters at the last. Shift+Tab from the first
  control returns to the button, and Tab past the last control moves on to the control after the button. Shift+Tab from that
  control re-enters at the last control (R5). Esc, re-click and outside click still close the card, return focus to the
  button and set `aria-expanded="false"`.
- **R10 (1024–1151 px).** One CSS rule in `multi.css`, active only at `(min-width: 1024px) and (max-width: 1151px)` and only
  while a card is open (`.ov-foot:has(.ov-foot-pops > .ov-pop:not([hidden]))`). The mini-map steps aside with
  `display: none`. The card's `max-width` becomes `100% − clear`, which ends at the foot's own edge and so stays clear of
  the right-hand panel. At 1024 the cards are 274 px wide, and at 1100 they are their full laptop widths (320 and 350 px).
  When the card closes, the rule no longer matches and the mini-map is back at once. No script or timer is involved. A
  hidden mini-map has no client rects, so the card focus path skips it. From 1152 px up nothing changes.

Files changed: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` (+7 −4), `multi.css` (+7). Docs: `REPAIR-PACKET.md` and this
section. `multi.html` is untouched. Presentation only, with no change to `src/Core/**`, no new module, route or dependency,
and LF only.

### 12.2 Required gates (verbatim; `logs/gates-repair3.log`, run on the committed product HEAD)

```text
== 2026-12-06T15:20:02Z HEAD dea2a8a152677942f8de002a338221b01aff9120 branch feat/multi-2d-ui-redesign-slice3-v1
== dotnet 8.0.133
== p0ref
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
== release build
Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:24.01
build-exit=0
== module graph
MODULE-GRAPH PASS: 35 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/vie
module-graph-exit=0
== theme suite
theme-exit=0
ok lines: 27
not ok lines: 0
PASS 27 checks
== intro contract
intro-exit=0
INTRO-CONTRACT-SUMMARY checks=128 failed=0
== chapter2 suite
chapter2-exit=0
ok lines: 40
not ok lines: 0
40 tutorial-planting assertions PASS
== git diff --check (working tree and against the base)
DIFF-CHECK-CLEAN
```

### 12.3 Linux Chromium (exact results)

Section "2d" of the same driver holds the R9 and R10 checks, run with tag `r3`. A fresh Release server, scratch fixture and
headless profile were used for each size. The R10 checks resize the viewport inside each run to 1024/1100 × 720, then
1152/1240/1280 × 720, 1600 × 900 and 1920 × 1080, and then restore it.

```text
1920x1080 SUMMARY {"size":"1920x1080","passed":377,"failed":0}
1280x720  SUMMARY {"size":"1280x720","passed":377,"failed":0}
Browser (CDP Browser.getVersion): Chrome/156.0.8078.79 (/usr/bin/chromium), headless
```

377 = the 290 Repair 2 checks, unchanged, plus 87 new checks: R9 ×15, R10 ×71 and 1 cleanup check. The R10 checks are
50 card-state checks at 1024 and 1100, 2 mini-map hit-test checks, 1 real mini-map click, 3 keyboard checks with the
mini-map stepped aside, and 15 placement-unchanged checks. There were zero console errors, exceptions, CSP violations, 404
responses or 5xx responses. The only 4xx was the deliberate `409 …/api/multi/plant/add` (`Phase2DuplicateOrder`).

Key measurements (CSS px, Light Guide active, one-line pill shown):

| State | Card | scroll / client width | Neighbours |
|---|---|---|---|
| 1024×720 Overlays | 394–668 × 221.5–654 | 272 / 272 (was 204 / 126) | tutorial ends 386, panel 692, pill 431.8–640 × 66–93.6 |
| 1024×720 expanded Map Key | 394–668 × 112–654 | 272 / 272 (was 178 / 126) | pill bottom 93.6, lens bar top 662 |
| 1100×720 Overlays / Map Key | 394–714 / 394–744 | 318 / 318, 348 / 348 (was 204 / 202, 216 / 202) | tutorial ends 386, panel 768 |
| 1024 / 1100 cards closed | mini-map 530–680 / 606–756 | n/a | every rack hit-tests to itself |
| 1152 → 1920 | Repair 2 positions | n/a | unchanged, mini-map shown |

Discrimination: the same probe, run against a disposable Release build of the unrepaired `3ebbb00f` at 1280×720, gave
`348 passed, 29 failed`. All failures were R9 (3) and R10 (26) checks. All 290 earlier checks and the 15 placement checks
passed (`explore/repair3-baseline/verify-1280x720-base.log`).

### 12.4 New evidence (`~/.ccf-orch/evidence/ui-redesign-slice3-20261205/`)

- Screenshots: 45 per size, `screenshots/<size>-r3-NN-name.png`. The earlier original, `r1` and `r2` captures are untouched.
  The Repair 3 captures are `-24-r9-overlays-trigger-reverse`, `-25-r9-map-key-trigger-reverse`, `-26-r10-1024-overlays`,
  `-27-r10-1024-expanded-map-key`, `-28-r10-1100-overlays` and `-29-r10-1100-expanded-map-key` (90 new files in all). The others are the earlier flows rerun on `dea2a8a1`.
- Logs: `logs/gates-repair3.log`, `logs/verify-<size>-r3.json` / `.log`, the baseline run under `explore/repair3-baseline/`
  and the development run under `explore/repair3-dev/`.
- Scripts: `scripts/verify.mjs` adds section 2d. The Repair 2 probe is kept as `scripts/verify.r2-repair2.mjs`.
  `scripts/r3-measure.mjs` is the exploration script used to measure 1024/1100/1152/1280 before writing the checks.
- Re-run:
  `bash $E/restart.sh r3s1280 1280 720 && node $E/verify.mjs $E/../logs/r3s1280 1280x720 $E/.. r3; bash $E/restart.sh r3s1280 1280 720 stop`.
  Use the same command for 1920 1080 / 1920x1080.

### 12.5 NOT TESTED / residual risk

- **Real Windows Microsoft Edge is NOT TESTED.** It is not available on this host, and the owner-approved Linux Chromium
  substitution applies.
- Independent re-review of Repair 3: not done.
- Screen readers were not assessed. Only the DOM focus order and ARIA attributes were checked.
- Between 1024 and 1151 px the mini-map cannot be seen or clicked while Overlays or the Map Key is open. Closing the card (Esc,
  its button, or a click on the map) brings it back at once. This is the intended trade-off at narrow widths. It also applies
  when the right-hand panel is collapsed, even though there would then be room for both.
- With a card open, Shift+Tab from the button now enters the card, so reverse Tab alone cycles button → last control → … → first
  control → button. Esc, re-click or forward Tab past the last control leave the card. This is the behaviour the review asked for.
- Only 1024×720 and 1100×720 were measured in the 1024–1151 band. Other widths there were not run, and neither were other
  heights at those widths. Below 1024 px the older non-floating layout applies.
- At 1152×720, which is unchanged from Repair 2 and outside R10, the exploration script saw the expanded Map Key's
  "Clear Undergrowth" label end about 1 px past its row box. It was not a probe check and is not visible in the capture. It is
  noted for the reviewer.
- Only the one-line status pill row is reserved. The 2.5D Stand view with the cards open, the legacy Edge/Playwright drivers,
  `tests/view25d-slice/**`, Unity and the other waived suites were not run, as in section 7.
