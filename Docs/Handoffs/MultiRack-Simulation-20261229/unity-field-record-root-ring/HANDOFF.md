# L124 · Field record, Stand Map and root ring

Local branch `feat/unity-3d-field-record-root-ring-20261229` is ready for another review. The L124 Linux player and all repair checks use `c4465976eb6741a0b52c60531481ec9a7b283ceb`, following L123 handoff `57b493f001c1fba3c2ca2b6ea7f8557d570d3bf6`.

## L124 repair

- **B1.** If the neighbouring rack reading fails, **E** still shows the [inspected tree](inspection.jpg). Missing measurements show a dash and an unknown stem form says “Unrecorded”. A missing map position gives no distance. A tree confirmed gone loses its facts, picture and ranks.
- **B2 and N1.** After marking Crop and Habitat trees, press **Tab**, then **B**. The [full-screen Stand Map and key](signs.jpg) now use the same gold C and green H discs as the upright map. Restore with **B** and check the same signs beside the [Work Plan counts](work-plan.jpg).

Seven checks failed before the repair, covering missing records and the map and key drawings. All 106 focused checks passed afterwards. The full suites below ran on the committed code. All 187 package files matched their recorded sizes and hashes.

I inspected ten full-size captures from four clean Linux walks at 1280 × 720 and 1920 × 1080. A local proxy added a fifth outline point to Rack 1 and returned HTTP 503 for Rack 2. In both tablet modes, R2-76 showed Sitka spruce, 23.2 cm DBH, 16.4 m height, 1.9 m crown radius, co-dominant, Class A and straight bole. Ordinary walks at both sizes returned Crop 68 and Habitat 86 to the 2D host.

The failed reading was deliberate. Removal and missing fields were checked in tests. The corner map, root ring, artwork and Field record layout are unchanged. Frame times and the wider L123 walks below were not repeated.

Player `~/ccf-builds/FieldRecord-20261229/CCF-S1-20261229-L124-c446597-Linux-x64/CCF.x86_64`. Evidence in `~/ccf-scratch/unity-3d-field-record-20261229/repair/` includes `logs/red1.xml`, `logs/green2.xml`, `logs/verified.txt`, `logs/returns.txt`, `shots/` and `play/runs/`.

## Try it in the woodland

1. Press **Tab** for the [Stand Map](stand-map.jpg). The active half fills the height. Drag to see the rest of the racks, zoom and press **F** to cycle Crop Lens, Habitat Lens and Off. Work Plan shows the mark counts.
2. Select a tree and click **Set Waypoint**. Lower the tablet with **Esc**. Look for the [solid gold root ring and diamond](root-ring.jpg) beside the dashed Crop Lens rings. The line brightens and thickens at distance. Nearer trunks and the tablet hide it. Follow the compass when the tree is hidden.
3. Approach the tree. The ring and collar fade from 5 m to 4 m, leaving the bark clear to spray. Step back to see them return. In Stage 3 the [bright and shaded ground spots](ground.jpg) keep their flat ring up close. They have no collar. The existing instruction to look down still applies.
4. Aim within 4 m and press **E** for [Tree Info](record.jpg). A Crop Tree shows up to five ranked competitors without scrolling. **B** expands or restores the tablet. Compare the stem icon with the [cavity portrait and candidate shield](cavity.jpg).

All 48 portraits use the approved project drawings at 320 × 400. The old 144 × 180 images would stretch in full screen. Habitat takes priority over Crop, then the recorded stem form. The walk receives no pruning data, so other trees use the woodland drawing. The gold player arrow matches the guide and the small Fell slash leaves room for tags. Full screen keeps the map sidebar and puts Crop Tree rivals beside the facts. Text is slightly softer on the tablet glass than in the browser drawings.

## Checks on Unity 6000.6.0f1

| Build | Compiled assemblies | EditMode | PlayMode | Vulkan subset |
| --- | --- | --- | --- | --- |
| L122 base | 3/3 | 909/909 | 5/5 | Not repeated |
| L123 | 3/3 | 923/923 | 5/5 | 235/235 |
| L124 | 3/3 | 933/933 | 5/5 | 245/245 |

No skips or base failures. The same 272 compiler warning lines remain. No compiler or shader errors. The existing art pack checksum warning remains, though every required art file matched.

## L123 checks and limits

L123 used `8e2da7986c0db4e9433a7a97ad1fcc576dbb2fa0` on L122 base `27e3d05329381df2c77c56fdcd8644fda3700413`. Before final polish, forcing the ring through bark, removing its fade and putting Crop after stem form caused eight test failures. After restoration all 59 focused checks passed.

All 18 Linux walks at 1280 × 720 and 1920 × 1080 exited cleanly and returned to the 2D host from `f8ecdf3a3`. Both sizes returned Crop 68, Habitat 86 and Fell 73 in the two-rack demo. Close sprays returned Crop 94 and 121 in separate walks. Guided Stages 1–3 used separate visits, with years 4 and 8 prepared by the host. Stage 2 returned Fell 96 for earlier Crop 99. Stage 3 stayed read-only.

Full-size comparisons covered the three tabs, both tablet sizes, all lenses, live stem forms, sun, shade, approach, retreat and obstruction. These short walks cannot rule out every flicker. No changes to keys, saves, simulation, bridge data, 2D code, reference stands, scenes, packages or project settings.

## L122 and L123 frame times

Median / 95th percentile in milliseconds, lower is better. Intel UHD 630, Vulkan on Xwayland, eight seconds per view after warm-up, demo seed 20261 facing tree 68 at 177°.

| View | L122 | L123 |
| --- | --- | --- |
| 720p lowered | 105.59 / 107.31 | 108.38 / 110.65 |
| 720p Stand Map | 108.44 / 109.04 | 112.67 / 114.62 |
| 1080p lowered | 136.20 / 138.87 | 139.24 / 141.42 |
| 1080p Stand Map | 141.94 / 145.00 | 148.82 / 151.45 |

L123 was slower in every sample. The largest median increase was 6.88 ms with the 1080p map open. One lowered 1080p frame took 279 ms. These short samples do not isolate the cause.

Player under `~/ccf-builds/FieldRecord-20261229/CCF-S1-20261229-L123-8e2da79-Linux-x64/CCF.x86_64`. Local evidence under `~/ccf-scratch/unity-3d-field-record-20261229/` includes `logs/verified.txt`, test XML, `logs/returns.txt`, `shots/` and `play/runs/` with inputs, frame samples and returned maps.
