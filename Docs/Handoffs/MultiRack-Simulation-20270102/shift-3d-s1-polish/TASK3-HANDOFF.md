# Task 3 — Spade, waymark approach, tablet and version

Builder codex/gpt-6.3-astra/high

Branch `feat/unity-3d-grounded-spade-and-spawn-distance-20270102`
Base `b89ae23216369f90bfdd8d2ebefeaef914dc6e4e`
Code `8bfc2e1be136c70a2bca5ec7d01de6f1821aefba`
Evidence root S is `~/ccf-scratch/shift-3d-polish-20270102`. No push or merge.

## Changes

- RackSpade and RackPlanting use yaw for body heading. Resting blade height follows the drawn litter. A steep rise buries more blade to keep the sleeves below the eye.
- The standing rig no longer pitches with the camera. The existing species chip and stow controls identify the equipped tool at level gaze.
- Full, Short and Lift retain their socket camera, soil cut, species and accepted draft datum. The controller and aiming ray stay put.
- RackGroundPin, RackStand and RackUndergrowth choose a clear approach for valid pins from Year 8. Prefer 8 m down the starting rack, then 6–10 m, then the best safe view at least 3 m away.
- Candidates avoid banks, colliders, trunk bases, stumps, logs, saplings and planned trees. Eye-height sphere casts check the view. A completely obstructed pin gets the least blocked safe view. No safe start means the walk refuses to open.
- RackTabletBody tests both rounded faces using the same bezel and thickness as the renderer. Grip, case drawing and layout stay unchanged.
- StandaloneSessionMenu, .Startup and .Walk share DisplayVersion. The only changed player string is `v0.1` → `v0.9`, matching the Stand Map. CCF_BUILD_ID still records the binary identity.
- Tests changed in RackSpadeTests, RackFieldVisitTests, RackHandTests, RackFirstWalkTests and RackBeechPlayTests. No serialized assets, project settings, simulation or save changes.

## Verification

- Unity 6000.6.0f1, Linux x64. Logs under S/logs/t3candidate*.
- Compilation passed with 0 errors and the same 272 normalized warnings as base. Affected EditMode 433/433, full PlayMode 27/27 and full EditMode 1,300/1,300 passed.
- Build 3 passed. S/build/CCF-S1-20270102-L03-8bfc2e1-Linux-x64/ contains 187 files. Same whole-pack checksum warning as L022. Required art files matched.
- Old pose tests failed at level gaze. Idle was 69.5° from vertical and Walk 21.1°. Now idle is about 10° with the right glove over the crossbar, walking 77–83° with the grip 0.5 m down the shaft and blade trailing low.
- The PlayMode walk now checks heading, distance and the 4 m limit before moving the controller to 2 m and planting.
- Reproduce in the agent Stage 3 checkpoint by pinning Rack 1 at (13.75, 21.25), starting the walk, pressing P, looking level then down and walking towards the marker. Plant within 4 m and right-click the draft to lift it.
- Both sizes used the real Stage 3 server and Linux player with X11 input. The waymark above moved from a 3.95 m approach to 8.00 m. The sightline clears the nearest trunk by 0.55 m using snapshot radii.
- All 26 measured checkpoint starts (both resolutions, both racks, middle, ends, outer and shared edges, near trunks and the planting walk) faced the pin from 7.5–10 m. Minimum sightline clearance to snapshot trunk radii was 0.287 m. Minimum distances at spawn were 0.753 m to bark, 2.147 m to stump edges, 0.606 m to sapling centres and 1.221 m beyond log bounding circles.
- Full and short planting returned pending beech orders within 5 mm of the waymark. Right-click Lift and U emptied their respective orders. Scrolling selected sessile oak. Pause showed v0.9 and Player.log recorded 8bfc2e1be.
- A drag starting 10 px beyond the right case at 720p and 15 px at 1080p turned the heading by 9.84°. Rolling Hills, Year 0 retained its old start near the rack centre with a valid pin. Checked the slope, rapid turns and bank at both sizes.
- All 36 Player.log files showed zero exceptions. Earlier attempts included a missed menu sequence and interrupted player runs. Repeated the affected checks in fresh sessions. Raw logs and measurements are in S/work3, including checks.json.

## Visual review

- S/task3 has PNG comparisons 01-idle-down, 02-idle-level, 03-idle-20, 04-walk-down, 05-walk-level, 06-plant-draw, 07-plant-insert, 08-plant-heel, 09-arrival, 10-idle-20-before and 11-racks. Suffixes are -1280x720 and -1920x1080.
- Native frames in `live-<size>` and `before-<size>`. The approved pack supplies level and 59° views only. Board 03 shows both beside the live 20° view. Board 10 shows the old horizontal tool at the same angle.
- The level view is clear. Looking down reveals the crossbar under the glove at rest and the bare handle ahead during carry. The blade is behind the walker, out of view. Walk hides the in-place foot cycle.
- Planting frames follow the approved draw, insertion and heel silhouettes. Live foliage, the preview and the lower HUD affect visibility. The comparison uses the nearest presented poses, without exact frame synchronization.
- Untested cases include a completely enclosed pin in a live stand, extreme terrain and every fractional blend frame. Local branch only. Independent review, publication and integration remain with the coordinator.
