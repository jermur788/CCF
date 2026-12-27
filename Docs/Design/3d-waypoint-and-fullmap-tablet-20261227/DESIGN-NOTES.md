# Woodland walk · Design choices at 1280 × 720

Open [index.html](index.html) directly from disk. **T** switches between the walk and the tablet. The frame fits the window at the percentage shown. Use the expand button for the frame alone and Escape to return. The 720p and 1080p layouts use 17 and 21 px base type and 610 and 936 px map panels respectively.

## A · Waypoint

**Choose Option 2.** At 15 m the small pin and ring identify one stem among several in line. The bark stays visible. Switch between **In view** and **Off screen** to see how the right-edge chevron takes over when you turn left.

1. **Forestry compass** keeps the entire view clear. It gives a bearing but leaves the player to distinguish nearby stems along it.
2. **Edge pin and ground ring** give a direction and a precise stopping point. In Unity the pin would need to move to a clear side of the trunk.
3. **Trunk beacon** ties the light to the ground. Its translucent collar is easy to see in shade but fades into sunlit bark.

## B · Field tablet

**Choose Option 1.** The tabs, counts and orientation stay together on the left. At 720p the whole stand fits beside them and all four pending removals fit on one Work Plan screen.

1. **Field notebook** uses one dark index and a gold active tab. The map and plan share the same space.
2. **Survey console** adds a 5 m grid and separates the controls from the key. It helps judge spacing but sends the eye across the map to check marks.
3. **Woodland atlas** places the map on the left and groups symbols in a pale illustrated key on the right. The key scans quickly but draws attention away from the darker crowns.

Click a crown or Tab into the map, move with the arrow keys and press Enter. The drawer slides up while the map shrinks to keep even southern trees visible. Close with × or Escape. Work Plan shows a draft for all of Rack 1.

## Illustrated example and handoff

The example revisits Crop Tree R1-99 in the northern half. The player faces north from about (4.73, 17.00) m, 15 m from (6.30, 31.93) m. North is up. The white dashes enclose the active southern half of western Rack 1. The 4 m extraction rack runs north–south between the two planted areas.

The static positions and diameters follow the Scenario One starter generator and its six planting gaps. The marks and player pose are illustrative. Four Crop Trees, two Habitat Trees and four pending removals appear in the western 0.08 ha. Summing π × (DBH in metres / 2)² per tree and dividing by 0.08 gives 50.3 m²/ha now and 48.4 m²/ha left. The proposed 3.7% uses unrounded values.

The page embeds the three owner-supplied Sitka sprites documented in `Tools/MultiRackSitkaP1Lab/art/PROVENANCE.md` and the Unity walk capture `2-closed-canopy-1920x1080-after.jpg` from the 24 December performance handoff at `acaa375c8`. Sun and shade use CSS lighting on the same view. The turn is a cropped preview. The tablet follows RackTabletView and RackHalf, the simulator’s double C/H rings, pending Fell dashes and Work Plan cards.

Local design branch from `946e48d0f`, context `3049c4cbc`. Chromium file previews covered both sizes, both backdrops, both pin states, all drawers and plans. No page network requests or console errors were observed. External evidence uses `{walk,edge,map,drawer,plan}-option-height-light.jpg`. Ready for design review. Unity movement, occlusion and real lighting remain untested. Publication and integration are with the coordinator.
