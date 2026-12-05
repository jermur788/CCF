# Design handoff: the new 2D simulator interface and its colour schemes

**For:** Overall Manager  **From:** design worker (Claude Fable 5.2, Claude Code)  **Date:** 5 December 2026

**In short.** The owner asked for three interface designs for the 2D forestry simulator, reviewed them, and chose a blend of two. This document hands over that design and six colour schemes for it. It is a design only: nothing has been built in the simulator and nothing in the repository was changed. The owner has not yet picked a colour scheme.

This file is written to stand alone. The images in `design-renders/` and the clickable `preview.html` make it easier to follow, but every measurement and colour value is also given here as text.

![All six colour schemes on the chosen design](design-renders/all-six-colour-schemes.jpg)

## 1. Handoff block

```text
DESIGN HANDOFF (research result; nothing is implemented in the simulator)

VERDICT
  Work state: IMPLEMENTED for the design deliverable only: an offline clickable mock-up, notes and
              reference images. No simulator code, asset, save or Git branch was created or changed.
  Acceptance: PASS against the owner's brief and follow-up requests, as checked in section 5.1.
              One follow-up request is met on an unconfirmed reading ("gravel" taken to mean Graphite).
              NOT TESTED: independent review, real players, other browsers, anything in the real simulator.

TASK / SCOPE
  Task:   Design three paired visual variations (starting menu, workspace with tutorial, in-game
          encyclopedia) for the 2D continuous-cover forestry simulator, working from live screenshots.
          Then, at the owner's direction: a blend of Variations 1 and 3, and colour schemes for it.
  Limits: Read-only against the repository. Outputs outside the repository. No personal name.
          Extraction corridors are called racks. Forestry, timber and cost figures are display-only.
  Worker: Claude Fable 5.2 in Claude Code (T3 Code). Role: Primary (design).
          Screenshots captured by a delegated Claude Opus 5.5 subtask at medium effort, as the brief required.

BASE / CHECKPOINT
  Repository:        CCF. Branch for this work: none. No repository writes.
  Screens captured:  worktree ~/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-Recovered-20261205,
                     branch recovery/integration-2d-sim-20261205,
                     HEAD 71b25406aa2c760c12a2639406b7c64fe1b78fbf, `git status --short` empty
                     before capture and at handoff.
  Live trunk now:    origin/integration/2d-sim = 5660315cc0a77783fc8b4e22e9f13b7fa111ed36 (15 commits later).
                     Inside src/Ui/multi those commits change only the 2.5D view files and 3 lines of
                     main.js. multi.css, multi.html, store.js, tutorial/, intro/ and panels/ are identical
                     in both commits, so the 2D screens this design is based on are unchanged.
  Documents read at: main bdeb6a324acaf4129c10fb0846faac8b64974360 (equal to origin/main at handoff).
  Context commit:    none was stated in the brief.
  Result location:   C:\Users\hp\Documents\CCF-UI-Encyclopedia-Variations-20261205\  (outside the repository).
                     File list with SHA-256 in MANIFEST.sha256; summary in section 5.3.

RESULT
  preview.html      Offline clickable mock-up: 4 designs x 3 screens x 2 screen sizes x 6 colour schemes.
                    Opens on the owner's chosen blend.
  This file         The design specification (section 3) and all colour values (section 4).
  design-renders/   32 reference images: the blend in every scheme at both sizes, its other screens,
                    and the three original variations.
  screenshots/      40 real screenshots of the current build (20 per size) for before-and-after comparison.
  DESIGN-NOTES.md   Critique of the current build, the three original variations, laptop trade-offs.
  preview-source/   Sources of the mock-up, the build script and the automated check.
  WHAT CHANGED IN THE REPOSITORY:   nothing.
  FILES CHANGED:                    none.
  SERIALIZED UNITY FILES TOUCHED:   none.
  PLAYER-FACING RESULT:             none yet. This is a proposal.
  SIMULATION / SAVE IMPACT:         none. The design changes presentation only.
  ASSETS ADDED OR MODIFIED:         none in the repository. The mock-up uses copies of the simulator's own
                                    fonts, three introduction paintings and three spruce crown images.
  MUST-NOT-CHANGE HASHES / ANCHORS: untouched. INTENTIONALLY CHANGED: none.
  UNRELATED WORK PRESERVED:         yes. No working tree was edited.

VERIFICATION (details and commands in section 5)
  PASS  Automated click-through of the mock-up: `node preview-source/check-clicks.mjs`, exit code 0,
        "passed 246, failed 0", no script errors, no console errors, no network requests (Edge 158, headless).
  PASS  40 screenshots present, each exactly 1920x1080 or 1280x720 (PNG headers read).
  PASS  Repository untouched: HEAD and status as above.
  PASS  No personal name in any text file of the result folder (pattern scan).
  PASS  preview.html contains no web address and made no network request.
  PASS  Text contrast at least 4.5 to 1 on sampled text in the four new colour schemes (11 to 13 samples each).
  PASS  Charcoal, Spruce and the status colours in the mock-up equal the simulator's multi.css at 71b25406
        (29 values compared by program).
  NOT TESTED  Everything listed in section 5.2.

FAILURES / RISKS
  - "Gravel": the owner asked for "the gravel colour scheme". No scheme of that name exists in the project.
    I read it as Graphite (the default scheme, shown as Charcoal). Unconfirmed by the owner.
  - The mock-up is not the simulator. Parts of today's interface are not placed in the design (section 3.9).
  - Moving controls will affect the tutorial's "Show me how" highlights and the automated interface tests,
    which refer to today's element names (section 6).
  - Encyclopedia text is draft and unsourced. Three points are marked "to be confirmed" on the pages.
  - The pale-ground schemes (Mist & Ink, All Mist) need the map's surround colours changed, and have not
    been tried in the 2.5D Stand view or the mini-map.
  - The mock-up's floating bars use a stronger blur than the simulator does today. Its cost is not measured.
  - No GitHub copy of this handoff exists yet (see NEXT). The GitHub command-line tool is signed out on
    this machine since the 5 December rebuild (`gh api` exit code 4), so I could not have published it.

REVIEW
  NOT TESTED. No independent review has been done. The owner viewed the preview and gave the
  instructions quoted in section 2.

INTEGRATION
  Not applicable. No branch, pull request or merge exists for this work.

READINESS / CORRELATION
  Registration:  no entry for this work in Docs/Project/coordination/active-tasks.md at main bdeb6a32
                 (its first entry, the newest, is dated 2026-11-24). No lock was taken; none was needed.
  Decision Log:  latest id D-093. No decision covers a starting menu, an encyclopedia or new colour schemes.
  Local labels (T3 Code thread ids, local to the owner's machine):
                 this work         18108be4-2c75-426f-9d73-37fef059ae86  "Starting Menu & Encyclopedia Redesign"
                 colour switcher   838ae008-8715-468e-bc37-92d61bc33098  "Multi UI Colour Scheme Switcher" (4 Dec)
  Records live:  local only (the result folder and the T3 thread). No Runtime or ledger record was written.

EVIDENCE / RESOURCES
  Design and mock-up: Claude Fable 5.2, effort setting xhigh (as reported by T3 Code at the start of the session).
  Screenshot capture: Claude Opus 5.5, effort medium (T3 task record: executed model claude-opus-5-5).
  Duration, tokens, cost: UNKNOWN (not exposed to the worker).
  Direct observation: everything in sections 5 and 6 unless marked "reported by the capture subtask".

GITHUB HANDOFF PATH:    not published. Suggested: Docs/Handoffs/MultiRack-Simulation-20261205/ui-blend-design/DESIGN-HANDOFF.md
GITHUB HANDOFF COMMIT:  none.
EXTERNAL EVIDENCE ARCHIVE: the result folder named above.

DECISIONS NEEDED (owner)
  1. Which colour scheme, or schemes, to adopt. The worker recommends Mist & Ink.
  2. Whether "gravel" meant Graphite, or a new grey scheme is wanted.
  3. Whether the encyclopedia's twelve topics and five groups are accepted (two topics are the worker's additions).

WORKER ASSESSMENT
  Ready for review: Yes, as a design proposal. Not ready to build from without a specification or task packet.

NEXT / DESTINATION
  Destination: Overall Manager, by way of the owner.
  This worker: STOP. No further action is authorised.
  Suggested for the Manager (not started): classify the work, publish this handoff to GitHub, record any
  accepted decisions, and register a task before any implementation. Section 7 suggests an order of small steps.
```

## 2. What is decided, what is recommended, what is open

| Item | Status | Basis |
|---|---|---|
| The overall design is the blend described in section 3 | **Owner decision** | Owner, after seeing the three variations: "I prefer var 1 in general except I like the floating menu at the top and bottom from var 3 , with the section on the right the same size and design as var 1 taking up most of the height but with the floating rounded edges like var 3". After seeing it built: "i like the design". |
| A scheme matching the three-page introduction should exist | **Owner request, met** | "also have 1 version that matches the colour scheme from the 3 page introduction". Delivered as *Introduction*; *All Mist* and *Mist & Ink* go further by recolouring the ground around the woods, which the owner later allowed. |
| "Use the gravel colour scheme" | **Open** | The owner pointed to the colour switcher task of 4 December. It defines Charcoal (`dark-graphite`) and Spruce only. I read "gravel" as Graphite. Not confirmed. |
| Which scheme to adopt | **Open** | The owner asked which single scheme I would choose and allowed a new one. I recommend *Mist & Ink*. The owner has been shown all three candidates and has not yet replied. |
| Starting menu style | Follows the owner's "var 1 in general" | The blend uses Variation 1's panel. |
| Encyclopedia: three depth levels, guided and free-play lists, ten named topics | From the owner's original brief | Two extra topics (Crowding Score, The 5-Year Review) are my additions. |
| Everything else in this document | **Proposal** | Not yet accepted by the owner or recorded in the Decision Log. |

## 3. The design

The design keeps what already works in the current build: the painted tree crowns, the map as the main thing on screen, gold for Crop Trees, orange for draft felling, blue for approved work, the plain tutorial wording, and the rule that nothing is cut until it is approved and executed.

![The blend at 1920x1080 in Mist & Ink](design-renders/blend-main-1920-mist-and-ink.jpg)

### 3.1 Layout

The map fills the whole screen. Everything else floats over it in six groups.

| Part | Where | 1920×1080 (x, y, width × height) | 1280×720 | Shape |
|---|---|---|---|---|
| Status bar | Top left | 16, 14, 894 × 46 | 12, 10, 647 × 42 | Fully rounded bar |
| Panel buttons | Top right | 1247, 14, 447 × 46 | 887, 10, 196 × 42 (icons only) | Fully rounded bar |
| Advance Year | Top right corner | 1704, 14, 200 × 46 | 1091, 10, 177 × 42 | Fully rounded, butter yellow |
| Tools | Left edge, under the status bar | 16, 76, 80 × 174 | 12, 62, 66 × 160 | 14 px corners |
| Tutorial card | Beside the tools | 108, 76, 400 × 350 | 86, 62, 300 × 369 | 16 px corners |
| Tutorial, minimised | Same place | 108, 76, 384 × 53 | 86, 62, 274 × 53 | 14 px corners |
| Lens bar | Foot of the map, centred on the free space | 374, 1012, 741 × 52 | 163, 662, 610 × 46 | Fully rounded bar |
| Zoom and mini-map | Foot, right of the lens bar | 1338, 1012, 150 × 52 | 786, 662, 150 × 46 | Fully rounded bar |
| Right-hand panel | Right edge, from under the top bar to the foot | 1504, 72, 400 × 992 | 948, 60, 320 × 648 | 22 px corners (18 px at 1280), 16 px gap to the screen edge (12 px) |
| Encyclopedia (replaces the right-hand panel while open) | Right edge | 1104, 72, 800 × 992: topic list 268, article 530 | 628, 60, 640 × 648: list 196, article 442 | Same as the panel |
| Starting menu panel | Centre | 660 × 499 | 580 × 412 | 22 px corners (18 px) |

The woodland (40 m wide in Scenario 1) is drawn 790 px wide at 1920×1080 and 444 px at 1280×720 (456 px with the tutorial minimised). With the encyclopedia open it is 736 px and 441 px. Today it is about 818 px and 475 px (read off the screenshots), but at 1280×720 its left edge sits under the tutorial card. In the design the map always moves aside so that no tree is covered.

The right-hand panel is wider than today's (400 px against 320 px at 1920×1080; 320 px against 290 px at 1280×720). That is the size the owner asked to keep from Variation 1.

### 3.2 Top of the screen

- **Status bar (left).** Menu button, woodland name, then five readings in plain words: Year, Cash, Time, Avg diameter, Basal area. The last two are underlined; clicking either opens its encyclopedia page. At 1280×720 the woodland name is dropped.
- **Panel buttons (right).** Work Plan (with a count of marked items), History, Learn, Encyclopedia. At 1280×720 these are icons with hover text.
- **Advance Year (right corner).** The main butter button. The arrow beside it opens a two-line menu: *Advance Year* ("All racks · does not execute work") and *Skip to Review · Year 5* ("Stops early if the Work Plan is still open").
- **Menu button.** Returns to the starting menu, which is where *New Woodland* and *Saves* now live.

### 3.3 Lenses and tools

The current build shows lenses and tools as identical buttons one row apart. The design separates them by place, shape and colour, because the difference is the simulator's main safety rule.

| | Lenses (change what you see) | Tools (can add work to the Work Plan) |
|---|---|---|
| Place | Bar at the foot of the map | Rail at the left edge |
| Shape | A row of words | Square buttons with an icon and a label |
| Marker for the current one | Neutral cream | Butter yellow, the colour kept for things that act |
| Contents | Woodland, Trees, Regeneration, Harvesting, Habitat. Keys 1 to 5 | Select Tree, Inspect Cell. On the Regeneration lens also Plant and Spot Clear, as today |

The five lenses are always shown. Switching a lens changes the drawing only: in the mock-up the tree count and the player's ticks are checked to be unchanged after every switch.

The lens bar also holds three things that likewise only change the view: the 2D / 2.5D switch, one Overlays button (for the light guide, undergrowth and seedling overlays, crop and habitat candidates, and single-rack focus), and a map key button.

### 3.4 Tutorial

- **Card.** Chapter and step ("Chapter 1 · Step 6 of 12"), a twelve-segment progress strip, the step's instruction as a heading, the explanatory note, two buttons (*Show me how*, *Why does this matter?*) and a status line ("Waiting for this to happen in the woodland…").
- **Minimise.** One click folds it to a one-line strip showing the step number and instruction. One click reopens it.
- **Lessons list.** Clicking the card's heading, or *Learn* in the top bar, opens the list of lessons with their state (Available, In progress, Planned), plus *Pause this lesson*, *Show all controls* and *Reset progress*.
- ***Show me how*** unfolds the step's "how" text inside the card.
- ***Why does this matter?*** opens the encyclopedia at the matching topic with the lesson's own reason quoted at the top. The tutorial waits, shown as "Waiting while you read".
- **It never covers the woodland.** At 1920×1080 the map stays where it is when the card is minimised, so nothing jumps. At 1280×720 the map shifts into the freed space.

The wording in the mock-up is the real Chapter 1 step 6 text.

### 3.5 Right-hand panel

One floating panel with three tabs: **Tree**, **Work Plan**, **More**. Its main button is fixed at the foot, so it is never below a scroll.

**Tree tab, top to bottom**

1. Small label ("Crop Tree · Rack 1"), the tree's name and id, species (a link to its encyclopedia page) and life state.
2. Three readings in a row: Diameter, Height, Crown radius.
3. One line: stem form class, crown position, bole.
4. Designation: "Retained Crop Tree" with *Remove*, and a note that a Crop Tree cannot also be a Habitat Tree.
5. **Competitors**: the top five neighbours. Each row has a tick box, its number as on the map, id, diameter, distance, and its share of the crowding as a bar and a percentage. A `?` opens the Crowding Score page.
6. Fixed foot: *Add 2 to Fell plan* (butter), *Clear*, and "2 chosen · draft only. Adding them proposes work. Approve and Execute are separate steps."

Once the trees are added, the foot changes to "2 trees are in the Work Plan. Nothing is cut until you approve and execute." with *View Work Plan*.

**Work Plan tab**

1. Title stating the state: "2 trees marked to fell", "Plan approved", "Thinning carried out".
2. Four stages, always with the same names: **Mark → Quote → Approve → Execute**. Done stages are ticked and the next one is highlighted.
3. The marked trees, each with *Sell / Keep / Deadwood*.
4. The quote: timber volume, contractor cost, timber income, net cash, and basal area before and after.
5. Fixed foot: *Approve plan* (blue), then *Execute work…* (brown, and it still asks for confirmation), then "Recorded in History".

![Work Plan tab](design-renders/blend-workplan-1920-mist-and-ink.jpg)

Today the Work Plan is a large sheet over the map. It names three stages (Pending, Approved, Execute) while the help text names five.

### 3.6 Starting menu

Replaces the nearly empty screen that follows the introduction, and the pop-up that currently stands between the player and the tutorial.

![Starting menu](design-renders/blend-start-1920-mist-and-ink.jpg)

- Backdrop: the first introduction painting.
- One large butter button: **Start Guided Tutorial** ("Scenario 1 · Transforming a Sitka Plantation").
- Four tiles: **New Woodland**, **Load Saved Woodland**, **Just Show Me the Controls**, **Encyclopedia**.
- Foot: **Settings & Controls** (a placeholder for sound, display and keys, and the new home of the colour scheme choice) and *Replay the introduction*.

The line under the panel ("CCF is a long-term process of repeated decisions, observation and adaptation.") is the introduction's own wording (`multi.html:1468`). The heading "Where would you like to begin?" is new wording; today's pop-up asks "How would you like to start?".

### 3.7 Encyclopedia

![Encyclopedia](design-renders/blend-encyclopedia-1920-mist-and-ink.jpg)

- **Where it sits.** It takes the place of the right-hand panel, twice as wide, with the topic list on the left and the article on the right. The map stays visible and live beside it.
- **Ways in.** The *Encyclopedia* button; the tutorial's *Why does this matter?*; any underlined term (Avg diameter, Basal area, the species name, the `?` beside Competitors); the label on a Crop Tree on the map; the starting menu.
- **Way out.** One button, worded for where the player came from (*Back to Step 6* or *Back to the woodland*). Selection, ticks, lens and Work Plan are exactly as they were left. This is checked in the mock-up.
- **Guided scenario.** Only topics the player has met are listed. Recently met ones carry a small *New* marker. A quiet line at the foot says how many more will appear, with *Show all topics* beside it. Shown that way, later topics are labelled with the chapter that introduces them.
- **Free Play.** All topics are open from the start, with no markers.
- **Three depths on every page.** A three-button switch under the title, plus one tick box, *Open every topic at this level*, which is the global preference.
  1. **Everyday**: two or three plain sentences.
  2. **Practical**: typical ranges, trade-offs, and what to watch over a 5-year review.
  3. **Technical**: silvicultural detail.
- **Honesty labels.** Each figure carries a small tag saying what kind of statement it is: established forestry, teaching guidance, simulator rule, simulator reading, game setting, or to be confirmed. This follows the project rule that a game setting must not be presented as a forestry fact.
- **Search** filters the topic list as the player types.

| Group | Topic | First met (proposed) | Text in the mock-up |
|---|---|---|---|
| The Woodland | Sitka Spruce | Chapter 1, step 1 | All three depths |
| The Woodland | Racks | Chapter 1, step 1 | Everyday; outlines for the other two |
| Measuring the Stand | Average Diameter | Chapter 1, step 1 | Everyday; outlines |
| Measuring the Stand | Basal Area | Chapter 1, step 1 | All three depths |
| Measuring the Stand | Crowding Score *(my addition)* | Chapter 1, step 5 | Everyday; outlines |
| Choosing & Thinning | Crop Trees | Chapter 1, step 3 | All three depths |
| Choosing & Thinning | Crown Thinning | Chapter 1, step 5 | Everyday; outlines |
| Choosing & Thinning | Habitat Trees | Chapter 1, step 4 | Everyday; outlines |
| Planning & Time | Work Plans | Chapter 1, step 6 | Everyday; outlines |
| Planning & Time | The 5-Year Review *(my addition)* | Chapter 1, step 10 | Everyday; outlines |
| The Next Generation | Oak & Beech Planting | Chapter 2, step 3 | Everyday; outlines |
| The Next Generation | Tree Shelters | Chapter 2, step 3 | Everyday; outlines |

All of the text is draft. The full wording is in `preview-source/js/data.js`. Three points are marked *to be confirmed* on the pages themselves: target basal-area ranges for regeneration (left out on purpose), the height-to-diameter stability thresholds of 80 and 100, and the exact weighting of the engine's crowding score.

### 3.8 Where today's controls go

Names in the left column are as the current build shows them (reported by the capture subtask from the running page).

| Today | In the design |
|---|---|
| `New`, `Saves` | Starting menu, reached by the Menu button |
| `History` | Top-right buttons |
| `Learn`, and its "How would you like to start?" pop-up | `Learn` opens the lessons list. The pop-up is replaced by the starting menu |
| `···` dialog: *Skip → Review* | Menu beside Advance Year |
| `···` dialog: *Money: On*, *Inspect real woodland*, *Re-read* | **Not placed** |
| Status: Year, cash, hours, "Avg DBH · BA" | Status bar, in plain words |
| Status: "+1.9 cm since Thinning 1" and the NEXT tag | **Not shown in the mock-up** |
| Colour theme picker in the status bar | Settings & Controls (placeholder) |
| `Advance Year` | Top right corner |
| `2D Map` / `2.5D Stand` | Lens bar |
| `Show Crop Candidates`, `Show Habitat Candidates`, the Overlay picker, `Single-rack focus` | One Overlays button in the lens bar. **The menu behind it is not designed** |
| Five lenses (three hidden during Chapter 1's simplified mode) | Lens bar, always five |
| `Select Tree`, `Inspect Cell`, `Plant`, `Spot Clear` | Tools rail |
| `?` explanations | Encyclopedia links. Keyboard-shortcut help is **not placed** |
| Tutorial card | Section 3.4. *Continue* (for read-only steps) and *About this lesson* are **not shown in the mock-up**, because the step mocked up is an action step |
| Side tabs: Tree, Navigator, Work Plan, Trees, Results, Details, Learn | Tree, Work Plan, More. **The contents of More (Navigator, Trees, Results, Details) are not designed.** Learn becomes the lessons list |
| "Then vs. Now" comparison in Learn | **Not placed** |
| Work Plan sheet | Work Plan tab. *Prune All Eligible Crop Trees*, the per-row *Remove* and the grouping by rack are **not shown in the mock-up** |
| Execute confirmation dialog | Kept as it is. **Not redesigned** |
| History drawer | **Not redesigned** |
| Saves and New Woodland dialogs | **Not redesigned**. Reached from the starting menu |
| Map key strip | A button in the lens bar. **The key itself is not designed** |
| Mini-map and zoom | Foot of the map, beside the lens bar |
| Ground panel (Inspect Cell) and Plant panel | **Not mocked up.** Only their tool buttons appear |

### 3.9 Not designed yet

Everything marked **not placed**, **not designed**, **not shown** or **not redesigned** in 3.8, plus:

- warnings, alerts and error states;
- the Regeneration-lens panels for planting, shelters and spot clearing;
- behaviour with more than two racks;
- keyboard and screen-reader behaviour;
- screens narrower than 1280 px or shorter than 720 px.

A specification would need to settle these before building.

### 3.10 Type, shape and colour roles

Measured in the mock-up at 1920×1080, with 1280×720 in brackets.

| Use | Typeface and size |
|---|---|
| Panel title (tree name, plan state) | Newsreader 30 px (25), weight 500 |
| Readings (diameter, height, quote figures) | Newsreader 26 px (21) |
| Tutorial instruction | Newsreader 23 px (19) |
| Encyclopedia title | Newsreader 44 px (34) |
| Body text | Figtree 13.5 to 14.5 px (12.5 to 13.5) |
| Small labels | Figtree 10.5 px (9.5), bold, capitals, wide spacing |
| Main button | Figtree 16 px (15), bold |

Both typefaces are already bundled with the simulator, but today only the introduction loads them. The workspace uses the system font.

| Colour | Role | Value |
|---|---|---|
| Butter yellow | Things that act: the armed tool, *Add to plan*, *Advance Year*, *Start Guided Tutorial* | `#F2D472` with `#12302B` text (the introduction's buttons) |
| Cream | The current lens. Neutral on purpose | `#EEF3E6` |
| Gold | Crop Tree | `#f5d57a` (simulator's `--crop`) |
| Orange | Draft felling | `#f2ad76` (`--draft`) |
| Amber | Pending count | `#edc774` (`--pending`) |
| Blue | Approved | `#88c5e8` (`--approved`) |
| Brown | Execute | `#704c36` with `#c99673` edge (`--exec`, `--exec-edge`) |
| Red | A loss, such as negative net cash | `#e0a097` (`--danger-edge`) |
| Green | Habitat Tree | Mock-up used `#58b77c`. **Use the simulator's own habitat greens** (`#3f9b54`, `#6fbf73`) |

Today the current lens is blue (`--blue`, `#2c4f70`) and *Advance Year* is dark green (`#1d4a40`). The design changes the main button to butter and the current lens to cream, and keeps blue for "approved" only.

Shapes: floating bars are fully rounded; the right-hand panel has 22 px corners; cards inside it 12 px; main buttons are fully rounded.

## 4. Colour schemes

Six schemes can be seen on the design. Two exist in the simulator today. Four are new. All can be tried in `preview.html` with the colour buttons at the top right.

### 4.1 The six schemes

| Scheme | In the simulator today? | Panels and bars | Ground around the woods | Status colours on the panels | Work beyond the ten values in 4.2 | Suggested id |
| --- | --- | --- | --- | --- | --- | --- |
| **Charcoal (Graphite)** | Yes, the default (`dark-graphite`) | Dark blue-grey | Dark, as today | As today | None | existing |
| **Spruce** | Yes (`spruce-forest`) | Dark green | Dark, as today | As today | None | existing |
| **Ink** | New | Dark, in the introduction's heading green, with cream text | Dark | As today | None | `ink` |
| **Mist & Ink** (recommended by the worker) | New | Same as Ink | The introduction's misty sky | As today | The map's surround colours (4.4) | `mist-ink` |
| **Introduction** | New | Light: sky and cream, with green text | Dark | Darker twins needed (4.3) | Three extra values and a darker status set (4.3) | `introduction` |
| **All Mist** | New | Same as Introduction | The introduction's misty sky | Darker twins needed (4.3) | Both of the above | `all-mist` |

The suggested ids are proposals. In the preview the buttons are labelled Charcoal (Graphite), Spruce, Introduction, Mist & Ink, All Mist and Ink.

**Why I recommend Mist & Ink.** It repeats the introduction's own pairing: pale sky above, dark forest below, cream captions and butter buttons on the dark part. The woodland becomes the one rich dark shape on a pale ground, so the eye goes to it, and the ruler and rack labels read as crisp ink. Because the panels stay dark, every status colour is used exactly as it is today. Its costs: the screen is brighter overall; a gold or cream marking that strays off the woodland needs a dark outline; and the 2.5D Stand view and mini-map have not been tried in it.

**Runner-up and safe choice.** *All Mist* is the most literal match to the introduction, and the brightest; it needs the darker status set. *Ink* changes nothing about the map and is the smallest step: it is Spruce redrawn in the introduction's exact green.

### 4.2 The ten panel-and-text values

These are the ten values the simulator's colour switch already changes. A new scheme is, at minimum, a new set of these ten.

| Value | Used for | Charcoal (Graphite) | Spruce | Ink, and Mist & Ink | Introduction, and All Mist |
| --- | --- | --- | --- | --- | --- |
| `--page` | Deepest background | `#0b1523` | `#0a1811` | `#0b1412` | `#C9DADC` |
| `--top` | Bars | `#101d2e` | `#0e2016` | `#10231f` | `#EEF3E6` |
| `--panel` | Panels | `#152438` | `#12271c` | `#12302B` | `#E3EBE6` |
| `--panel-2` | Cards and controls inside panels | `#1a2c43` | `#172f23` | `#193a34` | `#F2F6EE` |
| `--panel-3` | Pressed or selected controls | `#20354f` | `#1b3a2a` | `#214740` | `#D2DCCB` |
| `--edge` | Quiet borders | `#33475e` | `#2f4d3c` | `#2f5750` | `#B7C6C0` |
| `--line` | Stronger borders and dividers | `#3d546d` | `#3b5d48` | `#3f6b62` | `#8FA39A` |
| `--text` | Main text | `#e2ecf7` | `#e0eee5` | `#EEF3E6` | `#12302B` |
| `--muted` | Secondary text | `#b6c6d8` | `#b3c8ba` | `#C9D6C9` | `#2A4F48` |
| `--faint` | Small labels | `#8fa4ba` | `#8ba495` | `#8FA39A` | `#486860` |

Where the new values come from: `#12302B`, `#1E3F3A` and `#2F5F57` are the introduction's heading, body and small-label greens; `#EEF3E6` and `#D2DCCB` its caption creams; `#C9DADC` its sky; `#8FA39A` its inactive page dots; `#F2D472` its buttons. The rest are steps between those.

### 4.3 Extra values the light panels need (Introduction and All Mist only)

The dark schemes need none of this. The names in the first column are the mock-up's; the simulator has no such tokens today.

| Value | On dark panels | On light panels | Why |
| --- | --- | --- | --- |
| `--acc-ink` | `#F2D472` (butter) | `#2F5F57` | Butter cannot be read as text or as a thin line on a light surface |
| `--sel-bg` / `--sel-fg` | `#EEF3E6` / `#12302B` | `#12302B` / `#EEF3E6` | The marker for the current lens flips from cream on dark to green on light |
| `--crop` | `#f5d57a` | `#7A5C0C` | Crop Tree gold, darkened so it reads on a light panel |
| `--draft` | `#f2ad76` | `#B85A20` | Draft felling orange, darkened so it reads on a light panel |
| `--pending` | `#edc774` | `#8D6B12` | Pending amber, darkened so it reads on a light panel |
| `--approved` | `#88c5e8` | `#2B6C97` | Approved blue, darkened so it reads on a light panel |
| `--habitat` | `#58b77c` | `#2A7248` | Habitat green (a mock-up value; see 3.10), darkened so it reads on a light panel |
| `--gold-edge` | `#f1d58e` | `#6B500A` | Gold text, darkened so it reads on a light panel |
| `--danger-edge` | `#e0a097` | `#A63D2F` | Loss red, darkened so it reads on a light panel |

On the map itself the status colours keep their bright values in every scheme, so their meaning does not shift. The darker twins apply only on the light panels and bars.

### 4.4 The ground around the woods

| Scheme | Surround | Bare ground inside the woodland | Ruler and labels | Rack labels | Rack outlines |
| --- | --- | --- | --- | --- | --- |
| Charcoal, Spruce | As the simulator draws it today: a soft gradient from `#14263a` to `#0f1c2b`, and `#142218` behind the racks | `#1b2430` | `#b6c6d8` | As today | As today |
| Ink | Top to bottom: `#0c151a, #111c22 55%, #0e181a` | `#17231f` | `#dfe9e2` | `#12302B` with cream text | Cream; the focused rack solid `#EEF3E6` |
| Introduction | `#10211e` | `#172b27` | `#dfe9e2` | `#12302B` with cream text | Cream; the focused rack solid `#EEF3E6` |
| Mist & Ink, All Mist | Top to bottom: `#B3C8CF 0%, #C5D6D9 50%, #D2DDD3 100%`. A faint 5 m grid at `rgba(18, 48, 43, .07)` | `#1d2f28` | `#12302B` | `#EEF3E6` with `#12302B` text | Cream `#EEF3E6`; the focused rack solid, with a thin `#12302B` casing so it shows against both the trees and the mist |

On the misty ground the woodland also gets a soft shadow (`rgba(18, 48, 43, .3)`), and the 10 m spacing ring gets a thin dark casing so that it would stay visible where it leaves the woodland. The mock-up's example tree is mid-rack, so that last case is not actually shown.

For Charcoal and Spruce the mock-up only approximated the map's surround. Use the simulator's own values for those two.

### 4.5 Floating bars

| Scheme | Bar background in the mock-up | Bar border |
| --- | --- | --- |
| Charcoal, Spruce, Ink | `--top` at 86% over the map, with a blur | `--edge` |
| Mist & Ink | `--top` at 97%. Nearly solid on purpose: a dark bar over a pale ground greys its small labels if the ground shows through | `--edge` |
| Introduction, All Mist | `--top` at 92% | `rgba(18, 48, 43, .2)` |

### 4.6 Values ready to copy

Written in the form the simulator's stylesheet already uses for Spruce. The ids are suggestions.

```css
/* Ink, and Mist & Ink (the two share their panel values) */
html[data-theme="mist-ink"], html[data-theme="ink"] {
  --page: #0b1412; --top: #10231f; --panel: #12302B; --panel-2: #193a34; --panel-3: #214740; --edge: #2f5750; --line: #3f6b62;
  --text: #EEF3E6; --muted: #C9D6C9; --faint: #8FA39A;
}

/* Introduction, and All Mist (the two share their panel values) */
html[data-theme="introduction"], html[data-theme="all-mist"] {
  --page: #C9DADC; --top: #EEF3E6; --panel: #E3EBE6; --panel-2: #F2F6EE; --panel-3: #D2DCCB; --edge: #B7C6C0; --line: #8FA39A;
  --text: #12302B; --muted: #2A4F48; --faint: #486860;
}
```

Each new scheme also needs its own values for the simulator's floating-control tokens `--ov-bg` and `--ov-edge` (4.5 gives the mock-up's equivalents), and the pale-ground schemes need the surround values in 4.4.

### 4.7 Reference images

| Scheme | 1920×1080 | 1280×720 |
| --- | --- | --- |
| Mist & Ink | `design-renders/blend-main-1920-mist-and-ink.jpg` | `design-renders/blend-main-1280-mist-and-ink.jpg` |
| All Mist | `design-renders/blend-main-1920-all-mist.jpg` | `design-renders/blend-main-1280-all-mist.jpg` |
| Ink | `design-renders/blend-main-1920-ink.jpg` | `design-renders/blend-main-1280-ink.jpg` |
| Introduction | `design-renders/blend-main-1920-introduction.jpg` | `design-renders/blend-main-1280-introduction.jpg` |
| Charcoal (Graphite) | `design-renders/blend-main-1920-charcoal.jpg` | `design-renders/blend-main-1280-charcoal.jpg` |
| Spruce | `design-renders/blend-main-1920-spruce.jpg` | `design-renders/blend-main-1280-spruce.jpg` |

Mist & Ink is also shown with the starting menu, the encyclopedia (two depths, both sizes), the Work Plan, the lessons and time menus, the minimised tutorial and the other four lenses. Charcoal is also shown with the starting menu, the encyclopedia and the Work Plan. `design-renders/all-six-colour-schemes.jpg` shows all six together. The three original variations are included for reference as `original-variation-*.jpg`.

## 5. Evidence

### 5.1 What was checked

| Requirement | Evidence | Result |
|---|---|---|
| Repository untouched | Integration worktree: `git rev-parse HEAD` = `71b25406…`, `git status --short` empty, before capture and at handoff. Main checkout: HEAD `bdeb6a32…`, status empty at handoff | PASS |
| Outputs only in the named folder outside the repository | Folder listing. The capture subtask's scripts and logs remain in `~/.ccf-orch/ui-encyclopedia-capture-20261205/`, also outside the repository | PASS |
| No personal name in any file | Pattern scan of every text file in the result folder at handoff: no match | PASS |
| Corridors are called racks | Scan of the mock-up's sources, the notes and this file for the other word: no match in any player-facing text | PASS |
| Figures are display-only | By inspection: every figure shown as text is a fixed string in `preview-source/js/data.js`. One note: to have something to draw, the mock-up's map (`map.js`) invents tree positions, sizes and a light pattern from a fixed seed, and orders the five example neighbours by size over distance. None of that is presented as a forestry result | PASS (inspection) |
| Screenshots by Claude Opus 5.5 at medium effort | T3 task record: executed model `claude-opus-5-5`, effort `medium` | PASS (task record) |
| Seven screen groups at both sizes | 20 PNG files per size; every file exactly 1920×1080 or 1280×720 (PNG headers read). I viewed the ten required screens at 1920×1080 and two at 1280×720; the rest were viewed by the capture subtask | PASS |
| Introduction page 2 has no dotted loop arrow | Capture subtask: the page contains no drawn path elements. I viewed the page 2 screenshot | PASS |
| Three variations, each with three screens; switches for variation, screen, size | `check-clicks.mjs` | PASS |
| Map-first; lenses separate from actions | `check-clicks.mjs`: after each of five lens switches the map still has 288 trees and the two ticks are unchanged | PASS |
| Mark → Quote → Approve → Execute; Advance Year and Skip to Review | `check-clicks.mjs`: stage names and order; Approve then Execute; the time menu contains both entries | PASS |
| Tutorial non-blocking, minimise and reopen, lessons list | `check-clicks.mjs` | PASS |
| Encyclopedia: ways in, return without losing place | `check-clicks.mjs`: opens at Crop Trees from the tutorial, at Basal Area from the status bar, at Sitka Spruce from the panel, at Crop Trees from the map; after closing, ticks and the approved plan are intact | PASS |
| Guided list, *Show all topics*, Free Play | `check-clicks.mjs`: 9, 12 and 12 topics; 3 *New* markers in guided, none in Free Play | PASS |
| Three depths and the global preference | `check-clicks.mjs`: the three texts differ; the chosen depth carries to the next topic | PASS |
| Three topics written at all depths; twelve-topic structure | `check-clicks.mjs` and inspection | PASS |
| One offline file, no outside resources | `preview.html` contains no web address; no network request during the automated run | PASS |
| The blend as the owner described it | `check-clicks.mjs`: floating bars present; right-hand panel 400 px wide, at least 90% of the screen height, 16 px from the edge, rounded | PASS |
| "Gravel" scheme | Read as Graphite | **UNCONFIRMED** |
| Scheme matching the introduction | *Introduction*, *All Mist*, *Mist & Ink*. Sampled text contrast at least 4.5 to 1 | PASS |
| Nothing overflows or is cut off | `check-clicks.mjs`: overflow and clipped-text probes at both sizes in every design and every new scheme. Both probes are shown to detect a deliberately broken element | PASS |

`check-clicks.mjs` was run at handoff against `preview.html` with SHA-256 `5f8688229cb03d1a858ce4e1dae7cb49cf5ed1b397346876bda1cfaf74a9f31c`: exit code 0, "passed 246, failed 0".

### 5.2 Not checked

- Any behaviour in the real simulator. Nothing was built there.
- Independent review.
- Real players, and long sessions.
- Browsers other than Edge 158.
- Keyboard-only use and screen readers.
- Colour contrast beyond the sampled text. Icons, borders and map markings were not measured.
- The cost of the mock-up's blur on integrated graphics.
- The pale-ground schemes in the 2.5D Stand view and on the mini-map.
- The accuracy of the encyclopedia text against sources.
- Whether the design fits the simulator's data-size limits or its automated gates.

### 5.3 Files

`MANIFEST.sha256` in the result folder lists every file with its SHA-256 (104 files, excluding the manifest and this handoff). Its own SHA-256 is `3479367c3ababd8939f5569296d3b74741fa694e93a0f939c8513b55f6b63d31`.

| File or folder | Size | SHA-256 |
| --- | --- | --- |
| `preview.html` | 2.6 MB | `5f8688229cb03d1a858ce4e1dae7cb49cf5ed1b397346876bda1cfaf74a9f31c` |
| `DESIGN-NOTES.md` | 24 KB | `5ddeff30a31b38ab20faaeeff45ec2844b6740d8d4ee05b62ea27bddcd58bbba` |
| `preview-source/build.mjs` | 2 KB | `bec373505fcc426fa68cbf2575a6c4534639bdbdb64cb3cad95e0abc7eed7617` |
| `preview-source/check-clicks.mjs` | 22 KB | `dde5ab1794cde627b8a86783b107a7ac6b37f5e3e2ce2663e2cea1689babc20d` |
| `preview-source/shell.html` | 4 KB | `d6ad152888f1547d5fe7653a41af8802401b8801715e9d1fa3f160b0734434c5` |
| `preview-source/css/00-shell.css` | 4 KB | `9efb52bc41d15b807428b924c3c24401d07f03909c122c7188d4bbc6bcd8ddda` |
| `preview-source/css/10-shared.css` | 8 KB | `e7b63e3b43ff45b27581639f0792c59dfb4eb608dce558915a94ebf7103171fa` |
| `preview-source/css/20-v1.css` | 35 KB | `6affb9a049d195dc26bcb460504f9c6d084807847d1dd05084410be0f672a045` |
| `preview-source/css/30-v2.css` | 38 KB | `984351a3bb9f77b244b60cfd25b2437e6a5e7c230b2282da9dc9e3d923f02c38` |
| `preview-source/css/40-v3.css` | 30 KB | `65c03ee798ba4553ca66e4b46a9f197ce6bc7ae4f1b4e815542c17c11ec43956` |
| `preview-source/css/50-v4.css` | 7 KB | `a2b409796c1f0d06f4525ba2d54ac0ad230965a4bd451f88aec66f0d8feaa6fa` |
| `preview-source/css/60-scheme-intro.css` | 3 KB | `7d702aa7e616df9194199f85ca7ab0f6d02acf4a55183935b5fdceac10445e0d` |
| `preview-source/css/70-scheme-pick.css` | 3 KB | `cc09e6fd1c43a7d545ab1e4384681bdb25ffc6bea6e8a6e1c0531fc7d4ad5be2` |
| `preview-source/js/app.js` | 11 KB | `f99f9d422541cf4f24e8976cb673a9c5cdcec367ca7464935d4d9a1e8f112102` |
| `preview-source/js/common.js` | 13 KB | `cb1ec6f7b8e3cbf7322cfcc6844114369971d2b927c4c78328eda3ee24607d30` |
| `preview-source/js/data.js` | 27 KB | `bc13df9e525c9028cb2b1d5f28dc7d67e9694659d2a234d9cfa22b80e5e1a141` |
| `preview-source/js/map.js` | 10 KB | `23feab28f2671503a4d7e4f4a94931325a1ab67079b6691bd901ed3293ccb21e` |
| `preview-source/js/v1.js` | 16 KB | `e1cc936dd183ec33ae8cb68289eea68a2c3ee67bab34c8eee9e738704c71beb8` |
| `preview-source/js/v2.js` | 16 KB | `3b33269db7e39b247a02b3506d660e0f95d632b84729b2226c4ed0c0f4e38bc4` |
| `preview-source/js/v3.js` | 15 KB | `95b9455baeeb9d0a318d00b9b239d41277ded4d0d901de625250f7ff3d3d87f6` |
| `preview-source/js/v4.js` | 5 KB | `5a2fc159a08939a8983b3d50dc04098a9db5e7f84f3e1611896fd629a002b38e` |
| `preview-source/assets/` | 11 files, 2.4 MB | see `MANIFEST.sha256` (copies of the simulator's fonts (with licence texts), paintings and crown images) |
| `design-renders/` | 32 files, 11.6 MB | see `MANIFEST.sha256` (reference images of the design) |
| `screenshots/1920x1080/` | 20 files, 23.5 MB | see `MANIFEST.sha256` (real screenshots of the current build) |
| `screenshots/1280x720/` | 20 files, 9.6 MB | see `MANIFEST.sha256` (real screenshots of the current build) |

### 5.4 Re-running

From the result folder, on Windows with Node and Microsoft Edge:

```text
node preview-source/build.mjs          rebuilds preview.html from the sources (same bytes if nothing changed)
node preview-source/check-clicks.mjs   expects: passed 246, failed 0   and exit code 0
```

## 6. Facts about the current code that a specification or task packet will need

Observed at `71b25406` under `Tools/MultiRackSitkaP1Lab/` unless stated. Line numbers are from that commit.

**Colour schemes**

- `src/Ui/multi/multi.css:3` The default (Charcoal) values sit on `:root`. `multi.css:20` Spruce is one block, `html[data-theme="spruce-forest"]`, that replaces the ten values in 4.2 and `--ov-bg`.
- `multi.css:18` A comment states that status colours are deliberately not redefined per scheme, so their meaning never shifts. The light schemes in this handoff need an exception to that rule, limited to light panels.
- `src/Ui/multi/multi.html:627` The picker is a `<select id="theme-select">` with two options, inside the status bar.
- `src/Ui/multi/store.js:830` `THEMES` lists the allowed ids. `store.js:828` the choice is saved in the browser under `ccf-theme`. An unknown id falls back to the default.
- So a new dark scheme is one stylesheet block, one `<option>` and one entry in `THEMES`, plus the existing theme test under `tests/theme/`.
- `multi.css:13` The map's surround uses `--exterior-1`, `--exterior-2`, `--exterior-ink` and `--interior`; `multi.css:257` draws the gradient. But `#142218` is written directly at `multi.css:828 and :1117`, and the ruler label colour at `multi.css:1038`. A pale surround needs those turned into tokens first.
- `multi.css:1125` Floating controls already exist in the simulator (`.ov-pill`), with their own tokens `--ov-bg` and `--ov-edge` (`multi.css:1112`) and a 3 px blur. The design's floating bars are the same idea with a different shape. The mock-up used a 16 px blur, which is heavier.
- `multi.css:166` The current lens is drawn in `--blue` today. `multi.css:1156` *Advance Year* in the status bar is dark green (`#1d4a40` with a `#5fb39b` border). The design makes the first cream and the second butter.
- `multi.css:1112` The inspector width is a token, `--insp-w: 320px`. The design asks for 400 px at 1920×1080.

**Typefaces**

- `multi.css:28` The workspace uses the system font.
- `src/Ui/multi/intro/intro.js:16` Newsreader and Figtree are bundled, but only the introduction loads them. It fetches the font files and registers them from bytes, because the page rules allow no font addresses.

**Page rules that shape the build**

- `src/Ui/PlayerApi.cs:34` The page policy is `style-src 'self'`: no inline styles. The mock-up sets the width of each crowding bar inline; the real page must use a class or set it from script.
- `build/2d-gate/module-graph.mjs:344` A gate requires exactly one script element in `multi.html`. Interface files are compiled into the program (`src/Ui/SitkaP1.Ui.csproj` has 85 embedded-resource entries, and `src/Ui/MultiRoutes.cs` lists each served file), so a new file needs both updated and every change needs a rebuild.

**Things the tutorial and tests hold on to by name**

- The lessons point *Show me how* at elements by id. Chapter 1 uses `stand-chip` (`tutorial/lessons/01-reading-releasing.js:41`), `crop-button`, `competition-content`, `add-form`, `advance`, `learn-then-now` and `history-open` (`:169`). Chapter 2 uses `mode-cell`, `mode-plant` and `advance`. The controls lesson uses `woodland-minimap`, `lens-bar`, `crop-button` and `execute`.
- `multi.html:548` `blank-start-prompt`, `:580` `lens-bar`, `:610` `tutorial-dock`, `:625` `stand-chip`, `:629` `advance`, `:1435` the `tutorial-opening` dialog. The starting menu replaces the first and the last.
- `tutorial/curriculum.js:104` The three start choices and all tutorial button wording live in one place. `:51` holds "Why does this matter?".
- `tutorial/lessons/02-next-generation.js:11` A comment records that the lesson's simplified mode hides the Regeneration lens button and the Plant and Spot Clear tools. The design always shows five lenses, so this needs a decision.
- `store.js:123` Eight short explanations already exist (lenses and tools, crowding score, Crop Tree, the Work Plan gate, the harvest minimum, felling choices, simulated light, count scope). They are the nearest thing to an encyclopedia today and could seed it. `store.js:165` lists the keyboard shortcuts, including keys 1 to 5 for the lenses.
- Automated interface tests live under `tests/` (for example `tests/theme`, `tests/intro-three-page`, `tests/tutorial-*`, `tests/ui-redesign`, `tests/fullscreen-layout-ui`, `tests/map-first-lenses-ui`). I did not run them and did not check which element names each depends on.

**Since the screenshots**

- The trunk has moved from `71b25406` to `5660315c`. Inside `src/Ui/multi` those commits change only the 2.5D view files and three lines of `main.js` (a read-only pass-through of a tree's year of death, for the 2.5D view). `multi.css`, `multi.html`, `store.js`, `tutorial/`, `intro/` and `panels/` are identical, so the line numbers above still hold on the trunk for those files.

## 7. Suggested order of work (proposal only; nothing here is started or authorised)

The project rule is one small, playable improvement at a time. This design can be built as separate steps, each of which leaves the simulator working. The Manager decides classification; in my reading this is substantial player-facing interface work, which the workflow normally treats as needing a specification.

1. **Colour scheme.** Add the chosen scheme to the existing colour switch. For a dark scheme (*Ink*) this is one block of ten values, one menu entry and one list entry. *Mist & Ink* also needs the map's surround colours turned into tokens.
2. **Typefaces.** Load Newsreader and Figtree for the whole page.
3. **Top of the screen.** Status bar in plain words; *Skip to Review* beside *Advance Year*; `New` and `Saves` moved.
4. **Lens bar and tools rail.** Including the Overlays menu, which still needs designing.
5. **Floating right-hand panel** with the reordered Tree tab and its fixed foot.
6. **Work Plan tab** with the four stage names.
7. **Tutorial card and lessons list.**
8. **Starting menu**, replacing the blank start screen and the start pop-up.
9. **Encyclopedia shell** with the three written topics, then the remaining text with a source check.

Steps 3 to 8 each move controls that the tutorial's highlights and the automated interface tests refer to by name, so each step needs those updated in the same change.
