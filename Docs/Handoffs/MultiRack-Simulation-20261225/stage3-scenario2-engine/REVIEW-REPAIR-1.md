# Stage 3 independent review of repair 1

Reviewed `bfe48b2b25b74ce848707d2d7c15edba24c4ac96` from `721d989c881be2af410424641a453bd59310f489`. All 8 repair files and all 29 files changed since stage base `ae318617e37c510c8d6b843a8d929e0476cabfce` were within scope. No blocking findings.

## Original findings

I saved a fresh storm-free hillside, queued the 6 m rack, reloaded the draft, approved it, reloaded the approval, approved the restored draft, executed it and reloaded the result. I repeated this at 54 m and advanced ten years. The intact save had two racks, two events and two payments. I changed one block per copy, recomputed the checksum and tried Decode followed by RestoreFromV3.

| Edit | Reviewed build | Same build with the rules call removed externally |
| --- | --- | --- |
| Initial hillside economy or initial version 1 economy | Both refused with SaveInconsistent | Both loaded with zero payments |
| Remove economy | SaveRequiredBlockMissing | SaveRequiredBlockMissing |
| Initial Scots pine | SaveInconsistent | Loaded |
| Remove Scots pine | SaveRequiredBlockMissing | Loaded |
| Initial jay and storm records | SaveInconsistent | Loaded |
| Remove jay and storm records | Loaded | Loaded |

**Finding 1 closed.** Both payment swaps failed. M1 also covers the same-year case where the year count alone cannot expose the lost payment. The engine appends a work event and settles that plan together when money is enabled. The new comparison checks the ordered identities of both records.

**Finding 2 closed within the agreed scope.** Both pine cases and the stale jay block failed. Pine accounts follow annual steps and jay records follow good oak mast years while jays are enabled. Storm deaths already require storm records. M5 also rejected removal after nearby woodland supplied acorns before local oaks could bear them.

**Note on missing jay records.** To reproduce M4 independently, run both rack cuts without interim reloads on the normal hillside and on the same preset from ByPresetId with economy and standing deadwood enabled and natural options off. Advance both ten years. Remove jayWindstorms from the first save. Before decoding either file, replace the first save's timestamp and single session ID in plan keys with the second's and recompute the checksum. The complete files matched without sorting anything. The preset launch route allows those settings. A blanket refusal would reject this real save. An undetectable removal still loses jay history and disables future dispersal. This comparison establishes ambiguity for this pair only.

## Verification

Windows Git Bash, .NET SDK 8.0.134, one build or test process at a time. From Tools/MultiRackSitkaP1Lab I ran `dotnet build tests/Phase1.Save.Tests -c Release -m:1 -p:UseSharedCompilation=false` and `dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll --scenario2 S2-HILL-M`. The reference DLL SHA-256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after. The pinned spruce asset had LF endings.

- Reviewed build and external copy with only the Require call omitted both built with zero warnings and errors. Reviewed tests passed 9/9. Disabled rules passed 2/9. M1–M3 and M5–M8 each failed because the loader accepted a file. M4 and M9 remained green as expected.
- External play probes passed 46/46 load and re-save comparisons, two consecutive restores at each of 23 checkpoints. I ignored the clock, session IDs and checksum and kept record order. Both runs had storms on and jays off. I cancelled approved planting, marked habitat and crop trees, combined pruning, undergrowth and spot clearing, five planting species, shelters and felling, and saved pending and immediately after execution. I used three-cycle skips to years 12 and 24, two cycles plus one year to 33, then three-cycle skips to 45, 57, 69 and 81. Both runs had 29 fallen stems at year 33. Money on passed 26/26 including a year-zero 54 m rack and pending and completed salvage for use. Money off passed 20/20. The rack command requires money and refused before saving in the initial probe, so I omitted rack and salvage work in that run.
- Scenario 1 starter, Scenario 2 version 1 and PureSitka064 at years 0 and 3 matched the base build in 6/6 fresh payload comparisons. All 6 base files loaded and re-saved byte-identically after restoring only their original timestamps and recomputing checksums. M9 confirms the inherited older-money issue remains outside the hillside as directed.

I did not repeat the long suites, run Linux, Unity, browser or disk-slot tests, or exhaust all possible histories and corruptions. The probes ran outside the repository. This review covers the repair only.

INTEGRATION DECISION: APPROVED
