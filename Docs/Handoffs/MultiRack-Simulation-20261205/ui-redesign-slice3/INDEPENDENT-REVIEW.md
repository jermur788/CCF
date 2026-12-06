# Independent review — MultiRack UI Redesign Slice 3

- **Date** 6 December 2026
- **Review** Codex GPT-6.2 Sol, independent of the Claude implementation thread
- **Candidate** `feat/multi-2d-ui-redesign-slice3-v1` at `8fb69bbf5dbbf95ef73dbfd85a32bd58cdb511fe`
- **Product** `e2fe057a075f9cbe27c015a31d274a5348367cdd` over base `a1513604a3ce745e170a92b56af809d651d7779f`

Source locations below are relative to `Tools/MultiRackSitkaP1Lab`. Findings use the Slice 3 task packet, the blend design handoff and the locked Slice 2 lens rule.

## Findings

| Severity | Location | Evidence |
| --- | --- | --- |
| MAJOR | `src/Ui/multi/multi.html:620`, `src/Ui/multi/multi.html:697`, `src/Ui/multi/main.js:1019` | Opening either floating card from the keyboard leaves focus on its trigger. In Linux Chromium at 1280×720, Enter on Overlays opened the card, then Tab moved to Map Key. Enter on Map Key opened the card, then Tab moved to an SVG control outside it. One reverse Tab from either trigger also stayed in the lens bar. Both cards occur before the triggers in DOM order and opening sets visibility and `aria-expanded` without moving focus. A player following the forward Tab order skips the new actions. Give each card a focus path from its trigger and retain focus return on dismissal. |
| MINOR | `src/Ui/multi/multi.html:639`, `src/Ui/multi/main.js:2359` | The ground choices announce themselves as a radio group. With focus on None, a real Right Arrow press left None focused and checked. Each custom radio is separately tabbable. Implement the arrow-key and Tab behavior of a radio group so its keyboard interaction matches the semantics. |
| MINOR | `src/Ui/multi/main.js:1005`, `src/Ui/multi/main.js:2188` | A dismissed Map Key can consume a later Escape. At 1280×720, I opened Map Key, enabled Show all symbols, dismissed the card with Escape and entered Inspect Cell. The next Escape left Inspect Cell pressed and focus on its tool button. A second press exited the mode. The close handler hides the card and leaves its expanded state set, so the global Escape handler consumes a press on a hidden card. Scope the Escape layer to a visible card or clear its expansion on dismissal. |
| MINOR | `src/Ui/multi/multi.css:1693`, `src/Ui/multi/multi.css:1981` | At 1280×720 with Chapter 1 open, Overlays covers 78 px of the tutorial card horizontally and cuts off several lines of instructions. Expanded Map Key covers roughly 108 px horizontally and cuts off parts of the heading and body. Both captures show the right-hand panel clear. See `1280x720-06-overlays-open.png` and `1280x720-09-map-key-all-symbols.png`. |

## Independent gates

| Gate | Result |
| --- | --- |
| Pinned .NET SDK and P0 reference | `8.0.133`. SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS, 0 warnings and 0 errors. Built from the candidate sources with `--artifacts-path` on a disposable RAM filesystem to preserve the candidate checkout. |
| `node build/2d-gate/module-graph.mjs` | PASS, 35 modules, all reachable and acyclic, one module script tag. |
| `node tests/theme/theme.test.mjs` | PASS, 27 checks. |
| `node tests/intro-three-page/check-intro-contract.mjs` | PASS, 128 checks, zero failures. |
| `node tests/tutorial-planting/chapter2.test.mjs` | PASS, 40 assertions. |
| `git diff --check` and `git diff --check a1513604..HEAD` | PASS. Candidate status clean before and after review. |
| Builder's unmodified Chromium probe, run against independent fresh Release servers | **133/133 at 1920×1080** and **133/133 at 1280×720** in Linux Chromium 156.0.8078.79. Each run used a disposable fixture, profile and output directory. Both reported zero console, CSP, 404 or 5xx errors and one deliberate planting refusal. The separate keyboard checks above exercise sequences absent from those 133 checks. |

The full base-to-HEAD diff contains seven existing Multi UI files, two existing browser test drivers and two Slice 3 handoff files. It stays within the file fence, including the exclusions for Assets, Packages, ProjectSettings, Docs/Project, Core, wwwroot, the 2.5D renderer directory and its tests. The route table, project file and dependency graph are unchanged. Served `multi.html` has zero inline style attributes and one script tag at both sizes. The new JavaScript uses server data to decide what to display and counts enabled overlays. It adds no forestry, timber or financial calculation. The remote-tracking main and integration refs still match the supplied pins.

## Behaviour and visual inspection

I inspected the actual PNG captures at both dimensions, using the numbered shots below and native-resolution crops where text or overlap needed a closer look.

| Area | Observed |
| --- | --- |
| Overlays, shots 06–07 and 25 | The popover has a readable 14 px rounded surface above the bar with a visible gap. Ground choices, scouting switches, candidate count and stepper are visible in their respective states. The badge counts enabled ground, scouting and moisture overlays, and clears at zero. Single rack shows the focus rack and Adjacent racks restores its neighbour. Soil Moisture is absent on the fixture without zones and in Trees. On the moisture fixture, toggling it off takes the rendered zone count from two to zero and clears its badge. Escape, re-click and outside click dismiss the card. The 1280×720 tutorial overlap is recorded above. |
| Map Key, shots 08–10 | The Woodland key shows named species and status symbols, including the rack boundary. Trees adds reference and competitor symbols, and Regeneration supplies its ground and regeneration symbols. Show all symbols expands to a larger named list with descriptions. Mist & Ink and Ink captures show legible labels and distinct symbols. The probe's label and context contrast checks passed across Mist & Ink, Ink, Charcoal and Spruce. Both card states clear the right-hand panel. The expanded laptop capture overlaps tutorial text as described above. |
| More, shots 11–14 | Navigator, Trees, Results and Details each show the segmented controls, selected pill and Newsreader heading in the floating 400 px or 320 px panel. The Mist & Ink captures and computed background and border checks show no legacy dark-blue card in the four exercised views. Navigator scope tags and cycling controls are visible. The Trees table retains its own horizontal scroll region. The Results skip-summary color was inspected in CSS at `src/Ui/multi/multi.css:2122`. Rendering that specific summary after a real skip is **NOT VERIFIED**. |
| Ground, Plant and Spot Clear, shots 15–21 | The ground readout shows the 2.5 m cell and its readings. Plant shows the species selector, 8-year shelter and spot-clear options. Both drafts show a fixed queue button, with Inspect Cell's clear action also at the foot. The forms and foot controls are legible at both sizes. Repeating the same planting point returned HTTP 409 with `Phase2DuplicateOrder` and displayed the Core text `two orders of one kind name the same point: P2W0004` verbatim. The pending orders retained Mark → Quote → Approve → Execute, with Approve offered and Execute unavailable. |
| Utilities, shots 01–05 and 22–24 | The fresh Starting Menu measured 660×501.5 at 1920×1080 and 580×412 at 1280×720 with Inspect a real woodland visible. The catalogue opened, a survey loaded, and exiting from a fresh start returned focus inside the Starting Menu. Money was visible from Settings & Controls with a woodland open and opened the existing Year-0 confirmation. The shortcut card opened from the menu and by `?`, stayed closed when `?` was typed in the tree ID field or another dialog was open, and dismissed with Escape. |
| Lens visibility and safety | Independent reruns showed Woodland and Trees in Chapter 1, Regeneration added in Chapter 2 and all five in Free Play. The guarded number keys use the same allow-list. The unchanged completion and Show all controls logic was verified in source at `src/Ui/multi/tutorial/runner.js:988`. UI checks observed the expected `aria-expanded` and `aria-pressed` transitions and Overlays focus return after Escape from a control inside the card. Key dispatch and the candidate diff show no shortcut for approval, execution or session reset, and no server-rule change. |

## Qualification limits

**Real Windows Microsoft Edge is NOT TESTED.** The owner-approved Linux Chromium substitution is acceptable for this branch-only review. The keyboard findings determine the decision below.

The two changed browser test drivers passed `node --check`. Full driver execution, 2.5D suites, Unity and other platforms were **NOT TESTED**. The unchanged ancillary DOM smoke suite is outside the required gates. Its supplied log reports 298 passed and four failures (M09, J01, J02 and J99). Its baseline equivalence is **NOT VERIFIED** in this review.

INTEGRATION DECISION: NEEDS CHANGES
