# Independent review of Common alder spot clearing

INTEGRATION DECISION: NEEDS CHANGES

Reviewed `04b4a75a90aa3449cf54d2169b33dc494e496e0e` on `feat/engine-alder-spot-clear-cell-fix-20261224` against `8efd819e0a4e6de43d538d29664739598506adef`. Code ends at `5ae5b98a738fa68991ce343f9c6a038866b4dd06`.

## Blocking verification gap

The decision rests solely on the required green suite and exact pins that this Windows host could not demonstrate. I found no regression attributable to the change. Rerun on Linux x64 with LF files and the pinned P0 binary before integration. Keep the existing pins.

From `Tools/MultiRackSitkaP1Lab` with SDK 8.0.134 I ran `dotnet build -c Release -m:1 -p:UseSharedCompilation=false` and `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` on both revisions.

| Check | Base | Reviewed |
|---|---:|---:|
| Release warnings / errors | 0 / 0 | 0 / 0 |
| Core.Tests passed | 545/560 | 554/569 |
| Frozen anchors matching pins | 4/9 | 4/9 |

All 15 failures matched after removing temporary directory names. Two link tests lacked privileges, 644 B-01 requires Linux x64, and the linked SimulationRandom.cs matched its pin after converting CRLF to LF. Eleven digest assertions failed on both builds. Their cause is unproven.

All nine results were identical across builds. I compared the full fingerprints, both Q6 values and the P0 binary against `build/2d-gate/frozen-anchors.json`. Anchors 5 through 8 matched. The mismatches in order were 1 `06ba610c`, 2 `54b46c5a`, 3 `e2e6dab7`, 4 `67876f40` and 9 `191c91b8` (prefixes).

## Behaviour and scope

- ASC-01 through ASC-09 passed. Restoring the old centre check in a disposable copy failed ASC-02 through ASC-09, including the real order and Advance path. Replacing the square with its bounding circle failed 7/9 tests. ASC-03 counted two eligible cells instead of one at tangency.
- The double-precision nearest-point test matches the world-origin grid, including negative indices and both 2.5 m and 5 m cells. Tangency shares no area. A patch from any lane can overlap the full square even beyond a clipped boundary. The centre must still be inside. This is labelled game calibration.
- Only alder uses the changed flag. Exact-point exposure, planted saplings, other gates, random keys, order and recruit position are unchanged. Extra alder can occupy future birch or pine cells and shift later birch IDs through the shared counter. Those are expected consequences.
- I saved the Wet Valley preset on the base after one off-centre spot-clear and three years. The reviewed build loaded it, read year-one history, preserved the patch and three accounts, and advanced to year four. Before advancing, the two Save v3 files differed only in timestamp and checksum. History reads stored records. Load regenerates the starting stand and can replay deadwood, with no past alder steps. Future years use the new rule for saved patches.
- All five files are in scope. Both commits have Executed-By trailers. No personal names or host paths appeared in the added files. No schema or Phase1 edits.

I did not run Linux, the separate Phase1.Save.Tests suite, browser or Unity checks, or measure long-term recruitment balance.
