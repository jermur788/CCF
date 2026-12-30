# Independent Wave 2 player review

I found no blocking defect. C9 removed the roughly one-second oak/beech opening stall in my repeated walks. The mixed floor is less brown, and changing the bridge light alone changed the rendered ground. The checkout shrank. The Linux player grew slightly.

I checked the clean feature branch and both build identities against C4 at 8905a15e6a96526958f2b199058adb357c7432bf and C9 below. I used the supplied Wave 1 server at 51d53d148, private saves and loopback ports, a private virtual display, real keyboard and mouse events, Linux Vulkan and one player at a time. My evidence is under ~/ccf-scratch/overnight-hybrid-20261230/wave2-review/. Filenames below are relative to shots/. The art sheets show C4 above C9. Colour sheets show the overhead Stand Map, C4 and C9 from left to right. Light sheets show the Light Guide, the gap and the uncut pocket.

| Check | 1280×720 | 1920×1080 |
|---|---|---|
| Scenario 1 trees, moss, stumps and shelters | VERIFIED (with screenshot) art1280.png | VERIFIED (with screenshot) art1920.png |
| Fell and crop paint | VERIFIED (with screenshot) new-s1280-paint.png, new-s1280-crop.png | VERIFIED (with screenshot) new-s1920-paint.png, new-s1920-crop.png |
| Tree Info and Sitka crowns | VERIFIED (with screenshot) new-s1280-portrait.png, new-s1280-expanded.png | VERIFIED (with screenshot) new-s1920-portrait.png, new-s1920-expanded.png |
| Mixed walk and oak portrait | VERIFIED (with screenshot) earlyTab1280-oak.png, earlyTab1280-portrait.png | VERIFIED (with screenshot) earlyTab1920-oak.png, earlyTab1920-portrait.png |
| Six species and tablet crowns | VERIFIED (with screenshot) new-six1280-walk.png, new-six1280-expanded.png | VERIFIED (with screenshot) new-six1920-walk.png, new-six1920-expanded.png |
| Scenario 2 | VERIFIED (with screenshot) hill1280-walk.png, hill1280-tablet.png | VERIFIED (with screenshot) hill1920-walk.png, hill1920-tablet.png |
| Uncut baseline | VERIFIED (with screenshot) before1280-gap.png, before1280-dark.png | VERIFIED (with screenshot) before1920-gap.png, before1920-dark.png |
| Thinned Light Guide, opening and dark pocket | VERIFIED (with screenshot) light1280.png | VERIFIED (with screenshot) light1920.png |
| Light omitted and null | VERIFIED (with screenshot) nolight1280-dark.png, nulllight1280-dark.png | VERIFIED (with screenshot) nolight1920-dark.png, nulllight1920-dark.png |
| Regeneration omitted and null | VERIFIED (with screenshot) noregen1280-floor.png, nullregen1280-floor.png | VERIFIED (with screenshot) noregen1920-floor.png, nullregen1920-floor.png |
| Reversed light control | VERIFIED (with screenshot) reverse1280-gap.png, reverse1280-dark.png | VERIFIED (with screenshot) reverse1920-gap.png, reverse1920-dark.png |
| Mixed floor and rack colour | VERIFIED (with screenshot) colour1280.png | VERIFIED (with screenshot) colour1920.png |
| First tablet and corner map input | VERIFIED (with screenshot) earlyTab1280-first.png, earlyn1280-first.png | VERIFIED (with screenshot) earlyTab1920-first.png, earlyn1920-first.png |
| Sustained walk and first open | VERIFIED (with screenshot) stroll1280-walk.png, stroll1280-map.png | VERIFIED (with screenshot) stroll1920-walk.png, stroll1920-map.png |
| Window close and F10 in loading | VERIFIED (with screenshot) close1280-loading.png, return1280-loading.png | VERIFIED (with screenshot) close1920-loading.png, return1920-loading.png |
| First and second walk, new beech | VERIFIED (with screenshot) repeat1280-one-map.png, repeat1280-two-regrowth.png, repeat1280-two-expanded.png | VERIFIED (with screenshot) repeat1920-one-map.png, repeat1920-two-regrowth.png, repeat1920-two-expanded.png |

## Fresh oak/beech walks

I used a 40 m square with two racks, 40% oak, 25% beech, no mature edge and seed 31415. I moved and turned, then pressed Tab. Each value is the longest logged frame in the first opening window, in milliseconds. CCF_LOG_WALK_FRAMES was enabled. These are frame durations, not input-to-display latency.

| Size | Pairs | C4 | C9 | Median C4 → C9 |
|---|---:|---|---|---|
| 1280×720 | 3 | 994, 991, 899 | 183, 181, 138 | 991 → 181 |
| 1920×1080 | 3 | 987, 1014, 1047 | 299, 238, 217 | 1014 → 238 |

These are runs 7–9 and 4–6 in play/runs/{c4,new}-m*/report.json. I repeated the initial three 720p pairs because of other work on the PC. C4 walking frames there had medians of 176–354 ms. In the retained pairs walking medians were 57–61 ms at 720p and 88–89 ms at 1080p. A separate 21-second movement and turning test at each size peaked at 112 and 144 ms respectively. There was no comparable stall during walking.

One extra pair per size gave 966 → 125 ms and 951 → 134 ms. From the opening picture to the first walking frame those pairs took 4.74 → 4.60 s and 4.87 → 4.85 s. Whole launches took 12.30 → 7.03 s and 10.33 → 7.87 s. In the earlier three traced 720p pairs the median after the picture rose from 4.09 to 5.03 s and whole launch from 8.72 to 12.65 s. Other jobs overlapped startup. Allow roughly a second for preparation in those runs. I found no consistent large load penalty.

**Note, occasional long frames.** Press Tab once on the six-species custom stand at 720p. I saw 772 ms on C9 during other heavy work, then 101 ms on repeat. At 1080p C9 peaked at 164 ms versus 1,114 ms on C4. On the thinned and replanted Scenario 1 walk I saw one 664 ms C9 opening at 1080p. These are worth watching. They did not recur as a one-second oak/beech stall. The preparation runs in RackStand.cs lines 136–159 and 241–242 and RackOverhead.cs lines 50–85.

## Light and colour

I kept crop trees 71, 99 and 108 and habitat tree 122. In Scenario 1 Replica I felled 73, 74, 80, 83, 88, 91 and 96, approved and executed, then compared Regeneration → Light Guide overhead with views facing −12° and 168° near (9.8, 22.6). Of 256 cells across both racks at 2.5 m spacing, 22 changed. At (8.75, 26.25) light rose from 0.0058 to 0.4734. At (8.75, 18.75) it stayed at 0.00186.

Mean screen brightness in the central ground crop (35–65% across, 45–78% down, scale 0–255) follows. These are rendered views with small pose differences, not direct cell measurements.

| Gap / uncut pocket | 720p | 1080p |
|---|---|---|
| Before | 45 / 34 | 46 / 34 |
| After | 108 / 36 | 109 / 36 |
| Light omitted | 97 / 78 | 97 / 78 |
| Light null | 97 / 78 | 97 / 77 |
| Same trees, relay forces north dark and south bright | 28 / 116 | 28 / 115 |

RackRegeneration.cs lines 64–73, 175 and 222–258 read and blend reported light with a neutral fallback. WoodlandFloor.cs lines 155–164 write the texture. Changing only light reversed the result. No new binding was needed.

On the same mixed seed, I projected the real overhead view into map coordinates and sampled 289 points in Rack 1 outside nominal crowns, the marker area and the rack strip. At both sizes rounded mean RGB was about 43/47/27 on the Stand Map, 85/71/51 on C4 and 57/60/33 on C9. **Note, visual polish.** Compare colour1280.png and colour1920.png. C9 is still brighter, particularly on the strip, but the brown cast has gone. StandMapAssets.cs lines 61–74 set the tint and strip colour.

## Cleanup and tests

- I counted 245 deleted files totalling 130,250,875 bytes and 270 metadata files, 130,778,854 bytes together. No removed GUID or full path has a live tracked reference. The matches were dated research inventories. I checked runtime, Editor, tests, Tools, dynamic prefab selection, build lists and attribution records. The Windows archive verifier names a retained Trees texture. The surviving benchmark textures, young Sitka and coarse-wolf model are separate from the removed sets.
- I compared the supplied raw dependency dumps. All 749 scene rows matched across four scenes. No retained asset depended on a deletion. Neither included-assets list contains one. The ScenarioOne subtree including Reference Future v1, protected stand definitions, stump and moss assets, active species and crown packs are unchanged. The new 406,017-byte floor image occurs byte for byte in Wave 1's asset pack.
- Tracked Assets fell from 1,558,837,679 to 1,428,474,509 bytes. **Note, documentation only.** Counting the final tree with git ls-tree -rl HEAD Assets gives 3,598 bytes more than HANDOFF.md line 33 reports. The build reports confirm 2,006,082,669 to 2,006,498,333 bytes, up 415,664. Both report zero errors and 209 warnings. The handoff correctly explains the increase. I found no evidence of a smaller player or fewer compiler warnings.
- All nine commits have Executed-By trailers and stay in the allowed paths. I found no personal names or absolute home paths in added lines. I checked the supplied exact-commit XML results of 1,029 edit and five play passes. I did not repeat them.
- **Note, test scope.** In Assets/ForestPrototype/Editor/RackTabletLookTests.cs lines 267–360, the five additions check real populated models, overlapping requests, reuse, unknown-species preparation and material selection. The two paths compared at line 267 share the decoder. A common colour or geometry error could survive that comparison. The C4 and Stand Map visual comparisons supply the separate check. None of these tests measures elapsed time.
- I scanned all 141,158 lines of 67 Player logs. Zero exceptions, missing scripts, missing asset references or missing-reference warnings. Both players log unsupported or stripped URP depth-of-field and Panini passes, for example play/runs/new-m1/Player.log lines 308–311. I also saw virtual-display DPI messages and one cold Vulkan cache miss. These are separate from removed art. Four test shells ended early. I preserved their partial logs and repeated all four cases. All 63 completed processes exited zero and returned the bridge.

Tab and N worked when sent as soon as the first walking frame appeared. Each loading exit was triggered on the first logged tree sample. Window close and F10 each exited zero, returned the bridge and logged zero walking frames at both sizes. StandMapAssets.cs lines 134–159 use workers for plain data and build Unity objects on the main thread.

I returned to the same server, planted six sheltered trees and advanced nine years. The next walk showed regeneration, logged YoungBeechSapling=1 and opened both tablet views. The new beech PL-PJ0005 at (8.4, 26) was 3.75 m tall. A return ends the Unity process, so these are two walks in one Stand Map session.

## Limits

I did not open the Editor, replay Compact30, Legacy40, Enlarged80 or Reference Future v1, test Windows, or force a corrupt crown pack. I checked the protected stands through source, unchanged assets and dependencies. I did not inject a new species into an already running walk. The on-demand path at StandMapAssets.cs lines 117–125 is still synchronous. The game acquires the new tree between walks. Loading exits cover observable behaviour, not every possible worker scheduling race.

The checkout was clean at start and finish. All private jobs stopped. No Editor run, commit, push or merge.

Reviewed commit 2aebe7a085e80e7a7886cb313a3a17cec7c9df15

APPROVED
