# Field journal in the woodland walk

Local branch `feat/unity-3d-field-journal-hud-20261231`. All evidence paths start in the external folder `unity-3d-field-journal-hud-20261231/`. The neighbouring folder `unity-3d-combined-planting-compass-20261231/` holds the reference build and baseline.

## Repair after independent review

The review at `7a1a4bc9de6bcb9c20a528c3bd5e90eab813bafe` examined `824a95b02fa5d832eeb47fd9cb486964dd199c9b`. This round addresses B1–B4. A new review and the owner's visual decision remain open. No push, pull request or integration.

- Runtime and Linux player source `af6f4487e56e5d1457198ee4b6e5da015ecc32f1`. Only `Bridge/RackTopLine.cs` and `Bridge/Resources/WalkOverlays.uss` changed in production. No adjustment to the shade, fonts, sprig, spacing in the ordinary Field Frame or other overlays.
- Test additions `b53f36dea21cb68973f38c03db01b1f0b597d47a` and `0b8ab3008313ed370c71fece855c86727166004a` in the same four fixture files listed under Scope below. The latter is the clean qualification commit. Production files match the player commit byte for byte.
- Unity 6000.6.0f1 on Linux x64. Player `build/CCF-S1-20261231-L04-af6f448-Linux-x64/CCF.x86_64`. The build checked 187 files. Required assets matched despite the existing whole-pack checksum warning. L03 was removed after successful L04 walks. The combined player is untouched.

| Current SHA-256 input | Digest |
| --- | --- |
| Executable | `acca1b8568202670d3dba8f06c2fc82be8e7d33b9674655ab3d6fbb4dd0eae59` |
| Package manifest | `bbcd854d5718def5207771f26cff50e46b700a96a0fdd7bf151f182b74b329d9` |
| Sorted file hashes from the player directory | `04b89fa287ef20d2bc3cd0aad71a1259ce11b6f097ea5bb39ee7d86d2e40644a` |

### Information retained from the old box

Compared with `RackWalkHud.Render` at `3d33e15cd304e8cc8dadc8433dd0eded0563c9cb`, including the visibility rules for each child. “Reduced” covers Minimal Sight and Hidden separately. “Both” in the rack column means fully and partially loaded. “Reason” includes the Inspect and Tablet fallback. “Q” includes both the explanation of orange outlines and the key to hide them. “Tally” in the new column always means this walk's Crop, Habitat and Fell counts. The old draft totals for the rack stay on the tablet's Work Plan. An idle clean walk reserves the slot. Unknown progress never prints a guessed zero.

| HUD | Walk | Rack | Old box | Current journal |
| --- | --- | --- | --- | --- |
| Field Frame | Free, look only | Both | Rack, reason, look-only keys | All three. On partial racks the loading warning has its own space beside the rack, so the reason stays at right (B1) |
| Field Frame | Teaching, look only | Both | Rack, reason | Both, plus a separate warning on partial racks |
| Reduced | Free, look only | Both | Rack, reason, look-only keys | Rack at left (B3), reason and keys at right above and clear of the overlays (B2). A separate warning on partial racks |
| Reduced | Teaching, look only | Both | Empty container with all labels hidden | No line |
| Field Frame | Free or teaching, marking | Full | Rack and draft counts. Free walk also has an objective | Rack and tally when active. Free objective retained |
| Field Frame | Free or teaching, marking | Partial | Rack and marks unavailable. Free walk also has an objective | Same information |
| Reduced | Free or teaching, marking without Q | Both | No line | No line |
| Field Frame (either walk) or reduced (free) | Marking with Q | Full | Rack, draft counts and Q | Rack, tally on the second line of Q when progress is known, and Q |
| Field Frame (either walk) or reduced (free) | Marking with Q | Partial | Rack, marks unavailable and Q | Rack, separate warning and Q |
| Reduced | Teaching with Q | Both | Q alone | Q alone at right |
| Any | Raised tablet | Both | Same rack and draft or reason where visible. Free objective changes to Field Tablet read only | Same visibility and priority. Raising the tablet ends Q |
| Any | Expanded tablet | Both | No line | No line |
| Any | Planting | Both | Free marking rules, with Planting draft only in place of the ordinary objective | Same. Minimal Sight retains its existing lower tool chip. Q takes priority when shown |

The rows for a raised or expanded tablet override the earlier rows. Q needs a proposed gap and marking permission. Planting requires free marking. The inspector and minimap do not change journal data. Hidden suppresses the minimap itself. B3 also exposed the missing free-walk rack and counts during Q, plus the missing warning with Q on partial racks. These are restored without adding a third line. The selected owner decisions on net marks, clean walks and unknowns still apply.

### Repair evidence

In `shots/`, substitute `720` or `1080` for H and append `.png`. See `proof/repair-1280x720.png` and `proof/repair-1920x1080.png` for before and after comparisons using the reviewer's original captures at left. The crops are at native scale.

| Walk | Observed behaviour at both resolutions | Evidence |
| --- | --- | --- |
| Approved Work Plan, step from Rack 1 into partially loaded Rack 2 | “Work Plan already approved” previously disappeared. It now remains beside “Marks unavailable · Rack not fully loaded” when the mix and Habitat Trees drop out. Cash, hours and deadwood stay in Field Frame | `r1wideH-{clean,cross,minimal,hidden,back}` |
| Free look only | Previously the heading vanished and the keys fell behind left overlays. Rack 1 stays on the left. The reason and control text stay at right, including Field Tablet read only. The compass stays clear | `r1lookH-{full,fullinspect,fullmap,fulltablet,min,mininspect,minimap,mintablet,hidden,hideinspect,hidemap,hidetablet,back}` |
| Free gap with a pre-existing Fell | The tally is 0/0/0 until a new mark. Q, inspector and minimap fit. A new Crop gives 1/0/0 | `r1gapH-{frame,min,hide,framemap,minmap,hidemap}`, `r1previewH-{frame,min}` |
| Scenario 1 teaching | Q shows 1/0/1 in Field Frame. Reduced modes show just the Q hint. A new Habitat Tree gives 1/1/1 while the retained count remains zero | `r1lessonH-{clean,can,rival,habitat,preview,minpreview,hidepreview,marked,mini,tablet}` |
| Mixed, Money on | 43% Sitka, 32% Beech, 25% Oak and 2.99 m³/ha become 36% Beech, 33% Sitka, 31% Oak and 0 m³/ha. Both have zero Habitat Trees, €9,491.00 and 39.8 h | `r1moneyH-{clean,active,crown,cross,crossup}` |
| Planting and undo | Two rapid clicks create one draft. U removes it. Stand Map accepted one Plant and one Remove. No tree marks generated | `r1plantH-free-{open,double,early,undone,removed,minimal,hidden,restored}` |

The first tutorial shortcut (`r1firstH`) opened inspection on the second tree and ended at 1/1/0. I repeated the full inspect, equip and mark sequence (`r1lessonH`) for proof of the rival, Q and final tally. The free `r1previewH` route also ended Q on another marking gesture. The separate `r1gapH` route checks Q with the overlays already open. `r1audit.py` compares the player's last progress with actual new tree IDs between the entry and returned Stand Map, and checks build hashes, screenshot dimensions, return status and exceptions. All 18 walks returned with zero Player.log exceptions. I checked the recorded sizes and build identity for 128 captures. See `logs/r1audit.txt`, `logs/r1walks.out`, `logs/r1repeat.out` and `play/runs/r1*H/`.

### B4 and regression tests

Names below omit the common `Journal` prefix. Each named fault ran alone against the indicated test, including the 13 review survivors requiring tests. The two PlayMode cases use a real panel and rendered pixels. EditMode includes the live HUD on scaled panels, a session using the real request and response path with a test HTTP transport, and isolated label checks.

| Fault | Test | Failure observed |
| --- | --- | --- |
| B1 `lostReason`, `lostPartial` | `PreservesTheRackAndPromptsAcrossHudModes` | Reason overwritten or warning missing |
| B2 `jumpLeft`, `objectiveLeft` | `ClearsTheMinimapTabletAndCompassAndStaysStillBetweenChanges` | Slot ends on wrong edge or keys intersect another overlay |
| B3 `lostRack`, `previewNoRack`, `previewCounts`, `previewLeft`, `noTallyGuard` | `PreservesTheRackAndPromptsAcrossHudModes` | Missing rack, lost counts, misplaced Q or tally in a partial rack |
| `paleInk`, `onTop`, `blackBar` | `PaintsTheSprigThreeDistinctMarksAndASoftFade` | Bright strokes disappear, line changes layer order, or fade stays too dark at 102 units |
| `noShadow` | `LayoutKeepsEveryMessageAndReservesSpaceForMarking` | Resolved label has no dark blurred shadow |
| `memoJournal` | `ShowsLateFiguresWithoutWaitingForAnotherWalkChange` | Figure labels stay hidden after the held reply arrives |
| `memoPlant` | `PreservesTheRackAndPromptsAcrossHudModes` | Ordinary marking objective survives selecting planting |
| `memoRaised` | `ClearsTheMinimapTabletAndCompassAndStaysStillBetweenChanges` | Tablet opens without the read-only prompt |
| `progressLost`, `inventZeros` | `DoesNotInventProgressWhenTheSnapshotOmitsIt` | Exact review fault prevents opening the walk by reading missing progress. The second version opens with a false known-progress flag |
| `sourceReread`, `extraRead`, `staleDisplay` | `ReplacesFiguresOnlyForAChangedCommittedSource` | One GET instead of two, redundant GET, or old readings visible during replacement |
| `timeout` | `AbandonsAStalledReadAfterThreeSeconds` | Request misses the three-second deadline and lasts about five seconds |
| `areaId`, `negHours`, `halfVolume` | `RejectsUnpairedOrMismatchedReadingsIndependently` | Wrong rack's wood, negative hours or log fallback for an incomplete volume |
| `olderResponse`, `noSourceCheck`, `loudFailure` | `DiscardsAnEarlierSourceArrivingAfterItsReplacement`, `ReadIsOptionalAndCannotBlockOrRenewTheWalk` | Superseded reply wins, stale fence accepted or a missing route affects the walk |
| Other redraw inputs | `RefreshesWhenOnlyOneDisplayedInputChanges`, scaled layout, modes and PlayMode | Year, occupied rack with no sample, home flag, changed map, mode, teaching, replication, stage, readiness, reason, individual counts, preview, progress availability, can and tablet state. Rewriting an unchanged frame destroys a sentinel |
| Other parser and layout boundaries | Independent readings and scaled layout | Invalid indices, types, areas and counts, non-finite quotient, zero values, independent title visibility, conversion, single active mark, wide year, wood, cash and species, line wrapping, larger counts, icon widths, colours, alignment, spacing, shade bounds and picking |

All 83 EditMode and 10 PlayMode faults failed as intended. All 11 EditMode and two PlayMode controls passed. The final fault run used disposable source copies in a private mount namespace. Each Unity test invocation enabled one fault in the compiled copy and cleared it in a finally block. Controls called the same tests without a fault. The harness checked compiled fault names and compared original source SHA-256 values after each suite. See `r1mutate.py`, `logs/r1-faults.patch`, `logs/r1-faults.sha256`, `logs/r1gates.out`, `logs/r1faults.txt` and the latest XML under `logs/r1-faults-{editmode,playmode}/`. An early PlayMode wrapper returned zero even with failed cases in the XML. I verified the final XML and the expected nonzero Unity exit for both fault suites. Early attempts with a too-long temporary socket path never reached tests. After confirming the exited Editor and unused lock inode, I used a shorter temporary path and let Unity handle its own stale lock. No generated folder was edited by hand.

### Verification on the repaired player

| Check | 1280 × 720 | 1920 × 1080 |
| --- | --- | --- |
| Lowest text contrast in 22 changed states per size, estimated backing | 6.50:1 | 6.47:1 |
| Same states, sampled rendered lettering | 7.01:1 | 7.01:1 |
| Lowest text contrast across 44 frames per size, estimated backing | 5.74:1 | 5.57:1 |
| Lowest mark contrast across 8 frames per size | 3.70:1 | 3.63:1 |
| Combined reference → L04, mean of five view medians | 68.344 → 67.661 ms (−1.00%) | 100.275 → 101.386 ms (+1.11%) |

`r1contrast.py` uses the same backing method as the original run, including the free objective. The separate `r1ink.py` check uses the reviewer's sampling method, comparing 90th-percentile luminance for lettering with the same percentile in a 3–7 pixel surrounding ring inside 40-unit windows. See `logs/r1contrast.txt` and `logs/r1contrastH.json`. Both values are estimates. The changed-state low was on `r1lookH-min`. The full sample low was on `r1moneyH-crossup`.

Both absolute changes were below 2%. The short timing check uses the combined player recordings on this host from the initial pass, then five fresh five-second stationary views per size in L04. Identical route, yaw and pitch. See `bench`, `performance.py old r1speed`, `logs/r1performance.txt` and `play/runs/{old,r1speed}H/timing.jsonl`. A single pair of runs measures local variation as well as code cost.

The full clean suites at `0b8ab3008313ed370c71fece855c86727166004a` passed 1,158 EditMode and 17 PlayMode cases with no failures or skips. The XML retained every test name and parameter from the reviewed build (1,149 and 17) and the approved combined baseline (1,141 and 15). All three C# assemblies compiled with zero errors and the same 272 warnings after source-location normalisation. No fault switches or test wrappers remained in the compiled assemblies. I rechecked the source hashes and player directory digest after qualification. Unity's unrelated stump material write matched the previous recorded diff exactly and was restored.

See `logs/r1qualified/{editmode,playmode}-*/results.xml`, `logs/r1qualified.out`, `logs/r1qualified-compile.txt`, `logs/r1qualified.norm` and `logs/digests4-post.txt`. To repeat the player checks, use the routes in `r1walks` and `r1repeat` on the approved bridge, with a separate walk per route. For B1 start an approved wide stand, cross into the partially sampled rack and press R twice. For B2 and B3 enter a free look-only walk, inspect a tree, close the card, toggle N twice, then raise and lower Tab. Repeat after each R change. The two sides of the line should match the repair evidence table.

### Decisions and limits

- No changes for N1–N3. N1 keeps the existing single optional read per committed source. A timeout, failure or mismatched plan revision can leave the optional fields absent until a new source or the next walk. N2 keeps up to two decimals for m³/ha. A rounding change would alter the display under review. N3 preserves genuine zero readings for either deadwood form.
- The second pass covers the states above. The Year 4 follow-up, waypoint, tallest guide, older-server relay and extended sky sweep below are first-pass evidence. The timing check uses the preserved combined recording. I did not force a network outage or mid-walk committed-source swap on the real server. Both use a controlled HTTP transport. Closing cancels reads, so I did not force a reply through after the last visible frame.
- The real player covered look-only partial racks. Teaching, marking and Q on partial racks and unusually long mixed readings used the scaled panel. The tests cover visual effects of stylesheet rules, including text contrast, order, spacing and visibility. They cannot certify every choice of font, every text length or exact resemblance to the design. Other platforms and aspect ratios remain untested.
- Free disk was 27.74 GB decimal at repair handoff, above the 18 GB floor. The shared lock was free and the temporary Editor, player, display and test hosts were closed.

## Original implementation and qualification (L03, superseded)

This section preserves the source definitions, original comparison with the Stand Map and original visual evidence. The repair tables above supersede the earlier Q and look-only observations, build identification, tests and timings. The approved Unity base was `3d33e15cd304e8cc8dadc8433dd0eded0563c9cb`. Both rounds used the bridge from `22b7c2639ded816f79a1f3ac1d910fe828f5a6b5`. The original player was built at `35694a5e8a667eeabbe1c1b7ee7d89af501fc85d`.

### Scope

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

### What the numbers mean

- The year is the session's ecological year, including Year 0. The rack is the player's occupied index plus one. Neither follows the tablet selection.
- Species percentages use living stems in the occupied rack. The existing map excludes standing dead trees. Seedlings and planned planting are separate. Rank by count, then short name. Group everything beyond the first three into “other”. Floor each share and give remaining percentage points to the largest remainders in display order. Empty or partial samples have no mix.
- Habitat Trees means earlier designations still in force. On the starting rack subtract this walk's net Habitat additions from the current count, bounded at zero. A cleared or converted earlier designation stops contributing. A neighbouring rack keeps its own count. The server records net edits per tree and the objective does not narrow live progress. Draft marks now show **this walk** in Crop, Habitat, Fell order, while the tablet's Work Plan still shows the whole rack. A clean walk reserves an empty slot. Taking out a can or having positive net marks reveals the tally.
- The optional GET to `api/unity-bridge/rack-map-summary` starts once on entry, and again only on a fresh snapshot with a changed committed source. Mark edits, pending planting, a rack crossing and frame updates do not change these readings. The request runs independently with a three-second timeout. It does not acquire or extend the lease. A missing route, missing `hud`, failed read or mismatched session and revision leaves the optional fields out. The response's rack index and area ID must agree with the corresponding map row.
- With tracking off, explicit null volume and area select the fallen log count, including zero and singular “1 deadwood log”. This is the Scenario 1 rule. With tracking on, use remaining standing plus fallen volume divided by area in hectares, `deadwoodVolumeM3 / (areaM2 / 10000)`, to at most two decimal places. An invalid pair is omitted.
- With Money on, copy `cashBalanceDisplay` verbatim. Divide `remainingLandownerMinutes` by 60 as a decimal and show up to two decimals. The line shows the remaining part of the Stand Map allowance. It omits the annual limit and minute annotation. Unknown fields close up independently.

### Journal compared with the Stand Map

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

### Player and screenshot index

The original Linux x64 build was `build/CCF-S1-20261231-L03-35694a5-Linux-x64/CCF.x86_64`. Unity 6000.6.0f1 built from a clean checkout. The builder checked 187 files. It reported the existing whole-art-pack checksum difference and confirmed that the required files matched. The previous combined reference player was preserved.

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
| Look-only | The captures show the refusal with no overlays. The review found lost or obscured content in other combinations. See the repair above | `lookH-look`, `lookH-minimal`, `lookH-hidden`, `lookH-restored` |
| Partial rack | Walk into Rack 2 of a 60 m wide stand, beyond the 25 m snapshot coverage. “Marks unavailable · Rack not fully loaded” replaces marks. Mix and Habitat Trees disappear. Confirmed deadwood and economy remain | `wideH-clean`, `wideH-marks`, `wideH-cross` |
| Free walk | Gold second row under the reserved slot, clear of the compass. Review text with the Esc hint is separately exercised by Fit | `moneyH-active`, `cutH-mark` |
| Planting and undo | Planting message, draft planting and undo feedback. A rejected placement leaves two pending entries | `freeH-free-open`, `-double`, `-early`, `-undone`, `-removed`, `-pair`, `-adult` |
| Waypoint and R cycle | Set the pin, lower the tablet, cycle through Minimal Sight and Hidden, restore Field Frame, then clear the pin. The compass stays in its own space | `freeH-free-set`, `-pin`, `-minimal`, `-hidden`, `-restored`, `-cleared` |
| Tallest guide and checklist | Substitute Habitat cards (R1-36 and the taller R1-75) with objectives expanded, collapsed and restored | `highestH-expanded`, `highestH-collapsed`, `highestH-restored` and the same suffixes for `tallH` |
| Year 4 follow-up | One protected tree on entry. A new Habitat mark appears separately | `yearH-entry`, `yearH-compared`, `yearH-unmark`, `yearH-treeinfo`, `yearH-marked` |
| Mixed woodland, Money, walking between racks | Species and deadwood change. Cash and hours stay constant | `moneyH-clean`, `moneyH-crown`, `moneyH-cross`, `moneyH-crossup` |
| Sky and thinning | Real cleared views, slow upward camera movement and matching hidden-HUD sky captures | `skyH-clearing`, `cutH-gap`, both prefixes with `-pan00` through `-pan13`, `-sky` and `-hidden` |
| Earlier server shapes | A test relay strips `hud` at 720p and returns HTTP 404 for the route at 1080p. The Money-on stand still works without any optional figures | `legacyH-clean`, `legacyH-marks` |

### Fit and visual review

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

### Verification record

| Check | Baseline | Final |
| --- | --- | --- |
| Unity EditMode | 1,141 | 1,149 passed |
| Unity PlayMode | 15 | 17 passed |
| C# compiler diagnostics | 272 warnings | Same 272 warnings, zero errors |
| Faults detected | — | 40 EditMode and 9 PlayMode. All 10 controls passed |

I checked the saved `logs/b2-final/` baseline XML in the combined pass. Its tested tree and the approved base differ only in documentation. For the final clean runs see `logs/qualified/`, `logs/qualified.out`, `logs/qualified-compile.txt` and `logs/qualified.norm`. The latter matches `b2-final.norm` after dropping source locations. Compiler counts are for Unity's three C# assemblies, separate from Editor log messages. All baseline test case names, including parameters, were preserved. No skips or failed cases in the final suites.

The first full EditMode run exposed four stale queries in two existing tests. The generic `field-name` class now belongs to the lower bar. `RackBannerFollowsFeetAcrossTheBoundaryAndResetsOnRelaunch` and `YearFourMissingObjectiveUsesOnlyTheStarter` now select `journal-rack` and still require the exact expected rack. That two-line test-only commit is `c3e6e93e2a17a795f90751fcdafea0746f35d94e`. Both full suites ran on it. The player and fault run used the built commit above. The bridge and all other production files are byte-identical across those commits. The initial result is retained in `earlier/selectors/`. Unity's known stump material write matched the previous run's diff exactly and was restored after the Editor closed.

Each Unity and player launch acquired the shared lock. During verification a terminated shell released its lock while a test Editor was still alive. I stopped the leftover Editor, reopened and quit Unity to clear the stale Unity lock, and reran the affected fault suite and player routes. The successful runs used a supervised process. No interrupted result was counted.

#### Recheck in Unity

1. Open a clean checkout in Unity 6000.6.0f1 with the project's required art installed. In Window → General → Test Runner, run all EditMode tests, then all PlayMode tests. The journal tests listed above are also individually runnable. Keep the Editor and player runs separate.
2. On the matching bridge, start Scenario 1's first thinning at each target resolution. Press Enter. Inspect R1-99 with E, use C and left-click to mark a Crop Tree, follow the rival prompt, toggle Q twice, then mark the Habitat example with H and left-click. Check the right slot and the left Habitat number against the first row above. Press N, Tab and O to check the surrounding panels.
3. Enter a free mixed stand with Money on. Take out a can before marking. Walk from Rack 1 to Rack 2. Compare the journal to the Stand Map for the occupied rack. Look up through the crowns at the sky. In a planting-enabled walk press P, place a draft, press U, then use the tablet to pin a tree. Cycle R three times, stow the tool and press Delete. The compass remains visible, the pin clears and the text never crosses the compass.
4. Reopen a Year 4 follow-up with an existing Habitat Tree. Add a different Habitat mark. The earlier count stays at one and this walk shows one. Return to the Stand Map and check the two designations. The exact automated routes and fixtures are in `routes`, `highest`, `cut`, `extras`, `play/combined.py`, `play/journal.py` and `play/cut.py`.

### Behaviour and tests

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

### Contrast and timing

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

### Limits

- Linux x64 and the two 16:9 sizes only. Windows, other aspect ratios, other GPUs and localisation were not tested. No independent sign-off or owner acceptance is implied.
- The disposable relay covered compatibility with earlier responses. I did not install a historical server binary. Delays, stale replies, undoing or changing an earlier designation and refusal of a tree mark used the Unity bridge fixtures. A real network outage lasting the full timeout and a committed-source replacement mid-walk were not forced.
- Singular logs, high three-digit tallies, a fourth species group and the large cash balance were tested on the Unity panel. The live Scenario 1 walks happened to have zero fallen logs. The pixel test distinguishes the three symbol colours and presence, and visual inspection covers their exact shapes. No test establishes a perceptual match to the mockup or exhausts every possible text length.
- No changes to the simulation or saved format. No Windows, long-term save/reload or whole-game progression qualification. The owner still needs to judge the heavier sprig and deeper shade.
- Decimal free space before the final build was 28.80 GB. It was 28.37 GB at handoff, above the 18 GB floor. The lock is free and the temporary display, Editor, player and test hosts are closed.
