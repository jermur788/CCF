# Downy Birch and Common Alder V1 — Part 2 Implementation Handoff

```text
IMPLEMENTATION HANDOFF
Task: MULTI-2D-BIRCH-ALDER-P2-20261128 (spec T-07, sequenced live wiring)
Worker: OpenCode / DeepSeek V4.1 Flash (opencode-go), single lane writer
Role: Sole implementation writer for this lane
Branch: feat/multi-2d-birch-alder-part2-v1
Base: 71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5 (origin/integration/2d-sim, live tip at branch cut)
Protected: origin/main @ bdeb6a324acaf4129c10fb0846faac8b64974360 (not touched)
Part 1 merge on the shared branch: fc59a76374d8b8545e3eb1987bcc9506695a24e5
Worktree: /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-BirchAlder-P2-20261128 (core.autocrlf=false)
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261116/birch-alder/IMPLEMENTATION-HANDOFF-PART2.md
EXTERNAL EVIDENCE ARCHIVE: /tmp/ccf-ba2-gate/ (local, volatile; summarised below)
```

**State at the original Part 2 handoff:** isolated branch implemented and worker-verified; **NOT merged** to `integration/2d-sim` or `main`. Nothing is called integrated or verified until independent review and the single integrator's combination pass.

## What changed, by workstream

### 1. Live engine and yearly loop (Core only)

- **Reuse only.** `BirchAlderAnnual`, `BirchAlderAdult` and `BirchAlderGrading` call `BirchAlderEngine` (`EvaluateGrowth`, `EvaluateRegeneration`, `IsGoodSeedYear`, `GradeTimber`, `InspectAlderHeartRot`, `SaplingMaterialCostEurPerTree`, `GreenDensityTPerM3`). No moisture tier, table row, profile card, growth shape, gate threshold, price or density is re-declared. `NeutralLegacy` stays bit-exact (1.0, 1.0).
- **Sequencing.** One `BirchAlderAnnual.Step` runs after the Scots pine step in `AnnualPipeline`. Inside it the order is fixed and documented: planted saplings (ordinal juvenile ID) → natural recruits (ordinal recruit ID) → local-seed recruitment per species, **Downy birch first, then Common alder**. The two species never share a draw: the species id is part of the RNG key and each has its own Part 1 seed-year salt.
- **Adults.** `Phase2MixedDensity` routes a rack holding either species through the mixed path: growth comes from the Part 1 increment (tree age, rack stocking, basal area, top height, moisture), the site growth modifier is applied exactly once, height uses the shared Stage 4 step scaled by that modifier, and the crown is the card's own C2 target with the card's Ci50. Both species are non-reference stems of the generic density component and are excluded from the Sitka Comeau subset and from Sitka seed sources.
- **Local regeneration inputs from map state.** Oldest on-map stem of the same species within 30 m; the cell's modelled light as openness; the larger of bramble and bracken as undergrowth; a SpotClear patch at the cell centre or effectively bare ground (`exposure < 0.10`) as exposed mineral soil. All are provisional [Calibration] teaching values.
- **Alder heart rot.** Grading passes a stable per-stem seed (FNV-1a of the persisted `TreeId`) and the stem's age to the Part 1 inspection. It flags a bulk firewood/pulp downgrade from age 50, rises to the declared maximum at 60, never fires before 50, and never kills a tree.
- **Pricing.** One provisional bulk figure of EUR 42 per green tonne at each card's own density (birch 0.93, alder 0.842 t/m³). A quality stem keeps the bulk price, is marked unpriced and carries the exact note `Quality stem — no local specialist buyer`. Nothing invents a premium.
- **RNG salts.** `RngSalts` adds `BIRCH-ALDER-RECRUIT-` and `BIRCH-ALDER-ESTABLISH-`, both prefix-free against every other family (the two new families are checked both ways in BA2-01).

### 2. Wet Valley & Slope site

- `SiteMoistureMode` gains `WetValleyAndSlope`. `SiteMoistureField` builds the Part 1 `WetValleyAndSlopeMap` on the stand bounds, so `At(x, z)` returns `WetMovingAlluvial` below the y midpoint and `FreshMoistMineral` from the midpoint up, and `ZoneAreas()` reports the two halves.
- The locked whole-stand label is `Two-Zone (Wet Valley & Slope)`; it never collapses to one class, and `HabitatCaution` stays false for both two-zone layouts.
- The woodland root owns one site field shared by Scots pine, Downy birch and Common alder. Repair cycle 3 superseded the original species-specific site ownership and its `SiteMoistureConflict` refusal.

### 3. Forest Maker / New Woodland

- New species mix `WetValleyBirchAlder` and preset `fm-064-wet-valley-birch-alder-v1`, titled "0.64 ha Mixed Downy Birch, Common Alder & Sitka (Wet Valley & Slope)": 80 × 80 m, five 16 × 80 m lanes, age 20, 2,100 stems/ha → 1,344 stems.
- [Calibration] allocation: the y-low valley is 70 % Common alder / 30 % Downy birch; the y-high slope is 55 % Downy birch / 45 % Sitka spruce. The existing presets' bytes, content hashes and stocking notes are unchanged: the native counts are appended only to this mix's lane note.
- The New Woodland picker locks the site for the preset and previews 1,344 stems, the two-zone label and both species' counts.

### 4. Version 3 saves (Phase 1 kept byte-identical)

- Repair cycle 3 superseded the original species-specific placement. The registered codecs and `saveV3.requiredCodecs` in `build/2d-gate/gate-config.json` now specify `siteMoisture` v1, `scotsPine` v2 and `birchAlder` v2.
- **Why a separate block.** The frozen v2 validator only accepts Sitka, Oak and Beech, so the inner v2 payload is a native-free projection (`BirchAlderSaveProjection.ForV2`): both species' entries, juveniles, shelters, work records, pending/approved orders are taken out and their deadwood is written as Sitka.
- **What the block carries.** `birchAlder` v2 holds both species' tree IDs, native deadwood IDs, the removed list items with their exact list positions, the natural recruits and the annual accounts. It ends with a `contentHash` (SHA-256 of the body, 64 lowercase hex). The site lives in `siteMoisture` v1. Legacy species v1 blocks still load with their embedded site.
- **Decoding** is fail-closed: exact keys, version gate, canonical bytes, hash, and consistency rules (known trees, unique and numbered IDs, native-only orders, consecutive accounts). Saved approved native orders come back as Pending drafts (load policy A).
- **When the block is written.** `birchAlder` is written when the woodland has native broadleaf state. A saved species v2 block requires the shared site. An absent native block can use wet-valley genesis under the existing defaults. Version 2 saves load unchanged and carry no native state.

### 5. Work, economy and five-lens UI

- **Planting.** `downy-birch` and `common-alder` may be planted on a Forest Maker woodland only, through the existing Phase 2 Plant / Shelter / SpotClear orders and spacing rules. Sapling material is EUR 0.95/tree with its own material line (`downy-birch-sapling`, `common-alder-sapling`), so the quote names the species planted.
- **Timber.** `D062TimberAssortmentEngine.GradeBirchAlder` bridges the Part 1 grade: `Firewood` normally, `PulpChip` when the heart-rot inspection downgrades the stem, always at the single bulk unit price and with whole-stem sale volume.
- **Ecology DTO.** A nullable `birchAlder` section (Forest Maker woodlands only) carries the site, both species' live counts, recruits as map marks, the accounts, the plant options, the timber rule (built from the Part 1 constants) and the alder heart-rot onset year. It is attached to every Forest Maker woodland so that the native planting controls are reachable; every built-in MA-1 payload and every non-Forest-Maker payload stays exactly as before.
- **Inspector.** New route `POST api/multi/birch-alder/tree` serves per-tree Core detail: site class, the separate modifiers, growth-window status and increment, pruning lifts, the bulk grade, the quality-stem flag and note, and the heart-rot flag.
- **Lenses.** The reserved slots `birch-alder-profiles` (Trees), `birch-alder-planting` (Regeneration) and the existing `soil-moisture-overlay` (Regeneration, this woodland only) show live Core values. No fourth column is added, and the module graph stays acyclic (17 modules, unchanged by this lane).
- **Map.** New `#ccf-birch`, `#ccf-alder`, `#ccf-sapling-birch` and `#ccf-sapling-alder` sprites with a stable rotation per tree; natural recruits are drawn with a dashed ring; the wet-valley layout gets a y-midpoint ground tint with a horizontal boundary; the legend gains Birch / Alder / recruit / wet-valley entries only on woodlands that carry them.

## Player-facing result

- **New woodland.** The New Woodland picker offers "0.64 ha Mixed Downy Birch, Common Alder & Sitka (Wet Valley & Slope)". It starts with alder leading the wet valley and birch leading the slope beside Sitka spruce.
- **Moisture matters.** Alder regenerates only on moving alluvial or fresh moist mineral ground with exposed mineral soil; it refuses dry ground, bog, and ground with no moisture class at all. A *planted* alder on neutral ground still grows at the table's identity response (1.0, 1.0), because a nursery sapling is already in the ground. Birch colonises bright, clean ground including legacy ground.
- **Value is honest.** Felling a birch or alder earns one bulk figure of EUR 42/t. A quality stem says `Quality stem — no local specialist buyer` instead of inventing a premium, and an old alder stem can be downgraded to bulk firewood/pulp by the age 50–60 heart-rot inspection.
- **Persistence.** Everything above survives Save v3 and Load in a new process.

## Simulation / save impact

- Woodlands without native state: no change to results, tokens, lineage or saves (all 9 frozen anchors unchanged; BA2-02 shows a neutral native state is bit-identical).
- New state is opt-in: the wet-valley preset, or the first native Plant order on a Forest Maker woodland (which opens a neutral state).
- Save v3 gains the `birchAlder` block. `src/Core/Phase1/**` is byte-identical (`git diff --stat 71cfb473..HEAD -- src/Core/Phase1` is empty).

## Anchors

- **Must not change:** the 9 frozen Core anchors, the Part 1 canonical digest `ca2e61bd3432329352cdd63a5c2c2b97bc7ba1824f284aee7728e627f1740f23`, the Scots pine Part 1 digest `96d214ce52d58a6daf4db8e1d99ca05b6d61b43e769dfa00e5317cf636ba1748`, and the P0 binary `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. All four are re-verified below; none changed.
- **Intentionally changed:** none of the above.
- **New pins:** none. Native behaviour is checked by assertion and determinism tests, not new hashes.

## Verification (from `Tools/MultiRackSitkaP1Lab`, WSL2, `~/.dotnet/dotnet --version` = **8.0.134**, `node` v26.13.1)

| # | Command | Result |
| --- | --- | --- |
| 1 | `dotnet clean`, `dotnet restore`, `dotnet build MultiRackSitkaP1Lab.sln --no-restore` | **0 Warning(s), 0 Error(s)**, exit 0 |
| 2 | `dotnet build` + `dotnet run` `tests/Core.Tests/SitkaP1.Core.Tests.csproj` | **341/341 passed, 0 failed** (331 prior + BA2-01..10); the 9 anchors printed and asserted |
| 3 | `dotnet build` + `dotnet run` `tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | **66/66 passed, 0 failed** (60 prior + BA2-S1..S6) |
| 4 | `dotnet build` + `dotnet run` `tests/Core/ScotsPine/SitkaP1.ScotsPine.Tests.csproj` | **27/27 passed**, digest `96d214ce…1748` unchanged |
| 5 | `dotnet build` + `dotnet run` `tests/Core/BirchAlder/SitkaP1.BirchAlder.Tests.csproj` | **40/40 passed**, digest `ca2e61bd…0f23` unchanged |
| 6 | `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 17 modules, acyclic, all reachable from main.js, 1 module script tag` |
| 7 | `dotnet build src/Ui/SitkaP1.Ui.csproj` then `bash tests/ui-smoke-multiarea.sh /tmp/ccf-ba2-gate/smoke` | Build **0/0**; smoke **OVERALL: PASS (377 passed, 0 failed)** |
| 8 | `bash tests/birch-alder-part2-ui/run-birch-alder-part2-edge.sh /tmp/ccf-ba2-gate/browser` (real Edge, headless, over CDP) | **1920x1080: 25 passed, 0 failed. 1280x720: 25 passed, 0 failed. OVERALL: PASS (63 passed, 0 failed)** |
| 9 | `bash tests/scots-pine-part2-ui/run-scots-pine-part2-edge.sh /tmp/ccf-ba2-gate/scots-pine` (regression) | **1920x1080: 29 passed, 0 failed. 1280x720: 29 passed, 0 failed. OVERALL: PASS (71 passed, 0 failed)** |

**Gate 8 coverage, per viewport.** 20 checks in the main phase and 5 in the load phase: the wet-valley preset and its locked picker; the 1,344-stem preview with the two-zone label and both species; Year 0 birch/alder adults and the minimap species codes 4 and 5; the crown sprites and their stable rotations; the y-midpoint zone tint and its horizontal edge; the legend chips and the 2-column layout; the Trees, Regeneration, Harvesting, Habitat and Woodland lenses and the live birch/alder slots; the listener-leak check (9 → 9); the Downy birch inspector with its EUR 42/t bulk grade; the Plant menu (EUR 0.95 sapling); Plant + Shelter + SpotClear queued; the economy quote "Downy birch sapling (€0.95)"; Execute and Advance to Year 1 with a truthful juvenile outcome and the first native account; Save v3, then SIGINT, then a new process, then Load with both species, the site, the planted sapling and the accounts intact; zero console errors and zero 404/5xx; clean SIGINT stops with empty stderr.

**Gate 9 regression.** The Scots pine suite still passes unchanged, which is what shows the new `soil-moisture-overlay` and preview wording did not alter the pine woodland's own readouts.

**Skipped, as briefed:** `build/2d-gate/selftest.sh`, the full `2d-gate.sh --browser`, `phase1-time-history-ui/run-step2-edge.sh`, `p0-isolation.sh`, `cli-safety.sh`, `build-output-safety.sh`, `tests/map-first-lenses-ui`, all Unity/3D checks and Windows builds. None of my changes needed them; the default-legend woodland those suites cover carries no native state, so its legend and payload are unchanged.

**Known intermittent, not from this lane:** `NB1c` (a slot-generation concurrency test inside the frozen `Phase1SaveSlots`) failed once in four full runs and passed in the other three with byte-identical source; it touches no file this lane changed and runs before the new tests. Recorded honestly rather than hidden. The 65/65 receipt above is a passing run.

## AC-7 mapping

| AC-7 element | Evidence |
| --- | --- |
| Annual growth in the integrated loop | BA2-05 (every native stem's DBH gain equals the Part 1 site-adjusted increment), BA2-04 (per-species counts at Year 0) |
| Regeneration | BA2-06 (alder refuses neutral/dry/bog, recruits on wet alluvial; birch colonises neutral; no seed tree means no draw), BA2-UI-17 |
| Work / economy outcomes | BA2-08 (EUR 0.95 sapling, own material line, Forest Maker only), BA2-07 (EUR 42/t bulk, quality note, heart-rot downgrade), BA2-UI-15/16 |
| Woodland generation | BA2-04 (preset, mix, allocation, genesis), BA2-09 (options and wire names), BA2-UI-02/03 |
| New and old save compatibility | BA2-S1 (cross-process v3 round trip, identical next year), BA2-S2 (absent block → neutral or genesis), BA2-S3 (v2 loads neutral), BA2-S4 (tamper refusals), BA2-S5 (approved-only plan), BA2-UI-18/20/21/22 |
| Feedback in `/multi` | BA2-UI-04..BA2-UI-24; smoke 377/377 |
| NeutralLegacy identity | BA2-02, the 9 anchors, the existing v3 economy and genesis tests |

## Repair cycle 1 (independent review follow-up, historical)

**State:** repaired on the isolated branch `feat/multi-2d-birch-alder-part2-v1`; **NOT merged**. A delta re-review is pending. The reviewer's verdict was **NEEDS CHANGES** on the first candidate (`f6db44bb`).

| # | Finding | Resolution |
| --- | --- | --- |
| BLOCKING 1 | A native Plant order on a Forest Maker woodland with no native state was offered, accepted, then inert (never aged, grew or promoted) and unsavable (`SaveInconsistent`). | `AddPlanting` now opens a neutral native state on the first native Plant order, exactly as the pine lane does for pine. The reverse is refused with `SiteMoistureConflict`: pine and native broadleaves never open on the same woodland, because one woodland keeps exactly one site state. Regression tests: **BA2-10** (native on a plain stand opens the state, the sapling is assessed, the woodland saves as v3; both directions refuse with `SiteMoistureConflict`) and **BA2-S6** (save → load → identical next native year). |
| MAJOR 2 | Part 1 values (EUR 42, densities, quality triggers, heart-rot onset) re-declared as prose, and the DTO's rule strings had no consumer. | `MultiAreaBirchAlderEcology.TimberRule` is now built from `BulkPriceEurPerTonne`, `GreenDensityTPerM3`, `Birch/AlderQualityStemMinimumDbhCm` and `AlderHeartRotOnsetYears`, and the DTO exposes `HeartRotOnsetYears`. The `birch-alder-profiles` slot renders the Core quality-stem triggers, the Core buyer note and the Core timber rule; the inspector no longer keeps its own copy. |
| MAJOR 3 | `GradeStem(..., float woodlandCi = 0f)` was a silent-grant default: a forgotten argument made every mature unpruned alder a quality stem. | The default is now `float.NaN`, and `HasQualityStemForm` treats a non-finite index as "not well released" (BA2-07 still exercises the finite path). |
| MINOR 4 | `DisplayName` returned "Common alder" for any non-birch id. | Returns the real species id for a non-native stem; the inspector still gates on `isNativeBroadleaf`. |
| MINOR 5 | The live-loop glue was duplicated between the pine and native lanes. | One `LiveLoopGlue` static holds every shared [Calibration] value; both lanes alias it, so the two cannot drift. Pine values are unchanged. |
| MINOR 6 | Overstated or vacuous test claims. | BA2-09 no longer claims a UI column fact (the Edge suite proves it) and now asserts the preset title names the Sitka share. BA2-07 proves heart-rot determinism by re-inspecting the same stem after 1,000 other inspections. BA2-03 uses a direct table assertion. BA2-S4 adds a stored-index tamper. The save test's "new process" wording is corrected to "named slot". The three `check(true)` browser checks are now real predicates (preset title, queued-order text and removable rows, slot listed on reopen), and BA2-UI-05b counts the birch and alder minimap codes exactly. |
| MINOR 7 | Planted saplings read a SpotClear-reduced exposure while natural recruits did not. | Recruits now read `Phase2Annual.ExposureAt` at their exact point, the same exposure a planted sapling uses, so a spot clear helps both. |
| MINOR 8 | Recruitment occupancy ignored living adults, so a recruit could appear under an existing crown. | Occupancy now includes every living adult cell, and (repair 2) every stem promoted earlier in the same year. |
| MINOR 9 | Part 1's `StandAgeYears` means "stand age at felling" but receives a stem age. | Documented at the call site in `BirchAlderGrading.Grade`; the Part 1 signature is untouched. |
| OBS 10 | Wrong file inventory in this handoff. | Corrected (repair 2) to the exact 50 files (40 modified, 10 added). |
| OBS 11 | Two whitespace-damaged lines from an editor pass. | `api.js` `expandCompactLanePayload` and `D062TimberAssortmentEngine.Summarize` braces restored (and a third, in the save test, in repair 2). |
| OBS 12 | `SpeciesOrderNote` was dead code, so the documented sequencing was only a comment. | Removed; the ordering is documented at the step and in the spec plan. |
| OBS 13 | "Every other payload is unchanged" was inaccurate: every Forest Maker payload now carries the `birchAlder` section (the root cause of the blocking finding). | Corrected in this handoff. The additive section is what makes the planting controls reachable before native state exists. |
| OBS 14 | The Stage 4 readout's fallback prune status labelled a native stem `sitka-spruce`. | `MultiAreaUiReadout.TreeOf` now receives the native species id. |
| OBS 15 | The preset title implied a broadleaf-only stand while the slope keeps ~22.5 % Sitka. | Title, badge and mix label now name the Sitka share. |
| OBS 16 | Approved-native drafts are appended after existing pending orders, so a re-save could move an index. | Accepted on the technical merits (no correctness impact; the canonical re-save assertion covers the exercised pending-only fixture). It is recorded here rather than in the Decision Log, which this lane does not own. |

**Post-repair gate results** (from `Tools/MultiRackSitkaP1Lab`, same pinned toolchain): solution build 0/0; Core **341/341**; Phase1Save **66/66**; Scots pine **27/27** digest unchanged; birch/alder Part 1 **40/40** digest unchanged; module graph 17 acyclic; UI smoke **377/377**; birch/alder Edge suite **25 + 25, OVERALL PASS (63 passed, 0 failed)**; Scots pine Edge regression **29 + 29, OVERALL PASS (71 passed, 0 failed)**.

## Repair cycle 2 (delta re-review follow-up)

The delta review of `747a736f` returned **APPROVE WITH NITS** with no blocking or major finding. The nits are closed as follows; the gate results above are the post-repair-2 run.

| # | Finding | Resolution |
| --- | --- | --- |
| NEW-1 | Residual hard-coded Part 1 prose in the species `Note` field. | `Note` now derives the quality-stem band from `card.Timber.QualityStemInspectionTriggerDbhCm` and the heart-rot onset from `AlderHeartRotOnsetYears`. No Part 1 number is written by hand anywhere in the readout. |
| NEW-2 | A whole-stand moisture class on a non-two-zone Forest Maker recipe owns a *site-only* pine state, so a native Plant order was refused although no pine exists. | `AddPlanting` now distinguishes a pine state that holds pine stems from a site-only placeholder (`HoldsNoPineStems`). A native order **takes the placeholder's site over** (exactly one state remains, with the same class); a woodland that actually grows pine still refuses with a corrected message. Test: the new BA2-10 case. |
| NEW-3 | A stem promoted earlier in the same year left its cell unoccupied for recruitment. | Occupancy now also includes this year's promoted stems, before recruitment runs. |
| NEW-4 | The one-site-state invariant was not enforced on load. | `BirchAlderSaveProjection.Apply` refuses a root that already owns the site with Scots pine, and `ScotsPineSaveProjection.Apply` refuses the symmetric case; both are exercised from BA2-S4. |
| NEW-5 | Test claims still slightly overstated, and the exact original failure mode (save while a native order is *Pending* on a freshly opened state) was uncovered. | BA2-S6 now saves and restores **before** Execute, proving the original defect cannot return; BA2-UI-15 asserts the removable-row count; BA2-S6's title matches what it asserts. |
| NEW-6 | A third whitespace-damaged line. | `BA2-S4` body restored. |
| NEW-7 | Handoff documentation still wrong in four places. | File counts, preset title (two places), the removable-rows claim and the OBS 16 "decisions list" claim are corrected in this revision. |
| Observation | "Alder grows and regenerates only on wet ground" was inaccurate for a *planted* sapling on neutral ground. | Player-facing result reworded: regeneration is moisture-gated; a planted sapling on neutral ground grows at the table's identity response. |

**Residual, recorded not fixed:** the repository's `EngineLineage` string does not change for native woodlands, and the `scotsPine` block still carries the site setting for a woodland that has no pine (a site-only state). Both are deliberate, documented decisions 1 and 3 below and are left for the integrator or owner rather than invented here.

## Repair cycle 3 — Owner Option B (2026-11-29)

The owner resolved Decisions needed 3 and 4 with one shared site per woodland and mixed Scots pine, Downy birch and Common alder planting. Spec T-08 implements the ruling on `feat/multi-2d-birch-alder-part2-v1` from `72c5ef3d993eda5eb1636e90de186e5bd4faf808`. Worker: Codex, sole implementation writer. Implementation commit: `fc0d5adfd3e209f28162a939ff45ec5d25974b40`. Context: `bdeb6a324acaf4129c10fb0846faac8b64974360` per the spec plan.

### Design and player result

- `MultiAreaRoot` owns the chosen site. Forest Maker resolves the same fixed site for each two-zone preset. Other recipes use a chosen whole-woodland class or implicit `NeutralLegacy`. First planting opens that family's growth and recruitment accounts. The shared field reaches existing Sitka, Oak and Beech paths even in a woodland with a site and no pine or native state.
- All three species can now be planted in one Forest Maker woodland. The common spacing rule checks the whole planting batch, existing saplings and living adults. Both families use the whole rack's stocking, basal area and top height. Their adults count as non-reference stems for generic mixed density. The work plan keeps each species' sapling material line.
- [Assumption] Apply the existing occupied-cell rule between families in the existing order. Pine runs before Downy birch and Common alder. Pine reserves the cells of living native adults, active native saplings and existing active native recruits. The native step sees surviving and newly established pine recruits, saplings and promotions from that year's pine step. Each species keeps its own seed-year and establishment or recruitment keys. No calibration values changed.
- The Regeneration lens shows one woodland heading with all three species' separate per-zone Core responses. The planting and tree inspector paths read the same site. Browser changes render Core values and remove the former browser-side sum of eligible native cells.

### Save format and compatibility

- `blocks.siteMoisture` version 1 identifies the woodland site. The block checks exact keys, type and mode/class, canonical bytes and SHA-256. The envelope keeps its own existing checksum gate. The new species block versions (2) carry their species state and require the shared site. A second site or a layout incompatible with the preset is refused.
- The frozen inner payload omits pine and natives in that order. On restore the native block is applied first, using pine-free list positions, then the pine block reinserts its entries at the original full-list positions. This retains order for juveniles, shelters, work logs, pending orders and the approved orders that come back as a single Pending draft. A tree ID can belong to only one species.
- Original species block version 1 remains readable. A legacy Scots pine save restores its site on the woodland and retains the original write layout while it has no native state. This covers old site-only Scots pine blocks and preserves their saved accounts. Saving after adding natives uses the shared block. Old native v1 files open with their original site and use the shared layout when explicitly saved. A load never writes back to its source slot.
- Byte comparison preserves the original save header. Normal explicit slot replacement advances the save generation and timestamp. Existing load policy A changes approved work to Pending drafts. The pine-only, site-only and plain pre-change v3 fixtures and the v2 file re-encoded exactly at their original headers. A pre-change native v3 fixture loaded with its Wet Valley & Slope site and subsequently encoded in the new layout. All original fixture files stayed byte-identical. The receipt is `legacy-readback.log` under the evidence directory.
- Phase 1 and both Part 1 source trees are unchanged. The prebuilt P0 reference was checked against its existing pin and used as found in the assigned worktree.

### Cycle 3 files changed (relative to 72c5ef3d)

All paths below are under `Tools/MultiRackSitkaP1Lab/` unless stated otherwise.

- `src/Core/MultiArea/` — `AnnualPipeline.cs`, `MultiAreaContinuation.cs`, `MultiAreaContinuation.Commands.Planting.cs`, `Phase2MixedDensity.cs`, `BirchAlder/{BirchAlderLive,BirchAlderReadout}.cs`, `ForestMaker/ForestMakerGenerator.cs`, `ScotsPine/{ScotsPineLive,ScotsPineReadout}.cs`.
- `src/Core/Saves/` — `BirchAlderFeatureBlockCodec.cs`, `FeatureBlockRegistry.cs`, `SaveV3Codec.cs`, `SaveV3Format.cs`, `ScotsPineFeatureBlockCodec.cs`, new `WoodlandSiteFeatureBlockCodec.cs`.
- `src/Ui/multi/` — `panels/inspector.js`, `store.js`.
- `tests/` — `Core.Tests/{BirchAlderPart2Tests,ScotsPinePart2Tests}.cs`, `Phase1.Save.Tests/{BirchAlderSaveTests,ScotsPineSaveTests}.cs`, `birch-alder-part2-ui/drive-birch-alder-part2.mjs`.
- `build/2d-gate/gate-config.json`, `specs/multi-2d-birch-alder-v1/{spec,plan,tasks,checklists/requirements}.md` and this handoff.

### Worker verification

Evidence directory: `/tmp/ccf-ba-option-b.38AfbkiT/` in WSL. Commands run from `Tools/MultiRackSitkaP1Lab` with `~/.dotnet/dotnet` 8.0.134 and Linux Node v26.13.1 for module graph and smoke. The two existing Edge harnesses invoke their Windows Edge and Node driver from WSL.

| Command | Result |
| --- | --- |
| `~/.dotnet/dotnet clean MultiRackSitkaP1Lab.sln`, `~/.dotnet/dotnet restore MultiRackSitkaP1Lab.sln`, `~/.dotnet/dotnet build MultiRackSitkaP1Lab.sln --no-restore` | All exit 0. Clean and build report 0 warnings, 0 errors. |
| `~/.dotnet/dotnet run --project tests/Core.Tests/SitkaP1.Core.Tests.csproj --no-build --no-restore` | 343/343 passed, 0 failed. The isolated G3 check from `build/2d-gate.sh` matched the 9 frozen SHA-256 anchors against the manifest and Core output. See `anchors.log` and `anchors.json`. |
| `~/.dotnet/dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj --no-build --no-restore` | 70/70 passed, 0 failed, including the v2 golden and NB1c on the first run. |
| `~/.dotnet/dotnet run --project tests/Core/ScotsPine/SitkaP1.ScotsPine.Tests.csproj --no-build --no-restore` | 27/27 passed, 0 failed. SHA-256 `96d214ce52d58a6daf4db8e1d99ca05b6d61b43e769dfa00e5317cf636ba1748`. |
| `~/.dotnet/dotnet run --project tests/Core/BirchAlder/SitkaP1.BirchAlder.Tests.csproj --no-build --no-restore` | 40/40 passed, 0 failed. SHA-256 `ca2e61bd3432329352cdd63a5c2c2b97bc7ba1824f284aee7728e627f1740f23`. |
| `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. |
| `node build/2d-gate/module-graph.mjs` | PASS, 17 reachable acyclic modules and 1 module script tag. |
| `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj`, then `bash tests/ui-smoke-multiarea.sh <evidence>/smoke` | UI build 0 warnings, 0 errors. Smoke 377/377 passed. |
| `bash tests/birch-alder-part2-ui/run-birch-alder-part2-edge.sh <evidence>/browser` | 28/28 at 1920×1080 and 28/28 at 1280×720, 69/69 overall. |
| `bash tests/scots-pine-part2-ui/run-scots-pine-part2-edge.sh <evidence>/scots-pine` | 29/29 at 1920×1080 and 29/29 at 1280×720, 71/71 overall. |
| `git diff --stat 71cfb473..HEAD -- Tools/MultiRackSitkaP1Lab/src/Core/Phase1` | Empty. |

The save and two Part 1 test projects were built separately with 0 warnings and 0 errors each. An initial birch/alder Edge run picked a second point inside Core's spacing boundary. The driver now selects points from separated rows, and the final run passed at both sizes. Successful harnesses report clean SIGINT shutdown and no unexpected stderr or HTTP 5xx. The packet exempted full browser and self-test gates, unrelated suites and Unity/3D checks.

BA2-10 replaces the former two directional refusals and placeholder takeover assertions. BA2-S4 replaces the old species conflict cases with independent species block tampering, and BA2-S10 asserts the one-site placement through the v3 envelope. BA2-11/12 cover mixed growth/density and recruitment RNG and priority. BA2-S3 now checks the actual v2 slot bytes. BA2-S7/8/9 add mixed next-year equality, ordered mixed approval drafts and the original pine/site-only encoding.

### Remaining verification

Independent review and the single integrator's combined-branch gate remain. Mixed co-existence uses the original teaching calibrations and the deterministic occupied-cell order above. No Unity or 3D evidence is claimed. The task worktree was clean at entry. Protected branches, unrelated worktrees, Unity assets, package and project settings, the notebook and the Strategic Roadmap were preserved. Coordination and dashboard publication remain Manager-owned. Worker conformance check for AC-8 passed. Ready for independent review: Yes.

## Repair cycle 4 — review round 1 (2026-11-29)

Primary writer: Codex. This bounded repair starts at `cdde7db1ebabaa48339da5fd722dbf6847e8808b` on `feat/multi-2d-birch-alder-part2-v1`. The packet retains the Option B design and the cycle 3 context snapshot. The review verdict on the starting candidate was **NEEDS CHANGES** with no blocking findings.

| Finding | Resolution and regression evidence |
| --- | --- |
| R1 — recruitment occupancy and order | **BA2-12** now puts a living birch in a separate cell that would otherwise recruit pine. **BA2-13 Advance: mixed recruits reserve cells in pine, birch, alder order** advances a mixed woodland through the actual annual pipeline. It checks a previously established birch recruit's cell, one recruit per open cell, winning rolls in pine-versus-native and birch-versus-alder contests, and an uncontested alder win when neither earlier species wins. |
| R2 — inconsistent legacy site accepted | The v3 decoder applies the existing recipe/site check to both embedded legacy sites and shared sites. **BA2-S11 v3 rejects all three re-signed legacy Scots pine site swaps at load** tests Whole/FreshMoistMineral, WetValleyAndSlope and Whole/NeutralLegacy on the pine preset. Each reaches the recipe consistency rule and returns `SaveInconsistent`. **BA2-S9** still recreates the grown pine and site-only fixtures at the original writer's `4fc9a895…` and `888af6cb…` pins and checks their exact re-save and next year. **BA2-S9b v3 plain legacy save stays byte-identical** compares the `fc5d660b…` pin and its re-save. A pine approval written by the previous writer returns as a draft and re-encodes identically to the previous reader's result (`54254467…`). |
| R3 — duplicate site guard | **BA2-S12 v3 rejects a shared site next to a pine-only legacy block** reaches the “only saved site” rule without a native block. **BA2-S10** still checks the mixed-species legacy duplication case. |
| R4 — density and legacy transitions | **BA2-11** checks the weighted post-growth occupancy and non-reference share with both native species present. **BA2-09b planning: a non-preset recipe refuses either chosen two-zone site** covers the generator guard. **BA2-S13 planting natives in a loaded legacy pine woodland upgrades the save layout and round-trips** restores a pine approval as a draft, plants birch and alder alongside pine, then compares the whole reloaded mixed save. **BA2-S14 native-only v1 fixture restores the same state and re-saves with one woodland site** reconstructs the old fixture at its pre-change writer's `29acd158…` pin, compares restored state, and checks the native v2 and shared site v1 re-save. |
| R5 — stale references | Sections 2 and 4 and the requirements checklist describe the cycle 3 layout and gate versions. The Scots pine Core and time-history comments describe the species state. The checklist's trailing blank line is removed. |
| R6 — living pine adult cells | Recorded under Decisions needed for owner acknowledgement. |
| R7 and R8 | Observations only. |

### Mutation evidence

Each source mutation was built separately, run against the full indicated suite and restored from the staged candidate source. All 12 mutations caused their target tests to fail. Full logs and source diffs are in `/tmp/ccf-ba-review-r1.Za0E6Qkl/` in WSL.

| Mutation | Suite and failure |
| --- | --- |
| M5, pine skips native occupancy | Core, BA2-12 and BA2-13 |
| P1, annual pipeline omits native recruits from pine | Core, BA2-13 |
| P2, annual pipeline omits pine recruits from natives | Core, BA2-13 |
| M6, native step skips pine occupancy | Core, BA2-12 and BA2-13 |
| Run the native step before the pine step | Core, BA2-13 |
| Run alder before birch | Core, BA2-06, BA2-12 and BA2-13 |
| Skip preset consistency for the embedded legacy site | Save, BA2-S11 |
| M1, omit the legacy-plus-shared half of the single-site guard | Save, BA2-S12 |
| M9, remove native adults' occupied space from generic density | Core, BA2-11 |
| Remove the non-preset two-zone site guard | Core, BA2-09b |
| Keep writing legacy pine placement after adding natives | Save, BA2-S13 |
| Discard the native v1 site during decode | Save, BA2-S14 |

### Final worker gates

Commands run from `Tools/MultiRackSitkaP1Lab` in WSL with `~/.dotnet/dotnet` 8.0.134 and Linux Node v26.13.1. Evidence is in the same directory as the mutation logs.

| Command | Result |
| --- | --- |
| `~/.dotnet/dotnet clean MultiRackSitkaP1Lab.sln`, `~/.dotnet/dotnet restore MultiRackSitkaP1Lab.sln`, `~/.dotnet/dotnet build MultiRackSitkaP1Lab.sln --no-restore` | All exit 0. Clean and build report 0 warnings and 0 errors. |
| `~/.dotnet/dotnet run --project tests/Core.Tests/SitkaP1.Core.Tests.csproj --no-build --no-restore` | 345/345 passed, 0 failed. The isolated G3 check matched 9/9 frozen SHA-256 anchors. |
| `~/.dotnet/dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj --no-build --no-restore` | 75/75 passed, 0 failed. Includes the frozen v2 golden, original v3 byte pins, and both legacy-to-shared transitions. |
| `~/.dotnet/dotnet run --project tests/Core/ScotsPine/SitkaP1.ScotsPine.Tests.csproj --no-build --no-restore` | 27/27 passed, 0 failed. Digest `96d214ce52d58a6daf4db8e1d99ca05b6d61b43e769dfa00e5317cf636ba1748` matches the Part 1 pin. |
| `~/.dotnet/dotnet run --project tests/Core/BirchAlder/SitkaP1.BirchAlder.Tests.csproj --no-build --no-restore` | 40/40 passed, 0 failed. Digest `ca2e61bd3432329352cdd63a5c2c2b97bc7ba1824f284aee7728e627f1740f23` matches the Part 1 pin. |
| `node build/2d-gate/module-graph.mjs` | PASS, 17 reachable acyclic modules and one module script tag. |
| `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj`, then `bash tests/ui-smoke-multiarea.sh /tmp/ccf-ba-review-r1.Za0E6Qkl/smoke` | UI build 0 warnings and 0 errors. Smoke 377/377 passed. All five script-owned servers exited cleanly on SIGINT. |
| `git diff --check`, `git diff --check 71cfb473..HEAD` | Clean. |
| `git diff --stat 71cfb473..HEAD -- Tools/MultiRackSitkaP1Lab/src/Core/Phase1` | Empty. |

The three standalone test projects each built with 0 warnings and 0 errors. The known intermittent `NB1c` failed during development and in two mutation runs. It passed on the development rerun and on the first final gate run. The two mutation runs also failed their intended BA2 tests. Browser Edge was outside this round's gate because the JS edit was a comment. The packet excluded `selftest.sh`, the full 2D gate and Unity/3D.

Focused non-author re-review and the integration gate remain. Coordination and dashboard publication remain with the Manager.

## Repair cycle 5 — test-only repair 2 (2026-11-29)

Codex (GPT-6.2 Sol, xhigh) completed the owner-authorised test-only repair on `feat/multi-2d-birch-alder-part2-v1`. Starting head `2146dee1de7835f434a7d2710c2e16e011594a15`, context `bdeb6a324acaf4129c10fb0846faac8b64974360` and test commit `d08f113f6f6a99368be5e43ed8454faf9e3b7229`. The patch adds three live Core occupancy tests and one save test, and updates the Scots pine state comment to describe the woodland-owned site. Simulation and save logic are identical to the starting head.

### Mutation results

Each mutation below was applied separately in the feature worktree, built and run with the indicated suite. Each run failed only the named test. After each run, `git checkout -- <file>` restored the original source, and Git status showed only the two intended test edits. The full logs, diffs and restore receipts are in `/tmp/ccf-ba-review-r2.JSZEARix/` in WSL. Paths below are relative to `Tools/MultiRackSitkaP1Lab/`.

| Mutation | Temporary source edit | Failing test and observation |
| --- | --- | --- |
| M5b | Remove reservation for active native juveniles in `src/Core/MultiArea/ScotsPine/ScotsPineLive.cs:350–351`. | **BA2-14 mixed recruitment: a planted birch reserves a pine-winning cell**. Pine recruited into the planted birch's cell. Core 347/348. |
| M6b | Remove reservation for active pine juveniles in `src/Core/MultiArea/BirchAlder/BirchAlderLive.cs:385–386`. | **BA2-15 mixed recruitment: a planted pine reserves a native-winning cell**. A native recruit appeared in the planted pine's cell. Core 347/348. |
| M7 | Remove the living-adult reservation loop in `src/Core/MultiArea/BirchAlder/BirchAlderLive.cs:376–378`. | **BA2-16 mixed recruitment: a living Sitka adult reserves a native-winning cell**. A native recruit appeared in the living Sitka's cell. Core 347/348. |
| M2 | Drop `(pine is not null && native is not null)` from the single-site guard at `src/Core/Saves/SaveV3Codec.cs:336`. | **BA2-S15 v3 rejects two legacy species sites without a shared site**. The forged, re-signed save decoded successfully where `SaveInconsistent` with “only saved site” was expected. Save 75/76. |

The three occupancy tests reuse BA2-12's bright, bare-ground fixture. Each first finds an open cell that recruits and then adds the occupant to that cell. BA2-S15 embeds the preset's Wet Valley & Slope site in both v1 species blocks and removes the shared block, so the test reaches the two-legacy-block refusal directly.

### Targeted worker verification

Commands ran in WSL using the exact pinned .NET SDK 8.0.133 and Linux Node v26.13.1. Evidence is in the WSL directory above.

| Check | Result |
| --- | --- |
| Clean, restore and build the solution and the three standalone test projects | Passed with 0 warnings and 0 errors in each clean and build. |
| Core.Tests | 348/348 passed. The live birch/alder group grew from 14 to 17 tests. |
| Isolated G3 anchor check from `build/2d-gate.sh` | 9/9 frozen SHA-256 anchors verified with zero drift. |
| Phase1.Save.Tests | 76/76 passed, including the v2 golden and BA2-S15. |
| Standalone Scots pine | 27/27 passed. Digest `96d214ce52d58a6daf4db8e1d99ca05b6d61b43e769dfa00e5317cf636ba1748`. |
| Standalone birch/alder | 40/40 passed. Digest `ca2e61bd3432329352cdd63a5c2c2b97bc7ba1824f284aee7728e627f1740f23`. The new tests run in Core.Tests and Phase1.Save.Tests. |
| `node build/2d-gate/module-graph.mjs` | Passed with 17 reachable acyclic modules and one module script tag. |
| Git diff | Whitespace check passed. The two test files, the Scots pine comment and this handoff form the full repair diff. The Phase 1 source diff from `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` is empty. |

The packet excluded the full 2D gate, self-test, UI smoke, Edge and Unity. The combined-branch gate remains with the integrator.

## Known limitations and [Calibration] disclosures

- **Calibration values.** Every number below is a provisional teaching value, not an Irish prediction (D-059).
  - Live-loop values added in Part 2: the 30 m seed-tree radius; 25 % recruit odds per eligible cell before the establishment modifier; recruits start at 0.10 m; juveniles grow 0.40 m/yr × min(1, light/0.60) × growth modifier, die below light 0.20 or when smothered (exposure ≥ 0.70 under 1.0 m), escape browse at 1.5 m and promote at 3.0 m; the bare-ground threshold of 0.10 exposure; maturity 40 years (birch) and 45 (alder); the "well released" alder quality-form proxy (`CI ≤ Ci50`); the 70/30 valley and 55/45 slope shares.
  - Values inherited from Part 1: growth shapes and windows, gap thresholds, seed-year blocks, prices, sapling cost and the heart-rot ramp.
- **No firewood/pulp price below the bulk figure.** Part 1 has exactly one broadleaf bulk price, so the heart-rot downgrade changes the sortment, reason and flag but not the money. Part 2 did not invent a second price. This is the Part 1 handoff's open decision (a).
- **Quality stems earn bulk money.** Deliberate: the buyer note stays visible rather than the flag being hidden.
- **Exposed mineral ground is a live proxy.** Part 1 takes the flag from the caller and models no soil; Part 2 uses a SpotClear patch or effectively bare ground. Nothing claims a soil survey.
- **Alder quality form is a live proxy.** The card leaves the field null, so an unpruned alder qualifies only when it is well released against its own Ci50. Pruned stems of either species qualify on the quality-stem path.
- **Height** follows the shared Stage 4 height step scaled by the moisture growth modifier, because Part 1 supplies DBH only. The C2 relaxation rate uses the Sitka reference 0.15, because neither card authors one.
- **No DBH growth outside the declared window.** A stem whose age, stocking, basal area or top height falls outside the Part 1 window gets no increment that year; the inspector says so.
- **Layout convention.** The y-midpoint split keeps lanes whole but is not a survey.
- **Pruning** uses the shared Stage 4 two-lift ladder for both species; alder's low pruning relevance is stated in copy, not enforced with a different schedule.
- **P0 reference DLL.** This machine has SDK 8.0.134 only, and building P0 with it gives `bcbdbf05…` instead of the pinned `9a99f781…`. The verified 8.0.133-built `.p0ref` copy (dll and hash) was installed from the existing qualified worktree. `.p0ref` is git-ignored and the P0 sources were not touched.

## Original Part 2 file inventory (before cycle 3)

The original Part 2 diff from `71cfb473` — 51 files changed (41 modified, 10 added), all inside `Tools/MultiRackSitkaP1Lab/` except the spec quartet and this handoff.

- **Core** `src/Core/MultiArea/BirchAlder/{BirchAlderLive,BirchAlderReadout}.cs` (new), `src/Core/Saves/BirchAlderFeatureBlockCodec.cs` (new), `src/Core/MultiArea/LiveLoopGlue.cs` (new), `AnnualPipeline.cs`, `Phase2Annual.cs`, `Phase2MixedDensity.cs`, `Phase2Planting.cs`, `MultiAreaContinuation.cs`, `MultiAreaContinuation.Commands.Planting.cs`, `MultiAreaEcology.cs`, `MultiAreaUiReadout.cs`, `Economy/{D062TimberAssortment,EconomyModels,EconomyQuoteCalculator}.cs`, `ForestMaker/{ForestMakerGenerator,ForestMakerRecipe}.cs`, `ScotsPine/{SiteMoistureSetting,ScotsPineReadout,ScotsPineLive}.cs`, `RngSalts.cs`, `Saves/{SaveV3Codec,SaveV3Format,FeatureBlockRegistry}.cs`.
- **UI** `src/Ui/MultiApi.BirchAlder.cs` (new), `MultiApi.Stand.cs`, `MultiApi.View.cs`, `MultiApi.Woodland.cs`, `MultiRoutes.cs`, `multi/{store,api}.js`, `multi/dialogs/woodland.js`, `multi/map/renderer-svg.js`, `multi/map/minimap.js`, `multi/modes/interactive.js`, `multi/panels/inspector.js`, `multi/multi.html`, `multi/multi.css`.
- **Tests** `tests/Core.Tests/BirchAlderPart2Tests.cs` (new), `tests/Phase1.Save.Tests/BirchAlderSaveTests.cs` (new), `tests/birch-alder-part2-ui/{drive-birch-alder-part2.mjs,run-birch-alder-part2-edge.sh}` (new), plus the two test `Program.cs` registrations.
- **Gate / spec / handoff** `build/2d-gate/gate-config.json`, the four spec quartet files, this handoff.

- **Serialized Unity files touched:** none. **Assets added:** none. **Package/ProjectSettings changes:** none. **Roadmap edits:** none (the roadmap is bundled by the single integrator, as directed).
- `git status --short` before the commits is exactly this file set; build output and evidence live outside the repo or in ignored paths.

## Unrelated work preserved

The worktree was cut clean from `71cfb473` with `core.autocrlf=false`. No other worktree, branch, review branch, lane, Unity library, save or merge was touched. The Year-30 compaction lane, the MapLibre adapter files, the Natural Old-Age Tree Death and Smooth Late-Life Growth Part 1 lane, `Assets/**`, `Packages/**`, `ProjectSettings/**` and `main` are untouched.

## Decisions needed

1. The Part 1 handoff's open questions are unchanged and now have live answers that the owner or Manager may retune: firewood/pulp price below the bulk figure; the exact 50/50 tie/label behaviour (the locked label already resolves the display half); and whether the alder quality-stem trigger stays at 50 cm.
2. Confirm the live-loop [Calibration] values in `LiveLoopGlue` and `BirchAlderLive`, especially the 0.10 bare-ground threshold and the alder "well released" proxy.
3. **Resolved by owner Option B (2026-11-29).** Site moisture belongs to the woodland. Repair cycle 3 documents the shared Save v3 placement and legacy reads. Among v1 species blocks, the byte-compatible write path applies only to pine v1. The native-only v1 `wet-*` files used the lane format introduced at `f6db44bb3ce8401ed7bf9f7912fd952404847bae`. Explicitly re-saving them writes `birchAlder@2` and `siteMoisture@1` and changes the bytes, as BA2-S14 verifies.
4. **Resolved by owner Option B (2026-11-29).** Scots pine, Downy birch and Common alder can be planted together in Forest Maker. Repair cycle 3 records their shared spacing, rack stocking and deterministic annual order.
5. **Owner acknowledgement requested [Assumption].** The pine step reserves adult cells only for living Downy birch and Common alder. Pine can also recruit in cells occupied by living Scots pine, Sitka spruce, oak or beech when the other recruitment conditions pass. This behaviour is unchanged. Native recruitment reserves the cells of every living adult. Cross-family reservations and the annual recruitment order work as recorded in Repair cycle 3.

## Worker assessment

The isolated branch is ready for the owner-authorised integration step. Repair cycle 5 contains the latest targeted gate results and mutation evidence.

## Recommended next step

The single integrator combines the feature branch into `integration/2d-sim` and runs the authorised targeted post-merge checks.
