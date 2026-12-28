# Independent review · Field Tablet, waypoint, Inspector and moss

Reviewed code commit `de148a64b4df2b59cba851a005630986f190688c` and tip `029e4640728520ec253b9f663d2e323d9e2fc8b6` (documents only after the code commit), against base `9684229f3f`. Player under test: L116 on Linux, Intel UHD 630, Vulkan, private display, real mouse and keyboard input.

One blocking defect: in the upright tablet grip, the tree card's text runs underneath its own button. Everything else requested works.

## Findings

### 1. BLOCKING · The tree card cannot be read in the upright grip

- **Where:** `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss:156-158` (`.portrait .tree-drawer` rules) and `Assets/ForestPrototype/Editor/RackTabletFitTests.cs`, `FullHeightMapOnlyOpensADrawerOnPickAndClosingKeepsTheExplicitPin(500,800)`.
- **Reproduce:** raise the tablet with T, press G three times, press Tab, click any tree. Same result at 1920 × 1080 and 1280 × 720 on a freshly opened card. At 1080p I also saw it on a card already open when the tablet was turned.
- **Observed:** Set Waypoint covers the end of both lines. The player sees "R1-99 · Sitka spru" and "26.2 cm DBH · Crop T…", or "R1-5 · European b" and "22.2 cm DBH · No ma…". Longer marks such as "Approved to fell" lose more.
- **Expected:** requirement A asks for a card with the essentials. Species and mark must be readable in every grip the G key offers.
- **Cause:** the upright rules intend the text to take its own line above the buttons, but it does not wrap. The text gets 142 units and the longest second line needs 215.
- **The test does not catch it:** the 500 × 800 case checks only that the buttons lie inside the card. I added one temporary overlap assertion. That case then failed while 800 × 500 and 1080 × 559 passed. The assertion was removed. The 22 retired card-fit cases included real cut-off and overlap checks in both grips, and nothing replaced those for this card. The repair should include such a check.

The other three grips and full screen show the card correctly.

### 2. Note · The default tablet costs frame time

Medians at 1080p, new build against base, in two pairs: 130.7 against 121.2 ms, and 193.5 against 178.8 ms in an opened-up view. That is about 8% slower with the tablet raised, in line with the reported 118.0 to 133.8 ms. It follows from the larger landscape glass. On this computer the walk already runs at 5 to 9 frames a second, so the player loses less than one frame a second, and only while the tablet is up. Walking views were level: 108 to 109 ms against 109 to 111 ms standing, and 114.6 against 114.2 ms at a moss collar.

### 3. Note · The crown chevron is rarely seen

In closed canopy the crown top is normally outside the view or behind foliage. In my walks the player was guided by the compass and the ground ring, not the chevron. The requirement allows either, and nothing clipped through nearer stems.

### 4. Note · One moss test only reads the shader text

`RackRootMossTests.ContactFillAndTuftDetailAreConfinedToTheMossCollar` searches the shader source for certain lines. It cannot tell whether the dark rim is visible. I judged that from pictures instead.

## Requirement by requirement

- **A. Tablet:** met except finding 1. The map fills the glass height, the old bottom panel is gone, marks are crisp, and the active half is outlined. The north arrow and facing agree with the view. A southern edge tree stayed visible with the card open, at normal zoom and at ×4.8. Walking worked with the cursor free, and mouse-look worked with it captured. Esc lowered the tablet with the card open, and × closed only the card.
- **B. Work Plan:** met at both sizes and in the upright grip, with 2, 3, 8 and 13 marks and with page changes. Opening it straight after a mark showed the waiting message, then the right figure. A slow answer waited. A missing route, an unreadable reply, a stale revision, a wrong fell count, a missing number and a hung request each showed "Projection unavailable". The next good answer recovered, and the walk went on normally. That marking stays available after a failure rests on the recorded session test, and the empty plan on the recorded layout test.
- **C. Waypoint:** met. The compass wrapped correctly at north and showed an edge arrow for targets behind. A dropped pin replaced the lesson target, and Delete brought the lesson back. Hidden HUD removed the compass. Hiding the pinned tree with Q left only the compass, and restoring it brought the ring back.
- **D. Inspector:** met. It is 402 units wide against 510, about 21% slimmer, and clear of the hand and the controls at both sizes, also beside the tutorial. Auto-switch on aiming and auto-close on walking away worked. The lesson, rival rings, lens and separate rivals list still work, and no text points at the removed list.
- **E. Moss:** met. In shade, the dark rim is gone on beech, Sitka and oak, with no pale rim. In sun, some dark areas remain on the shaded side of roots. They are ordinary cast shadow and also appear in the base. The collar has more visible grain and merges with the floor. The change in texture is real but modest, most noticeable within a few metres.

## Tests and guardrails

I read the full change and the recorded results: EditMode 903 passed, PlayMode 4, Vulkan 25, all at the code commit. Of the 42 test names that disappeared, most cover removed features or were renamed. The card-fit cases are the real loss (finding 1). All changed files are inside the allowed paths, each commit has an `Executed-By:` line, and I found no personal names, host paths, "corridor" wording or forestry calculation in Unity.

## What I ran

- Eight walks: six on L116 (two sizes, free, tutorial and second-half) and two on the base. All returned to the map, with **0 exceptions**. After the first 1080p walk I confirmed that the Crop, Habitat and Fell marks were kept on the map.
- One Unity run of the six tablet-fit cases with the temporary assertion.

## Not tested

In the player: an empty Work Plan, a new mark after a failed projection, and the longest Inspector text. Also Windows, other graphics hardware, hills, live window resizing, a pin on a neighbouring rack's tree, a pinned tree that has actually been felled, and Q preview hitches. I did not repeat the full test suites.

INTEGRATION DECISION: NEEDS CHANGES
