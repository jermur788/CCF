# Scenario 1 · Pass C · Reading shade on the ground

Local Linux candidate C4 on Pass B `467b40596`. The coordinator owns publication and integration.

## What the walk receives

The year-eight gap walk already carries the engine’s Modelled Light Index in `regeneration.cells[].light` with `regeneration.gridCellM = 2.5`. Rack 1 has 128 of 128 readings (8 × 16, minimum 0.001528, mean 0.070243, maximum 0.666468). The neighbour supplies another 128. Together they cover the 40 × 40 m stand, with minimum 0.000065 and mean 0.062023. There is no missing field.

The previous square-root scale was fixed, but a small colour change left direct sunlight dominant. The walk now smoothly blends square roots between cell centres. It multiplies lit colour by **0.10 + 2.20 × √index** at a known centre, before haze. The existing ground texture carries this same scalar to soil, moss, low plants and wood. The effect fades from 0.55 to 1.65 m above local ground. This is a display choice. The index represents current canopy conditions and gives no measured lux or sunlight percentage. Textures, contact shade and vegetation still vary. No crown-based light estimate is added.

C3 faded towards neutral inside the last half cell. C4 blends only reported readings. The outer cell keeps its light to the stand boundary and across the small floor margin under the hedge. The bank foot, verge plants and trunk feet sample that same texture. Missing cells, unavailable racks and ground beyond the drawn floor stay neutral (×1). The two racks blend across their shared edge.

A weak high light, softer shadows, brighter fill and a grey cloud layer made from the scene panorama replace the slanting sun during the walk. The walk restores the scene’s sky, lighting, fog and shader bindings on exit. No scene, profile, engine or save changes.

## Recheck at 1280 × 720 and 1920 × 1080

1. In a private Scenario 1 Replica, look down and then up at the Stage 1 start. Check bark detail and cloud cover between the crowns. Keep R1-71, 99 and 108 as Crop and 122 as Habitat. Fell 83, 88, 91, 93, 96, 101 and 104. Approve, execute and advance eight years.
2. On the Stand Map select Regeneration, Overlays, Light Guide, Overhead and Reduce crown opacity. Enter the Stage 3 gap walk. Look down at the gold marker near (8.75, 28.75) then walk southwest towards R1-50 near (3.75, 16.25). The gap should be brighter than the shaded needle bed. Turn and look up. Check that the floor stays stable, with no sun stripes or grid squares.
3. Stand near (0.8, 6.25) and (0.8, 16.25). Face north and look down beside the bank. Compare the strip on your left with the floor a metre in. Both should be shaded. Follow the bank through the southwest corner, check the other three sides, then cross the rack seam near (20, 35). Look for a bright rim or abrupt line.
4. Stage 3 is observe-only. In a marking walk on that same stand, use C, H and X plus left-click within 4 m for Crop, Habitat and Fell. Check 84, 85 and 80 from the gap and 50, 60 and 53 in shade. Stow the can and click each blue trunk for the rings. Check E, Tab, R and Esc → Return to Stand Map.

## Evidence and limits

Open `~/ccf-scratch/overnight-3d-20261230/pass-c/proof/index.md` for the snapshots, paired captures, measurements and frame times. Its boundary report links C3 before frames, C4 after frames and the four regression failures on C3. Match `logs/final-edit.xml` and `logs/final-play.xml` with their adjacent commit files and the player identity. The plant fixture now checks that light changes leave transforms and styles alone. The old checksum included a second plant tint. Both minimum cells contain trunks, so the floor samples are beside those stems. Timings cover one Linux machine. Windows, Scenario 2 and independent player acceptance are outside this handoff.
