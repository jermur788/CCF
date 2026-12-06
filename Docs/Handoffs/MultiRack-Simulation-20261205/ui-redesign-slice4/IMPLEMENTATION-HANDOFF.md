# IMPLEMENTATION HANDOFF — UI Redesign Slice 4: Side-by-Side In-Game Encyclopedia

The original delivery is recorded below. The current candidate and rerun are in [Repair after independent review](#repair-after-independent-review).

Builder: Claude Opus 5.5 (Claude Code, T3 Code), implementation sub-agent. Date: 6 December 2026.
Task packet: `TASK-PACKET.md` (this folder). Engine fact-check: `FACT-CHECK.md` (this folder).
Design authority: `Docs/Handoffs/MultiRack-Simulation-20261205/ui-blend-design/DESIGN-HANDOFF.md` §3.1, §3.7, §3.10, §4, §6.

```text
VERDICT
  Work state:  IMPLEMENTED on feat/multi-2d-ui-redesign-slice4-v1.
               Product/test commit e52d76398e7b62a4bcf551738d9043d5ea395737 (base f2a9ae23), then this docs-only commit.
               Not pushed, not merged, no PR, no tag. origin/main = bdeb6a324acaf4129c10fb0846faac8b64974360 (untouched).
  Gates:       Release build 0 warnings / 0 errors; MODULE-GRAPH PASS (39 modules, 1 script tag); theme PASS 27 checks;
               intro contract checks=128 failed=0; Chapter 2 40 assertions PASS; NEW encyclopedia test checks=24 failed=0;
               git diff --check clean; nothing outside the file fence.
  Browser:     Windows Microsoft Edge, HEADLESS (--headless=new), reports "Edg/158.0.4370.61" (UA HeadlessChrome/158.0.0.0
               ... Edg/158.0.0.0), raw CDP from Windows node, real mouse and keyboard input, Release build of e52d7639:
               1920x1080 69/69 PASS, 1280x720 64/64 PASS.
  NOT TESTED:  headed (visible) Edge, other browsers, screen readers, independent review, a forestry source check of the
               general-knowledge sentences; see section 8.
```

## 1. What changed (presentation and content only)

No forestry, spacing, timber or money arithmetic is in JavaScript; every number on screen still comes from the server, and
the encyclopedia's figures are static copy checked against the engine (FACT-CHECK.md). `src/Core/**` is untouched. No save,
engine field, tutorial progress or woodland state is written by the encyclopedia.

### 1.1 New modules (`src/Ui/multi/encyclopedia/`), each with one `EmbeddedResource` and one route tuple

| Module | Role |
|---|---|
| `topics.js` | Pure data: `DEPTHS`, `CATEGORIES`, panel wording `ENCYCLOPEDIA_TEXT`, and `TOPICS` (5 lens pages + 13 Scenario 1 topics, each with title, category, summary, keywords, three depths and related ids). Imports nothing. |
| `links.js` | Pure data, the single source of truth for cross-references: tutorial step → topic (`TUTORIAL_TOPICS`, all 25 steps of Chapter 1, Chapter 2 and the controls lesson), pinned explanation key → topic (`EXPLANATION_TOPICS`, all 8 `store.js` EXPLANATIONS), species → topic (`SPECIES_TOPICS`), and the guided-chapter discovery rules (`GUIDED_UNLOCKS`). Imports nothing. |
| `discovery.js` | Pure functions over the data: lookups, case-insensitive search on title + keywords, `guidedTopicIds(tutorial)` and `introducedBy()`. No DOM, storage or engine data (the Node test imports it). |
| `panel.js` | The panel: rendering, search, depth switch, "New" badges, Show all topics, Tab containment, open/close and focus return. Browser storage: `ccf-encyclopedia-depth` (preferred depth) and `ccf-encyclopedia-seen` (topics already read, for the badges); both wrapped in try/catch and kept in memory when storage is unavailable. |

### 1.2 The panel

- `<section id="encyclopedia">` (new, after the Starting Menu, outside the regions the menu makes inert). Fixed at the
  right-panel position: `top: var(--s2-panel-top)`, `right/bottom: var(--s2-gap)`, width `--ency-w` 800 px (640 px below
  1600 px), list `--ency-list-w` 268 px (196 px), the panel's 22 px (18 px) corners, `--side-bg` surface, `--ov-edge` border,
  the Slice 2 shadow and 5 px blur. z-index 62, above the Starting Menu (60).
- Header: book icon, Newsreader "Encyclopedia", a scope line ("Scenario 1 · topics appear as you meet them" or "Every topic is
  open"; hidden at 1280), and the Back button worded for the way in: "Back to the Starting Menu", "Back to Step N" (tutorial
  deep link) or "Back to the woodland".
- Left pane: compact search box, topics grouped under Map Lenses / Tree Species / Measurements & Reading the Stand /
  Silviculture & Work Plans (title + one-line summary), butter "NEW" pill on opened-but-unread topics in guided play, and a
  foot ("N more topics appear as you play." + "Show all topics" / "Show only topics met so far") in guided play only. With
  Show all topics, later topics carry a small label naming the chapter that introduces them ("Chapter 2", or "Free Play" for
  the Harvesting and Habitat lenses).
- Right pane: category eyebrow, Newsreader title (2.75 rem / 2.125 rem), the three-part depth switch (number, label and hint;
  hints hidden at 1280) with butter for the chosen depth, an optional quote box ("WHY THIS MATTERS · STEP N" + the step's own
  `why`), the article and "Related topics" pills that jump inside the pane.
- The list (`#ency-topics`) and the article (`#ency-article`) are separate `overflow-y: auto` containers; the page never
  scrolls.
- While open (`body[data-encyclopedia="open"]`): `#side` and `#inspector-toggle` are hidden; the top-centre notices and the
  foot group re-centre on the free map space; the tutorial card folds to its strip and reads "… · Waiting while you read"
  (the player's own minimise choice is not changed; its toggle is hidden meanwhile); at 1280 the zoom pill is hidden (no room
  beside the lens bar) and returns on close; when opened from the Starting Menu, the menu's own panel and caption step aside.
- The map stays drawn and live: `map/renderer-svg.js` treats the open encyclopedia like the right-hand panel when it frames
  the woodland (and keeps callouts clear of it), and lets the woodland use the folded card's space. Measured woodland width
  with the encyclopedia open: 749 px at 1920 × 1080, 437 px at 1280 × 720, no crown under the panel or the tutorial strip.

### 1.3 Ways in (all return focus to the exact control that opened them)

| Way in | Opens | Focus on close |
|---|---|---|
| Starting Menu tile `#start-encyclopedia` | every topic, no badges, "Back to the Starting Menu" | the tile |
| Top bar `#encyclopedia-open` (also closes it; `aria-expanded` kept in step) | guided chapter set or every topic | the button |
| Tutorial card: "Why does this matter?" → "Read “<topic>” in the Encyclopedia" (`[data-encyclopedia-topic]`, new, inside the existing `<details>`) | the mapped topic, step reason quoted, "Back to Step N" | the link (re-found if the card re-rendered) |
| Pinned explanation `#explain-popover` → "More about this" (`#explain-more`, new; shown only when the key maps to a topic) | the mapped topic; the popover closes | the `?` button the explanation belongs to |
| Tree panel species link (`[data-encyclopedia-species]`) | that species page | the link (re-found after an inspector re-render) |

Removed: `#encyclopedia-notice`, `#encyclopedia-notice-close`, `#start-encyclopedia-note`, `showEncyclopediaNotice()` and the
`.encyclopedia-notice` CSS. `#start-encyclopedia` is kept (the intro contract checks it).

### 1.4 Keyboard

- Focus moves into the panel on open: the search box, or the article title when a specific topic was requested.
- Tab and Shift+Tab cycle inside the open panel wherever focus was (a document-level capture handler; a click on the live
  map beside it does not let Tab escape). Not while a native dialog is open.
- Esc closes the panel and returns focus to the opener. While the panel is open every other page shortcut (1–5, [ ], H, W,
  M, T, ?) is ignored, so typing "1", "2" or "?" in the search box only types (`main.js` `onKeyDown`, first branch).
- Enter in the search box opens the first match.
- The top-bar Work Plan, History, Learn, Menu and the tutorial card's lessons heading close the encyclopedia first.

### 1.5 Progressive discovery (from the tutorial's own progress, read-only)

`tutorial/runner.js` gains `tutorialDiscoveryState()`, a copy of the running lesson's `{ lessonId, activeStepId,
completedStepIds, completed }` that reads the stored entry without creating one. `discovery.guidedTopicIds()` turns it into the
opened set; a step's topics open once the step is active or completed.

| Situation | Topics listed |
|---|---|
| Chapter 1 start | Woodland Lens, Trees Lens, CCF, Extraction Racks, Sitka Spruce, Crop Trees, Crown Thinning & Competition, Average Diameter (DBH), Basal Area, Work Plans (10) |
| Chapter 1 `habitat` step reached | + Habitat Trees & Deadwood |
| Chapter 1 `competitors` step reached | + Stand Stability & Wind (first step that warns about a wind-prone hole) |
| Chapter 2 (any step) | all of Chapter 1 + Regeneration Lens, Sessile Oak, European Beech, Planting & Shelters, Habitat Trees (16) |
| Show all topics (guided) | all 18; tutorial progress byte-identical (checked in the browser) |
| Free Play / paused lesson / "start without guidance" / Just Show Me the Controls / Starting Menu | all 18, no badges, no foot |

"New" = opened in the guided chapter and not yet read in this browser. Reading a topic clears its badge at once and for later
openings (`ccf-encyclopedia-seen`).

### 1.6 Content

18 entries × 3 depths, UK English. Everyday is 2–3 sentences (tested). Practical gives the tutorial's teaching ranges, labelled
as guidance, plus trade-offs and what to watch. Technical uses only engine behaviour recorded in FACT-CHECK.md: the light-index
tables for seedlings, oak and beech; undergrowth, browsing, shelter and spot-clear rules; the crowding-score formula, ranking,
shares and growth multiplier; the exposure-score factors and bands, with the plain statement that there is no fixed
slenderness cut-off and that storms are off in the tutorial woodland; basal area as a reported summary that sets no target and
does not decide regeneration; the tutorial woodland's 4 m tree-free rack strip; what is not modelled (rutting, soil damage).
No citations, no "to be confirmed", no calibration tags or engine code names (tested against 29 patterns).

### 1.7 Decisions and deviations to review

1. **Habitat Trees opens in Chapter 1 at its `habitat` step**, not first in Chapter 2: that step asks the player to designate
   a Habitat Tree, so a locked page there would contradict the lesson. Chapter 2 still includes it. CCF opens at Chapter 1
   start (the brief's list is "at least").
2. **Species without a page** (Scots pine, downy birch, common alder) are now plain text in the Tree panel instead of a link
   to the old notice.
3. **All page shortcuts pause while the encyclopedia is open**, not only while typing (stricter than asked; Esc still works).
4. **"New" at chapter start**: every opened-but-unread topic is marked, so a fresh Chapter 1 shows up to ten badges.
5. **Show all topics is not remembered** between openings or reloads (a viewing choice for the moment).
6. **The tutorial card folds while reading** and the 1280 zoom pill hides while reading; both come back on close.
7. The "More about this" link text matches the brief; the tutorial's existing `?` trigger whose accessible name is also "More
   about this" is unchanged.

## 2. Measured geometry (Edge, Release build of e52d7639)

| | 1920 × 1080 | 1280 × 720 |
|---|---|---|
| Encyclopedia (x, y, w × h) | 1104, 72, 800 × 992 | 628, 60, 640 × 648 |
| Topic list / article width | 268 / 530 | 196 / 442 |
| Corner radius; gap to right and bottom edges | 22 px; 16 / 16 | 18 px; 12 / 12 |
| Woodland drawn beside it (left – right) | 258 – 1007 px (749 px) | 167 – 605 px (437 px) |
| Crowns under the panel / under the tutorial strip | 0 / 0 | 0 / 0 |
| `document.documentElement.scrollWidth` | 1920 (= viewport) | 1280 (= viewport) |
| Lens bar (Chapter 1: two lenses) / zoom pill | 321–767 / 950–1088 (clear of 1104) | 139–478 / hidden while open |
| Tutorial card folded to its strip | 108, 76, 384 × 53 | 86, 62, 274 × 53 |

## 3. Gate results (verbatim tails, run on HEAD e52d7639, log `logs/gates-HEAD.txt`)

```text
== HEAD e52d76398e7b62a4bcf551738d9043d5ea395737  status lines: 0
== .p0ref sha256: 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
== 1. dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)
== 2. node build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[...]
== 3a. node tests/theme/theme.test.mjs
PASS 27 checks
== 3b. node tests/intro-three-page/check-intro-contract.mjs
INTRO-CONTRACT-SUMMARY checks=128 failed=0
== 3c. node tests/tutorial-planting/chapter2.test.mjs
40 tutorial-planting assertions PASS
== 4. node tests/encyclopedia/encyclopedia.test.mjs
ENCYCLOPEDIA-TEST-SUMMARY checks=24 failed=0
== 5a. git diff --check f2a9ae23..HEAD
diff-check clean
== outside fence:
(none)
== forbidden subpaths touched:
(none)
== modes of new files:
      7 100644
== inline style attributes in multi.html: 0  script tags: 1
== CR / BOM in changed files:
(end)
== dynamic import in new modules: discovery.js:0 links.js:0 panel.js:0 topics.js:0
== origin/main: bdeb6a324acaf4129c10fb0846faac8b64974360
```

`tests/encyclopedia/encyclopedia.test.mjs` (24 checks): 5 lens pages and the 13 core topics with the brief's titles (18
exactly); four valid categories; non-empty Everyday / Practical / Technical, Everyday 2–3 sentences; 29 forbidden patterns
absent (Guardrail 7 strings, `Hegyi`, `PAR`, `calibrat`, provenance tags, decision ids, "to be confirmed"); no web addresses or
citation-style references; UK spellings; no "above/over 80/100" or "80–100" H/D thresholds; every related id resolves; every
EXPLANATIONS key and every tutorial step maps to an existing topic; species mapping and prototype-key safety; the Chapter 1
start / step / Chapter 2 / free-play sets; every deep link points at an already-open topic; discovery does not mutate its
input; search by title, keyword and case; one route and one EmbeddedResource per module; `topics.js` and `links.js` are pure
data.

### 3.1 Other suites run (not required gates)

| Suite | Result on HEAD | Reading |
|---|---|---|
| `tests/ui-smoke.sh` (legacy page + stand-in) | 250 passed, 4 failed: L01, L02, L06 (one-column grid of the legacy `wwwroot/app.css`), J31 (`wwwroot/app.js:784` `getBoundingClientRect is not a function` in the DOM stand-in) | All four are in `src/Ui/wwwroot/**`, which this slice does not touch (forbidden). Not re-run on the base commit. |
| `tests/ui-smoke-multiarea.sh` (`/multi` stand-in) | 298 passed, 2 failed: M09 (21 SVG defs ids), J99 (`main.js` `wireFootCardFocus` → `document.addEventListener is not a function` in the stand-in) | J99 stops in Slice 3's unguarded `wireFootCardFocus`, which runs after this slice's wiring in `wireSlice2` (the new code passed in the stand-in and guards its own `document.addEventListener`). M09 is listed as an older failure in earlier lanes. Not re-run on the base commit. |

## 4. Browser matrix (headless Edge 158.0.4370.61, real input; logs `logs/verify-<size>.json`)

1920 × 1080: **69 / 69 PASS**. 1280 × 720: **64 / 64 PASS**. The two sizes share 59 checks. 1920 adds its two geometry
checks, the Ink and Spruce scheme switches, four contrast checks and two "every page fits" notes (10); 1280 adds its two
geometry checks, two contrast checks and the article wheel-scroll check (5).

| Area | Checks (both sizes unless marked) |
|---|---|
| Served page | exact viewport; served HTML has 0 `style=` attributes, 1 `<script>`, no placeholder notice, the `#encyclopedia` section; no `[style]` inside `#encyclopedia` (3 existing CSSOM nodes elsewhere: `#map-pane` `--legend-bottom`, `#map` and `#rank-layer` size) |
| Starting Menu tile | opens with all 18, no badges, "Back to the Starting Menu"; focus in the search box; geometry; no page scroll; the menu panel steps aside; 40 Tab + 20 Shift+Tab never leave the panel; close button and Esc return focus to the tile |
| Depth | Everyday default; Practical and Technical each change the article text and store `ccf-encyclopedia-depth`; focus stays on the pressed button; Technical persists after a reload |
| Related links | a related pill jumps inside the open panel, focus on the new title, list highlight follows |
| Chapter 1 (top bar) | exactly the 10 opened topics; "New" on exactly the unread ones; "Back to the woodland"; foot "8 more topics…"; geometry; no page scroll; side panel and toggle hidden; card folded "Waiting while you read"; woodland beside the panel with no crown underneath; lens bar (and 1920 zoom pill) clear; reading a New topic clears it; Show all topics lists 18 with chapter labels ("Free Play" on Harvesting and Habitat lenses, "Chapter 2" on oak); tutorial progress unchanged; list and article scroll independently, page never scrolls; Show only topics met so far; 40 Tab presses stay inside; Esc returns focus to the top-bar button and restores the panel and card; progress unchanged after close |
| Search | typing 1, 2, ? into the search box: lens unchanged, shortcuts card closed, value "12?", "No topic matches"; "basal" (title) and "stocking" (keyword) → Basal Area; "CROP" → Crop Trees; clearing restores the list |
| Tutorial deep link | "Why does this matter?" → Basal Area, quote = the observe step's reason, "Back to Step 1", focus on the title; Back returns focus to the link |
| Pinned explanation | Work Plan `?` pinned → "More about this" → Work Plans page, popover closed; Esc returns focus to that `?` |
| Species link | selects a real tree, species link → Sitka Spruce; close returns focus to the species link |
| Later Chapter 1 step | at `competitors`: Habitat Trees and Stand Stability & Wind listed with New; reading clears it, and it stays cleared on reopening |
| Chapter 2 | 16 topics, the five additions present with New on the broadleaf topics, Harvesting and Habitat lenses absent |
| Free Play, Controls | Pause lesson → 18 topics, no badges, no foot; Menu → Just Show Me the Controls → 18 topics, no badges |
| Scroll | 1280: wheel over the article (CCF, Practical: 276 px of overflow) scrolls only the article. 1920: wheel over the list scrolls only the list; every one of the 18 pages fits its 930 px article pane at both deeper depths, so there is nothing to scroll there (recorded as a NOTE with the pane's `overflow-y: auto` and bounded height) |
| Schemes | switched with the real Settings & Controls select; contrast ≥ 4.5 : 1 on every sampled text of the panel (composited over the scheme's page colour): 1920 Mist & Ink, Ink, Charcoal, Spruce (13 samples each); 1280 Mist & Ink, Charcoal (12 each). Lowest: category and group labels 5.36 (Mist & Ink, Ink), 6.61 (Spruce), 6.91 (Charcoal) |
| Hygiene | 0 console errors, 0 uncaught exceptions, 0 CSP violations, 0 404 / 5xx |

Screenshots (`~/.ccf-orch/evidence/ui-redesign-slice4-20261206/screenshots/`), each 1920 × 1080 or 1280 × 720:
`<size>-01-start-menu-encyclopedia`, `-02-basal-area-technical`, `-03-chapter1-encyclopedia-mist-ink`, `-04-chapter1-show-all`,
`-05-longest-page-scrolled`, `-06-tutorial-deep-link-basal-area`, `-07-species-sitka-spruce`, `-08-chapter2-encyclopedia`,
`-09-scheme-mist-ink`, `-09a-article-scrolled-<topic>` (1920: nothing to scroll, see above), `-10-scheme-dark-graphite`,
and at 1920 also `-10-scheme-ink`, `-10-scheme-spruce-forest`. 24 PNGs in total.

## 5. Files changed (vs base f2a9ae23)

```text
A Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice4/FACT-CHECK.md
A Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice4/IMPLEMENTATION-HANDOFF.md   (this docs-only commit)
A Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice4/TASK-PACKET.md
M Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs                 4 route tuples
M Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj              4 EmbeddedResource entries
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/dom.js                   "More about this" visibility; explainTriggerNode()
A Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/discovery.js
A Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/links.js
A Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/panel.js
A Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/topics.js
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js                  ways in, Esc/shortcut layer, card fold, notices removed
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js      frame the woodland beside the open panel
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css                Slice 4 block; notice rules removed
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html               #encyclopedia section, #explain-more; notices removed
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js      species link only where a page exists
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/curriculum.js   CHROME.encyclopediaLink
M Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js       deep link in "Why does this matter?"; tutorialDiscoveryState()
A Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs
```

No serialized Unity file, asset, package, `src/Core`, `wwwroot`, `view25d` or other worktree touched.

## 6. How to re-run

```bash
# gates (from the worktree)
bash -lc 'export DOTNET_ROOT=~/.dotnet PATH=~/.dotnet:~/.local/node/bin:$PATH
  cd Tools/MultiRackSitkaP1Lab && dotnet build src/Ui/SitkaP1.Ui.csproj -c Release && node build/2d-gate/module-graph.mjs &&
  node tests/theme/theme.test.mjs && node tests/intro-three-page/check-intro-contract.mjs &&
  node tests/tutorial-planting/chapter2.test.mjs && node tests/encyclopedia/encyclopedia.test.mjs'
# or the recorded gate script: bash ~/.ccf-orch/evidence/ui-redesign-slice4-20261206/scripts/gates.sh

# browser (Release build first; starts its own server on a scratch fixture and its own headless Edge, stops only those)
bash -lc 'bash ~/.ccf-orch/evidence/ui-redesign-slice4-20261206/scripts/run-verify.sh 1920x1080'
bash -lc 'bash ~/.ccf-orch/evidence/ui-redesign-slice4-20261206/scripts/run-verify.sh 1280x720'
```

Harness: `scripts/server.sh` (scratch `fixtures/derived` copy, isolated XDG, stops only its own PID via `/proc` cmdline),
`scripts/edge-run.mjs` (fresh temp profile, `--headless=new --remote-debugging-port=0`, `Browser.close`, profile removed),
`scripts/verify.mjs` (sha256 `c4694432e3b7dba8881a844ad4713dd12fb88949089257d46d685a5b83c0f1cc`). Both runs ended with
"EDGE closed (exit 0), profile removed: true" and "STOPPED pids [...] remaining []". Like the Slice 2 harness, `seedLesson()`
writes the tutorial's own localStorage shape as test setup to reach later steps; all other state changes are real input.

## 7. Manual test steps (Unity-style "what to look for")

1. Begin from the painted introduction; on the Starting Menu choose **Encyclopedia**. Expect the panel on the right with all
   18 topics, no NEW pills and "Back to the Starting Menu". Switch Everyday / Practical / Technical: the text changes; reload
   and reopen: the last depth is still chosen.
2. **Start Guided Tutorial**. Open **Encyclopedia** in the top bar: 10 topics with NEW pills; the woodland moves left and stays
   visible; the tutorial card shows "Waiting while you read". Click a NEW topic: its pill disappears. Type `1`, `2`, `?` in the
   search box: nothing else happens. Press Esc: focus is back on the Encyclopedia button.
3. In the tutorial card open **Why does this matter?** and choose **Read “Basal Area” in the Encyclopedia**: the reason is
   quoted at the top and the button says "Back to Step 1".
4. **Show all topics** lists Harvesting and Habitat lenses (labelled Free Play) and Chapter 2 topics; the tutorial step does not
   change.
5. Pin a `?` explanation (for example on the Work Plan tab) and choose **More about this**; click a tree's species name in the
   Tree tab. Each opens the matching page; Back returns focus to where you were.
6. Pause the lesson (Learn → Pause this lesson) or choose Just Show Me the Controls: every topic, no NEW pills.

## 8. NOT TESTED / open

- **Headed Edge** (a visible window) and **other browsers** (Chrome, Firefox, Safari): only headless Edge 158 was driven.
- **Screen readers** and real assistive technology: the panel is `role="dialog"` labelled by its heading, with `aria-pressed`
  depth buttons, `aria-current` on the open topic and screen-reader text on NEW; none of this was heard in a screen reader.
- **Independent review** of code and copy; a **forestry source check** of the general-knowledge sentences (FACT-CHECK §5).
- Window sizes other than 1920 × 1080 and 1280 × 720 (the design covers only these two).
- Opening the encyclopedia during a real-woodland survey inspection (its button is not reachable there; not exercised).
- The smoke stand-in failures in §3.1 were not compared against a run on the base commit.
- The 1920 article pane never overflows with the current copy, so its wheel scrolling was exercised only at 1280.

## Repair after independent review

The implementation and test commit is `fa30761812071c45f36e39e546968c6f6670cc87`. The previous candidate was
`04613b6e0449b253b4131292bddff0e68825148c`. The commit containing this section records the handoff.
The 1920 × 1080 run began from the Release build before the final Node-only assertion was added.
The product files in that build and `fa307618` are identical. The file fence contains all six repaired files and this handoff.

| Finding | Fix | Evidence |
|---|---|---|
| 1. Related links bypass guided discovery | The list, related pills and article selection share the same visible topic set. A locked open-by-ID request returns false before opening the panel or writing the seen preference. `links.js` retains the existing unlock schedule. | Node covers guided related links, Show all and direct refusal. At both browser sizes, Chapter 1 omits Regeneration and Harvesting pills, Show all exposes them, and a refused Regeneration request leaves it unread. It arrives as New in Chapter 2. |
| 2. Overlays loses the exact return target | The explanation entry remembers its question-mark button. On return it restores the Overlays card and its expanded state before focusing the button. The Back click is handled inside the encyclopedia so the page's outside-click handler does not dismiss the restored card. | At both sizes, pinning the Overlays explanation opens Woodland Lens and hides the popups while reading. Escape and Back both restore the open card and focus the original button. See captures `06a` and `06b`. |
| 3. Show all persists on reopen | Opening starts with the reached topics (`links.js`). Starting Menu, Controls and Free Play expose all topics. Returning to reached topics keeps the current article if reached and otherwise selects the first reached topic. | Both browser runs open a later article via a related pill and switch to reached topics. They also close with Show all enabled and a later article selected, then reopen with 10 topics, a reached selection and `aria-pressed=false`. |
| 4. Basal Area Technical | The status chip shows current basal area and the since-thinning change in average diameter. Basal area feeds the general mixed-stand mortality budget. Regeneration has no basal-area target. | Copy checked against `src/Ui/multi/main.js` (`renderStandChip`), `src/Core/MultiArea/WoodlandStandSummary.cs` and `src/Core/MultiArea/Phase2MixedDensity.cs`. Capture `02` shows the revised article. |
| 5. CCF Technical and Harvesting Lens | Approve locks player-planned work for review. Confirmed execution carries it out. Annual crowding mortality and optional windthrow can occur when time advances without a plan. | Copy checked against Work Plans Technical and `src/Core/MultiArea/JayWindstorms/WindstormStep.cs`. The encyclopedia copy gate passes. |
| 6. Woodland Lens and Beech Technical | Crown overlap is a visual clue. The crowding score uses diameters and neighbour distance within 8 m. Beech reaches maximum juvenile growth at a lower light index than oak, and both reach 0.35 m/year in bright light before browsing losses. | Checked against `src/Core/PlayerCompetitionDiagnostics.cs` and `src/Core/MultiArea/Phase2Models.cs`. The encyclopedia copy gate passes. |
| 7. Starting Menu modal semantics | Starting Menu becomes inert while its encyclopedia is open. The labelled encyclopedia is modal for that entry path. Back and Escape reactivate the menu and return focus to the tile. | CDP `Accessibility.getFullAXTree` exposes one modal before opening (`Where would you like to begin?`), while reading (`Encyclopedia`) and after either close (Starting Menu again). Real input checks verify focus and Tab containment. |
| 8. Missing small-screen schemes | Ink and Spruce join Mist & Ink and Charcoal in the 1280 × 720 matrix. All four schemes also run at 1920 × 1080. | The table below records representative contrast measurements. All 252 crown rectangles cleared the panel and tutorial strip in each scheme at each size. Ink and Spruce captures at 1280 × 720 were visually checked. |
| 9. Wind exposure formula omits input guards | `FACT-CHECK.md` labels the expression as simplified and records the height, diameter, local top height, light, recent opening and output bounds. | Cross-checked with `src/Core/NaturalProcesses/StormVulnerability.cs:26–37`. |

### Required gate results

Commands ran from `Tools/MultiRackSitkaP1Lab` unless stated otherwise. The pinned `.p0ref/SitkaLab.Core.dll` had SHA-256
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` and was used as installed.
SDK 8.0.134 and Node v26.13.1 were used. The module graph's full topological list is in the gate log.

```text
$ dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
Build succeeded.
    0 Warning(s)
    0 Error(s)
$ node build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag
$ node tests/theme/theme.test.mjs
PASS 27 checks
$ node tests/intro-three-page/check-intro-contract.mjs
INTRO-CONTRACT-SUMMARY checks=128 failed=0
$ node tests/tutorial-planting/chapter2.test.mjs
40 tutorial-planting assertions PASS
$ node tests/encyclopedia/encyclopedia.test.mjs
ENCYCLOPEDIA-TEST-SUMMARY checks=27 failed=0
$ git diff --check
$ git diff --check f2a9ae23a79cfcddc544115c535ec16850f696c4..HEAD
diff-check clean
Fence clean (18 files vs base), LF only, no BOM
0 inline style=; 1 <script>
```

Node printed its experimental `localStorage` warning in the Chapter 2 and encyclopedia runs. The tests passed.
The served HTML likewise had zero inline style attributes and one script at both sizes.
The browser measured zero runtime `[style]` nodes in the encyclopedia. It observed three existing map CSSOM nodes.

### Browser evidence

Windows headless Edge `158.0.4370.61` over CDP with Windows Node, the isolated Release server and scratch fixtures.
The full §4 matrix ran again with additional checks for related links, direct open and New preservation, the Show all reset,
Overlays return focus, modal semantics, and all four schemes at both sizes.

| Viewport | Passed | Failed | Repair PNGs | Console errors / exceptions / CSP violations / 404 or 5xx |
|---|---:|---:|---:|---|
| 1920 × 1080 | 83 | 0 | 15 | 0 / 0 / 0 / 0 |
| 1280 × 720 | 82 | 0 | 15 | 0 / 0 / 0 / 0 |

| Colour scheme | Lowest sampled contrast at 1920 × 1080 (13 samples) | Lowest at 1280 × 720 (12 samples) |
|---|---:|---:|
| Mist & Ink | 5.36:1 | 5.36:1 |
| Ink | 5.36:1 | 5.36:1 |
| Charcoal | 6.91:1 | 6.91:1 |
| Spruce | 6.61:1 | 6.61:1 |

The contrast floor was 4.5:1. Across all four schemes, the woodland's rightmost crown ended at x=1007 with the panel
starting at x=1104 at 1920 × 1080, and at x=605 with the panel starting at x=628 at 1280 × 720.

Evidence lives under `~/.ccf-orch/evidence/ui-redesign-slice4-20261206/`. Gate output is in `logs/gates-repair.log`.
The browser reports are `logs/verify-1920x1080-repair.json` and `logs/verify-1280x720-repair.json`. The launcher output is
in `logs/run-1920x1080-repair.log` and `logs/run-1280x720-repair.log`.

The 24 original PNGs are preserved. The 30 new PNGs are in `screenshots/`, with the viewport as the prefix and
`-repair.png` as the suffix. Each JSON report lists the exact filenames and dimensions.

| Capture | Screenshot filename after the `1920x1080-` or `1280x720-` prefix |
|---|---|
| Starting Menu modal | `01-start-menu-encyclopedia-repair.png` |
| Basal Area Technical | `02-basal-area-technical-repair.png` |
| Guided and Show all | `03-chapter1-encyclopedia-mist-ink-repair.png`, `04-chapter1-show-all-repair.png` |
| Scroll coverage | `05-longest-page-scrolled-repair.png`, `09a-article-scrolled-woodland-lens-repair.png` (1920), `09a-article-scrolled-ccf-repair.png` (1280) |
| Tutorial and Overlays explanation | `06-tutorial-deep-link-basal-area-repair.png`, `06a-overlay-explanation-encyclopedia-repair.png`, `06b-overlay-explanation-return-repair.png` |
| Species and Chapter 2 | `07-species-sitka-spruce-repair.png`, `08-chapter2-encyclopedia-repair.png` |
| Colour schemes | `09-scheme-mist-ink-repair.png`, `10-scheme-ink-repair.png`, `10-scheme-dark-graphite-repair.png`, `10-scheme-spruce-forest-repair.png` |

With the Release build ready, run these Bash commands.

```bash
bash ~/.ccf-orch/evidence/ui-redesign-slice4-20261206/scripts/run-verify-repair.sh 1920x1080
bash ~/.ccf-orch/evidence/ui-redesign-slice4-20261206/scripts/run-verify-repair.sh 1280x720
```

The repair runner reuses `server.sh` and fresh browser profiles. The Edge launcher copy retries a transient locked
`DevToolsActivePort` read during startup. The verification driver copy preserves the original matrix and appends the
repair checks. The retry logs preserve the first Edge startup lock and the corrected accessibility assertion
(`Encyclopedia` is the actual accessible label). Both final runs closed their Edge and isolated server and removed their
scratch fixture. The driver SHA-256 is `b45dbf2a81c7e3a7e967143202f51c501cfb43574fc8673dd778ab54f2bd1a95`.

### NOT TESTED after the repair

- Headed Edge, other browsers, screen readers, browser storage exceptions and viewport sizes beyond the two in the matrix.
- Wheel scrolling an overflowing article at 1920 × 1080. The regular Practical/Technical article samples at that size fit the pane.
- 2.5D interaction, real-woodland survey inspection, save/load, Unity runtime and a separate forestry literature review.
- The two optional smoke stand-in suites in §3.1 were not rerun or compared to base.
- Independent re-review of this repair, integration, GitHub handoff publication and dashboard synchronization remain for the coordinator.
