# Task 1 — brighter Irish daylight above the Sitka crowns

Local code and tested Linux player at `e492ac8e844b5764aa9b4c9eaa6cdaf719f9278d`. Awaiting review and integration.
The supplied baseline player at `3bd2b7b523917f3bab217c9f6d182cc4c62cc77e` differs from the shift base only in documentation.

RackOvercast keeps the panorama and lifts both cloud shadows and blue openings. Its horizon blends into Unity's fog colour.
RackDaylight changes only the haze tint. Exposure, sun, ambient light, fog density, floor mapping and simulation remain unchanged.
RackDaylightTests pins the brighter linear cloud range (0.76–1.42) and haze RGB (0.84, 0.89, 0.93), and checks the applied fog colour.

## How to see it

In a fresh Scenario 1 replica, enter Rack 1 and look straight up. Expect pale blue openings and softly shaded white clouds.
For the comparison, fell the 16 trees within 5.75 m of (10,20) through the Stand Map plan and advance to Year 8.
Compare the Rack 1 gap at (10,20) and Rack 2 pocket at (30,20) from the starting eye view and looking up.
Both sizes showed bright growth in the gap and deep shade in the pocket. Position, heading, trees, stumps and regeneration matched across builds.

## Results

Unity 6000.6.0f1 compiled with zero errors. All 272 compiler warnings matched baseline. The Linux x64 build passed.
EditMode 291/291 across RackDaylight, RackStand, RackTerrain, RackFloorLayer, RackFieldVisit, RackHud, RackPlanting and RackTabletFit tests.
Full PlayMode 20/20. All 12 real X11 player sessions exited 0 with zero Player.log exceptions.
Sky-only mean linear luminance increased 39.45–42.01% across six matched poses and sizes. Peak sky channel 244/255, no clipping.
At 1080p the gap cloud shifted from RGB (205,205,205) to (238,239,239) and blue from (146,185,212) to (183,214,237).
Ground gap/shade ratios went from 5.5065 to 5.4868 at 720p (−0.36%) and 5.5676 to 5.5493 at 1080p (−0.33%).
The lower quarter including plants and stumps changed by less than 0.5% in contrast at both sizes.

Evidence in `~/ccf-scratch/shift-3d-20270102-evidence/task1/` includes measurements.txt and 20 before/after PNGs.
Player in `~/ccf-scratch/shift-3d-20270102/build/CCF-S1-20270102-L01-e492ac8-Linux-x64/`.
Folder SHA-256 over sorted file checksums is `b29c58ddae7cee68ee3a60c0d14b4ee17ca84ceb657ea495716435d217c409e3`.
Both builds report the same whole-art-pack checksum mismatch. All required files passed verification.
Scene restoration passed EditMode checks. Other scenes were not visually tested. Full EditMode and other platforms were not run.
