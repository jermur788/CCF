# MULTI-2D Stage 1 Playtest Polish, Overlays, Competitors Panel & Roadmap v1.55 — Builder Handoff (Wave 1, Lane B)

- **Branch:** `feat/multi-2d-stage1-playtest-polish-v1` (base `integration/2d-sim` @ `261074a0ef766c20a7968a56d368b851952671a1`)
- **Code commit (candidate):** `4113e60b791af106d7f9e23f840fa21206780619`
- **Handoff commit:** the commit that adds this file and `evidence/` (its SHA is in the push report).
- **Builder:** Claude Opus 5.5. I wrote this work, so I have not reviewed it. It needs a non-author review. It is not merged, and no review branch has been created.
- **Protected refs:** `origin/main` = `bdeb6a32…` and `origin/integration/2d-sim` = `261074a0…`. I did not push to either.

## 1. What changed (by requirement)

| # | Requirement | Change |
|---|---|---|
| 1 | Tutorial card font +1 step | Every text element in `#tutorial-dock` is one step larger: +.1rem (1.6 px) for body text, +.12rem (1.92 px) for the Newsreader heading. Line-heights are unitless, so they grow in proportion. The card now has a fixed maximum height (it previously used `max-height: 100%`, which was ignored inside the auto-height `.ov-left`), so a long step scrolls inside the card body instead of running over the lens bar. Spacing inside the card is slightly tighter so that Step 2 fits without scrolling at 1280×720. |
| 2 | Paragraph breaks | `tutorial/runner.js` has a new `paragraphsOf()`. A blank line (`\n\n`) in `note`, `how`, `why`, the lesson intro or the completion note now starts a new `<p>`, built with DOM calls and no inline styles. `#tutorial-how` is now a `<div>` holding `<p>` elements. I swept every lesson (Stages 1–5, the parked Scenario 2 card, and Controls). Stage 1 was split by hand; elsewhere, 46 more breaks were added at sentence boundaries in blocks longer than about 260 characters with three or more sentences, with no change in meaning. Stage 1 Step 2 is now three paragraphs: (a) zoom & pan, (b) the Woodland lens, (c) the top status bar. To make it fit at 1280×720, two of its phrases were shortened without changing what they say. |
| 3 | Step 2 keyboard zoom | `store.js shortcutAction` maps `+`, `=` and `NumpadAdd` to zoom in and `-` and `NumpadSubtract` to zoom out. The `main.js` `zoom` handler presses the zoom pad's own `#zoom-in` / `#zoom-out` buttons, so a key never zooms past a disabled button. Keys are ignored while typing (the existing `isTypingContext` guard), with Ctrl/Meta/Alt held, and while a dialog is open. The `?` card gains a `+ / -` row. Step 2 copy says "+ to zoom in" and "- to zoom out", and "Make sure the Woodland lens is active" is gone. `view25d/adapter.js` was not touched. |
| 4 | Step 3 split + "New" badge | Step 3 (`trees`) stays about inspecting a tree, and now also says the competitors numbered 1–5 show around the tree on the map and in the right-hand panel. The Overlays (G) and candidate-halo passage is its own new **Step 4 `overlays`** (a Continue step that points at the Overlays button). The badge: the "New" badge on the highlighted Tree info card is the gold next-action tag, which reads **"NEXT"**. The right-hand panel has `overflow: hidden` and the tab row sits on its top edge, so the tag (`top: -9px`) lost 8 px. A highlighted side-panel tab now draws its tag at `top: 1px; right: 2px` and its ring with `outline-offset: -3px`. Measured clip: 8 px → 0 px at both viewports. |
| 5 | Overlays box | Added `#overlays-close` (×, `aria-label="Close overlays"`) to the card header. Esc, an outside click and Overlays-again all still close the card. Show Crop / Show Habitat Candidates are now mutually exclusive: `store.js toggledCandidateFilter` is used by `toggleCandidateFilter`, and G already cycled one kind at a time. The Prev/Next stepper is removed: markup, wiring, `stepCandidate`/`stepperList`/`labelCandidateStepper`, `state.candidateCursor`, CSS, and every mention in the tutorial copy. **Tab:** while a candidate switch is on, Tab / Shift+Tab pressed from the page itself, the Overlays button or anywhere inside the open card steps through the active candidates, and focus never moves through the card's controls. The decision is the pure `store.js candidateTabTakesFocus`, called from `main.js onKeyDown` before the existing map rule. All three foot-card Tab listeners stand aside while a switch is on. From the map, the existing rule (a press on the map first) is unchanged. With both switches off, Tab behaves exactly as before. |
| 6 | Stage 1 flow | `treeReleaseControl`: Crop Tree button first, then `#competition-content` (the five-competitors list) until at least one competitor is ticked, then **Add to Fell plan**. This also applies to the later release waves that share the function. Every "1–2 Habitat Trees" form is now "one Habitat Tree" (prompt, note, blurb, intro). Tab is mentioned wherever more than one candidate shows (Overlays, Crop, Habitat and wave1 steps). wave1 copy explicitly asks the player to switch the overlay from Habitat back to Crop Candidates, and a matching highlight (Overlays, then Show Crop Candidates) shows while Habitat candidates are still on. The order is still Crop → Habitat → remaining Crop Trees. |
| 7 | Competitors panel | The Tree tab is tighter: smaller mark-link heights, competitor heading margins and row gaps everywhere, plus a short-desktop block (`max-height: 820px`) for the heading, readings, rows and Add foot. All 5 ranks now show above the fold at 1920×1080 and 1280×720. The strength labels keep the words **Strong / Moderate / Low** and are coloured with the Stand Inspection values through CSS variables `--rival-strong/-moderate/-low` and classes `.comp-strength.strength-*`; `panels/fell-draft.js` adds the class. |
| 8 | Roadmap v1.54 → v1.55 | Header is now `v1.55 (Updated 2026-12-11)`. A "Parked post-Demo 1 additions" list (3 items, in the required order) follows the existing "Locked decisions" list, and there is one Change Log row. Nothing else changed, and no names were added. |

### Stand Inspection colour sources (cited)
`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js` `RIVAL_CODING`:
- line 422 `Strong: … colour: '#e2603e'` → computed `rgb(226, 96, 62)`
- line 423 `Moderate: … colour: '#e9a83b'` → computed `rgb(233, 168, 59)`
- line 424 `Low: … colour: '#86c3cc'` → computed `rgb(134, 195, 204)`

Low uses the exact Stand Inspection value, a muted teal, because the brief asks for the exact values. The engine's bands match the inspection's (`src/Core/PlayerCompetitionDiagnostics.cs:58`: share < 5 Low, < 10 Moderate, else Strong).

## 2. Tutorial card font sizes (computed in Chromium; before = `261074a0`, after = `4113e60b`)

| Element (selector) | 1920×1080 before | 1920×1080 after | 1280×720 before | 1280×720 after | CSS |
|---|---|---|---|---|---|
| Kicker / bar title (`#tutorial-dock-title`) | 11.52 / 16.704 | 13.12 / 19.024 | 11.52 / 16.704 | 13.12 / 19.024 | .72 → .82rem |
| Heading, Newsreader (`.tutorial-step-prompt`) | 22.72 / 27.264 | 24.64 / 29.568 | 18.88 / 22.656 | 20.80 / 24.960 | 1.42 → 1.54rem (≥1600), 1.18 → 1.30rem (<1600), lh 1.2 |
| Body paragraphs (`.tutorial-step-note`) | 13.76 / 20.64 | 15.36 / 23.04 | 12.80 / 18.56 | 14.40 / 20.88 | .86 → .96rem lh 1.5 (≥1600); .80 → .90rem lh 1.45 (<1600) |
| Show me how (`#tutorial-show-how`) | 13.44 / 19.488 | 15.04 / 21.808 | 13.44 / 19.488 | 15.04 / 21.808 | .84 → .94rem |
| Why does this matter? (summary) | 13.44 / 19.488 | 15.04 / 21.808 | 13.44 / 19.488 | 15.04 / 21.808 | .84 → .94rem |
| Why text (`.tutorial-why > p`) | 13.44 / 19.488 | 15.04 / 21.808 | 13.44 / 19.488 | 15.04 / 21.808 | .84 → .94rem |
| Show me how text (`#tutorial-how p`) | 13.44 / 19.488 | 15.04 / 21.808 | 13.44 / 19.488 | 15.04 / 21.808 | .84 → .94rem |
| Card buttons (Continue, `.actions` buttons) | 13.76 / 19.952 | 15.36 / 22.272 | 13.76 / 19.952 | 15.36 / 22.272 | .86 → .96rem |
| Status / progress line (`.tutorial-check-status`) | 12.80 / 18.56* | 14.40 / 20.88 | 12.80 / 18.56* | 14.40 / 20.88 | .80 → .90rem |
| About this lesson (intro summary) | 12.80 / 18.56 | 14.40 / 20.88 | 12.80 / 18.56 | 14.40 / 20.88 | .80 → .90rem |
| Minimise toggle (`#tutorial-dock-toggle`) | 12.16 / 17.632 | 13.76 / 19.952 | 12.16 / 17.632 | 13.76 / 19.952 | .76 → .86rem |
| Collapsed strip title | .80rem | .90rem | .80rem | .90rem | (CSS only, not rendered in the run) |

Values are font-size / line-height in px. \*The base status line was not on screen during the base measure run (it appears only on action steps), so the before value comes from the base CSS (.8rem × 1.45). The `.tutorial-progress` line is visually hidden (screen-reader only) and unchanged.

**Card fit (as each step appears, how/why closed).** At 1920×1080 every visited step (camera, observe, trees, overlays, crop, habitat, wave1) fits without scrolling. At 1280×720, steps 1–4 and Habitat fit without scrolling. Step 2 fits exactly: body 538/538 px, card bottom 649 against the lens bar at 662. The **Crop step scrolls inside the card by 25 px and wave1 by 268 px.** Every card stays clear of the lens bar, the right-hand panel and the status bar.

On base, the card had no working height cap: Step 2 with how/why open grew to a 968 px bottom in a 720 px viewport and covered the lens bar. See `evidence/base-261074a0-measure.log`.

## 3. New Stage 1 step numbering (14 steps; Stage 2–5 unchanged in count)

| Old # | New # | Step id | Notes |
|---|---|---|---|
| 1 | 1 | `camera` | |
| 2 | 2 | `observe` | three paragraphs; + / - zoom |
| 3 | 3 | `trees` | inspect a tree; competitors 1–5 on map and panel |
| — | **4** | **`overlays`** | **new**: Overlays (G), halos, one-at-a-time, Tab, Esc / × / outside click |
| 4 | 5 | `crop` | |
| 5 | 6 | `competitors` | list highlighted after the Crop mark |
| 6 | 7 | `mark` | list until ≥1 tick, then Add to Fell plan |
| 7 | 8 | `habitat` | one Habitat Tree |
| 8 | 9 | `wave1` | switch back to Crop Candidates first |
| 9 | 10 | `execute1` | |
| 10 | 11 | `advance1` | |
| 11 | 12 | `historyOpen` | |
| 12 | 13 | `growthResponse` | |
| 13 | 14 | `historyFinale` | |

Step ids are stable, so stored progress, `baselineFrom: 'wave1'`, the gold cues and the encyclopedia deep links keep working. The one exception is the new step's deep link (§6, O-1).

## 4. Gate matrix

Linux native: .NET SDK 8.0.133, node v26.15.0, `NODE_OPTIONS=--no-warnings`, Chromium 156.0.8078.79. All runs were from `Tools/MultiRackSitkaP1Lab` on `4113e60b`.

| Gate | Command | Baseline `261074a0` | Candidate `4113e60b` |
|---|---|---|---|
| G1 build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 W / 0 E | **PASS** 0 W / 0 E (`evidence/logs/dotnet-build-release.log`) |
| G2 module graph | `node build/2d-gate/module-graph.mjs` | PASS (41 modules, 1 tag) | **PASS** 41 modules, acyclic, 1 module script tag |
| G3 `tests/tutorial-s1-50yr/stages.test.mjs` | node | 20/20 groups | **PASS 21/21** (+1: paragraphs render as `<p>`) |
| G3 `tests/tutorial-planting/chapter2.test.mjs` | node | 52 PASS | **PASS 52** (Step 2 / Step 3 / Step 4 assertions updated) |
| G3 `tests/tutorial-ch3/chapter3.test.mjs` | node | 19 | **PASS 19** |
| G3 `tests/candidate-cycling/candidate-cycling.test.mjs` | node | 73/0 | **PASS 76/0** (+s1 exclusivity, s2 Tab ownership, s3 stepper removed / × wired) |
| G3 `tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | node | 42/0 | **PASS 44/0** (+K05b zoom keys, +H12b zoom dispatch & guards; K05 list +`zoom`) |
| G3 `tests/inspect-focus/inspect-focus.test.mjs` | node | 14 | **PASS 14** |
| G3 `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | node | 44 | **PASS 44** |
| G3 `tests/playtest-ch1-ch2-fixes/fixes.test.mjs` | node | PASS | **PASS** |
| G3 `tests/encyclopedia/encyclopedia.test.mjs` | node | 29/0 | **PASS 29/0** (Ch1 order +`overlays`; see O-1) |
| G3 `tests/theme/theme.test.mjs`, `tests/intro-three-page/check-intro-contract.mjs` | node | 26 / 142 | **PASS 26 / 142** |
| G3 new `tests/stage1-playtest-polish/stage1-polish.test.mjs` | node | n/a | **PASS 11/0** |
| G4 rendered layout | `node tests/stage1-playtest-polish/drive-stage1-polish.mjs <out>` (software WebGL2, 1920×1080 + 1280×720) | `measure` mode: 13 PASS / 4 FAIL (tag clipped 8 px ×2, ranks 2–5 hidden at 1280; 1920 competitor step hit a driver race, since fixed) | **PASS 96/0** (48 per viewport); zero console / CSP / 404 / 5xx |
| Legacy browser drivers (comparison only) | `tutorial-flow-fix` (single, multi), `floating-tutorial-ux`, `tutorial-playtest-polish` | 8/9, 12/5, 0/17, all FATAL on stale expectations | identical counts 8/9, 12/5, 0/17 (see §6, O-3) |
| G5 fence | `git diff --name-only 261074a0..4113e60b` | — | **PASS**: 18 files, all inside the fence; 0 in `src/Core/**`, `view25d/turntable*.js`, `geometry.js`, `surround.js`, `candidate-cycling.js`, `wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` |
| G5 whitespace | `git diff --check` | — | **PASS** |
| G5 `.p0ref` | `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f781…34b3` | **unchanged** `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (copied, never rebuilt or committed) |
| G5 ports | `ss -ltn` | — | :33767 / :43649 / :46593 never bound by me (servers used ephemeral ports chosen by the UI) |
| G6 skipped by packet | `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular`, `test-asset-geometry.mjs`, `2d-gate.sh`, `selftest.sh`, Unity | — | **NOT RUN** (by packet) |

G4 checks per viewport: stand view drawn; card in viewport and clear of the panel, status bar and lens bar; Step 2 with no scroll; no horizontal overflow; three Step 2 paragraphs; copy checks; `+`/`=`/NumpadAdd/`-`/NumpadSubtract each zoom once; Ctrl chords and typing in a field do not zoom (the field receives `+-`); the Step 3 tag has zero clip; the Step 3/4 copy; "Step 4 of 14"; no stepper; × placement, label, close and focus return; Esc / outside click / Overlays-again close; exclusive switches in both store and `aria-pressed`; Tab ×3 and Shift+Tab with the card open (focus stays on the switch, the selection is always in the active list); Tab from the Overlays button; Tab with both switches off moves focus and selects nothing; 5/5 ranks visible with no scrolling; strength colours exact; list highlight → Add after one tick; one Habitat Tree; wave1 Overlays → Show Crop Candidates highlight; every visited card clear of the lens bar and panel; zero page problems; clean server stop.

## 5. Fence interpretation

- `multi.html`: the brief names `index.html`, but none exists in `src/Ui/multi/`, so I treated `multi.html` as the page meant. The only edits: (1) adding `#overlays-close` to the Overlays header, (2) removing `#cand-stepper` with `#cand-prev`, `#cand-pos` and `#cand-next`, (3) updating the one HTML comment above the candidate switches to describe what remains. `#cand-pos` went because it is inside the stepper wrapper.
- `panels/fell-draft.js` (inside `panels/**`): strength class only.
- `tests/encyclopedia/encyclopedia.test.mjs`: updated because it asserts the Chapter 1 step order (the Step 3 split) and a per-step topic map (O-1).
- `view25d/adapter.js` was not needed; zoom lives in `store.js` / `main.js`.
- The roadmap was the single writer for this change.

## 6. Open issues and residual risks

- **O-1 (follow-up, outside fence):** `encyclopedia/links.js` has no entry for `'01-reading-releasing/overlays'`, so Step 4's "Why does this matter?" shows no "Read in the Encyclopedia" link. The encyclopedia test lists the step in a self-expiring `NO_TOPIC_YET` set, which fails as soon as the mapping exists. Suggested one-line follow-up: `'01-reading-releasing/overlays': 'woodland-lens',`.
- **O-2 (1280×720 card scroll):** at the larger font, the Crop step (+25 px) and wave1 (+268 px) scroll inside the capped card at 1280×720. Other steps not visited by the driver (execute1 onward) may scroll too. Step 2 fits exactly (0 px spare), so a longer Step 2 text would make it scroll. 1920×1080 had no scrolling on any visited step.
- **O-3 (legacy drivers):** `tutorial-flow-fix`, `floating-tutorial-ux` and `tutorial-playtest-polish` fail identically on base and candidate. They expect old step ids, pick trees in the retired SVG map, and use `--disable-gpu`, so the stand never draws. `tutorial-flow-fix` now stops at "waiting for step crop" (it hard-codes `trees → crop`, and Step 4 sits between them) instead of base's later SVG crown-pick failure. Same counts, and neither reaches the gated behaviour. Not repaired (outside the targeted scope).
- **O-4:** `tests/view25d-management-graphics/drive-ui-controls.mjs` still checks for `#cand-prev`, `#cand-next` and `#cand-pos` and will now fail on them. It is outside the targeted test set and was not edited or run.
- **O-5 (Tab ownership):** while a candidate switch is on, focus on the page body, the Overlays button or inside the open card is captured by Tab, as specified. A keyboard user gets out with Esc (closes the card) and G (turns the candidates off), or by clicking elsewhere. If the list is empty or still being read, Tab is still taken and the reason is announced. In the Scenario 1 starter there is only **1 Habitat candidate**, so Habitat Tab re-selects the same tree. The test checks list membership and that focus stays put; it cannot check movement.
- **O-6:** the "New" badge was interpreted as the gold "NEXT" next-action tag, the only badge on that card.
- **O-7:** Low strength is the exact Stand Inspection teal `#86c3cc`. If a neutral grey is wanted instead, both the panel and the inspection should change together.
- **O-8:** the release-highlight sequencing also applies in Stage 2 / Stage 4 waves, which share `treeReleaseControl`.
- **O-9 (evidence footprint):** about 5.3 MB in total. That is 21 JPEG screenshots (16 candidate, 5 base; PNG at quality 78, full frame) plus JSON and logs. The JSON lists the original `/tmp` PNG paths; the committed JPEGs use the same base names.

## 7. What was not verified

- Unity, `Core.Tests`, `Phase1Save.Tests`, `Demo1Rectangular`, `test-asset-geometry.mjs`, `2d-gate.sh` and `selftest.sh` were not run (by packet).
- Real GPU, real Edge, Windows, and HiDPI scaling were not tested. Rendering used headless Chromium with software WebGL2 (ANGLE SwiftShader) at device scale 1.
- Map framing was not measured: I did not compute screen positions of trees under the taller card. Its width is unchanged (400 / 300 px), so the horizontal footprint is the same as base. Screenshots show the racks to the right of the card.
- Steps after wave1, Stages 2–5 and the Controls lesson were not rendered (copy checks are static only). Paragraph rendering is proven on Stage 1 Step 2 in the browser and in the runner stand-in.
- The encyclopedia quote of a multi-paragraph `why` (`main.js openEncyclopediaFromTutorial`) passes the raw string. HTML whitespace collapsing shows it as one line; this was not checked in the browser.
- No owner playtest.

## 8. Diff stat (`git diff --stat 261074a0..4113e60b`)

```
 .../2D_Simulator_Strategic_Roadmap.md              |   8 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js     | 167 ++++---
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css   |  92 +++-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html  |   8 +-
 .../src/Ui/multi/panels/fell-draft.js              |   8 +-
 Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js    |  38 +-
 .../multi/tutorial/lessons/01-reading-releasing.js | 101 ++--
 .../multi/tutorial/lessons/02-next-generation.js   |  34 +-
 .../Ui/multi/tutorial/lessons/03-timber-habitat.js |  18 +-
 .../src/Ui/multi/tutorial/lessons/controls.js      |   6 +-
 .../src/Ui/multi/tutorial/runner.js                |  28 +-
 .../candidate-cycling/candidate-cycling.test.mjs   |  76 +++
 .../tests/encyclopedia/encyclopedia.test.mjs       |  11 +-
 .../stage1-playtest-polish/drive-stage1-polish.mjs | 553 +++++++++++++++++++++
 .../stage1-playtest-polish/stage1-polish.test.mjs  | 180 +++++++
 .../time-safety-shortcuts.test.mjs                 |  54 +-
 .../tests/tutorial-planting/chapter2.test.mjs      |  36 +-
 .../tests/tutorial-s1-50yr/stages.test.mjs         |  45 +-
 18 files changed, 1251 insertions(+), 212 deletions(-)
```

## 9. Reproduce

```
cd <repo>/Tools/MultiRackSitkaP1Lab
# .p0ref/ must be present (gitignored build input, copied, sha256 9a99f781…34b3)
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
export NODE_OPTIONS=--no-warnings
node build/2d-gate/module-graph.mjs
node tests/stage1-playtest-polish/stage1-polish.test.mjs
node tests/tutorial-s1-50yr/stages.test.mjs && node tests/tutorial-planting/chapter2.test.mjs
node tests/candidate-cycling/candidate-cycling.test.mjs && node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
node tests/encyclopedia/encyclopedia.test.mjs
node tests/stage1-playtest-polish/drive-stage1-polish.mjs /tmp/s1pp-evidence          # ~25 min with software WebGL2
node tests/stage1-playtest-polish/drive-stage1-polish.mjs /tmp/s1pp-base measure      # the "before" figures, on a base checkout
```

Manual check in the game: start the guided tutorial and go to Step 2. Press `+` and `-` (zoom changes), then focus a text field and press them again (the field gets the characters and nothing zooms). At Step 3, the gold **NEXT** tag on the Tree tab is whole. At Step 4, open Overlays: there is a × at the top right; Esc, the ×, a click on the map and Overlays-again each close it. Switch Crop on, then Habitat (Crop turns off). With the card open, press Tab: the next candidate is selected and focus stays on the switch. Mark a Crop Tree: the competitor list glows; tick one competitor and the glow moves to Add to Fell plan. At 1280×720, ranks 1–5 and Add are all visible in the Tree tab without scrolling; Strong is red and Moderate is amber.
