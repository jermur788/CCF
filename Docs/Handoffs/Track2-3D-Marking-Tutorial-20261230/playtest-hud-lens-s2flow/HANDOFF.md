# Scenario 1 walk playtest handoff

Implementation branch `feat/unity-3d-playtest-hud-lens-s2flow-20261230` started clean at `2aebe7a085e80e7a7886cb313a3a17cec7c9df15`. The built code commit is `e0ea9711550f91b902a619e9d327d594996676a9`. The following commit contains this handoff only. Local review candidate. Publication and integration belong to the coordinator.

## Player changes

1. A confirmed blue spray uses the same group comparison as clicking a blue trunk. The active lens stays Off, Crop or Habitat. With Auto-show competitors disabled the existing opt-out still applies. The mesh picks up delayed ranks on the next reading. F still cycles the lens and dismisses a comparison.
2. Tree Info and the quick E card use `RackNotebook.PortraitFor`, including mark, stem form and completed pruning. Both omit the portrait on dead or unsupported trees. The quick card uses the original texture at 4:5 next to the identity.
3. The existing top rack band holds the active instruction, progress and feedback. O toggles horizontal details below the compass, M opens the explanation and a new step tucks the detail away. The expanded tablet carries the instruction in its control bar. R still cycles field, minimal and hidden controls. Guided instructions stay visible. Esc retains its inspection, tablet and pause behaviour.
4. The second half starts with Tab. Clicking a tree inside the dashed half sets the waypoint directly in this lesson. Outside clicks do not complete orientation. Walk within 4 m of the pin and use F for Crop Lens. Clearing the pin before arrival offers the tablet again. A lens already on counts on arrival. Marking early or returning with existing Crop Trees bypasses the orientation prompts.
5. The walk recommends checking gaps from above when there is a living Crop Tree in the second half, no unmarked paintable Crop Candidate left there, each living Crop Tree there has a ranked rival marked to fell or no markable rival, and there is a living Habitat Tree there or no available trunk. A missing ranking is different from an empty list. Pending paint and pending snapshot updates suppress completion. Coverage follows the engine each time a mark changes, including undo. The 1–2 rivals instruction is advice. Shared rivals count and extra marks do not trap the player. Esc still offers manual return at any time.

The Stand Map's `halfFigures` reports counts without a pass target. The `walk-mark` step in `01-reading-releasing.js` has no automatic check and offers an overhead review. Checked on `origin/integration/2d-sim` at `a8090b1ed4dde10e5729561db5fb97199e5355cb`. The supplied private server is from `51d53d1483daf823bd4fb8438ba9926492dfd4fa`. These Stage 1 rules agree. No shared simulation, stand, save format, package, scene, settings or art changes.

## Removed layout and behaviour

- Removed RackWalkHud's separate right-hand walk-guide card, heading toggle, vertical guide-body and duplicated feedback label. Reused the text, drawing, ring key, checks, how, why and hint in the optional detail.
- Replaced RackObjectiveList's separate right-hand list, feathered Shade strokes, Row boxes, strike and tick painters, per-screen font scaling and unconditional leave line with band labels. Removed the old right-side pointer exception. The forest passes pointer input outside visible controls.
- Removed the walk-guide and walk-objectives positioning and sizes, compact right-column overrides, unused guide stack and feedback styles, objective row, box and strike styles in WalkOverlays.uss.
- Removed the deferred lens switch and ShowCompetitors, blanket short-objective return prompts, premature Minimal Sight hint and the Editor fixture's early Leave suffix. The legacy count-based RackTutorial does not drive the player.

## Tests

- `RackFirstWalkTests.ConfirmedCropRespectsAutoShowAndKeepsRingsOnTablet` now checks the actual competitor mesh, both candidate sets, lens preservation and opt-out. `LateRanksJoinJustTheSprayedGroupWithoutChangingLens` adds all three modes with a held response. The mesh helper accounts for rival opacity.
- `TheKeybarNamesTheLensAndTheInspectorHasACloseButton` checks the real portrait. `RackBannerFollowsFeetAcrossTheBoundaryAndResetsOnRelaunch`, `YearFourCardHasADirectWayBackEvenWithTheInspectorOpen`, `YearFourMissingObjectiveUsesOnlyTheStarter` and `RackCompetitorTests.ASelectedGroupHasNoPanelOrFloatingRanks` check the new band instead of the removed card.
- `SoftObjectivesFollowTheRealGroupsAndUndo` became `TheStripFollowsRemainingSuggestionsGroupsAndUndo` to check live remaining suggestions, groups and undo. `SecondHalfRequiresCurrentCoverageEvenAfterTheFirstGroup` exercises the bridge, a remaining candidate, completion with an empty rival list and clearing a mark.
- `RackFieldVisitTests.SecondHalfChecklistIntroducesHabitatWithoutRequiringAPickOrAQuota` now expects waypoint help. Added `TheSecondHalfFollowsTheActualPinDistanceAndLens` and `PendingReadingsAndUnknownRivalsCannotFinishASecondHalf`. `RackHalfTests.TheGuideGoesOnPastFourToTheWholeHalf` rejects early return text in the earlier fixture.
- `RackGuidePanelTests` replaces default-open and no-O assertions with `DetailsStayOpenWithinAStepAndTuckOnTheNext` and `AGuideWithoutChecksAlsoOffersO`. `BothViewsKeepEveryTaskAndTheSameTicks`, `TreeInfoKeepsTasksAndFeedbackUntilFullScreen`, `UnchangedShortObjectivesAllocateNothingAndRetainTheWarning`, `ControlsStayInlineWhileOnlyWhyFolds` and `UnguidedWalksHaveNoLessonOrFoldButton` follow the new strip, tuck state and O detail.
- `RackTabletFitTests` replaces the two obsolete right-list layout checks with `OnlyTheVisibleBandAndDetailBlockThePointer` and `WarningsStayInTheBandAtBothScales` for pointer bounds and warning placement.

## Evidence and recheck

External evidence is under `~/ccf-scratch/playtest-hud-lens-s2flow-20261230/`. The Linux x64 Mono player is `build/CCF-Linux-x64/CCF.x86_64`. Test XML and commit stamps are under `logs/`. The individual window captures in `proof/raw/` are unchanged. The comparisons use full-size captures with labels above them. `proof/extra/` includes the O detail, explanation, E card and tablet views.

The before-fix run at `aea8af51e` failed the two intended assertions. Auto-show changed Off to On and the first crop tick went true with coverage left.

Two more baseline assertions failed on the first full candidate. `RackFirstWalkTests.InspectorShowsOnlyTheTreeEvenWhenTheEngineHasRankedItsRivals` forbade a portrait and now checks the exact crop texture while continuing to exclude ranks. `RackWalkPlayTests.InspectorAndGuideShareAFrameAndLeaveRoomForTools` looked up the removed right panel. It now opens O and verifies the wide detail, illustration proportions and separation from the compass, inspector, reticle and tools at both scales.

To recheck with Unity 6000.6.0f1 on the code commit, run EditMode with filter `^Rack.*Tests\.` then PlayMode with `^RackWalkPlayTests\.` under the project Unity lock. Restore the Editor rewrite of OakBarkMossy.mat. Build the Linux Standalone player using the existing S1B builder and verify the identity against the code SHA.

For player verification, register a Scenario 1 replica with the private server. In the first walk, press Enter, approach Tree 99, inspect with E, open O and M, then use Tab and E for Tree Info. Compare the same tree. Lower the tablet and use C and left-click. Expect only the selected blue group and its ranked rival rings with Lens Off. In a separate guided second-half walk, open Tab, expand and collapse with B, click Tree 50 inside the dashes and lower with Esc. Walk to it, switch on Crop Lens and mark. Inspect the checks with O both before and after the last group. R cycles controls. Esc opens the pause menu even before any marks.

The private first-half fixture used ordinary server proposals for 5 Crop Trees, 5 rivals and 1 Habitat Tree before registering the second-half visit. The top draft totals include both halves. Every second-half mark was made through native player input using walking, mouse aim, can selection and left-click. Player frame logs and read-only snapshots guided the input script. No second-half marks were injected. The first group was Tree 50 with rival 60 and Habitat Tree 53. Twelve suggested Crop Trees remained. Both runs started with 15 suggestions in the dashed half. The final count depends on choices, not a Unity quota.

Both 1280×720 and 1920×1080 reached the overhead gap cue after 5 Crop Trees (50, 31, 21, 46, 10), 5 ranked rivals (60, 41, 26, 39, 19) and Habitat Tree 53. Remaining counts after each crop were 12, 6, 4, 2 and 0. The final crop alone did not pass until rival 19 was confirmed. At 720p undoing 19 withdrew the cue and repainting restored it. Both sessions returned by clicking Return to Stand Map from Esc. The 1080p run also opened that menu before marking. The first-walk captures and both second-half runs yielded four clean player exits and zero Player.log exceptions. At 720p an external memory sampler attempted to read the already-exited player after the server reported returned. The resulting wrapper error affected only the post-exit memory summary. The sampler now skips an exited process.

The proof directory contains both `-720p.png` and `-1080p.png` versions of the following files.

- `01-crop-paint-lens-off` shows Tree 99, Lens Off and the local ranked group.
- `02-e-inspect-portrait-side-by-side` compares Tree 99 on both surfaces before paint.
- `03-top-objectives-hud-strip` shows the clear right margin.
- `04-second-half-tablet-waypoint-guidance` shows the six moments from Tab to marking.
- `05-second-half-no-early-return` compares the initial group and the full set with O open.

All 24 game frames in those ten proofs match the corresponding raw pixels. The extra captures include the rival diagram and key. Source captures are also under `shots/`. Inputs, per-spray snapshots of the counts and candidate IDs, capture metadata and player logs are under `play/runs/{first,half}-{720p,1080p}/`. Local paths and session URLs in diagnostic logs are redacted.

The builder verified all required art files. It reported a whole-pack checksum difference outside that required set. No source assets were changed. These runs cover the requested sizes on Linux and the first and second-half visits. They do not qualify other platforms, aspect ratios, every later visit in a rendered player, the external launcher, the browser Stand Map UI or a complete campaign. No integration, publication or merge was performed.

## Final gates and scope

- Unity 6000.6.0f1 compiled all three assemblies. Zero C# errors and zero warnings in the changed scripts. Existing warnings elsewhere remain.
- EditMode passed 1,036 of 1,036. PlayMode passed 5 of 5. No skipped tests. Both final XML files carry companion commit stamps matching the player identity.
- One Linux x64 build. Four native input sessions with no Player.log exceptions. Home had 25 GiB free at handoff.
- Restored the automatic OakBarkMossy.mat rewrite after testing. No serialized files, GUIDs or protected references changed. The builder's temporary files have been removed.
- The task is ready for coordinator review. The handoff is committed locally in the requested folder. No owner decision is pending.

Changed files under `Assets/ForestPrototype/` follow. The only other change is this handoff.

- `Bridge/RackCoach.cs`
- `Bridge/RackFieldRecord.cs`
- `Bridge/RackFieldVisit.cs`
- `Bridge/RackHalf.cs`
- `Bridge/RackHudState.cs`
- `Bridge/RackObjectiveList.cs`
- `Bridge/RackStand.cs`
- `Bridge/RackTablet.cs`
- `Bridge/RackWalkHud.cs`
- `Bridge/Resources/WalkOverlays.uss`
- `Editor/RackCompetitorTests.cs`
- `Editor/RackFieldVisitTests.cs`
- `Editor/RackFirstWalkTests.cs`
- `Editor/RackGuidePanelTests.cs`
- `Editor/RackHalfTests.cs`
- `Editor/RackTabletFitTests.cs`
- `Tests/PlayMode/RackWalkPlayTests.cs`
