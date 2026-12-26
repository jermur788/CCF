# Scenario 1 rack walks · playtest fixes

Local implementation on `feat/unity-3d-s1-tutorial-reshuffle-20261225`. Start `70fab35b33991f68365e46956300eb93fc4f555f`, last code `57b282b6af73fea80e7417c57ec79bcb3fcfd532`. Independent review and integration are outstanding. No push, merge, rebase or pull request.

The real host came from `origin/integration/2d-sim` at `837a67863c6f4f61640952eb6cd8648adc689874` via an external archive, SDK 8.0.133 and the hash-checked existing P0 binary. All server runs used disposable private sessions. Evidence below is relative to `Unity3D-S1PlaytestFixes-20261226/` in the verification store. The Linux build is in the separate build store. The host compiled with zero warnings and errors.

## Walk behaviour

| Commit | What to check in the player |
|---|---|
| `c7eb93774` | Cancel a loading walk and open again. Unity checks the opening twice, checks the resulting walk before using a lease, checks again after the snapshot, then checks at roughly 350 ms intervals during planting and one second on foot, subject to frame and HTTP time. A known stale player skips the notice and never sends an unlock for the replacement. See the protocol limit below. |
| `ae10e2706` | A fresh Act 1 starts with a short welcome. Click Start walking or press Enter, Space or Esc. Reopen with marks and the guide resumes directly. |
| `47f4bde43` | Follow the marker to Tree 122. The outer arcs are white, the Habitat Candidate dots remain green. Tree 99 keeps its gold focus. Ground lines remain 3.5 cm wide. |
| `e985621a3` | Both choice panels prompt a look up at neighbouring crowns, distinguish the 5 to 7 metre first-thinning framework from the eventual 10 to 12 metre target and reuse the same wording. These are instructions for this lesson. No spacing or growth rule changed. |
| `09bd4c0cd` | T raises the Field Tablet. Click inside the dashed half, turn and reopen, or change hold with G. The lower prompt survives the pick until T lowers the tablet. The fixed right-hand map, controls, drawing and styles are gone. |
| `9665a8425` | Press E on one trunk and E on another. The open Inspector switches immediately. E on the same trunk or empty ground closes it. Esc also closes it. |
| `215c10b25` | After executing the year-zero Work Plan, open guided Rack 2. Inspect the remaining trees, white Habitat paint and gaps over the stumps without spray prompts. |
| `bd115de32` | Compare the three trees below. Only the walk's choice of existing models changes. No prefab, mesh, material or LOD edit. |
| `57b282b6a` | With a confirmed orange Fell mark in the current rack, look up and tap Q. Tap again to restore the ordinary view. The keybar shows the state. Opening the tablet, pause menu or competitor list, ending the walk or clearing the last mark ends preview. |

Q uses `Renderer.forceRenderingOff` on model parts, including shadow casters. Only parts the preview hid are restored. Colliders, paint and ground rings stay in place, so you can still aim and clear a mark. Confirmed edits, undo and snapshot refreshes follow the same paint path. Preview is local to the occupied rack. There is no per-frame tree scan when off, new material, growth estimate or recalculation of forest-floor light. The engine's floor dressing and modelled light remain unchanged.

### North and post-thinning data

The snapshot's `stand.coordinateFrame` states +X east, +Z north. The Woodland Map maps increasing zM towards the north (its right-handed 2.5D scene negates Z). The tablet projects increasing zM up, which means decreasing panel Y. N uses that projection, just like the gold heading arrow. Changing the grip turns the display and compass together. The current tablet has zoom and pan with a north-up map, so turning on foot changes the gold arrow alone.

The guided page's `scenarioWalkStage(1)` returns `replicate`. The real post-execution registration has `mode=mark`, `walkKind=rack`, a null objective and `observeOnly=false` in the snapshot. See `wire/launch.json` and `wire/guided-post.json`. The capture ran the archived page's stage, settings and message functions with guided Scenario 1 state, the actual host's replies and the launcher's compiled `RackWalk.Parse/AddArguments`. The player receives the private bridge URL plus `--ccf-bridge-rack=1 --ccf-walk-kind=rack --ccf-tutorial-stage=replicate`.

Unity takes the usual lease so the page can advance from opening to walking. It additionally restricts marking only on replicate, rack index 1, no objective, ecological year zero, positive work revision and at least one non-buffer stump in that rack felled in year zero. Work in another rack alone does not count. Ordinary free play, the free-play replica, Scenario 2 and later years keep their existing permissions. This relies on the current stage convention. There is no explicit scenario or post-work visit flag. Any further guided visit matching those conditions in the same year also opens for observation. A plan with no local felling cannot qualify.

### Tree audit

The two racks contain 246 standing trees in the starter snapshot. The bridge sends the species, form, class, dimensions and vigour. Tree 36 is a 13.445 m Class C Sitka with a forked stem. Both fork forms previously selected the same LowFork model. Its bright split crown read like a broadleaf from below. The B11 Forked and ForkedB models retain separate spruce silhouettes. The coarse-branch Wolf form keeps its dedicated model.

Trees 19 and 25 are both Class A, straight, CropInteriorB. Both exceed the 12 m pole cutoff. Their heights are 13.421 and 16.295 m, crown radii 1.688 and 2.071 m, diameters 20 and 25.3 cm. They receive different yaw and horizontal and vertical fits. Vigour and paint do not choose a different mesh. On the fitted B trunk, the maximum reach in the 4 to 5 m band is 0.52 and 0.55 m, rising to 0.64 m at 5 to 6 m on the larger tree. The cleaner interior trunk reaches only 0.12 and 0.16 m at 4 to 5 m. See the temporary measurement output in `logs/check1.xml`. The permanent test measures actual fitted vertices. Mature Class A interior forms now use the cleaner model. That costs one variation within this class. Class B keeps both variants, and young poles retain their own models. Class B minor sweep still has no dedicated sweep mesh.

## Earlier work on this branch

The previous builder (Claude Opus 5.6 high) started from `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1`. Commits `c463426fb`, `11d3a3ef3` and `70fab35b3` added the guided Act 1, Lens and Inspector spraying, aligned Act 3 wording and cleaned up a camera left by tests. Previous raw evidence is under `Unity3D-S1Reshuffle-20261225/`. The spacing question from that work is resolved above.

1. Inspect and paint Tree 99 blue, release it by marking Tree 93 orange and optionally choose a second rival. Tree 96 is also a Habitat Candidate. The guide names 93 before ranking exists. Once the tree is marked, it follows the engine's highest-ranked dominant or co-dominant rivals. Click a Crop Tree for the full list and numbers. This closes the Inspector and never sprays.
2. Inspect Tree 122 and mark it white for wildlife structure. It normally needs no release here.
3. Choose two more Crop Trees with rivals anywhere in Rack 1. The count is based on marks, including marks already present, clears and undo. The bridge's earlier completion at one of each mark does not end this walk. Return to the Woodland Map to finish the first half.
4. Act 3 restores map paint and invites choices in the second half. There is no required count. The local `RackHalf` still uses the stricter earlier rule to choose tips, including paired competitors, a first-half crop and retained Habitat Tree. The current page accepts one new second-half mark. The local tips do not block returning. A second-half Habitat Tree is optional. There are no Habitat Candidates there in this starter.

L cycles Crop Candidates, Habitat Candidates and Off once the guided first two steps are complete. It also works in free marking and Scenario 2. The tablet and menu suppress it. Marked and ranked rings stay visible. Faint withdrawn suggestions compare successive engine lists, with a small PlayerPrefs record under `CCF.RackWalk.Candidates`. Without a prior reading there is no reconstruction. Simultaneous withdrawals for another reason can also appear dim. On another stand, fallback choice uses the first eligible suggestion in wire order because the snapshot carries no score. C, H or X equips a can, then left-click sprays within 4 m, including with the Inspector open. With a can equipped the readout follows aim. Notices can briefly outlast the mark they describe.

### Earlier implementation notes

The previous builder checked the original page wording at `467a529e`. The current checks below use the newer host. `RackFirstWalk.cs` derives the step and the taught targets from the draft. `RackCue.cs` keeps the distance and direction on screen even when the target is behind you. Only the taught rivals are ringed at the first step. `RackSpacing.cs` compares candidate sets. `RackCoach.cs` supplies the instructions, including what can to equip when the player aims with the wrong colour. The Lens starts Off. The guide now offers a return from the first new Crop Tree in the second half. A player can keep a Crop Tree without a marked competitor and return. The remaining suggestions do not impose a quota.

## Cancellation and the remaining host race

L81 was built from the starting commit. A local HTTP relay let the real host process a read for player A, then held the reply while cancelling A by ID and registering B for the same rack. B was registered within a few tens of milliseconds. Times below run from the successful cancellation to A's process exit. They exclude player start-up and the time B spends loading. For the five successful replacement checks I launched B directly after A exited, bypassing the desktop application's busy check.

| Player and injection point | A exit | Result and trace under `logs/` |
|---|---:|---|
| L81, first read | 9.108 s | A acquired B's lease and returned B. `before-first.out` |
| L81, snapshot | 22.463 s | A tried renewing a cancelled lease, got HTTP 409 and logged `CCF_BRIDGE_STOP HttpRequestException`. B was still opening. `before-loading.out` |
| L82, first read | 1.237 s | A made no lock request. B stayed open, walked and returned. `fixed-first.out` |
| L82, snapshot | 1.047 s | A saw the new registration before planting. B walked and returned. `fixed-loading.out` |
| L82, repeated first read | 1.209 s | A again made no lock request. B walked and returned. `fixed-again.out` |
| L82, planting the first stem | 2.048 s | The next check saw B after about one second during loading. A exited without unlocking it. `planting.out` |
| L82, first walking frame | 1.044 s | Unity read cancelled, B walked and returned. `onfoot.out` |
| L82, after final pre-lock read | 1.100 s | **Residual failure.** Host promoted B. A detected the mismatch and exited without snapshot, edit or unlock. B was walking and locked. The test cancelled B by ID. `boundary.out` |

**This does not fix the launch race end to end.** The player receives no expected walk ID at launch. A replacement before its very first read can look identical. Even after checking the ID twice, Unity cannot make the final read and lock acquisition atomic. If it cannot prove the identity after acquisition, it avoids using the lease for a snapshot, edits or unlock. A stranded lease can then last until cancellation or timeout (60 seconds). The existing 15 second renewal remains separate from the extra registration reads. Reads add local traffic and frame stalls or unresponsive HTTP can delay detection.

To close the remaining gap, pass the registered walk ID from `src/Ui/multi/walk.js` through the launch message and `Core/RackWalk.cs` to the process. In `src/Ui/MultiApi.UnityBridge.cs`, `ChangeLeaseAsync` currently receives an empty object on acquisition. Check the expected ID and opening state under the same server lock that takes the lease, then bind and return that ID. A later Unity change can send and verify it. Coordinate page cancellation and retry with `Children.cs` and `WalkRegistration.cs`. A busy launch currently returns Busy and can release a replacement registration. The playtest stand-in also refuses a second process while the old one exits. Queue or retry only the still-current request once the old slot is free. The server, page, launchers and live play session were left alone.

## Verification

* Unity 6000.6.0f1 EditMode with `-nographics`. Clean start at `70fab35b3` passed 714/714 including the former camera contamination cases. Final code passed 738/738 with no skipped cases or compilation errors. Both compiles produced the same 91 distinct normalised C# warnings. See `logs/base.xml`, `logs/full.xml` and the matching logs.
* A negative test run deliberately undid eleven behaviours together in the working copy. Sixteen of 33 selected cases failed across all eleven changes. This caught stale registration, welcome, white arcs, spacing, pick prompt, north, Inspector switch, observation, both model issues and renderer restoration. See `logs/regress.xml` and `logs/reverse.out`. All changes were restored to the exact code commit before the full suite and build.
* L82 Linux x64 build and packaging checks passed for 187 files. See `logs/build.out`. Manifest SHA-256 `f062f1100cc20db939b96651b265f3aed9b56ffb3156c611370a27a74c195ca3`. Player at `~/Videos/CCF-Builds/S1PlaytestFixes-20261226/CCF-S1-20261226-L82-57b282b-Linux-x64/CCF.x86_64`.
* L82 ran 25 times with exit code zero, no exceptions, no bridge stop messages and no native crashes. Nineteen walks finished and released the lease, including all five replacements outside the forced boundary case. Six superseded processes exited. The L81 reproduction above is the only player log containing an exception. Both builds log URP warnings about stripped or unsupported post-processing shaders. No new packages or graphics settings were introduced.
* The intermediate preview test initially expected an unranked ring for Tree 93. The stand had correctly ranked it first. The corrected assertion passed alone and in the full suite. Copied Editor licences were removed.

### Player and image evidence

Under `runs/`, suffix 72 means 1280×720 and 108 means 1920×1080. The pair of resolutions was checked in each of these sets.

* `final72-act1` and `final108-act1` show the welcome, no fixed map, Inspector spraying, competitor list, off/on/restored views overhead, floating orange slashes, tablet and menu restoration, white Tree 122, spacing and Lens. The scripts checked that Q and opening the list sent no new draft proposals. The first 720p driver clicked below the button and Enter dismissed the card. Its turn missed Tree 93 because Inspector mode pauses heading telemetry. That capture shows E closing over empty ground. Use the corrected run below for the switch.
* `final72-reopen` and `final108-reopen` skip the welcome with five marks, resume at 1/2, then show the 2/2 return prompt after two more marks. The matching `-act3` sets show restored paint, the Tree 60 tablet pick with the lower cue, the guide after lowering, opposite bearings, a sideways grip and two more paired choices. Guide text and controls fit at both sizes. The keybar is small at 720p.
* `rack2-72` and `rack2-108` include fresh execution, `post.json`, walking state, Habitat Tree 13, a stump and the opening overhead. X and click while inspecting sent zero changes. The host unlocked on exit. `mixed72` is separate Scenario 2 free play. It shows a Scots pine being inspected, marked to fell, previewed, then cleared by right-click during preview. The tree came back, the preview ended and the tablet still worked.
* `before72`, `before108`, `after72` and `after108` show the Inspector, lower branches and crowns for R1-36, R1-19 and R1-25 in L81 and L82. These are comparable eye-level walks with small differences in position and angle. The new fork has a darker spruce crown. Both Class A trunks look clean farther up. Forks can be hard to distinguish against the canopy.
* `forms72` covers one living example per observed form, class and height group from the two racks, with three views of each. The 246-tree count includes 179 mature Class A interiors, 40 mature Class B interiors, 13 young poles, eight coarse and six forked Class C spruces. Both interior variants occurred in A and B on each side of the pole cutoff. The pole models look slimmer with lighter crowns. The coarse example has conspicuous low branches. This covers eleven combinations. Individual trees and viewing angles can vary. Counts and tree IDs are in `logs/forms72.out`.
* `switch72-act1` shows the successful Start walking click, Tree 99, the aim at 93 with 99 still open, one E press switching to 93, and E closing on 93. `final108-act1` shows Enter, 99 to 93, then back to 99. The tests also exercise empty aim and the guided step after switching.
* `gap72` starts with four marked stems. The three off/on/restored sequences show the sky opening, the orange paint and ground rings remaining, and changes in the rendered shadows. The server draft was unchanged by toggling. Marking a fifth tree hid it, undo restored it, and closing with preview active released normally. The EditMode test also forces a stale draft refresh and checks renderer state.

I reviewed the requested screenshots at both resolutions, including the original-player tree comparisons. The evidence store has 154 L82 PNGs and 18 L81 PNGs. The 16 smaller JPEGs here are selected views.

| Subject | Screenshots |
|---|---|
| Orientation and Habitat Tree | [Welcome](01-welcome.jpg) · [White arcs](02-habitat.jpg) |
| Spacing and tablet | [Act 1](03-first-spacing.jpg) · [Act 3](04-second-spacing.jpg) · [After picking](05-tablet.jpg) |
| Switching and observation | [Tree 99](06-inspect-99.jpg) · [Tree 93](07-inspect-93.jpg) · [Rack 2](08-after-work.jpg) |
| R1-36 | [Before](09-fork-before.jpg) · [After](10-fork-after.jpg) |
| R1-19 | [Before](11-tree19-before.jpg) · [After](12-tree19-after.jpg) |
| R1-25 | [Before](13-tree25-before.jpg) · [After](14-tree25-after.jpg) |
| Q preview | [Off](15-gap-off.jpg) · [On](16-gap-on.jpg) |

**Limits.** No end-to-end browser or desktop launch, owner session, cross-platform build, save/load, subsequent-year live play, frame-time benchmark or ecological light validation. The later-year exclusion and unthinned Rack 2 cases use EditMode fixtures. Page and launcher capture used their functions in isolation. Runtime exits were driven by the test harness with F10 or by cancellation. Independent review, integration and player judgement of the tree art remain open.

### Repeating the checks

Use a disposable woodland on a private host. The scripts in the evidence store require the shared Unity lock and separate, unused output names. From the worktree root, with `E` set to the evidence folder and `PLAYER` to the L82 executable, these commands run one at a time. The Editor wrapper assumes clean shared VS Code settings. The walk scripts use Xephyr, Vulkan and real key and mouse events. Check each reported return code and the individual logs, including `result.json` and `Player.log`.

```bash
bash "$E/tools/nunit" repeat-suite
bash "$E/tools/run" repeat-first "$PLAYER" 1280x720 race.py first check
bash "$E/tools/run" repeat-acts "$PLAYER" 1920x1080 finalacts.py both
bash "$E/tools/run" repeat-post "$PLAYER" 1280x720 postwalk.py
bash "$E/tools/run" repeat-mixed "$PLAYER" 1280x720 mixed.py
bash "$E/tools/run" repeat-trees "$PLAYER" 1920x1080 audit.py
```

For manual review, start a new guided woodland. Use the controls in the table above. At the two-choice step, cycle L through both sets of suggestions and Off. Mark a nearby candidate and look for the withdrawn suggestions turning faint. Return after one pair, then reopen. Check that the guide remembers one pair and goes straight to the second. Complete it and check the return prompt. In the next guided Rack 1 visit, use T, click a tree in the dashed half and check the lower prompt before and after lowering. Turn round and check the heading arrow reverses while north stays up. On a completed plan with at least one Rack 2 felling, inspect the Habitat Tree, try X and click, and verify no new draft change. In free play use X then left-click on a reachable trunk, use Q, look up, toggle back and right-click to clear.

### File scope

All code paths are relative to `Assets/ForestPrototype/`.

* `Bridge/` — `RackCoach.cs`, `RackHudState.cs`, `RackInk.cs`, `RackMaps.cs`, `RackRingPlan.cs`, `RackRings.cs`, `RackSession.cs`, `RackSitkaForms.cs`, `RackStand.cs`, `RackTablet.cs`, `RackTabletView.cs`, `RackWalkHud.cs`, `Resources/WalkOverlays.uss`, `StandaloneSessionMenu.Bridge.cs`.
* `UI/` — `StandaloneSessionMenu.Walk.cs`, `StandaloneSessionMenu.Welcome.cs`.
* `Editor/` — `RackCompetitorTests.cs`, `RackFirstWalkTests.cs`, `RackGuidePanelTests.cs`, `RackHudTests.cs`, `RackModelTests.cs`, `RackRingTests.cs`, `RackSessionTests.cs`, `RackUndergrowthTests.cs`.

The other changes are this handoff and its JPEGs. No shared engine rule, hand mesh, scene, package, project setting, protected reference stand, asset GUID or visual quality tier changed.
