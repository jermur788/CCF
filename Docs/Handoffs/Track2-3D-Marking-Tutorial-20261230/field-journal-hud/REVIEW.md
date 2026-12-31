# Independent review: Field journal line in the 3D walk

**Reviewed commit** `824a95b02fa5d832eeb47fd9cb486964dd199c9b` on `feat/unity-3d-field-journal-hud-20261231`. **Base** `3d33e15cd304e8cc8dadc8433dd0eded0563c9cb`. **Player** built from `35694a5e8a667eeabbe1c1b7ee7d89af501fc85d`; its folder digest matches the handoff (`e35d6e51…7941d`). Production files are identical between the player commit and the reviewed commit.

**Verdict: NEEDS CHANGES.** The figures are right and I found no double counting. In look-only walks, though, messages the old box showed are lost or covered, and the tests let several visible faults through.

Evidence is in the external scratch folder `unity-3d-field-journal-hud-20261231-review/` (`shots/`, `logs/`, `play/runs/`). No product code was changed.

## Blocking findings

### B1. The reason a walk is look-only disappears in a rack that is not fully loaded
`Assets/ForestPrototype/Bridge/RackTopLine.cs:139-140`

`PartialRack` is tested before `!Marking`, so "Marks unavailable · Rack not fully loaded" replaces the read-only reason. The base showed the partial message only while marking, and otherwise always the reason (base `RackWalkHud.cs`, `draft.text`).

Steps: make a 60 m wide, two-rack stand. Mark a tree to fell and approve the Work Plan. Start a walk in Rack 1: "Work Plan already approved" is shown. Walk into Rack 2: it is gone, and the line blames loading instead. The previous player on the same route still says "Work Plan already approved". Seen at both sizes: `shots/wideapp720-cross`, `wideapp1080-cross`, against `oldwide720-cross`. A unit probe fails the same way.

Expected: in a look-only walk the reason stays visible in every rack. It may be joined by the loading message, not replaced by it.

### B2. In Minimal Sight the look-only message moves left and is covered by the inspector and minimap
`Assets/ForestPrototype/Bridge/RackTopLine.cs:93-98`, `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss:426-429,459,467`

Outside Field Frame every group but the right-hand slot is hidden. `justify-content: space-between` then puts that slot at the left edge, over the area the inspector and minimap use. The second row starts at 57 units and those panels start at 62 to 70.

Steps: start a look-only free walk, press R once, then left-click a trunk within reach. The inspector hides "Look only · [E] Inspect · [Tab] Field Tablet". Press Esc and turn the minimap on with N: it covers the lower part of the first words. Shots: `lm720-mininspect`, `lm720-minimap`. The previous player shows the whole message clear of both panels: `oldlm720-mininspect`, `oldlm720-minimap`. The same happens at 1920x1080: `lm1080-mininspect`, `lm1080-minimap`.

The same left jump happens in Hidden, and in either mode while the gap preview is on. In the preview case the text itself still ends above the panels.

Expected: keep the slot at the right in every HUD mode, and check it against the inspector, minimap and tablet.

### B3. The rack name is lost in Minimal Sight and Hidden on a look-only free walk
`Assets/ForestPrototype/Bridge/RackTopLine.cs:98`

The packet says these two modes behave as they do now. The base kept "Rack 1" beside the message when not teaching (base `RackWalkHud.cs:339`, `!s.Teaching || frame`). The new line hides the whole heading. Same shots as B2, and `wideapp720-minimal` against `oldwide720-minimal`, where the player has walked into Rack 2 and is no longer told so.

### B4. Tests pass while faults a player would notice are present
I planted 25 single faults of my own and ran each against all eight new EditMode cases, the two new PlayMode tests and the changed inspector test. Eight were caught: `alder`, `pine`, `markOrder`, `memoPreview`, `partialHome`, `stands`, `fadeEdge`, `memoSpray`. Seventeen survived. I did not run the survivors against the rest of the suite. Source files were hash-checked after every run. Patch: `logs/rev-faults.patch`.

These need a test. This is every gap I found:

| Gap | Fault that passes today | What the player would see |
| --- | --- | --- |
| Text colour | `paleInk`: all line text turned dark green | An unreadable line. The pixel test looks only at the sprig, marks and fade |
| Text shadow | `noShadow` | Weaker text over broken light |
| Drawing order | `onTop`: line drawn over the other overlays | Its shade darkens the compass, card and inspector |
| Solid band | `blackBar`: full shade held to 102 units | A heavier band. Only the final edge is tested |
| Late reply reaches the screen | `memoJournal`: redraw ignores a new reading | Deadwood, cash and hours stay missing after a slow reply. The test checks the session, not the line |
| Planting tool alone | `memoPlant`: redraw ignores the tool | "Planting · Draft only" may not appear on pressing P. The test changes the preview at the same moment |
| Tablet alone | `memoRaised`: redraw ignores the tablet | "Field Tablet · Read only" may not appear. The test changes the can at the same moment |
| Missing progress in a session | `progressLost` | Zeroes in place of unknown marks. Only a hand-made HUD state is tested |
| Woodland changed mid-walk | `sourceReread` | Old deadwood, cash and hours stay up |
| Time limit | `timeout` | The three-second limit can vanish unnoticed |
| Wrong area ID, negative minutes, volume without area | `areaId`, `negHours`, `halfVolume` | A figure from the wrong rack, negative hours, or a log count where the value is unknown |
| B1 | probe fails now | Lost reason |
| B2, B3 | no test covers a look-only message in Minimal Sight or Hidden beside the inspector, minimap or tablet | Covered message, no rack name |

Four survivors need no test of their own. `memoHome`, `memoCrop` and `memoReady` always change together with another compared value in the real walk, and `closing` only matters after the last frame.

## Notes (not blocking)

- **N1.** A reading that fails or takes over three seconds is not asked for again in that walk, so deadwood, cash and hours stay hidden until the next one. That is safe and within the packet. The same happens if a mark is accepted before the server builds the reply, because the plan revision then differs. The request starts during loading, so this should be rare.
- **N2.** Deadwood shows two decimals (`2.99 m³/ha`); the design shows whole numbers. It is correct, but looks more exact than the design.
- **N3.** `0 deadwood logs` and `0 m³/ha` are real zeroes from the server, not unknowns.

## Figures compared with the Stand Map

I counted living stems, Habitat Trees, logs, volume and budget from the Stand Map's own data (`../multi/view`) and read the line from my player shots.

| Walk | Living stems (dead left out) | My shares | Line | Habitat before walk, map → line | Deadwood, map → line | Money, map → line |
| --- | --- | --- | --- | --- | --- | --- |
| Mixed, Year 8, Rack 1 | Beech 34, Sitka 32, Oak 19 (65 dead) | 40.0 / 37.6 / 22.4 | 40 / 38 / 22 | 0 → 0 | 65 → 65 logs | Off → hidden |
| Mixed, Year 8, Rack 2 | Oak 28, Sitka 27, Beech 19 (75 dead) | 37.8 / 36.5 / 25.7 | 38 / 36 / 26 | 2 → 2 | 75 → 75 logs | Off → hidden |
| Scenario 1 stand, Year 0, Rack 1 | Sitka 123 | 100 | 100 | 1 → 1 | 0 → 0 logs | Off → hidden |
| Scenario 1 stand, Year 0, Rack 2 | Sitka 123 | 100 | 100 | 2 → 2 | 0 → 0 logs | Off → hidden |
| Wide stand, Money on, Rack 1 | Sitka 69, Beech 50, Oak 37 | 44.2 / 32.1 / 23.7 | 44 / 32 / 24 | 0 → 0 | 0 → 0 m³/ha | €12,000.00, 40 h → same |
| Wide stand, Rack 2, partly loaded | Beech 56, Oak 52, Sitka 48 | not shown | hidden | hidden | 0 → 0 m³/ha | same |
| Mixed, Money on, reply withheld | Sitka 62, Beech 45, Oak 36 | 43.4 / 31.5 / 25.2 | 43 / 32 / 25 | 0 → 0 | hidden | hidden |

I also reran the builder's comparison on its saved walks: Year 4 (121 living Sitka, 1 Habitat Tree) and the Money-on stand (2.99 m³/ha, €9,491.00, 39.8 h) agree with its screenshots. A random check of 4,000 racks always added to 100 with at most four parts.

**Habitat Trees and draft marks in play**, starting with one earlier Habitat Tree (left / this walk's Habitat):

| Action | Line |
| --- | --- |
| Clear it, then undo | 0 / hidden, then 1 / hidden |
| Mark it again with the Habitat can | 1 / 0 |
| Turn it into a Crop Tree, then undo | 0 / 0 with 1 Crop, then 1 / 0 |
| Mark another tree Habitat | 1 / 1 |
| Walk into Rack 2, which has two earlier ones | 2 / 1 |

Nothing counted twice or went negative. The server's progress and the painted mark are applied in the same step, so no frame can fall between them. A probe that read the line continuously through pending marks saw only correct pairs. A Habitat Tree that dies leaves the Stand Map count and the line together; I followed two stands for 20 years on the server.

## Checked and not checked

| Item | 1280x720 | 1920x1080 |
| --- | --- | --- |
| Clean walk, can out | Player | Player |
| Clear, undo, convert, cross racks | Player | Player |
| Re-mark, new Habitat Tree | Player | Tests |
| Refused mark | Tests | Tests |
| Dead trees, log counts, two racks | Player | Player |
| Money on | Player | Player |
| Look-only, approved plan, partly loaded rack | Player: **B1** | Player: **B1** |
| Look-only in Minimal Sight with inspector and minimap | Player: **B2, B3** | Player: **B2, B3** |
| Look-only with tablet, Minimal Sight and Hidden | Player: clear of the tablet, **B3** | Player: clear of the tablet, **B3** |
| Tall card with checklist, minimap, tablet, R cycle | Builder's shots | Player |
| Planting message | Builder's shots | Player |
| Planting undo toast, waypoint set and cleared | Builder's shots | Not looked at closely |
| Gap preview | Builder's shot | Tests |
| Year 4 follow-up | Builder's shots | Builder's data |
| Camera moving from trees to sky | Contrast on builder's frames | Contrast on builder's frames |
| Slow reply, HTTP 500, window closed while pending | Player | Not run |
| Missing `hud`, missing route | Builder's shots, tests | Tests |

## Look

It reads as overlaid. I saw no box, bar, border or lower edge. Over trees it is close to the D renders.

Where it differs from D:
- Over open sky the shade is clearly darker and reaches lower. On a 0 to 255 scale the sky behind the row falls from about 170-190 to 65-80, and has fully recovered by about 155 px at 1280x720. It is the most visible difference, and still a fade rather than a band. This is for the owner to judge.
- The sprig is bolder.
- Species, Habitat Trees and deadwood sit closer together, with a gold second row in free walks.

**Contrast, measured on the lettering itself:** the lowest was 5.89:1 at each size on the builder's frames (27 per size, including moving ones) and 6.09:1 on 32 of my own. The target is 4.5:1. I did not measure the three mark symbols separately; the builder reports 3.63:1 against a target of 3:1.

## Optional request

One request at the start of the walk, repeated only when the committed woodland changes. With an eight-second reply, and with an HTTP 500, the walk opened in the normal time, the can worked and the optional figures stayed hidden. Closing the window while the reply was pending took 1.5 s, and the walk was handed back. The request sends no lease, and the tests see one lock call. No walk ended with an error.

## Performance

Text, counting and painting run only when a compared value changes; the species share is worked out once per map. I ran the Scenario 1 start at 1280x720 on the previous and new players twice, alternating, with three five-second views each. The mean of the per-view medians rose from 67.3 to 67.9 ms and from 68.3 to 68.6 ms, or 0.9% and 0.5%. The builder measured -0.5% and +0.1% at the two sizes. All are under the 2% limit.

## Tests

I reran both suites on the reviewed commit: **1,149 EditMode and 17 PlayMode passed**, none failed or skipped. Compared by name with the base results (1,141 and 15), nothing was lost and ten cases were added. My list is identical to the builder's.

I read every changed expectation. The status width changed from "under half" and "under 800" to 1540-1560 units, which the packet allows. Four rack-name lookups now read the new label and still demand the exact rack. No overlap check was weakened, and two were added to the inspector test.

My first fault run was invalid: a leftover compile server had compiled the original files. I discarded it, stopped that server, and confirmed that every fault was in the compiled game before counting results.

## Scope

Only the listed bridge, style and test files, the new class with its `.meta`, and the handoff changed. No package, scene, prefab, ProjectSettings, save or simulation change. The compass, card, checklist, bottom bar, tablet and inspector code is untouched. No personal names, emails, home paths or "corridor".

## Limits

Linux only, two 16:9 sizes, one graphics chip. I did not test Windows, other aspect ratios, a woodland changing mid-walk in the player, or a refused mark in the player. Player logs from my walks contained no exceptions.

NEEDS CHANGES
