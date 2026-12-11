# INDEPENDENT REVIEW — MULTI-2D Stage 1 Playtest Polish, Overlays, Competitors Panel & Roadmap v1.55 (Wave 1, Lane B)

- **Reviewer:** Gemini 4 Neon (independent cross-family reviewer; fresh read-only context; zero edits to candidate source, tests, or feature branch)
- **Review branch:** `review/multi-2d-stage1-playtest-polish-v1` (branched from `d3c0f6ae7cf965fa035018c4fdb271dbfb164a68`)
- **Feature branch:** `origin/feat/multi-2d-stage1-playtest-polish-v1`
- **Candidate code commit:** `4113e60b791af106d7f9e23f840fa21206780619`
- **Candidate handoff HEAD:** `d3c0f6ae7cf965fa035018c4fdb271dbfb164a68`
- **Candidate base (`261074a0`):** `261074a0ef766c20a7968a56d368b851952671a1` (verified `4113e60b^` = `261074a0ef766c20a7968a56d368b851952671a1`)
- **Current `origin/integration/2d-sim`:** `0fb89ca51d4e8a71cfa4599dcc56b425c2afe57e` (expected Wave 1 Lane A movement). Optional mergeability check: `git merge-tree --write-tree 0fb89ca51d4e8a71cfa4599dcc56b425c2afe57e d3c0f6ae7cf965fa035018c4fdb271dbfb164a68` exited `0` (clean conflict-free tree `7c131bc7631af26281714c78805e4d946e3109a1`).
- **Protected `origin/main`:** `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified after `git fetch origin`, untouched)

---

## 1. Findings

**Summary counts:** 0 BLOCKER · 0 MAJOR · 3 MINOR · 2 NIT

| ID | Severity | Location | Finding & Evidence |
|---|---|---|---|
| **F-01** | **MINOR** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1675, 1683, 1701` (wired at `3437-3438`) | **`wireFootCardFocus` suppresses Map Key popup Tab traversal while a candidate overlay is active.** `wireFootCardFocus(toggleId, popupId)` is shared by both `overlays-panel` and `map-key-panel`, and all three listeners return early whenever `candidatesShown()` is true without checking `popupId === 'overlays-panel'`. Because `candidateTabFocus()` (`main.js:1267-1275`) only claims Tab for `'page'`, `'overlays-button'`, and `'overlays-card'` (not `map-key-toggle` / `map-key-panel`), opening Map Key while Crop or Habitat candidates are shown causes Tab from `#map-key-toggle` to skip `#map-key-panel` instead of entering it, and disables Shift+Tab re-entry/wrap for Map Key. Does not affect Overlays Tab cycling, does not trap keyboard users, and does not affect the no-overlay state. Small follow-up fix: gate the early return on `popupId === 'overlays-panel' && candidatesShown()`. |
| **F-02** | **MINOR** | `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs:152-154, 333` | **Untargeted browser driver still asserts removed candidate stepper.** `UC-01` checks for `#cand-prev` and `#cand-next`, and line 333 reads `state.candidateCursor` and `#cand-pos.textContent`, all removed by Requirement 5 (matches builder `HANDOFF.md` O-4 / review brief O-3). Outside this lane's targeted test scope; update in a small follow-up to assert `#overlays-close` and Tab cycling instead. |
| **F-03** | **MINOR** | `Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs:120-125` | **New Stage 1 Step 4 (`overlays`) has no Encyclopedia deep-link mapping yet.** `src/Ui/multi/encyclopedia/links.js` was outside the builder's write fence, so `runner.js` cleanly omits the "Read in the Encyclopedia" link on Step 4 and `encyclopedia.test.mjs` records a self-expiring `NO_TOPIC_YET = new Set(['01-reading-releasing/overlays'])` check (matches `HANDOFF.md` O-1). One-line follow-up: map `'01-reading-releasing/overlays'` to `'woodland-lens'` and remove the exemption. |
| **F-04** | **NIT** | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css:1552, 1584` | **Auxiliary dock rows not bumped.** Every primary text element in `#tutorial-dock` (kicker, Newsreader heading, body paragraphs, *Show me how*, *Why does this matter?*, status line, card buttons, intro summary, minimise toggle, collapsed strip title) increased by +0.1rem (+1.6 px) or +0.12rem (+1.92 px). Only `.tutorial-simplify-row, .tutorial-pause-row` (`0.78rem`) and `.dock-caret` (`0.8rem`) stayed unchanged. |
| **F-05** | **NIT** | `Docs/Handoffs/MultiRack-Simulation-20261211/stage1-playtest-polish/evidence/stage1-polish-full.json` & `.log` | **Log/JSON shot paths reference `/tmp/s1pp-*.png` while committed screenshots are `.jpg`.** Matching basenames exist under `evidence/screenshots/`; zero personal names or `/home/<user>` paths are leaked. |

---

## 2. Requirement-by-requirement rulings (1–8)

| # | Requirement | Ruling | Verified Evidence |
|---|---|---|---|
| **1** | Tutorial card font +1 step; clean fit at 1920×1080 and 1280×720 | **PASS** (NIT F-04) | `multi.css:1544-1595` bumps every primary card text element by +0.1rem (+1.6 px) or +0.12rem (+1.92 px) with unitless proportional line-heights, and replaces the broken `max-height: 100%` with `calc(100vh - var(--s2-rail-top) - var(--s2-foot-h) - 2 * var(--s2-gap))`. Evidence screenshots (`step2-card-1920x1080.jpg`, `step2-card-1280x720.jpg`, `overlays-open-close-button-1280x720.jpg`, `wave1-switch-back-to-crop-1280x720.jpg`) and `stage1-polish-full.json` confirm 0 px scroll on all visited steps at 1920×1080, 0 px scroll on Steps 1–4 and Habitat at 1280×720, and clean internal card scrolling on longer steps (`crop` +25 px, `wave1` +268 px) clear of the lens bar and right-hand panel. Pre-existing minor corner contact with the floating `Reduce crown opacity \| Overhead (T)` pill at 1280×720 was already present on base `261074a0` (confirmed against `base/step2-card-1280x720.jpg`). |
| **2** | Paragraph breaks across all lessons; Step 2 as three paragraphs | **PASS** | `tutorial/runner.js:673-681, 693, 710, 724-743` implements `paragraphsOf(text)` splitting on blank lines (`\n\s*\n`) into DOM-built `<p>` elements (`el('p', ...)`, zero `innerHTML`, zero inline styles), converts `#tutorial-how` to a `<div>` holding `<p>` children with `howTopic` appended to the final paragraph, and flattens `historyTip` via `plainText()`. All lessons with steps (`01-reading-releasing.js`, `02-next-generation.js`, `03-timber-habitat.js`, `controls.js`) were swept (`04-whole-woodland.js` is an empty outline stub). Stage 1 Step 2 (`observe`, `01-reading-releasing.js:84`) is three logical paragraphs: (a) zoom & pan, (b) Woodland lens & ruler, (c) top-left status bar baseline, with forestry meaning intact. Verified by `stage1-polish.test.mjs` (P02, P07, P08) and `stages.test.mjs`. |
| **3** | `+`/`=`/NumpadAdd & `-`/NumpadSubtract zoom with guards; Step 2 copy & removed Woodland-lens line | **PASS** | `store.js:306, 314-315` maps `+`, `=`, `NumpadAdd` to `ZOOM_IN` and `-`, `NumpadSubtract` to `ZOOM_OUT`, returning `null` when `ctrlKey`, `metaKey`, or `altKey` is held. `main.js:3041-3044, 3125-3129` guards on `dialog[open]`, `isTypingContext(event.target)` (`input`, `textarea`, `select`, `option`, `contenteditable`), and stand readiness, then clicks `#zoom-in`/`#zoom-out` when enabled and visible. `store.js:246` documents `+ / -` in `SHORTCUTS`. Step 2 (`01-reading-releasing.js:84-85`) states `+ to zoom in and - to zoom out` and removes `"Make sure the Woodland lens is active"`. Verified by `time-safety-shortcuts.test.mjs` (K05, K05b, H12b) and `stage1-polish.test.mjs` (P02). |
| **4** | Step 3 split into Overlays step + clean renumbering & checks + unclipped badge | **PASS** (MINOR F-03) | Step 3 (`trees`, `01-reading-releasing.js:90-100`) stays focused on inspecting a tree and adds that its five nearby competitors numbered 1 to 5 appear around the tree on the map and in the right-hand panel. New Step 4 (`overlays`, `01-reading-releasing.js:102-111`, `kind: 'read'`, `spotlight: 'overlays'`) takes the Overlays (`G`) & candidate-halos passage, one-at-a-time rule, Tab cycling, and Esc / `×` / outside-click close instructions. All subsequent step IDs, checks, and `baselineFrom: 'wave1'` remain intact across 14 steps. `multi.css:1184-1185` moves the side-tab gold `NEXT` tag inside the tab (`top: 1px; right: 2px; outline-offset: -3px`), eliminating the 8 px vertical clip inside `.side { overflow: hidden }` (verified in `step3-tree-tab-tag-1280x720.jpg`). |
| **5** | Overlays `×`, Esc/outside/re-click, mutually exclusive toggles, Prev/Next removed, Tab/Shift+Tab | **PASS** (MINOR F-01, F-02) | `multi.html:604` adds `#overlays-close` (`×`, `aria-label="Close overlays"`); `multi.css:1929-1932` positions it top-right beside `?`; `main.js:3434-3439` closes the popover and returns focus to `#overlays-toggle`. Esc, outside map click, and re-clicking Overlays remain intact. `store.js:334-337` (`toggledCandidateFilter`) + `main.js:983` enforce strict mutual exclusion between Show Crop and Show Habitat Candidates (store + `aria-pressed` synced). `#cand-stepper`, `#cand-prev`, `#cand-pos`, `#cand-next`, `stepCandidate`, `stepperList`, `labelCandidateStepper`, `state.candidateCursor`, CSS rules, and all tutorial Prev/Next copy are completely removed. `store.js:345-349` (`candidateTabTakesFocus`) + `main.js:1265-1298, 3054-3058` cycle strictly through active candidates on Tab/Shift+Tab from page/Overlays button/open Overlays card without moving focus through popover controls, preserving normal non-trapping Tab behaviour when no overlay is active. Minor Map Key side-effect logged as F-01. |
| **6** | Sequential Step 6 highlight, "one Habitat Tree" wording, explicit switch back to Crop Candidates | **PASS** | `main.js:1915-1925` (`treeReleaseControl`) highlights `#crop-button` → `#competition-content` (5-competitors list) while `draftOf(state.areaId).length === 0` → `#add-button` once ≥1 competitor is ticked (`state.drafts[areaId]` clears on reference change at `main.js:2531-2533`, so `draftOf` strictly reflects the selected Crop Tree; verified in `competitors-panel-1280x720.jpg` and `step-mark-add-highlight-1280x720.jpg`). All Stage 1 copy (`blurb`, `intro`, `habitat` step) uses "one Habitat Tree" / "one tree for wildlife" with zero remaining "1–2 Habitat" / "one or two" forms; `overlays`, `crop`, `habitat`, and `wave1` all note Tab when >1 candidate is shown. Order stays Crop → Habitat → remaining Crop Trees (`wave1`), and `wave1` explicitly prompts switching from Show Habitat Candidates back to Show Crop Candidates in copy (`01-reading-releasing.js:168-169`) and via the live gold cue (`main.js:1977-1978`, verified in `wave1-switch-back-to-crop-1280x720.jpg`). |
| **7** | Competitors panel: all 5 visible without scrolling; exact Stand Inspection colours | **PASS** | `multi.css:1705-1725` tightens Tree tab spacing (including `@media (min-width: 1024px) and (max-height: 820px)`) so ranks 1–5 and `Add to Fell plan` all fit above the fold without scrolling at both 1920×1080 and 1280×720 (verified in `competitors-panel-1920x1080.jpg` and `competitors-panel-1280x720.jpg`). `panels/fell-draft.js:72-74, 120` adds `.strength-strong` / `.strength-moderate` / `.strength-low` while retaining the text words Strong / Moderate / Low. `multi.css:406-409` sets `--rival-strong: #e2603e`, `--rival-moderate: #e9a83b`, `--rival-low: #86c3cc`, verified line-for-line against `src/Ui/multi/map/view25d/turntable.js:422-424` (`RIVAL_CODING`). |
| **8** | Roadmap v1.55 with three parked items in order, nothing else changed | **PASS** | `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` updates only the version header to `v1.55 (Updated 2026-12-11)`, adds the three parked post-Demo 1 additions in exact priority order (lines 83–86) following Locked decisions, and appends one Change Log row (line 132). Zero unrelated edits and zero added personal names. |

### Cross-cutting checks

- **Write fence:** **PASS.** All 18 files in `4113e60b` plus `Docs/Handoffs/MultiRack-Simulation-20261211/stage1-playtest-polish/**` in `d3c0f6ae` are strictly inside the allowed fence. Zero edits to `src/Core/**`, `view25d/turntable*.js`, `geometry.js`, `surround.js`, `candidate-cycling.js`, `wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, or `.p0ref`.
- **`multi.html` scope:** **PASS.** Only `#overlays-close` added (line 604), `#cand-stepper` (`#cand-prev`, `#cand-pos`, `#cand-next`) removed, and the adjacent scouting HTML comment updated.
- **Terminology ("racks"):** **PASS.** Player-facing copy uses "racks" everywhere; zero "lanes" or "areas" for extraction corridors ("basal-area" only).
- **Privacy (no personal names / `/home/<user>` paths added):** **PASS.** Audited full diff (`261074a0..d3c0f6ae`), evidence files, and commit messages/authors (`CCF Agent <agent@ccf.local>`). Zero personal names or `/home/<user>` paths added.
- **CSP / inline styles:** **PASS.** Zero inline `style=` attributes added anywhere; DOM built via `el(...)` with zero `innerHTML`.
- **Learner-readability:** **PASS.** Pure, small, descriptive helpers (`toggledCandidateFilter`, `candidateTabTakesFocus`, `paragraphsOf`, `strengthClass`) with concise non-obvious comments matching existing style.

---

## 3. Rulings on builder open issues (O-1..O-9)

Note: the review brief's shorthand numbers O-3..O-7 correspond to `HANDOFF.md` items O-4..O-8 (because `HANDOFF.md` O-3 covers the three legacy browser drivers). All nine `HANDOFF.md` items are ruled on below.

| HANDOFF ID (Brief ref) | Topic | Blocks integration? | Ruling & Rationale |
|---|---|---|---|
| **O-1** | Missing Encyclopedia topic link for new Step 4 (`overlays`) | **No (MINOR, F-03)** | `encyclopedia/links.js` was outside the write fence. `runner.js` cleanly omits the link and `encyclopedia.test.mjs` enforces a self-expiring exemption (`NO_TOPIC_YET`). Queue a 1-line follow-up. |
| **O-2** (Brief O-2) | Card height cap and internal scroll at 1280×720 | **No** | Definite `max-height` is a clear improvement over base (which overflowed to 968 px over the lens bar). At 1920×1080 zero steps scroll; at 1280×720 Steps 1–4 and Habitat fit without scrolling (Step 2 fits at 0 px spare), and longer steps (`crop` +25 px, `wave1` +268 px) scroll cleanly inside the card while staying clear of neighbouring chrome. |
| **O-3** | Legacy browser drivers (`tutorial-flow-fix`, `floating-tutorial-ux`, `tutorial-playtest-polish`) | **No** | Pre-existing failures on base `261074a0` with identical counts (`8/9`, `12/5`, `0/17`); retired SVG expectations and `--disable-gpu`. Outside targeted scope. |
| **O-4** (Brief O-3) | `tests/view25d-management-graphics/drive-ui-controls.mjs` still expects Prev/Next | **No (MINOR, F-02)** | Confirmed at lines 152–154 and 333. Outside targeted test set; update in a small follow-up to check `#overlays-close` and Tab cycling instead of the removed stepper. |
| **O-5** (Brief O-4) | Tab capture scope while a candidate switch is active | **No** | Capturing Tab from `'page'`, `'overlays-button'`, and `'overlays-card'` while a candidate overlay is active directly meets Requirement 5 without trapping keyboard users in the right-hand panel or other controls; keyboard escape works via `Esc` + `G` (or toggling the switch off). Separate Map Key popup side-effect is tracked as MINOR F-01. |
| **O-6** (Brief O-5) | "New" badge interpreted as the gold `NEXT` tag | **No** | Verified in `multi.css` and screenshots (`step3-tree-tab-tag-1280x720.jpg`): the gold `NEXT` cue is the only badge on the highlighted Tree tab, and its 8 px clip is now 0 px. |
| **O-7** (Brief O-6) | Low strength colour is Stand Inspection teal (`#86c3cc`) | **No** | Directly honours Requirement 7's directive to match Stand Inspection's exact values (`turntable.js:424`). If neutral grey is later desired, update both Stand Inspection and `multi.css` together. |
| **O-8** (Brief O-7) | Sequential release highlight also applies to later waves | **No** | Sharing `treeReleaseControl` across Stage 1, Stage 2, and Stage 4 release steps provides consistent UX and keeps the highlight logic single-sourced. |
| **O-9** | Evidence footprint (~5.3 MB; `/tmp` PNG paths in JSON) | **No (NIT, F-05)** | Reasonable footprint for 21 compressed before/after screenshots and logs; no privacy violations. |

---

## 4. Gate matrix (rerun independently on Linux)

Environment: Linux native, `.NET SDK 8.0.133` (pinned in lab), `node v26.15.0`, `NODE_OPTIONS=--no-warnings`, `.p0ref/SitkaLab.Core.dll` sha256 verified before and after as `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (untracked/gitignored). Ports `:33767`, `:43649`, `:46593` untouched. All commands run from `Tools/MultiRackSitkaP1Lab` (except Git commands from repo root).

| Gate | Command | Result | Counts / Output |
|---|---|---|---|
| **1. UI Release build** | `timeout 180 dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **PASS** | 0 Warning(s), 0 Error(s) |
| **2. Module graph** | `NODE_OPTIONS=--no-warnings timeout 180 node build/2d-gate/module-graph.mjs` | **PASS** | 41 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| **3a. Stage 1 polish tests** | `NODE_OPTIONS=--no-warnings timeout 180 node tests/stage1-playtest-polish/stage1-polish.test.mjs` | **PASS** | 11 passed, 0 failed |
| **3b. Candidate cycling tests** | `NODE_OPTIONS=--no-warnings timeout 180 node tests/candidate-cycling/candidate-cycling.test.mjs` | **PASS** | 76 passed, 0 failed |
| **3c. Time safety & shortcuts tests** | `NODE_OPTIONS=--no-warnings timeout 180 node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | **PASS** | 44 passed, 0 failed |
| **3d. Tutorial S1 50yr tests** | `NODE_OPTIONS=--no-warnings timeout 180 node tests/tutorial-s1-50yr/stages.test.mjs` | **PASS** | 21 assertion groups PASS |
| **3e. Tutorial planting Ch2 tests** | `NODE_OPTIONS=--no-warnings timeout 180 node tests/tutorial-planting/chapter2.test.mjs` | **PASS** | 52 assertions PASS |
| **3f. Encyclopedia tests** | `NODE_OPTIONS=--no-warnings timeout 180 node tests/encyclopedia/encyclopedia.test.mjs` | **PASS** | 29 checks, 0 failed |
| **3g. Extra related Node suites** | `node tests/tutorial-ch3/chapter3.test.mjs`, `playtest-ch1-ch2-fixes/fixes.test.mjs`, `inspect-focus/inspect-focus.test.mjs`, `inspect-stand-clarity/inspect-stand-clarity.test.mjs`, `theme/theme.test.mjs`, `intro-three-page/check-intro-contract.mjs` | **PASS** | 19 groups / PASS / 14 / 44 / 26 / 142 checks (0 failed) |
| **4. Rendered driver (optional)** | `tests/stage1-playtest-polish/drive-stage1-polish.mjs` | **NOT RUN** | Software WebGL2 run took ~48.5 min in builder evidence (`19:58:56Z`–`20:47:27Z`; even `measure` mode took ~9.4 min), exceeding the 180 s per-command timeout. Visually audited committed screenshots (`base/` and `candidate/` at 1920×1080 and 1280×720) and `evidence/stage1-polish-full.json` (96 PASS / 0 FAIL) instead. |
| **5a. Whitespace check** | `git diff --check 261074a0ef766c20a7968a56d368b851952671a1..d3c0f6ae7cf965fa035018c4fdb271dbfb164a68` | **PASS** | Exit 0 (clean) |
| **5b. Fence & mergeability audit** | `git diff --name-status 261074a0..d3c0f6ae` + `git merge-tree --write-tree 0fb89ca5 d3c0f6ae` | **PASS** | 18 code/test/roadmap files + handoff/evidence all inside fence; 0 forbidden paths; clean merge tree (`exit=0`) |
| **Skipped by packet** | `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular`, `test-asset-geometry.mjs`, `2d-gate.sh`, `selftest.sh`, Unity | **NOT RUN** | Skipped per review brief |

---

## 5. What was not verified

- Live re-execution of the headless Chromium rendered driver (`drive-stage1-polish.mjs`), because its SwiftShader software-WebGL2 runtime (~48.5 min full / ~9.4 min measure) exceeds the 180 s timeout; rendered layout, badge positioning, competitor colours, and sequential highlight were verified by inspecting the committed candidate and base screenshots alongside the driver source and JSON measurements.
- Hardware GPU rendering, Edge/Windows, HiDPI scaling (`deviceScaleFactor > 1`), and interactive manual playtesting.
- Rendering of steps after `wave1`, Stages 2–5, Controls lesson, and Encyclopedia quote formatting of multi-paragraph `why` strings (verified statically only).
- Suites explicitly skipped by the review brief (`Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular`, `test-asset-geometry.mjs`, `2d-gate.sh`, `selftest.sh`, Unity).

---

INTEGRATION DECISION: APPROVED
