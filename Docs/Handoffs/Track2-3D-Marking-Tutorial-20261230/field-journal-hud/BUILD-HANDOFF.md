# Field journal in the woodland walk

Local implementation on `feat/unity-3d-field-journal-hud-20261231`. The built code is `35694a5e8a667eeabbe1c1b7ee7d89af501fc85d`. The approved Unity base is `3d33e15cd304e8cc8dadc8433dd0eded0563c9cb`. The local test host ran the approved bridge from `22b7c2639ded816f79a1f3ac1d910fe828f5a6b5`. No push, pull request or merge. Owner visual review and independent review remain open.

All evidence paths below start in the external scratch folder `unity-3d-field-journal-hud-20261231/`. The neighbouring folder `unity-3d-combined-planting-compass-20261231/` holds the reference build and baseline.

## Scope

All code paths are relative to `Assets/ForestPrototype/`.

| File | Change |
| --- | --- |
| `Bridge/RackTopLine.cs` and its `.meta` | Own the labels, sprig, fading mesh and three existing RackInk symbols. Compare inputs before touching the labels. |
| `Bridge/Resources/WalkOverlays.uss` | Remove the old box, size the type and reserve the right column. |
| `Bridge/RackWalkHud.cs` | Put the journal behind the existing overlays. Remove the old status and its mouse hit area. |
| `Bridge/RackHudState.cs`, `Bridge/RackStand.cs` | Carry the year, occupied map, home rack flag, progress availability and optional figures into the walk. |
| `Bridge/RackMaps.cs` | Cache living stem shares on the map and preserve them across marking edits. Validate optional readings and format the units. |
| `Bridge/RackSession.cs` | Start the optional read after a validated snapshot. Keep missing progress distinct from zero. |
| `Editor/RackFirstWalkTests.cs`, `Editor/RackSessionTests.cs`, `Editor/RackTabletFitTests.cs`, `Tests/PlayMode/RackWalkPlayTests.cs` | Check the session, actual UI elements, panel layout and rendered pixels. |

The journal ignores picking. The compass, tutorial, checklist, lower controls, tablet and inspector retain their existing layouts and inputs. No canopy section, package, scene, prefab, project setting, save, server or simulation change.

## What the numbers mean

- The year is the session's ecological year, including Year 0. The rack is the player's occupied index plus one. Neither follows the tablet selection.
- Species percentages use living stems in the occupied rack. The existing map excludes standing dead trees. Seedlings and planned planting are separate. Rank by count, then short name. Group everything beyond the first three into “other”. Floor each share and give remaining percentage points to the largest remainders in display order. Empty or partial samples have no mix.
- Habitat Trees means earlier designations still in force. On the starting rack subtract this walk's net Habitat additions from the current count, bounded at zero. A cleared or converted earlier designation stops contributing. A neighbouring rack keeps its own count. The server records net edits per tree and the objective does not narrow live progress. Draft marks now show **this walk** in Crop, Habitat, Fell order, while the tablet's Work Plan still shows the whole rack. A clean walk reserves an empty slot. Taking out a can or having positive net marks reveals the tally.
- The optional GET to `api/unity-bridge/rack-map-summary` starts once on entry, and again only on a fresh snapshot with a changed committed source. Mark edits, pending planting, a rack crossing and frame updates do not change these readings. The request runs independently with a three-second timeout. It does not acquire or extend the lease. A missing route, missing `hud`, failed read or mismatched session and revision leaves the optional fields out. The response's rack index and area ID must agree with the corresponding map row.
- With tracking off, explicit null volume and area select the fallen log count, including zero and singular “1 deadwood log”. This is the Scenario 1 rule. With tracking on, use remaining standing plus fallen volume divided by area in hectares, `deadwoodVolumeM3 / (areaM2 / 10000)`, to at most two decimal places. An invalid pair is omitted.
- With Money on, copy `cashBalanceDisplay` verbatim. Divide `remainingLandownerMinutes` by 60 as a decimal and show up to two decimals. The line shows the remaining part of the Stand Map allowance. It omits the annual limit and minute annotation. Unknown fields close up independently.

## Journal compared with the Stand Map

For each private session, `compare.py` compares `../multi/view` with the bridge readout before entering. The Stand Map's tree IDs, living flags and species supply the denominators. The table shows actual living stem counts followed by the percentages read on screen, in the same order. S = Sitka, B = Beech, O = Oak. In the wood column the inputs are m³ and m², followed by the result in m³/ha after conversion to hectares. Other rows compare fallen logs. A dash means hidden. Budget values show Stand Map cash and remaining / annual hours followed by the line. All displayed years and rack numbers matched.

| Walk, year, rack | Stand Map stems → journal % | Earlier Habitat, map → journal | Wood, map → journal | Budget, map → journal |
| --- | --- | --- | --- | --- |
| First, look-only, tall card and timing, Y0 R1 | S123 → 100 | 0 → 0 | 0 → 0 logs | Off → — |
| Follow-up, Y4 R1 | S121 → 100 | 1 → 1 | 0 → 0 logs | Off → — |
| Free planting, Y0 R1 | S75 B41 O23 → 54/29/17 | 0 → 0 | 0 → 0 logs | Off → — |
| Cleared Sitka, Y0 R1 | S30 → 100 | 0 → 0 | 0 → 0 logs | Off → — |
| Mixed, Y0 R1 | S62 B45 O36 → 43/32/25 | 0 → 0 | 0.239386 / 800 → 2.99 | €9,491.00 and 39.8 / 40 → €9,491.00 and 39.8 h |
| Mixed, Y0 R2 | B51 S48 O45 → 36/33/31 | 0 → 0 | 0 / 800 → 0 | €9,491.00 and 39.8 / 40 → €9,491.00 and 39.8 h |
| Thinned mixed, Y0 R1 | S33 B25 O18 → 43/33/24 | 1 → 1 | 0.239386 / 800 → 2.99 | €7,895.96 and 39.8 / 40 → €7,895.96 and 39.8 h |
| Wider stand, Y0 R1 | S69 B50 O37 → 44/32/24 | 0 → 0 | 0 / 1200 → 0 | €12,000.00 and 40 / 40 → €12,000.00 and 40 h |
| Wider stand, Y0 R2 partial | B56 O52 S48 → — | 0 → — | 0 / 1200 → 0 | €12,000.00 and 40 / 40 → €12,000.00 and 40 h |
| Compatibility relay, Y0 R1 | S62 B45 O36 → 43/32/25 | 0 → 0 | 0.239386 / 800 → — | €9,491.00 and 39.8 / 40 → — |

Only occupied racks are in the table. The timing runs used the same Scenario 1 start. The other racks are recorded in `logs/comparison.txt`. A partial rack can have complete deadwood data because the optional request covers the woodland independently of the visible trees. The relay simulates old responses from a Money-on stand.

`audit.py` reconciles the final captured progress against the sets of marked IDs before and after each walk. The journal and the net new Stand Map designations were 1/1/1 in the first walk, 0/1/0 in the follow-up and 0/1/0 after thinning. In the follow-up one older Crop designation was removed and one new Habitat designation added. The rack went from 6/1/0 to 5/2/0. The two tall-card fixtures retained their earlier 2/0/1 and 3/0/1 without showing them as new marks. Other walks made no new tree designations. An equipped spray can shows 0/0/0 in that case. Planting entries do not count as marked trees.

Raw input, pose, player logs, entry map and summary, and returned map are in `play/runs/<walk>H/`, with one extra `free/` component for planting. See `logs/audit.txt` for the before and after totals. These comparisons use the data served to the Stand Map and a visual read of the player captures. No browser image recognition is involved.

## Player and screenshot index

The Linux x64 build is `build/CCF-S1-20261231-L03-35694a5-Linux-x64/CCF.x86_64`. Unity 6000.6.0f1 built from a clean checkout. The builder checked 187 files. It reported the existing whole-art-pack checksum difference and confirmed that the required files matched. Only the final player from this pass remains. The previous combined reference player was preserved.

| SHA-256 input | Digest |
| --- | --- |
| Linux executable | `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59` |
| Package manifest | `847eb2dd6c868170bab01f34c055555dbb2dff891ced79af0048e9b87de3ee79` |
| Full directory listing with file hashes | `e35d6e5157a575a9f2e51e32dfd36f4cc31f99fb7d60e059fe1e0a6cccc7941d` |

Recompute the directory digest from inside the build with `find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum`. The executable is the Unity launcher. Use the directory digest to identify its content.

Evidence uses real keyboard and mouse input on a private Xwayland display with Vulkan and a local bridge session per walk. Each screenshot name below starts in `shots/`, ends in `.png` and uses `H` for either `720` or `1080`. The comparison sheets are `proof/field-journal-1280x720.png` and `proof/field-journal-1920x1080.png`. Full-resolution side-by-side pairs are in `proof/{1280x720,1920x1080}/{clean,marks,mixed,clearing}.png`, player on the left and D on the right. The reference samples use different years, inventories and camera positions.

| State | What to see | Evidence |
| --- | --- | --- |
| Scenario 1 before marking | Sprig, Year 0 over Rack 1, 100% Sitka and two known zeroes. The right slot stays empty | `firstH-clean` |
| Can out, marking, gap preview | Zeroes on equip. Crop, Habitat and Fell change independently. Orange outlines and the Q hint temporarily replace the tally | `firstH-can`, `firstH-rival`, `firstH-habitat`, `firstH-preview`, `firstH-marked` |
| Inspector, minimap, tablet | Each fits below the line. Full tablet view clears the journal | `firstH-inspect`, `firstH-mini`, `firstH-tablet`, `freeH-free-whole` |
| Look-only | The original refusal and the inspection hint remain visible. R drops the figures and preserves the existing help | `lookH-look`, `lookH-minimal`, `lookH-hidden`, `lookH-restored` |
| Partial rack | Walk into Rack 2 of a 60 m wide stand, beyond the 25 m snapshot coverage. “Marks unavailable · Rack not fully loaded” replaces marks. Mix and Habitat Trees disappear. Confirmed deadwood and economy remain | `wideH-clean`, `wideH-marks`, `wideH-cross` |
| Free walk | Gold second row under the reserved slot, clear of the compass. Review text with the Esc hint is separately exercised by Fit | `moneyH-active`, `cutH-mark` |
| Planting and undo | Planting message, draft planting and undo feedback. A rejected placement leaves two pending entries | `freeH-free-open`, `-double`, `-early`, `-undone`, `-removed`, `-pair`, `-adult` |
| Waypoint and R cycle | Set the pin, lower the tablet, cycle through Minimal Sight and Hidden, restore Field Frame, then clear the pin. The compass stays in its own space | `freeH-free-set`, `-pin`, `-minimal`, `-hidden`, `-restored`, `-cleared` |
| Tallest guide and checklist | Substitute Habitat cards (R1-36 and the taller R1-75) with objectives expanded, collapsed and restored | `highestH-expanded`, `highestH-collapsed`, `highestH-restored` and the same suffixes for `tallH` |
| Year 4 follow-up | One protected tree on entry. A new Habitat mark appears separately | `yearH-entry`, `yearH-compared`, `yearH-unmark`, `yearH-treeinfo`, `yearH-marked` |
| Mixed woodland, Money, walking between racks | Species and deadwood change. Cash and hours stay constant | `moneyH-clean`, `moneyH-crown`, `moneyH-cross`, `moneyH-crossup` |
| Sky and thinning | Real cleared views, slow upward camera movement and matching hidden-HUD sky captures | `skyH-clearing`, `cutH-gap`, both prefixes with `-pan00` through `-pan13`, `-sky` and `-hidden` |
| Earlier server shapes | A test relay strips `hud` at 720p and returns HTTP 404 for the route at 1080p. The Money-on stand still works without any optional figures | `legacyH-clean`, `legacyH-marks` |

## Fit and visual review

Panel measurements use the actual UI Toolkit bounds at 0.8 and 1.2 scale. The table gives approximate physical pixels from the upper left. The longer substitute Habitat explanation for R1-75 matches the maximum height in the card sweep. The first R1-36 run had one fewer line at 1080p. I ran both variants with the objectives open and checked the screenshots against the measurements.

| Element | 1280 × 720 | 1920 × 1080 |
| --- | --- | --- |
| Journal row | x 22–1258, y 0–46 | x 32–1888, y 0–70 |
| Compass | x 430–850, y 50–86 | x 644–1276, y 76–130 |
| Tallest guide | x 914–1266, y 56–459 | x 1452–1898, y 74–665 |
| Checklist below that card | x 930–1250, y 470–562 | x 1476–1874, y 681–791 |
| Bottom controls start | y 636 | y 976 |
| Free walk second row starts | x 898, y 46 | x 1348, y 68 |
| Smallest main group gap in Fit | 34.4 px | 68.4 px |
| Smallest configured text size | 14.4 px | 19.2 px |

The right slot stays in the layout when the marks are hidden. The second row only occupies the right side when the tutorial is absent. The compact gap between the Habitat and wood labels within the same group is 22.4 px. The gradient itself extends behind the compass and fades out over 195 panel units. The fade has no hard lower edge.

Compared with D, the sprig has heavier strokes. The fade is deeper and holds longer over the bright clearing. An earlier player failed the sky contrast target, so I darkened the fade and checked again. The existing Newsreader face uses Unity's simulated italic for “Draft marks”. The ring, triangle and slashes use the existing game artwork. A dense budget layout can stack Habitat and wood, long mixes can split after the second species, and double- or triple-digit counts move their title above them. The Q shortcut occupies its own line. The extra gold line in free walks, permanent compass, actual years, cash precision and log counts explain other visible differences from the sample.

## Verification record

| Check | Baseline | Final |
| --- | --- | --- |
| Unity EditMode | 1,141 | 1,149 passed |
| Unity PlayMode | 15 | 17 passed |
| C# compiler diagnostics | 272 warnings | Same 272 warnings, zero errors |
| Faults detected | — | 40 EditMode and 9 PlayMode. All 10 controls passed |

I checked the saved `logs/b2-final/` baseline XML in the combined pass. Its tested tree and the approved base differ only in documentation. For the final clean runs see `logs/qualified/`, `logs/qualified.out`, `logs/qualified-compile.txt` and `logs/qualified.norm`. The latter matches `b2-final.norm` after dropping source locations. Compiler counts are for Unity's three C# assemblies, separate from Editor log messages. All baseline test case names, including parameters, were preserved. No skips or failed cases in the final suites.

The first full EditMode run exposed four stale queries in two existing tests. The generic `field-name` class now belongs to the lower bar. `RackBannerFollowsFeetAcrossTheBoundaryAndResetsOnRelaunch` and `YearFourMissingObjectiveUsesOnlyTheStarter` now select `journal-rack` and still require the exact expected rack. That two-line test-only commit is `c3e6e93e2a17a795f90751fcdafea0746f35d94e`. Both full suites ran on it. The player and fault run used the built commit above. The bridge and all other production files are byte-identical across those commits. The initial result is retained in `earlier/selectors/`. Unity's known stump material write matched the previous run's diff exactly and was restored after the Editor closed.

Each Unity and player launch acquired the shared lock. During verification a terminated shell released its lock while a test Editor was still alive. I stopped the leftover Editor, reopened and quit Unity to clear the stale Unity lock, and reran the affected fault suite and player routes. The successful runs used a supervised process. No interrupted result was counted.

### Recheck in Unity

1. Open a clean checkout in Unity 6000.6.0f1 with the project's required art installed. In Window → General → Test Runner, run all EditMode tests, then all PlayMode tests. The journal tests listed above are also individually runnable. Keep the Editor and player runs separate.
2. On the matching bridge, start Scenario 1's first thinning at each target resolution. Press Enter. Inspect R1-99 with E, use C and left-click to mark a Crop Tree, follow the rival prompt, toggle Q twice, then mark the Habitat example with H and left-click. Check the right slot and the left Habitat number against the first row above. Press N, Tab and O to check the surrounding panels.
3. Enter a free mixed stand with Money on. Take out a can before marking. Walk from Rack 1 to Rack 2. Compare the journal to the Stand Map for the occupied rack. Look up through the crowns at the sky. In a planting-enabled walk press P, place a draft, press U, then use the tablet to pin a tree. Cycle R three times, stow the tool and press Delete. The compass remains visible, the pin clears and the text never crosses the compass.
4. Reopen a Year 4 follow-up with an existing Habitat Tree. Add a different Habitat mark. The earlier count stays at one and this walk shows one. Return to the Stand Map and check the two designations. The exact automated routes and fixtures are in `routes`, `highest`, `cut`, `extras`, `play/combined.py`, `play/journal.py` and `play/cut.py`.

## Behaviour and tests

The labels in the table refer to these Unity tests. The last column names individual faults in `logs/faults.patch`.

| Key | Test |
| --- | --- |
| Fit | `RackTabletFitTests.JournalLayoutKeepsEveryMessageAndReservesSpaceForMarking` at 720 and 1080 |
| Cross | `RackFirstWalkTests.JournalFollowsTheWalkIntoAnotherRackWithoutSubtractingItsMarks` |
| Net | `RackFirstWalkTests.JournalSeparatesRetainedTreesFromNetMarksAcrossClearConversionUndoAndRefusal` |
| Read | `RackSessionTests.JournalReadIsOptionalAndCannotBlockOrRenewTheWalk` for delayed, missing route, old reply and stale |
| Play | `RackWalkPlayTests.JournalClearsTheMinimapTabletAndCompassAndStaysStillBetweenChanges` |
| Inspect | `RackWalkPlayTests.InspectorAndGuideShareAFrameAndLeaveRoomForTools` |
| Pixels | `RackWalkPlayTests.JournalPaintsTheSprigThreeDistinctMarksAndASoftFade` |

| Behaviour | Observable check | Faults |
| --- | --- | --- |
| Occupied year and rack | Cross moves between racks, checks the real journal, then returns | year, rack, cross |
| Living stem shares | Fit reads 34/33/33 from equal living counts alongside dead and planted records. Five kinds become 35/29/21/15 | species, dead, round, top3 |
| Earlier Habitat Trees and new marks | Net exercises clear, conversion, undo, refusal and replacement through the walk. Fit checks all three labels against different rack totals, singular and zero | habitat, Crop, Habitat, Fell, singular, clamp |
| Fallen logs and tracked volume | Fit checks one log, zero logs, and 1.48 m³ on 800 m² giving 18.5 m³/ha | logCount, volume, area |
| Money and unknowns | Fit checks the precise server cash string, fractional hours, absent budget, absent wood and unavailable progress | cash, hours, moneyOn, moneyOff, moneyHours, unknown, unavailable |
| Read lifecycle | Read checks the GET, a pending request during marking, missing route, old shape, mismatched fence and no repeat on a mark. Cross checks the call count over movement | request, block, failure, old, stale, repoll |
| Look-only, partial rack and gap preview | Fit reads the messages, availability and suppressed counts | look, partial, partialStatus, preview |
| Planting, objective, HUD cycle | Fit reads the planting text, Esc hint, visibility and preview exception | plant, objective, cycle |
| Tablet, inspector and minimap | Play and Inspect check visible bounds beside the real compass, guide, cards and map | tablet, readOnly, inspect, minimap |
| Stable spacing and loaded text | Fit compares bounds before and after the first mark and exercises Year 135, four groups, €128,450.00 and three 123s. Play checks a can with no new marks | reserve, crowded, clean, can |
| Unchanged state | Fit leaves a sentinel label undisturbed. Play counts paint callbacks while frames advance | redraw |
| Ink | Pixels reads a live panel texture for the fade, sprig and the three ring, triangle and slash colours | shade, sprig, marksInk, swapInk |

The former half-width expectations in both EditMode and PlayMode now require the journal to span 1540–1560 panel units between the page margins. The 1600-unit panel leaves 27 units each side. The overlap checks remain. Fit also checks at least 22 physical pixels between the main groups, at least 14 px of type, no elided or intersecting labels, a transparent root and non-pickable descendants.

The fault run used disposable, privately mounted copies of the implementation and test files. Each wrapper enabled exactly one fault for a real test, cleared it in a finally block and left the assertions intact. Controls used the same mounted files with no fault active. The original source hashes in `logs/faults.sha256` were checked after each suite. The clean full runs excluded the wrappers. See `mutate.py`, `logs/fault-report.txt` and the newest XML in `logs/faults-{editmode,playmode}/`.

## Contrast and timing

All 24 final-player walks (12 at each size, including timing) exited normally, returned to the Stand Map and logged zero exceptions. The 210 PNGs include 56 frames in motion. I reviewed the player beside all eight D renders and checked the two camera sweeps at each resolution. Text stayed visible as branches gave way to sky. The strongest shade is visible over open sky.

| Resolution | Lowest text | Lowest mark symbol | Motion text / symbol | Paired sky text / symbol |
| --- | --- | --- | --- | --- |
| 1280 × 720 | 5.59:1 | 3.63:1 | 5.83:1 / 3.88:1 | 5.83:1 / 3.85:1 |
| 1920 × 1080 | 5.66:1 | 3.65:1 | 5.82:1 / 3.88:1 | 5.83:1 / 3.85:1 |

These are contrast estimates. For each of 92 Field Frame images per size, `contrast.py` removes thin foreground strokes with a local minimum then maximum filter (7 × 7 at 720p, 9 × 9 at 1080p). It compares the brightest estimated backing across the row and free-walk prompt with the darkest nominal text colour using linearised sRGB relative luminance and the 0.05 offset. Marks use their own rectangle and the darkest of the three symbol colours. This includes space between letters and ignores antialiased edge pixels and the benefit of the text shadow. The minima were on `moneyH-crossup` at both sizes. All exceeded 4.5:1 for text and 3:1 for symbols. For an independent check, `paired.py` uses the hidden-HUD shots of the same sky views with the actual fade's alpha stops and linear blending. Median absolute luminance error at the uncovered margins was under 0.0004. See `logs/contrast.json` and `logs/paired.txt`.

The timing reference was the supplied combined player `CCF-S1-20261231-L01-946d444-Linux-x64` (build commit `946d444c5ca8c1a31137fb9c4fb22e98ae18961a`). The same Intel UHD 630, Vulkan, bridge, Scenario 1 start at (10 m, 20 m), Field Frame and five camera holds were used. Each hold lasted five seconds, facing north, east, south, west and then west at −52° pitch. The first six frames and last frame of each hold were excluded. No screenshot was taken inside a hold. Compare the mean of the five per-view medians so each view has equal weight.

| Resolution | Baseline → journal frames | Baseline → journal ms | Change | All-frame median ms |
| --- | --- | --- | --- | --- |
| 1280 × 720 | 344 → 346 | 68.344 → 68.003 | −0.50% | 69.769 → 69.096 |
| 1920 × 1080 | 222 → 220 | 100.275 → 100.332 | +0.06% | 99.097 → 99.393 |

Neither change reached 2%. The single paired route measures steady views on this host. It cannot establish a speedup or predict performance on other hardware. Absolute frame times remain high. See `bench`, `performance.py`, `logs/performance.txt` and `play/runs/{old,new}H/timing.jsonl`.

## Limits

- Linux x64 and the two 16:9 sizes only. Windows, other aspect ratios, other GPUs and localisation were not tested. No independent sign-off or owner acceptance is implied.
- The disposable relay covered compatibility with earlier responses. I did not install a historical server binary. Delays, stale replies, undoing or changing an earlier designation and refusal of a tree mark used the Unity bridge fixtures. A real network outage lasting the full timeout and a committed-source replacement mid-walk were not forced.
- Singular logs, high three-digit tallies, a fourth species group and the large cash balance were tested on the Unity panel. The live Scenario 1 walks happened to have zero fallen logs. The pixel test distinguishes the three symbol colours and presence, and visual inspection covers their exact shapes. No test establishes a perceptual match to the mockup or exhausts every possible text length.
- No changes to the simulation or saved format. No Windows, long-term save/reload or whole-game progression qualification. The owner still needs to judge the heavier sprig and deeper shade.
- Decimal free space before the final build was 28.80 GB. It was 28.37 GB at handoff, above the 18 GB floor. The lock is free and the temporary display, Editor, player and test hosts are closed.
