# Unity 3D playtest repairs: thin rings, lasting competitors, clear daylight

Base: `334cfe6a6decea159834dfc8ca572a623dc50b61`. Branch: `feat/unity-3d-playtest-rings-competitors-contrast-20261225`. Local only: not pushed, not merged, no pull request.

**Final code commit (tested): `8856b5b27446306dc70eb35ca5f9221c2b6e5b83`.** The commit after it only changes this folder.

Builder: Claude Opus 5.6 (high). Unity stays a display and marking client. No scene, prefab, profile, package, project setting, `Tools/` file, save format or bridge call changed.

## What was wrong

### 1. Rings

- **Thick.** `RackRings.Spread` widened every line with the ring's radius, up to 2.6 times. A Crop Tree's soft band came to about 60 cm across and an amber dash to about 18 cm.
- **Blinking while walking.** The floor is seen very flat, so from about 10 m a line or dash is thinner than one pixel. It was drawn as plain triangles, and the project has no multisampling, so each pixel was either hit or missed. Far dashes jumped between 0, 1 and 2 pixels (`d-steady-frames.jpg`).
  At exact camera positions the old far rings changed 0.2% from frame to frame standing still, 10% walking and 25% walking with FXAA off (amber lines, colour measure). Still frames being steady rules out rebuilds, film grain and shadow noise.
- **Floor cutting the line.** My first thin version showed a second cause: a line widened flat on the floor collapses where the floor slopes away from the eye, and small gaps open and close. The final shader widens the line on the screen instead.
- **Fading in steps** (from the code): candidate rings lost strength with every mark, and in the opening walk the rings followed the *nearest* Crop Tree, so they jumped as the player walked.
- **Too large.** The radius was right, but the old band reached about 30 cm beyond it.

### 2. Competitors

Reproduced on the old player against the real 2D server: Tree 31 had five competitors; after spraying one, none of the other four was ringed.

- **Vanishing.** `FocusCrop` returned a Crop Tree only while the guide's step was "give it room", and `RingFor` allowed competitor rings only then. One marked competitor satisfies the guide, so it moved on and the rest went out.
- **Missing.** With two Crop Trees waiting, the first in rack order was shown, not the one just marked. Nothing was shown at the Habitat, repair, review or free steps.
- **Not sent by the engine.** See "Open items".

### 3. Washed-out look

Dense grey haze (density 0.0115) turned trees 20 to 40 m away into one grey, and exposure was low.

## What changed

| File (`Assets/ForestPrototype/Bridge/`) | Change |
|---|---|
| `RackRings.cs`, `Resources/RackRing.shader` (new) | One 3.5 cm line for every tree size. The shader never draws a line thinner than 1.5 pixels (at 720 lines) and blends its edges and gaps |
| `RackRelease.cs` (new) | Remembers which Crop Trees the player is releasing |
| `RackStand.cs`, `RackRingPlan.cs` | Competitor rings follow `RackRelease`, not the guide's step. Ring strength no longer depends on progress or rank |
| `RackHalf.cs` | The guide names the Crop Tree the player is working on first |
| `RackDaylight.cs` (new), `RackGround.cs` | The walk's own look, put back when the walk ends |

**Telling rings apart without colour:** Crop Tree unbroken; Crop Candidate 12 long dashes; Habitat Tree unbroken with dots outside; Habitat Candidate dots only; competitor four small gaps; planned removal many short dashes.

**When competitor rings end.** A Crop Tree's rings stay until every competitor is marked, the Crop Tree is cleared or undone, or the player marks another Crop Tree or opens its list. If the guide returns to an older Crop Tree, both keep their rings. Undo or right-click on a competitor brings its ring back. Clearing the newest Crop Tree goes back to the one before. A late refresh changes nothing but the data. Look-only walks still show only an open list. Which trees compete, and their ranks, are always the engine's.

**Look.** Haze 0.0115 to 0.005, sun 2.1 to 3.0, exposure +0.5 stop, contrast +14, saturation +6. The light filling the shade is unchanged so dark crowns do not turn black. It is set only in the rack walk; the shared scene and the protected stands' files are untouched.

## Ring size against the drawn crown

Measured on all 30 living tree models, as a share of the bridge's `crownRadiusM`: Sitka crowns reach 0.84 to 0.94 on average round the tree and 1.00 to 1.13 at the longest branch. Oak and beech reach 0.62 to 0.87 on average and 1.00 at the longest branch. The young models' longest twigs reach 1.32. So the ring stands at the longest branches and is a little outside the crown on most sides. I kept the bridge's radius, because it is what the Woodland Map uses.

## Checks on the final code commit

- Base EditMode suite, untouched: 457 of 457. Final: **499 of 499 passed, 0 skipped** (42 new cases, 30 of them the crown sizes).
- 0 compiler errors. The same 273 warning lines as the base; no new one.
- Deliberate breaks: 13 of 13 logic breaks caught (compiled with Unity's compiler, run outside the Editor), including the old step rule, the old rack order, the old widening line and the old strength steps. Four more, in one Editor run, were caught by their tests: line thinner than a pixel, haze and sun not put back, ring 30% too large.
- Release Linux player walks, exit 0 and 0 exceptions in each: competitor sequence (mark, spray two, clear one, second Crop Tree) at 1280x720 and 1920x1080 on the real 2D server; steadiness walk at both sizes; full second half (the Woodland Map's own check passed); floor fixture with marking; legacy fixture looking only.

**Steadiness.** Far rings (rows 53% to 66%), same positions 1 cm or 0.13 degrees apart, ring light alone, 1280x720. "Blinking" is the share of small tiles that jump by over 40% and back.

| | Old | New |
|---|---|---|
| Walking | 2.31% | 1.17% |
| Walking, plants switched off | 1.15% | 0.56% |
| Turning | 0.72% | 0.67% |
| Turning, plants switched off | 0.33% | 0.31% |

Walking is about twice as calm. **Turning is only slightly better by this measure**, although the new lines are far thinner. Most of what remains is leaves passing in front of a line. Relative to its own brightness, average frame-to-frame change is about the same as for the old thick bands (4.1% against 3.9% walking).

**Brightness** (0 to 255), four fixed views, before to after: 5th to 95th percentile spread 104–132 to 135–168; middle 60–67 to 67–73; local edge contrast 4.8–5.2 to 6.3–6.9. Black (4 or less) 0% to at most 0.023%; white (251 or more) at most 0.028%, unchanged. Leaf and bark shimmer relative to the picture's contrast: walking 14.06% to 14.08%, turning 19.6% to 20.0%. In absolute terms it rose with the contrast, by about 24% walking and 28% turning.

**Frame time.** Median ms in three interleaved rounds at 1920x1080, marking walk:

| View | Old | New |
|---|---|---|
| Sunlit gap | 16.4, 18.3, 21.8 | 17.8, 18.3, 21.8 |
| Closed canopy | 13.8, 15.7, 18.2 | 14.7, 18.2, 18.3 |
| Dense regeneration | 15.6, 20.3, 16.1 | 16.2, 16.2, 16.3 |

The laptop's graphics clock drifts, which moves both players by several ms. At 1280x720 (one round): 13.8, 13.6, 12.3 old; 13.9, 11.2, 12.4 new. Inside one running player, switching the rings off changed the median by 0.02 ms. No meaningful regression found, but differences under about 1 ms cannot be excluded.

## Existing tests changed on purpose

They pinned the old thick look or the vanishing rule: in `RackRingTests` the pattern, the null competitor ring outside two steps, the band geometry and the band width; `RackGuidePanelTests.TheCropRingIsASoftHaloAndNoRingIsATarget` (now `TheCropRingIsOneThinLineAndNoRingIsATarget`); `RackHudTests.CandidateColoursRemainDistinctAsProgressDimsThem` (now `CandidateColoursRemainDistinct`).

## Open items

1. **Some touching neighbours are still not ringed, because the engine does not send them.** The bridge sends the five strongest competitors per Crop Tree. In the starter woodland all 28 Rack 1 Crop Candidates got exactly their true top five, but 16 of them have one to three more neighbours whose crowns touch. Unity does not invent these. A longer list would be a 2D-side decision.
2. After the first competitor is marked, the guide panel talks about the next Crop Tree and does not explain the red rings that remain. The guide text was outside this task.
3. A Crop Tree released only partly on an *earlier* walk shows its remaining competitors when its list is opened, not by itself.

## Not tested

Windows; another graphics card; the opening one-tree walk, the `U` undo key and the "release undone" repair step on a live player (tests only); switching from a rack walk to an older scenario in one session (a test shows the look is put back).

## Run it again

- Tests: Unity 6000.6.0f1, EditMode, whole project. New: `RackReleaseTests`, `RackDaylightTests`, and cases in `RackRingTests` and `RackModelTests`.
- By hand: start a second-half walk from the Woodland Map, mark an amber-ringed tree with `C`, spray one red-ringed neighbour. The other red rings must stay. Right-click the sprayed tree: its ring returns. Walk down the rack and watch the far rings.

## Pictures

`a-thin-rings.jpg`, `c-clear-daylight.jpg` and `d-steady-frames.jpg`: same camera positions, measuring builds (hence "Development Build"). `b-remaining-competitors.jpg`: release players, 1920x1080, same steps on the real 2D server.
