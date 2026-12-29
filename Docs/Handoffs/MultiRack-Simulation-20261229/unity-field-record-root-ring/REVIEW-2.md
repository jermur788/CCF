# Second review · L124 repair of the Field record and Stand Map signs

**Verdict: APPROVED.** B1, B2 and N1 are fixed, and I found nothing nearby that the repair broke. Two small notes remain. Neither needs to hold up a merge.

I reviewed `57b493f00..c4465976e` (tip `242dc117d` adds documentation only) and played the packaged L124 Linux player. The first review is beside this file as `REVIEW.md`.

## Status of each item

| Item | Status |
| --- | --- |
| B1. Living tree reported as "no longer available" after **E** | **Fixed** |
| B2. Full-screen map and key use the C and H discs | **Fixed** |
| N1. Upright Work Plan uses C and H | **Fixed** |
| Nearby behaviour | **No fault found** |

### B1. Inspected trees missing from the map

- With the Rack 2 reading forced to fail, **E** on R2-76 showed its real record, upright and in full screen. It stayed correct after visiting the Map and Work Plan tabs. Inspecting R1-68 afterwards showed only R1-68's facts.
- **Old facts cannot carry over to another tree.** There is one live caller (`RackTablet.cs:349`). It passes the inspection only when its tree is the one being shown. The inspection is rebuilt whenever the tree or any mark changes, so the cache key changes too. New map, ranking or candidate data also changes the key.
- **Marks update while the record is open.** I delayed a Crop mark and opened Tree Info before it was confirmed. The record changed from "No mark" to Crop Tree, with the crop portrait and five rivals. After undo it returned to "No mark".
- **Trees that are gone:** the walk keeps a fixed set of trunks. If a refresh finds that a markable tree in the working rack has gone, the walk stops instead of showing old data (`RackSession.cs:561`). A map entry always overrides the inspection.
- **Standing dead trees** still show their record and "Standing dead" after **E**.

### B2 and N1. Signs

- The full-screen map, its key and the upright Work Plan all show the gold C and green H, at both screen sizes.
- The letters are clear at ×1.0, the smallest full-screen scale. At 1280 × 720 the discs are about 26 pixels across, plus the outline.
- Marks close to the north, south and west rack boundaries are whole. When I dragged an H to the bottom and left edges of the map, the disc moved inwards and stayed complete.
- Fell marks keep their dashed ring and two slashes, including beside a Crop Tree and near the north boundary.

### Nearby behaviour

- **Rival list:** when the Crop Tree has no map position, every distance is a dash. Known rivals keep their DBH and height comparison. A rival missing from the map says "Unavailable". Normal walks still show distances.
- **Changed H drawing:** clean at every size I saw.
- **Marks returned to the 2D game:** Crop 68, Habitat 86 and Fell 73 returned at 1280 × 720. After undoing the same three at 1920 × 1080, none returned and the four earlier marks were kept.
- **Tests:** the builder's results show seven failures before the fix, for the right reasons: three for missing records and four for the signs. They pass afterwards. The removed `RackGuidePanelTests.cs` lines tested a helper that no longer exists, and that Crop had no disc, which is now wrong. The new drawing tests replace the Crop and Habitat parts.

## Notes, not blockers

**R2-N1. Tree Info can still say "Tree no longer available" about a tree in front of the player when opened with Tab instead of E.** `RackTablet.cs:348` falls back to the tree being aimed at, but there is no inspection to show, so `RackFieldRecord.cs:54` uses the wrong words.

- **Reproduce:** aim at a standing dead tree without pressing **E**, press **Tab**, then choose Tree Info. This needs no failed reading. A living tree in a rack whose reading failed does the same. See `shots/dead720-aimdead.png` and `shots/neigh1080-aimonly.png`.
- **Why it does not block:** L123 already did this, and L122 showed no facts here either. No wrong facts appear, nothing is lost, and the page tells the player to press **E**, which works.
- **Suggested fix:** for an aimed tree with no map entry, say "Press E to inspect this tree".

**R2-N2. Two small test gaps.**

- `GoneTreeOverridesAnOldInspectionAndRanks` uses the marks Felled, Removed and Retired. The walk never produces them (`RackSession.cs:488-492`), so the test covers a safeguard and not the real route described under B1.
- No test now checks that a Fell mark gets the slashes. The removed lines covered this only indirectly. I checked it by eye.

## What I ran

Eight L124 launches, one at a time under the shared lock on a private display, offline and with separate settings.

- **Six gave the results above.** All exited with code 0, had no exceptions and returned to the 2D host: `neigh1080`, `marks1080`, `slowc1080`, `crop720`, `marks720` and `dead720`.
- **Two did not count:** `slow1080` and `slowb1080`. My artificial delay was longer than the game's 1.5-second limit for confirming a mark. The game showed its normal "change could not be confirmed" message, then my script clicked Exit. This was my test setup, not a fault in the repair.

A local proxy created the failed Rack 2 reading, the dead tree, the Rack 2 Crop Tree with rivals, and the late mark. I inspected full-size captures and read the builder's test results. Evidence is in `~/ccf-scratch/unity-3d-field-record-rereview-20261229/` (`shots/`, `logs/`, `play/runs/`).

## Not tested

- No Unity import and no rerun of the suites. The 933, 5 and 245 passes are the builder's results.
- A tree removed during a live walk. I traced this in the code only.
- A real irregular stand with a naturally slow or failed reading.
- Marks approved for felling on the full-screen map. The code draws the same slashes as before.
- Stands larger than two 20 m racks, Windows, other graphics hardware, frame times and the guided visits.
