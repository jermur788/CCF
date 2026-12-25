# Stage 3 independent engine review

Reviewed `721d989c881be2af410424641a453bd59310f489` against `ae318617e37c510c8d6b843a8d929e0476cabfce`. All 25 changed files were within scope. The review adds only this report.

## Blocking finding 1 - A swapped economy block silently undoes payment history

The V3 loader accepts two completed extraction racks alongside an empty settlement history. In my test it changed the balance from 923,840 to 1,200,000 cents. Both cuts and both work events survived. The executed harvest count and settlement count each fell from two to zero.

1. Save a new storm-free hillside session from `WorkingMixedForestHillsidePreset.CreateSession()`.
2. Queue, approve and execute the 6 m extraction rack, then the 54 m rack. I reloaded each pending plan, approved it, reloaded the approved plan, approved the restored draft and executed it, then reloaded the result. Advance ten years and save again.
3. Replace only the later save's entire `blocks.economy` with the initial save's block. Recompute the outer checksum as in `ScenarioTwoHillsideSaveTests.Reseal`. A fresh flat Scenario 2 version 1 economy block works too.
4. Call `SaveV3Codec.Decode` and `MultiAreaContinuation.RestoreFromV3`. Both succeed. Compare `ReadView().Events`, `ReadExecutedExtractionRacks()` and `ReadEconomyView()` before and after.

This is inherited. I also reproduced two cuts with zero recorded harvests on the base version 1 build. The review brief explicitly includes swapped saves. The inconsistent state can be saved again. Check settlement identities against completed work before accepting the restored session. Add a refusal test using a valid but stale block.

## Blocking finding 2 - Older blocks erase ten years of woodland records

Repeat steps 1 and 2 above. In separate copies replace only `blocks.scotsPine` or only `blocks.jayWindstorms` with its year-zero counterpart, reseal and load as above. Both loads succeed. Saving the restored woodland again shows that the ten pine annual accounts or the two jay mast years respectively have disappeared. Removing either entire block and resealing also succeeds. The pine count still reads 115, so checking the starting species totals misses this loss.

The loader applies compatibility defaults to a woodland introduced after these blocks existed. Validate the records against the saved year and enabled systems wherever the format provides that evidence. Preserve legitimate older saves and optional switches. The new S4 test checks the terrain pairing only. The intact round-trip tests cannot detect these swaps.

Both findings require a valid outer checksum. An ordinary byte edit without recomputing it is a different case. I found no evidence that normal play generates these mixed files.

## Verification

Windows, Git Bash, .NET SDK 8.0.134, one process at a time from `Tools/MultiRackSitkaP1Lab`. Used `dotnet build <project> -c Release -m:1 -p:UseSharedCompilation=false` and ran each test DLL with dotnet. The solution and four direct test project builds each had zero warnings and errors. The isolated reference SHA-256 matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after.

| Suite | Result |
| --- | --- |
| Core.Tests | 586/601 on first run, all 12 hillside tests passed |
| Core.Tests targeted repeat | 1/15 on each build, the same 14 failures. Stand v2 also passed 6/6 on each build |
| Phase1.Save.Tests | 117/136 versus base 112/131, all five new cases passed |
| Core/Scenario2 | 33/33 |
| Core/Terrain | 83/83 across ten suites |

The extra initial Core failure came from CRLF in a linked source outside the lab. I checked out the four pinned files with LF, verified all four pinned hashes, then ran the 15 affected test bodies on both builds. The source test passed. That accounts for the coordinator's 587/601. The remaining Core and save failures matched the base messages and printed hashes after ignoring temporary paths. These cover link privileges, Linux-only file and slot operations, and fixed digests. The evidence supports no new failure on Windows. It does not establish why the frozen digests differ across platforms.

External probes compared six save payloads at years zero and three for Scenario 1 seed 20261130, Scenario 2 version 1 and a recipe-free V2 fixture. All matched base after excluding the time, session ID and resulting checksum. The four base V3 files loaded and re-saved identically under that comparison. The older engine refused the hillside with `ForestMakerPresetUnknown`.

All 768 cells matched fresh Stage 2 analysis of the height grid for moisture, exposure, slope and aspect. Moisture starts from the existing 25/75 site pattern. The in-memory launch with no storm option produced a storm-free 0.48 ha, three-rack, age-30 woodland and the same moisture map. Actual queue attempts at 6.001 and 53.999 m were refused. Both exact 14 m boundaries worked. The intact ten-year save after both cuts matched on reload without sorting records. The supplied forty-year tests passed with and without storms. No clearfelling option or cut grading was added.

## Note - Release build configuration

Run the solution build above and inspect the UI output path. The solution builds the newly referenced UI under Debug. Building Core.Tests directly produces Release UI output. I used that Release UI for the independent launch probe.

## Limits

No Linux, browser, Unity or real player slot verification. I repeated the affected Core cases on base, not its entire suite. I did not repeat the builder's source mutations or establish biological accuracy on a real site.

INTEGRATION DECISION: NEEDS CHANGES
