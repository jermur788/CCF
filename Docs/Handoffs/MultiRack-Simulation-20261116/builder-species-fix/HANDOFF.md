# Woodland Builder species fix

Implemented locally on `feat/multi-2d-builder-species-fallback-fix-20261217` by GPT-6.3 Astra.
Base `c9b6d7640afd1052908ff89c214de389397db038`, context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`,
code `e3ee649f4b5bef671fed50cb1b19e14be1ba8859`.

The builder placed Scots pine, Downy birch and Common alder correctly. Session creation passed their tree IDs only for certain presets, so custom trees fell back to Sitka. `ForestMakerGenerator.CreateSession` now opts into each nonempty custom species list. The preset rules and save format are unchanged.

Restore still reads the saved species blocks. Older builder saves keep the species they played with, including trees recorded as dead Sitka. No migration runs. Sitka-only and Sitka/oak/beech saves matched the old creation path byte for byte at years 0 and 1 with the save time held fixed.

## Evidence

- Before the fix, 3/8 new tests passed. All three pure stands, pine/alder and the six-species mix returned Sitka for the first mismatched tree. All 8 passed after the fix.
- `CustomWoodlandSpeciesTests` checks live trees by position, planted and edge allocations separately, initial crowns, first-year diameter growth and Save v3 at years 0 and 1. The old-session fixture produced real deadwood for a tree requested as another species. Restores preserved species and re-captured bytes with the original timestamp.
- A separate five-year check of each affected pure stand found no Sitka regeneration. All three year-five saves round-tripped.
- SDK 8.0.133 Release build passed with 0 warnings and 0 errors. Core 505/505, CustomWoodlandBuilder 46/46, Scenario2 8/8, Phase1.Save 104/104, ScotsPine 27/27, BirchAlder 40/40, Deadwood 57/57.
- Unchanged pins passed in `ForestMakerTests` P2A-03/04 and `Demo1ExtractionCorridorTests` DXC-08 for presets. `Year0RackClearanceTests` and DXC-10 cover the starter shared by Scenario 1 and Scenario 1 Replica, including the 252-tree cleared stand.

No browser test was run. Replica UI, Unity and integrated builds were not tested. Publication and integration remain with the coordinator.

Independent review: APPROVED at `ec759590629e15ecd72a9d2442c7953c552bcb19`. See [REVIEW.md](REVIEW.md).
