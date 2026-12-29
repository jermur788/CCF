# Independent review · L123 Field record, Stand Map and root ring

**Verdict: NEEDS CHANGES.** Two small blockers, both on the tablet. The ring passes, and the frame-time increase should not block.

Reviewed `27e3d0532..8e2da7986` (tip `57b493f00` adds documentation only) and played the packaged L123 and L122 Linux players. Evidence is under `~/ccf-scratch/unity-3d-field-record-review-20261229/` (`shots/`, `logs/`, `play/runs/`).

## Blockers

### B1. A living tree in front of the player can be reported as "Tree no longer available"

`Assets/ForestPrototype/Bridge/RackFieldRecord.cs:42-54`

Tree Info now uses the inspected trunk's own facts only when it is standing dead. A living trunk that is missing from the map summaries gets "Tree no longer available" and general help. L122 showed its species, DBH, height, crown and form. The walk still has all those facts in `inspection`.

- **When it happens:** the stand's racks are not plain rectangles, so the walk needs a separate reading for the neighbouring rack, and that reading fails. The walk allows 750 ms per request and is designed to carry on without it (`RackSession.cs:666-686`).
- **Reproduce:** I used a loopback proxy that added a fifth point to Rack 1's outline and answered 503 to the Rack 2 reading. Walk to R2-76, aim within 4 m and press E. L122 shows the full facts. L123 says the tree is no longer available. See `shots/sheet-neigh.png` (L122 left, L123 right), runs `nb2L122` and `nb2L123`.
- **How likely:** I forced the failure. I did not see it in an ordinary walk.
- **Fix:** when there is no map entry but `inspection` exists, show the record from `inspection`, living or dead.
- **Test to correct:** `IncompleteOrRetiredRecordsNeverKeepTheLastPortraitOrRanks` (`RackTabletFitTests.cs`) currently expects the wrong message for a living inspected tree, so it protects this fault.

### B2. The full-screen Map does not use the 2D Stand Map's tree signs

`Assets/ForestPrototype/Bridge/RackTablet.cs:924-939`, key icons at `RackMapInk.cs:321`

The request was for the same tree-type signs as the 2D Stand Map. The 2D map draws a gold disc with **C** and a green disc with **H** (`view25d/geometry.js:1433-1434` at `f8ecdf3a3`). The upright tablet does this. Press **B** and the same Crop Tree becomes a plain gold ring, and the same Habitat Tree becomes a triangle inside a ring. The sidebar key uses those older signs too.

- **Reproduce:** mark R1-68 Crop and R1-86 Habitat, press Tab, then B. See `shots/sheet-signs.png`, run `marks1080`.
- The accepted exception covers keeping the full-screen sidebar. It does not mention different signs, and the handoff does not disclose them.
- **Fix:** use `RoleBadge` in both sizes and in the key. If the coordinator meant the exception to include the signs, this becomes a note.

## Notes

- **N1. Work Plan icons.** The upright Work Plan still shows the plain ring and triangle, while its mockup and the Map tab beside it use C and H. Fixing the shared key icon in B2 would cover this. The corner map also keeps the old signs (`RackMinimap.cs:57-58`).
- **N2. Map frame cost.** Real but small. See below.
- **N3. Test gaps.** The ring test checks the material's depth setting and opacity, not whether a trunk hides rendered pixels. No test covers the signs in full screen. The forced-fault run did catch a wrong depth setting, a missing fade and a wrong portrait order.

## Frame time

Interleaved runs on the same machine, seed 20261, same position and heading. Median milliseconds. Each run's map cost is compared with its own lowered view, which removes drift between launches.

| Measure | L122 | L123 | Conclusion |
| --- | --- | --- | --- |
| 1080p lowered, 7 runs each | mean 137.1, range 134.3–139.6 | mean 139.0, range 135.5–141.0 | Ranges overlap. Not established |
| 720p lowered, 2 runs each | 112.1, 110.4 | 105.9, 111.0 | No increase shown |
| 1080p, extra cost of opening the map, 7 runs each | 5.6–6.0 | 9.3–9.7 | **Real, about 3.8 ms more** |
| 720p, extra cost of opening the map, 2 runs each | 2.9, 2.9 | 4.4, 4.4 | **About 1.5 ms more** |
| 1080p, extra cost of opening Tree Info, 2 runs each | 5.8, 5.9 | 4.3, 4.4 | L123 is cheaper |

The 279 ms frame did not recur. The slowest frame in my nine L123 timing runs was 153 ms.

**Cause:** the cost belongs to the Map page, not to the larger tablet, because Tree Info became cheaper. Turning the lens off made no difference. Zooming the L123 map out recovered about 1 ms, but made no difference in L122. This fits the larger, closer canopy drawing that now fills the glass. That is the likely cause, not a proven one, since I did not profile it. I found no record or mesh rebuild on every frame.

**Does it block? No.** It adds under 3% to a frame that already takes about 140 ms on this graphics chip, and only while the map is open.

## What passed

- **Tree Info** matches the approved Field record for living, Crop and Habitat trees. Portrait order is Habitat, Crop, stem form, then woodland. Candidates keep the right portrait and show a shield. Missing form data shows a dash or "Unrecorded", and an unknown species shows no portrait. No values were invented, and nothing was clipped in the captures at either size or in full screen.
- **Changing trees and marks:** undoing Crop and Habitat marks, choosing another tree and pressing E again never left old content behind.
- **Root ring** follows a sloping floor, passes behind nearer trunks, faded in and out during continuous approach and retreat, and is gone by 4 m. Switching waypoint left no old ring. It stays distinct from the Crop Lens rings, in sun and shade.
- **Stage 3 ground spots** keep a flat ring right up to the player, with no collar or stretched lines.
- **Marks returned** to the 2D host: Crop 68 and Habitat 86. After undo, none returned.
- **Files:** 48 portraits at 320 × 400, all distinct, one shared set of import settings, unique identifiers, existing identifiers kept. The change stays in scope, adds no network use, and says "racks" and "Stand Map".
- **Existing results** read as reported: EditMode 923/923, PlayMode 5/5, Vulkan 235/235.

## What I ran

30 player launches, one at a time under the shared lock, all with exit code 0 and no exceptions: 18 for timing (nine of each build) and 12 for behaviour. The sloping ground and partial data came from a local proxy that changed the snapshot. I also inspected the builder's own captures.

## Not tested

- No Unity import and no rerun of the test suites.
- Windows, other graphics hardware and higher frame rates. This machine runs at 7 to 10 frames per second, so brief flicker could be missed.
- A real irregular stand with a naturally slow or failed neighbour reading.
- Stage 1 and 2 guided visits, which I checked only through the builder's captures and results.
- A terrain rise hiding the ring. I tested slopes and trunks in front of it.
