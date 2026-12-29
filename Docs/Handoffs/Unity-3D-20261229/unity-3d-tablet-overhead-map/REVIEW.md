# Independent review: Field Tablet Map with cached Stand Map trees

Commit reviewed: `f9342b96719eff2865161465b8cbaf681ac965bd` (HEAD confirmed, tree clean before and after). Base `dbdd7922f`. 2D source `c4d43d831`.

## What I ran
- Read the whole diff and compared the tree rules with `geometry.js`, `adapter.js` and `tree-manifest.js`. Read the data converter too.
- Opened all 15 images in `proof/` and both approved sheets.
- Seven walks of my own on private hosts: Scenario 1 twice (walk, return, walk again), the mixed oak/beech stand on L129 and on this build, Wet Valley on Rack 3 of 5, and the six-species stand on Rack 1 of 3. They covered held, full-screen and corner maps, zoom and pan. All seven exited normally with zero exceptions.
- Picked an oak, R1-99, on the full-screen map of the mixed stand. The click selected that tree. Then zoomed to 8x.
- Marked R1-68 for felling and undid it with the corner map showing. The mark appeared and then went away; the tint is mostly hidden under the player arrow there, but is visible in `proof/pending.png`. The tablet itself is read only, so a mark cannot be made while it is raised.
- Ran the live Stand Map on Wet Valley at four zoom levels and Scenario 2 at three.
- Recomputed the timing medians from the raw player logs.
- Checked the test result files and their commit records. I did not rerun the suites.

I did not run a deliberate break of my own, because it needs a Unity rebuild. I judged the tests by reading them.

## Visual verdict by stand
| Stand | Verdict |
| --- | --- |
| Scenario 1 | Matches approved Option 3. My full-screen capture is pixel-identical to the builder's in the map area. The Stand Map shows small dark dots at crown centres; the tablet mostly does not, for the reason below. |
| Oak and beech | Same trees, shapes and tints. The floor and rack surface differ (note 1). |
| Six species | All six real crowns are present. Birch and alder are the Stand Map's own cluster crowns. Stripes mark partial neighbours, as before. |
| Scenario 2 | Same trees. The Stand Map also shows fallen logs, water, relief and a greener floor. Darker Sitka explained below. |
| Wet Valley | Same trees on Racks 1 and 3. The Stand Map also shows blue wet-ground colouring and a darker floor. Dark Sitka explained below. |

### Why the Stand Map's Sitka look dark and sparse
It is a zoom effect in the 2D Stand Map, not different trees. At its fitted Wet Valley view a metre is only about 9 pixels. Needles are cut-out pictures, and at that size the shrunken copies fall below the cut-out threshold (0.45), so many needles vanish and dark wood, shadow and floor show through. Zooming the same Stand Map in fills the same Sitka out to full crowns that look like the tablet's (`review/rig/refs/wet/zooms.png`). The Scenario 2 Sitka fill out the same way (`review/hillzoom.png`), less strongly because that view starts closer.

The tablet draws into a 2048-pixel picture first, about 24 pixels per metre for this stand, and then shrinks it, so the needles survive. The tablet is right: it shows the crown the Stand Map shows close up. The threshold mechanism is my reading of the code; the zoom behaviour is observed.

## Requirements
1. Met. No switch, study logging, old pictures or loader remain.
2. Met. Normal-map direction checked by working through the shader against Three.js, including the mirrored north axis and back faces.
3. Met for all six species: form, scale, turn, lean, tint, light and fallbacks agree with the 2D code.
4. Met. Several racks and both rack directions seen in the player. Map-only trees are covered by tests only, as disclosed.
5. Met. Tree Info portraits keep the same species list and pictures.
6. Met from the code and tests: loading by species, release, lost-picture redraw and zero allocation in the still cache update.
7. Met at 1920 x 1080. See note 4 for 4K.
8. Met.
9. Met. The open commercial question for the oak and beech textures is stated.
10. Met. The three recorded breaks each failed a test. One gap in note 5.
11. Met. 40,520,338 bytes of new data; only permitted paths changed. No personal names, device names or home paths found.

Tests: edit-mode 992/992 and play-mode 5/5, recorded against this exact commit, with real start and end times.

## Performance
My recomputed medians equal the reported ones.

| Stand | L129, five frames | This build, five frames | Longest single frame, L129 / this build |
| --- | --- | --- | --- |
| Scenario 1 | 674 ms | 796 ms | 155 / 235 ms |
| Oak and beech | 798 ms | 1,596 ms | 314 / 938 ms |

My own runs: the longest frame on first opening was 227 and 232 ms in Scenario 1, 932 ms in the mixed stand (L129: 152 ms), 306 ms in Wet Valley and 1,064 ms with six species.

**What the player feels:** in Scenario 1, barely a hitch. In a stand with oak and beech, the picture freezes for about one second the first time the map opens in a walk. The second and third openings had no hitch (longest frame 146 and 147 ms, against a normal 139 to 150). It returns on the next walk, because each walk is a fresh start.

**Where the time goes:** almost all in one frame that reads, unpacks and uploads the species files. Oak and beech are 31.6 MB of the 40.5 MB, and Wet Valley, which has neither, stays near 0.3 s. This is inferred from comparing stands, not from a profiler. First use of the corner map after the tablet cost one 260 ms frame.

## Findings
No blocking findings.

Notes, not blocking:
1. **Floor differs in mixed stands and this is not disclosed.** The Stand Map uses the Sitka needle floor only on racks with at least 75% Sitka (`geometry.js`, `SITKA_FLOOR_MIN_SHARE`). `RackOverhead.DrawFloor` always uses it, so mixed stands look browner. Crowns are unaffected. Reproduce: compare the two halves of `proof/mixed-comparison.png`.
2. **The evidence explains the Wet Valley Sitka poorly.** `EVIDENCE.md` puts the lighter look down to floor and shadow treatment. The main cause is the zoom effect above. Scenario 2's darker Sitka are not mentioned. The tablet picture itself is right.
3. **The one-second freeze is not stated plainly.** The five-frame total is reported truthfully, but not that about 0.94 s of it is one frozen frame, or that it happens once per walk.
4. **4K full screen, from reading only.** The map area would be about 2,765 pixels wide against a 2,048-pixel picture, so slightly soft when zoomed in, and redrawn on each pan step. Not tested; 1920 x 1080 and 2560 x 1440 fit.
5. **No test guards normal-map direction.** The tests check only that a normal map is attached; reversing the sign in `StandOverhead.shader` should still pass them. The direction is correct today.

APPROVED
