# Rack walk · Field Tablet, waypoint and Inspector

Local branch `feat/unity-3d-tablet-waypoint-inspector-20261228` on `9684229f3`. Linux player L117 uses `d35c669868b38422e66358e572b23aff30563044`. Awaiting review of the repair and integration.

## Upright tablet repair · L117

Press T, G three times, then Tab. Pick a tree at the southern edge. In the [upright grip](upright.jpg) the two lines of facts now take the full width above Set Waypoint and ×. The old layout let the text shrink under the buttons. The card stays the same height, leaving the selected tree in view.

The new fit check measured 248 units for “R12-P99999 · European beech” with only 142 available before the fix. Only the upright case failed in `logs/repair-red.xml`. The tests now check text size, clipping and overlap before and after pinning, including “125.6 cm DBH · Approved to fell”. Two more cases check Clear pin in the bottom bar.

L117 passed 905 EditMode, four PlayMode and 27 Vulkan tablet and collar cases, with no skips (`logs/repair-edit.xml`, `repair-play.xml`, `repair-gfx.xml`). All three assemblies compiled with zero errors and the same 272 warning lines. No shader warnings or errors. The required art files matched despite the existing whole-pack warning.

At 1280 × 720 and 1920 × 1080 I sprayed Crop 68, selected southern beech R1-6, cycled all four grips with G and used B for full screen. I checked the card with and without a pin, clicked Clear pin and ×, then returned to the Woodland Map. Both walks kept Crop 68, Habitat 86 and Fell 73 and 6 with zero player exceptions. All 30 captures are in `play/runs/repair720/` and `play/runs/repair1080/`. The timings below are from L116 and were not repeated for this layout repair.

## Try it in a marking walk

1. Aim within 4 m. Select C, H or X and left-click. E shows [this tree’s facts](inspection.jpg). A dash means a missing measurement. Aim at or spray another stem to switch. Walk about 12 m away to close. Left-clicking a Crop Tree still opens the separate ranked comparison. The Field Lens and teaching rings remain.
2. T raises the [map](map.jpg). Walk with WASD, look with the mouse and free the cursor with Tab. Scroll, drag, change scope, rotate with G or expand with B. Gold dashes outline the [guided half](half.jpg). North is +Z.
3. Pick a southern tree. The map makes room for a [drawer](drawer.jpg). Use Set Waypoint, then × to dismiss just the drawer. Esc or T lowers the tablet. Only trees in the walk can be pinned.
4. Turn [away](behind.jpg), [face the tree](facing.jpg), then [approach](close.jpg). The edge arrow gives the shorter turn outside the 120° compass span. Distance is horizontal. A pin overrides the lesson until Delete or Clear pin. Hidden HUD mode (R) hides navigation.
5. The ring follows the ground. The chevron stays above the crown, even outside the frame. Depth testing keeps foreground bark in front. A blocking stem or a target hidden by Q leaves just the compass.
6. Open [Work Plan](reread.jpg). The index counts the occupied rack. The list groups five entries per page by rack. Only the host’s whole-woodland result for the matching revision and fell count replaces the waiting message. Missing routes, incomplete racks and failed reads leave the figure unavailable and the walk usable.

## Root flare

[Standing eye-height crops](moss.jpg) show beech, Sitka and oak down the rows. Each row pairs base and new in shade, then base and new in sunlight. In the 40 × 40 m demo use two racks, 20% each oak and beech, no mature edge, seed 20261. Check R1-86, R1-68 and R1-63. The brighter views use Q with 35 surrounding fell proposals. Walking to the oak gives slightly different positions.

A Vulkan probe traced the black seam to screen-space ambient occlusion (SSAO). Sampling a clear area of its buffer removed it. A vertical normal alone did not. The shaders restore a limited share of diffuse sky light where SSAO over-darkens the moss contact. Direct shadows and the earlier floor tint stay. Stronger normals, smoother highlights and a second scale of Moss002 add texture without changing forestry rules.

## Earlier checks · L116

Unity 6000.6.0f1. Base passed 926 EditMode and four PlayMode. L116 passed 903 and four, no skips. Comparing names, 42 old cases left and 19 entered, including renames and replacements for retired controls. The Vulkan run passed 25 collar and tablet cases. All three C# assemblies compiled with the same 272 warning lines. No shader warnings or errors. Both builds reported a whole-pack checksum difference with all required art files matching.

Tests caught eight sets of temporary faults in tablet controls, cards, rack order, host reads, compass, Inspector and moss. Disabling moss on selected bark reduced the rendered texture difference to zero and failed the pixel check. All faults and probes were removed.

All 14 L116 walks returned, with zero Player.log exceptions. At both resolutions, spraying a second Fell changed the projection from 60.0 → 59.8 to 60.0 → 59.7 m²/ha, matching the engine. Return to Map kept Crop 68, Habitat 86 and Fell 73 and 65. One base timing launch was interrupted before sampling and repeated. The dense canopy often hid the crown cue.

## Frame times

Intel UHD 630, Vulkan, highest tier, private display. Milliseconds per frame, median / p95. Lower is faster.

| View | Base 720p | L116 720p | Base 1080p | L116 1080p |
| --- | --- | --- | --- | --- |
| Stand | 82.8 / 83.3 | 83.4 / 83.8 | 110.2 / 111.7 | 111.5 / 113.4 |
| Collar | 94.2 / 95.2 | 94.2 / 95.3 | 142.4 / 144.9 | 145.1 / 147.4 |
| Default tablet | 87.6 / 88.0 | 92.4 / 92.8 | 118.0 / 120.5 | 133.8 / 136.6 |
| Both landscape | — | — | 132.3 / 134.0 | 133.7 / 136.2 |
| Q open peak | 84.3 / 89.0 | 85.7 / 89.2 | 143.9 / 146.4 | 148.0 / 148.6 |
| Q restore peak | 84.1 / 85.2 | 85.4 / 86.7 | 144.0 / 145.5 | 147.2 / 147.8 |

Alternated base and L116 twice per resolution, pooling 12 s per fixed view and 9 s per tablet reading. At 1080p one pair used the defaults and the other matched the grip. From spawn face 009° at 5° down. For the collar use 009° at 54° down at 720p and 166° at 46° down at 1080p. Q peaks are the slowest frames around each press, including presentation. We used R1-72 at 720p (22 openings per build including extra repeats) and R1-68 at 1080p (six per build).

Both builds run slowly here. The default landscape glass costs more than the old portrait grip. At equal glass size the 1080p tablet median rose 1.4 ms. Q peaks were also higher. One 720p L116 opening reached 169.7 ms, followed by 9.4 ms, against a 90.6 ms base maximum. This spike did not recur in 16 further openings. The earlier 70 ms figure came from other hardware. These samples cannot establish unchanged hitch cost.

Evidence under `~/ccf-scratch/tablet-waypoint-20261228/` includes the base player, inputs and PNGs in `play/runs/`, and XML, compilation and timing logs in `logs/`. The disposable host used `434bb4819`. The verified player is `~/ccf-builds/TabletWaypoint-20261228/CCF-S1-20261228-L117-d35c669-Linux-x64/CCF.x86_64`.
