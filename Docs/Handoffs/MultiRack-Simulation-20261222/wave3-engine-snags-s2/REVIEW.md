# Wave 3 independent review · 2026-12-22

The reviewer approved the engine changes for standing and fallen deadwood, the three-species Scenario 2 start and extraction racks. No blockers were found. Integration, UI work and Windows packaging remain outside this review.

| Revision | Reference |
| --- | --- |
| Base and assigned context | `e570529ff7503785f7508d414e67144f84731937` |
| Feature | `feat/core-snags-and-scenario2-foundation-20261222` |
| Reviewed HEAD | `cf0b4508a9c505d75c427454a06df35497b3b8aa` |
| Documentation only | `review/core-snags-and-scenario2-foundation-20261222` |

## Verification ledger

- **Builder** — `codex/gpt-6.3-astra/high` (standard), 7 commits. With .NET SDK 8.0.133 on Linux, all 18 Release builds finished with zero warnings and errors. All 1,197/1,197 .NET checks passed, including 538 Core, 126 Save and 533 additional checks. Node passed 22/22. See the [engine handoff](README.md) and the final run in the Files CCF verification tree at `20261222-Wave3/cf0b4508a9c505d75c427454a06df35497b3b8aa/summary.log`.
- **Independent reviewer** — antigravity Gemini 4 Neon medium (executed `gemini-4-neon-medium`), read-only. The reviewer verified the exact feature SHA and all 13 changed files, then independently passed Scenario2 18/18, Deadwood 57/57 and Demo1Rectangular 31/31. The rectangular test repairs preserved coverage by requiring both endpoints and checking both eligible and rejected rack layouts.
- **Additional reviewer probes** — All passed, covering a four-species rack cut, retained fallen wood, consent to advance, two racks across saves with spacing enforced, execution of pending work after reload and completion of a partial cut.

## Limits and finding

Rack cuts span the full length of rectangular blocks in 4 m north–south strips. Habitat points and the 14 m minimum between rack centres are gameplay calibrations.

**Low severity.** In a direct Forest Maker session using `MultiAreaModelSelection.Stage4 with { Economy = EconomyModelVersion.Enabled }`, calling `AssessExtractionRack(fence, 20)` throws `NullReferenceException` at `root.Phase2!.SpeciesIdOf` in [MultiAreaContinuation.Commands.ExtractionRack.cs, line 81](../../../../Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.Commands.ExtractionRack.cs#L81). The production UI, Save v3 and Scenario 2 economy paths use `Phase2WithEconomy`. The reviewer suggested a null-conditional lookup with the Sitka fallback used by `EconomyQuoteCalculator`. This record leaves the code unchanged.

## Independent verdict

APPROVED
