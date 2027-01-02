# Task 1 · Opening return, version label and second-half choice
Builder · codex/gpt-6.3-astra/high · local qualification for review
Branch `feat/unity-3d-exit-lock-version-and-choice-20270102`
Base `26bec13c1375da70b0eaf20ea41bde88dbc1b4e2` · Code `ab2f807e1f0cfcef1f9069990d1550ceac2a2a01`
Evidence root S = `~/ccf-scratch/shift-3d-polish-20270102`

## Behaviour
- The existing WelcomeFirstWalk condition means a markable Rack 1, Year 0 s1-pocket visit with no marks on entry.
- RackFirstReport.Complete means Review. Keep three Crop Trees, mark a ranked rival of at least one to fell and protect a Habitat Tree. The server completion flag can arrive earlier.
- Undo rechecks confirmed marks even while paused. The button and F10 share ReturnToManagement. Window close still takes the separate quit path.
- Existing marks on entry, other visits, read-only or ended walks, too few paintable trees and an unavailable rival or missing ranking after the read allow return. A pending edit waits for confirmation.
- The second-half guide uses RackHalfReport.ReadyToReview (coverage, release and habitat). The marking controls stay active.
- No changes to saves, simulation, scenes, packages, serialized assets or protected stands. The worktree started clean.

## Player-facing strings
- “Finish the opening marks first.” appears below the disabled button and on the Esc controls row while locked.
- “v0.1” comes from Application.version major.minor on loading, pause, startup, session and confirmation cards. Removed the private build prefix. CCF_BUILD_ID stays in Player.log.
- “Keep marking competitors to fell here in 3D, or press Esc to return to the Stand Map to finish marking from above—it's faster.”
- On completion the heading stays “Your second half”, the dashed-outline explanation clears, and the footer uses “Draft only   ·   No trees cut”. With the tablet raised the instruction is “Press Esc to lower the tablet.”
- The minimal HUD shortcut ends at “[Esc] Close / pause” while locked and during the second half. The short list omits the redundant Esc return row in those states.
- The legacy first welcome ends with “Press Esc for help.” The existing return label and one-use highlight are unchanged.

## Files under Assets/ForestPrototype
- Bridge/{RackFieldVisit,RackHudState,RackObjectiveList,RackSession,RackStand,RackWalkHud,StandaloneSessionMenu.Bridge}.cs
- UI/StandaloneSessionMenu.cs and its Startup, Walk and Welcome partials
- Editor/RackFirstWalkTests.cs and Tests/PlayMode/RackBeechPlayTests.cs

## Verification
- Unity 6000.6.0f1 on Linux. Compile 0 errors. S/logs/t1-verified.norm matches all 272 baseline warnings.
- With ReturnLocked forced false, OpeningReturnFollowsConfirmedMarksAndUndo failed before the introduction (S/logs/t1-red). With the guard restored, 18/18 focused checks passed (t1-green2).
- Final code passed 558/558 affected EditMode (t1-affected2), 27/27 full PlayMode and 1,280/1,280 full EditMode (t1-verified). No skips. The PlayMode fixture drives F10, Enter, the can keys and mouse through the Input System with a loopback test server.
- Linux build passed (S/logs/build1.out). The full art pack checksum differs from its manifest. The build tool verified every required file.
- Player `S/build/CCF-S1-20270102-L01-ab2f807-Linux-x64/`. Full folder digest in S/logs/digests1.txt.
- Real Stage 3 Stand Map server and X11 keys/mouse at both sizes. All four walks returned, processes exited 0, logs contain the expected CCF_BUILD_ID and zero exceptions. See S/work1/final-{720,1080}/{pocket,replicate}/ and S/work1/final{720,1080}.log.
- On both fresh openings, F10 and clicking the dim button left the walk active. Hover kept the same disabled colour. Sprayed Crop 68, Fell 61, Habitat 65, Crop 73 and 74. Undo removed 74 and F10 remained blocked. Repainting 74 restored the highlighted button, which returned cleanly.
- Between visits the harness prepared groups via the real server’s draft proposals. Spraying Habitat 55 in the player completed the half. The choice and three objectives fit beside the view. The server then accepted Fell 57, a ranked rival of 68. F10 returned.
- Screenshots in S/task1 for both 1280x720 and 1920x1080 use 01-loading-SIZE.png, 02-pause-locked-SIZE.png, 03-pause-unlocked-SIZE.png and 04-choice-prompt-SIZE.png.
- To repeat on this build, run `bash "$S/work1/live" 720 repeat` and `bash "$S/work1/live" 1080 repeat` serially with S set to the evidence root and its player link still pointing at this build.
- The other session cards were source-audited. Non-opening exceptions were covered in tests, without a separate live run for every visit type. The launcher and browser UI were outside the live run.
- Ready for independent review. Local only. Publication and integration remain with the coordinator.
