# Standing Deadwood (Snags) and Gradual Decay V1 — Part 2 Implementation Handoff

```text
IMPLEMENTATION HANDOFF — REPAIR CYCLE 1
Task: MULTI-2D-STANDING-DEADWOOD-PART2-20261129 (Playable Milestone 9 Part 2: live loop, Save v3, Habitat lens)
Worker: T3 Code / Claude Opus 5.5 (claude-opus-5-5), sole implementation writer (original work and this repair)
Role: Primary
Branch: feat/multi-2d-standing-deadwood-part2-v1
Review ref: review/multi-2d-standing-deadwood-part2-v1 (same tip as the feature branch)
Stated base: 4c4ae2f4492a92b71eadc6a433c5060a97c9e869 (origin/integration/2d-sim)
Part 1 prerequisite merged: 9c9d36ba98e2b404ce1704ec5e6158f45bc469d7 (feat/multi-2d-standing-snags-decay-engine-v1, delta APPROVED G2)
MERGE_BASE: 549d8e3382e37a9ba33bf9d1a73a50314e4f3ad4 (owner-approved --no-ff merge of 9c9d36ba onto 4c4ae2f4; additions only, 22 files)
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360 (origin/main, untouched)
Reviewed tip (NEEDS CHANGES): 6a8275698f9e069bfa054801d037d815bd7821c8 (handoff) on code b2e4ef8f7ebe19616be84a1cad4384fa1f46953f
Implementation commits: 3c35fa07c1670a5a62722bcfef6d0bb7499e2a8b, f69ccd0f3d8e9354aef54c963a7237fbeb15c3de,
                        b2e4ef8f7ebe19616be84a1cad4384fa1f46953f (original Part 2)
                        593e60cd500ea645135ce409cdf38d89c73342fa (repair cycle 1, review findings 1-7)
Verified implementation HEAD: 593e60cd500ea645135ce409cdf38d89c73342fa (every repair-cycle check below ran on this exact commit)
Handoff commit: the commit that updates this file (documentation only); the feature branch tip and the review ref point at it
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md
EVIDENCE (repair cycle 1): /media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-Repair1-20261129/
EVIDENCE (original Part 2): /media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-20261129/
```

**State:** REPAIRED ON TASK BRANCH (repair cycle 1). **Not merged** to `integration/2d-sim` or `main`. Not independently
re-reviewed (I authored the original work and this repair, so no self-review). Unity is not involved (2D lab only) and was
not run. The full 2D gate and `build/2d-gate/selftest.sh` were not run.

## Repair cycle 1 (independent review of `6a827569`: NEEDS CHANGES)

The worktree started from the coordination anchor `a42eaadc`; I fetched with `--prune`, ran
`git switch -C feat/multi-2d-standing-deadwood-part2-v1 origin/feat/multi-2d-standing-deadwood-part2-v1` and set
`core.autocrlf=false`. HEAD was `6a8275698f9e069bfa054801d037d815bd7821c8` with a clean tree (review ref at the same SHA). All
seven findings are fixed in one commit, `593e60cd500ea645135ce409cdf38d89c73342fa`. The four newly authorised files were
needed, and no file outside the authorised set was touched.

| # | Severity | Review finding | Fix (in `593e60cd`) | Evidence |
| --- | --- | --- | --- | --- |
| 1 | MAJOR | Save v3 could not detect an enabled woodland missing its `standingDeadwood` block: with the block removed and the checksum recomputed it loaded as Disabled (SDW-09 expected that). | The opt-in is now recorded **outside the removable block**, in the save header's engine lineage, using the same pattern as Economy's `+economy-v1`. `DeadwoodLifecycleIdentity` (`MultiAreaContinuation.cs`) appends **`+snag-decay-v1`** to an enabled woodland's area-model version. Every source token carries it, and so does the Save v3 header (`SaveV3Codec.LineageFor(models, economy, deadwood)`). It is inert when Disabled. `SaveV3Codec.Decode` (and again `VerifyRecipeGenesis`) refuses a save whose lineage has the marker but which has no block: **`SaveRequiredBlockMissing`** ("…deadwood state is never defaulted"). It also refuses a block without the marker: **`SaveInconsistent`**. A save with neither still loads Disabled; that is what every pre-feature save and every Disabled woodland writes. `RestoreFromV3` builds the session with the model the lineage records. `RestoreVerifiedV3IntoFreshSession` refuses any mismatch between that model and the restored state. | **SDW-09** is split. A pre-feature save (no marker, no block) loads Disabled and shows "not recorded". An enabled save with the block removed and resealed is refused `SaveRequiredBlockMissing`. With the marker removed but the block kept, it is refused `SaveInconsistent`. The untouched save loads enabled. SDW-07 asserts the header lineage ends `+economy-v1+snag-decay-v1` and equals the live token's. Mutants M1/M2/M7/M10 are caught (below). V2 and Disabled V3 are byte-identical to MERGE_BASE and to `6a827569` (probe, below). |
| 2 | MAJOR | Save v3 accepted a Stage 5 chronology the engine cannot produce: a Year 1 storm log's completion year edited from 50 to 2 (checksum recomputed) loaded. | **Exact derivation** rather than a bound. `DeadwoodLifecycleRules.Replay` (`AnnualPipeline.cs`) replays the Part 1 engine from nothing, over the woodland's own Stage 4 death records, with the woodland seed, up to the saved year. Each stem joins just before the first step after its death year, and each step is one `DeadwoodEngine.Evaluate`. Stems never interact, because every fall roll is keyed by its own stem. So this is exactly what the live steps produce, including the standing 1 %/yr, fallen 6 %/yr and 5 % completion rules and every snag-fall roll. `DeadwoodLifecycleFeatureBlockCodec.RequireEngineChronology` requires every active stem and every ledger entry to equal the replay **bit for bit**, which covers remaining volume, stage, posture, fall year, completion year and returned volume. It runs after the existing rules, which keep their messages. The live step and the replay share one seed derivation (`EngineSeed`). | **SDW-14** reproduces the reviewer's edit: completion year 50 → 2, with the ledger re-ordered so every other rule holds. It is refused with "…broke down in year 2, but in the engine's replay of this woodland it breaks down in year 50". The test also refuses a remaining volume one ULP off its trajectory within the same stage, a snag fall moved one year earlier, and a returned volume one ULP lower but still ≤ 5 %. SDW-08's last case: a one-ULP volume edit is now refused by the replay even unsealed. Mutants M3/M9 are caught. |
| 3 | MAJOR | A Stage 5 storm log could still be salvaged and paid timber after complete breakdown: Keep for use awarded 0.785891 m³ and the completion stayed. | `WindthrowWork.RequireAvailable` is the one gate used by `SetSalvage`, `EconomyQuoteCalculator` and `ApplyApproved`. It now refuses a storm log that the lifecycle has completed. The code is **`SalvageTargetDecayed`** and the message is "This storm log has decayed into the forest floor, so there is no timber left to salvage." Pending salvage orders are cleared at every Advance, so a stale order cannot outlive the year a log breaks down. The save rules match: a salvaged stem has **no** lifecycle record (a ledger entry for an extracted stem is refused), and a storm log whose replayed breakdown year is ≤ its salvage-settlement year is refused. | **SDW-15** covers a year-1 log salvaged while decaying (allowed) and another year-1 log after its year-50 breakdown. For that second log, Keep **and** Sell are both refused at `SetSalvage`, at the gate itself, and at Approve/pricing (an injected pending order is refused before any settlement). Root, cash and retained timber are unchanged, and the log stays decayed and unextracted. A save showing the salvaged log as also decayed is refused, and so is one whose salvage receipt is moved to year 50. Mutants M4/M5/M8 are caught. |
| 4 | MAJOR | Player could not switch the feature on: New Woodland always used Disabled. | New Woodland gains the checkbox **"Standing deadwood and gradual decay (experimental)"** in Natural processes, Off whenever the dialog opens (`multi.html`, `dialogs/woodland.js`). It sends `standingDeadwood` for preset and custom woodlands. `MultiApi.Woodland.cs` has `MultiWoodlandNewRequest.StandingDeadwood = false`; a built-in stand with it is refused `DeadwoodRequiresForestMaker`. The value flows through `MultiSessionHost.BuildForestMaker(…, deadwoodModel)` and `ForestMakerGenerator.CreateSession(…, deadwoodModel = Disabled)` into the session root and its lineage, and persists through Save v3. `BuildFreshFromActive` (Money On/Off, a fresh Year-0 session of the same stand) keeps the choice. The default stays Off, so the nine anchors cannot move. | **SDW-16**: `CreateSession` is Off by default (no state, read-out or marker), records only when asked, builds the same woodland as the explicit constructor, and keeps the opt-in, lineage and exact lifecycle through Save v3 (byte-identical re-save). Chromium, both viewports, on the Scots pine preset through the real dialog: box Off → nothing recorded and the card reads "Not recorded in this woodland". Box ticked → `SnagDecayV1` at Year 0 with the marker, and the Habitat card shows the Core figures. Money On keeps it. After three years the card equals Core, the Save v3 file has the marker and block, and a fresh server reloads the identical read-out. Browser mutants B1/B2 are caught. |
| 5 | MINOR | Core opt-in only checked that a recipe object existed: a built-in mixed stand with an unrelated recipe enabled the lifecycle and wrote a save its own loader refused. | `MultiAreaContinuation` now requires, when the model is enabled, that the recipe generates **this** woodland. It uses the loader's own comparison, `SaveV3Codec.GenesisMatches` (experiment ID, manifest content hash, generator ID/version/seed, and every area's ID, seed and exact area), factored out of `VerifyRecipeGenesis` without changing that check's behaviour. The refusal is **`DeadwoodRecipeMismatch`**. This also guarantees the engine seed equals the recipe seed, which the replay relies on. | **SDW-01**: a built-in mixed stand with an unrelated recipe is refused `DeadwoodRecipeMismatch`, and so is another Forest Maker woodland (seed 312) with recipe 311. The matching woodland/recipe pair is accepted. Mutant M6 is caught. |
| 6 | MINOR | The sensitive/wet-ground Habitat card called historical Stage 4 pine records "deadwood logs", including standing and completed stems. | `panels/inspector.js` says **"Scots pine deadwood records: N"** when the woodland records standing deadwood. Without it every record is drawn and kept as a fallen log, so "Scots pine deadwood logs: N" stays accurate and is unchanged; the out-of-fence `tests/scots-pine-part2-ui` driver pins that Disabled wording. The count is unchanged, and no Core file was needed. The same wording defect in the adjacent Downy birch / Common alder profile line ("N deadwood logs") gets the same conditional "N deadwood records". | Chromium, both viewports: in the Off Scots pine woodland the card keeps "Scots pine deadwood logs: 0". In the ticked one it reads "Scots pine deadwood records: …" and contains no "deadwood logs". Browser mutant B3 is caught. |
| 7 | NIT | The browser test checked the snag total but not each snag's identity/stage against Core. | `tests/Ui/standing-deadwood-part2/drive-chromium.mjs` now matches every snag crown's (lane, tree, decay stage), and its `dw-stage-N` class, to the Core standing stems. It matches every log's (DeadwoodId, decay stage) and class the same way. | 119 snags and 153 logs matched one by one in the Habitat, Trees and Harvesting lenses at both viewports. Browser mutant B4 (every snag drawn "Fresh", with count and presence still right) is caught. |

**Mutation spot-check (repair cycle 1).** Each mutant was applied to a copy outside the repository: `tools/run-mutant.sh` and
`tools/mutants.sh` for the save suite, `tools/run-browser-mutant.sh` and `tools/browser-mutants.sh` for Chromium. Logs are
in `mutants-summary.log` and `browser-mutants-summary.log`. Every mutant was caught by at least one test:

| Mutant | Deliberate defect | Caught by |
| --- | --- | --- |
| M1 | `Decode` accepts a save whose lineage records standing deadwood but has no block | SDW-09 (`SaveRequiredBlockMissing` expected, load succeeded) |
| M2 | `Decode` accepts a block without the lineage marker | SDW-09 (`SaveInconsistent` expected) |
| M3 | no exact-chronology check | SDW-08, SDW-14, SDW-15 |
| M4 | salvage chronology off by one (`>=` instead of `>`) | SDW-15 |
| M5 | the shared salvage gate accepts a decayed storm log | SDW-15 (`SalvageTargetDecayed` expected) |
| M6 | the constructor accepts any recipe | SDW-01 (`DeadwoodRecipeMismatch` expected) |
| M7 | no lineage marker for an enabled woodland | SDW-05, 07, 08, 09, 12, 13, 14, 15, 16 |
| M8 | a salvaged stem may keep a ledger entry | SDW-15 (refused by the wrong rule) |
| M9 | the replay joins a stem one step early | SDW-05, 07, 08, 09, 12, 13, 14, 15, 16 |
| M10 | `RestoreFromV3` ignores the lineage opt-in | SDW-07, 08, 09, 12, 13, 14, 15, 16 |
| B1 | the New Woodland dialog never sends the choice | Chromium, both viewports ("box ticked records standing deadwood") |
| B2 | the Money On/Off rebuild drops the choice | Chromium, both viewports ("turning Money On … keeps standing deadwood recorded") |
| B3 | the Scots pine card keeps "deadwood logs" when standing deadwood is recorded | Chromium, both viewports (the Scots pine card says "Scots pine deadwood records") |
| B4 | every snag crown drawn with the Fresh stage (count, presence and decay class still right, so the old count-only check would pass) | Chromium, both viewports ("…each on its own tree with its Core decay stage") |

In 4 of the 10 save-suite copies (M2, M4, M7, M9) the unrelated, pre-existing NB1c also failed ("expected 1, got 3"; see Known
limitations). It passed in both final runs.

**G4 — still open, owned by the single integrator (not changed here):** `tests/Core/NaturalProcesses` still compiles
`src/Core/NaturalProcesses/**` recursively, which now includes Part 1's `Deadwood/**`. Before or at integration, the integrator
must add a `Compile Remove` for `Deadwood/**` to that test project and update JW-T64, which asserts exactly two `Compile`
elements. This branch does not touch `tests/Core/NaturalProcesses/**` (verified: no change versus MERGE_BASE), and that suite
was not run.

## Base and branch setup (owner-approved, unchanged)

1. `git fetch origin --prune`; `git checkout -B feat/multi-2d-standing-deadwood-part2-v1 4c4ae2f4…`; `core.autocrlf=false`.
2. `4c4ae2f4` does not contain the Part 1 engine. `git merge-tree` against `9c9d36ba` was clean (22 additions, no conflicts), then
   `git merge --no-ff 9c9d36ba…` with a message stating it brings the Part 1 engine into the Part 2 base → **MERGE_BASE `549d8e33…`**.
3. Nothing was merged into `integration/2d-sim` or `main`; `origin/main` (`bdeb6a32…`), the desktop integration checkout and every
   other lane were not touched (this repair included).

## What changed and why (current state after repair cycle 1)

### 1. Live annual loop and state

- `MultiAreaRoot` gains `MultiAreaDeadwoodLifecycleState? DeadwoodLifecycle = null` as its **last, optional** parameter, so every
  existing construction site compiles unchanged. The state is **versioned** (`Model`, only `SnagDecayV1` is constructible) and
  holds **one record per dead stem**: `Active` (standing or fallen stems still decaying, Part 1 `DeadwoodStem`s, ordinal by
  `DeadwoodId`) and `Completed` (a Stage 5 completion ledger, `DeadwoodLifecycleCompletion`).
- Each lifecycle stem uses the `DeadwoodId` of its Stage 4 `FallenDeadwoodRecord`. The Stage 4 record stays exactly as before
  (salvage, economy and history keep using it); the lifecycle adds posture and decay on top of it. Nothing is duplicated.
- **Opt-in (repair 1: findings 4 and 5):** New Woodland's **"Standing deadwood and gradual decay (experimental)"** box (Off
  whenever the dialog opens) → `MultiWoodlandNewRequest.StandingDeadwood` → `MultiSessionHost.BuildForestMaker(…, deadwoodModel)` →
  `ForestMakerGenerator.CreateSession(…, deadwoodModel = Disabled)` → `MultiAreaContinuation(…, DeadwoodModelVersion deadwoodModel =
  Disabled)`. The Money On/Off rebuild (`BuildFreshFromActive`) keeps the choice. Enabling is refused outside a Forest Maker woodland
  on the 1/1/1/1/1 selection (`DeadwoodRequiresForestMaker`, also for a built-in New Woodland choice), when the recipe does not
  generate this very woodland (`DeadwoodRecipeMismatch`, the loader's own `SaveV3Codec.GenesisMatches`), and for an undefined value
  (`DeadwoodModelUnsupported`). `RestoreFromV3` re-creates an enabled woodland from the model its save lineage records.
- **Lineage marker (repair 1: finding 1):** an enabled woodland's area-model version ends with **`+snag-decay-v1`**
  (`DeadwoodLifecycleIdentity`, after Economy's `+economy-v1`); every source token and the Save v3 header carry it. Disabled appends
  nothing, so every Disabled token, receipt and header is unchanged.
- **`AnnualPipeline`:** fixed step `DeadwoodLifecycleStep`, right after `DeadwoodStep`
  (`Windstorm → AdultGrowth → Deadwood → DeadwoodLifecycle → Regeneration → YearRecord → Phase2B summary`), and the
  `YearInProgress.NextDeadwoodLifecycle` slot that `Advance` publishes. In one year (engine year = the year after):
  1. reconcile the start-of-year lifecycle with the start-of-year Stage 4 records (a stem felled and left on site since the last
     step joins as a fresh fallen stem; a storm stem extracted by salvage leaves);
  2. one Part 1 `DeadwoodEngine.Evaluate` over every stem that was deadwood at the start of the year (decay at the start-of-year
     posture, then exactly one `SNAG-FALL-v1-` roll per still-standing stem), seed = the woodland seed (`EngineSeed`);
  3. this year's deaths (storm victims from `WindstormStep`, natural deaths from `DeadwoodStep`) join as fresh stems **after** the
     evaluation — they were not deadwood at the start of the year, so they do not decay or roll in the year they die.
  A snag that falls keeps its record and only changes `Posture`/`FallYear`; Stage 5 completions move to the ledger.
- **Disabled (default):** no state exists, the step returns before calling the engine — zero evaluation, zero draws, no state
  change, no save block, no payload field, no lineage marker — so the frozen anchors cannot move (verified 9/9 below).
- **`RngSalts`:** `SnagFall = NaturalProcesses.Deadwood.SnagFallStreams.StandingPrefix` (`SNAG-FALL-v1-`, value owned by Part 1, no
  new literal), registered once and prefix-free against every family (case-insensitive, both directions; SDW-11).
- **Salvage (repair 1: finding 3):** `WindthrowWork.RequireAvailable`, the shared gate of `SetSalvage`, the Economy quote and
  execution, refuses a storm log that has decayed into the forest floor (`SalvageTargetDecayed`); nothing is awarded.

### 2. Save v3 persistence (`standingDeadwood` block, version 1)

- `DeadwoodLifecycleFeatureBlockCodec` in `src/Core/Saves/`, registered in `FeatureBlockRegistry.CreateDefault()`, key
  `SaveV3Format.DeadwoodLifecycleBlockKey = "standingDeadwood"`, written by `SaveV3Codec.Encode` **only when the woodland records
  the lifecycle**. A Disabled woodland writes no block and no marker, so its save is produced by the unchanged pre-Part-2 path
  (SDW-01, and byte-identical to MERGE_BASE and to `6a827569` by the cross-commit probe below).
- The key sorts after `economy`, `jayWindstorms`, `scotsPine`, `birchAlder` and `siteMoisture`, so it decodes last, after the
  deadwood records it is checked against are complete.
- Canonical JSON with fixed key order. Every double is written as its **exact IEEE-754 bits** (`{"k":"f64","b":"<16 hex>"}`):
  `remainingVolumeM3` and `returnedToFloorVolumeM3`. Position, size and original volume are **not** stored — they are read from the
  stem's own Stage 4 record (float→double, exact), so the two cannot disagree.
- **Opt-in recorded outside the block (repair 1: finding 1):** `SaveV3Codec.Decode` (and `VerifyRecipeGenesis`) requires the
  header lineage marker and the block to agree: marker without block → `SaveRequiredBlockMissing`; block without marker →
  `SaveInconsistent`; neither → Disabled (every pre-feature v3 save). `RestoreVerifiedV3IntoFreshSession` re-checks the session's
  model against the restored state.
- **Fail-closed decode:** version gate; exact keys; strict enums; canonical re-encode; `model` must be `SnagDecayV1`; active stems
  strictly in `DeadwoodId` order; ledger in completion order; unique IDs and trees; every active stem rebuilt with **Part 1
  `DeadwoodStem.Restore`** (stage re-derived from the stored remaining volume); identity (tree, area, species, entry kind, entry
  year) equal to what its record gives; timeline rules; **every Stage 4 record has exactly one lifecycle record, except a salvaged
  stem, which has none** (repair 1: a salvaged stem can no longer appear as decayed).
- **Exact chronology (repair 1: finding 2):** after those rules, the whole saved lifecycle must equal, bit for bit, the Part 1
  engine's own replay of the woodland's death records with its seed up to the saved year (`DeadwoodLifecycleRules.Replay`), and a
  storm log's replayed breakdown year must be after the year it was salvaged. The check re-derives the live storm deadwood IDs the
  same way the load does, and `RestoreVerifiedV3IntoFreshSession` re-checks the final root after every restore step.
- **Stage 5 ledger:** Part 1's public `Restore` cannot build a completed stem, so completions persist as
  `DeadwoodLifecycleCompletion`. Active stems persist through `DeadwoodStem.Restore`. The Part 1 engine (`Deadwood/*.cs`) is
  unchanged.
- **Version 2 untouched:** no Phase1 DTO or `src/Core/Phase1/**` file changed; built-in stands still save Version 2; a v2 save
  loads (slot bytes untouched) and re-encodes byte-identically at its original header (SDW-10; cross-commit probe below).

### 3. Habitat lens, map and New Woodland

- Core read-out: `MultiAreaUiReadout.DeadwoodLifecycle` (whole-woodland and per-area summaries, label tables) and
  `MultiAreaUiDeadwood.Life` — both omitted from the JSON when null, so Disabled payloads keep their exact shape. Carried through
  every compaction tier (`MultiApi.View.cs`) and the lane-filtered stand payload (`MultiApi.Stand.cs`).
- **Habitat card** "Standing Deadwood & Gradual Decay": standing (snags) count and m³; fallen count and m³; coarse pieces 20 cm
  across or more; the five active stages; decayed into forest floor this year and so far; the current lane's standing/fallen
  counts. When Disabled every measure reads **"Not recorded in this woodland"** under a "Not recorded" tag — never a zero.
- **Map:** a standing snag keeps the existing `#ccf-standing-dead` bare crown and D badge; a fallen stem is drawn only as
  `#ccf-log`; a stem that decayed into the forest floor (or a storm tree extracted by salvage) is no longer drawn. Decay cue
  `dw-stage-0..4`, `data-decay-stage`. Storm logs keep their exact wind bearing.
- **Inspector:** cause of death, deadwood posture · stage or "Decayed into forest floor in year N", remaining or returned volume,
  "Snag fell" for a natural death that came down. A decayed storm log is not offered for salvage in the Harvesting lens (and Core
  now refuses it too). The two-area card's "· N logs" becomes "· S standing · F fallen" when recorded.
- **Repair 1 (finding 6):** with standing deadwood recorded, the Scots pine sensitive-ground line reads "Scots pine deadwood
  records: N" and the Downy birch / Common alder profile line "N deadwood records" (same counts; Disabled wording unchanged).
- **New Woodland (repair 1: finding 4):** Natural processes gains "Standing deadwood and gradual decay (experimental)", Off by
  default; plain wording, no `[C]`/`[E]` tags or calibration terms.
- The Jay & windstorms card in the same lens counts (and the map orients) only storm logs **still lying** when the lifecycle is
  recorded; without the lifecycle it is unchanged.

### 4. Tests

- `tests/Phase1.Save.Tests/StandingDeadwoodTests.cs` — **SDW-01…SDW-16** (registered in `Program.cs`). Repair 1 changed SDW-01
  (+ no marker when Disabled, + `DeadwoodRecipeMismatch` ×2 and the matching pair accepted), SDW-05 (each woodland saved under its
  own header), SDW-07 (+ lineage marker), SDW-08 (the unsealed one-ULP edit is now refused by the replay, not first by the
  checksum), SDW-09 (split: pre-feature → Disabled; enabled minus block → `SaveRequiredBlockMissing`; enabled minus marker →
  `SaveInconsistent`) and added **SDW-14** (exact chronology), **SDW-15** (salvage after breakdown) and **SDW-16** (New Woodland
  opt-in through `CreateSession`).
- `tests/Phase1.Save.Tests/Program.cs` also has `--write-standing-deadwood-fixture <dir>` (unchanged by the repair).
- `tests/Ui/standing-deadwood-part2/drive-chromium.mjs` — targeted Chromium (CDP) check at 1920×1080 and 1280×720; repair 1 adds
  per-glyph identity/stage matching and the New Woodland opt-in path (Off and ticked, Money On, save, fresh-server reload).

## Files changed (MERGE_BASE `549d8e33` → final tip)

| File | Change |
| --- | --- |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs` | `DeadwoodLifecycleStep`; `YearInProgress.NextDeadwoodLifecycle`; `DeadwoodLifecycleRules` (cause → entry kind, record → fresh stem, Year-0 rule, ledger entry, reconcile; **repair:** `EngineSeed`, `Replay`) |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs` | lifecycle state + ledger; `MultiAreaRoot.DeadwoodLifecycle`; constructor opt-in; `Advance` publish; read-out wiring; `ReadDeadwoodLifecycle()`; final restore re-check; storm card counts lying logs; **repair:** `DeadwoodLifecycleIdentity` lineage marker, `DeadwoodModel`, recipe-match check, header lineage, restore from the lineage model and model/state check |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs` | `Life` on deadwood records; `DeadwoodLifecycle` read-out, summaries, label tables, builder |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs` | **repair (newly authorised):** `CreateSession(…, deadwoodModel = Disabled)` |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/JayWindstorms/WindthrowWork.cs` | **repair (newly authorised):** `RequireAvailable` refuses a decayed storm log (`SalvageTargetDecayed`) |
| `Tools/MultiRackSitkaP1Lab/src/Core/RngSalts.cs` | `SnagFall` registered before the frozen natural-process tail |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/DeadwoodLifecycleFeatureBlockCodec.cs` | **new** — `standingDeadwood` block v1; **repair:** salvaged stems have no record, `RequireEngineChronology` |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/FeatureBlockRegistry.cs` | register the codec |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Codec.cs` | write the block when the lifecycle exists; **repair:** `LineageFor(…, deadwood)`, `GenesisMatches` (factored out), marker/block agreement in `Decode` and `VerifyRecipeGenesis` |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Format.cs` | `DeadwoodLifecycleBlockKey = "standingDeadwood"` |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs` | carry `Life` and `DeadwoodLifecycle` through every compaction tier |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs` | carry them through the lane-filtered stand payload |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Woodland.cs` | **repair (newly authorised):** `MultiWoodlandNewRequest.StandingDeadwood = false`, built-in refusal, pass-through |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiSessionHost.cs` | **repair (newly authorised):** `BuildForestMaker(…, deadwoodModel)`; `BuildFreshFromActive` keeps it |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | Habitat slot; lifecycle helpers; "Not recorded in this woodland" |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js` | Habitat card; inspector deadwood facts; no salvage for a decayed log; **repair:** "deadwood records" wording when recorded |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js` | snag/log/decay drawing in both map paths; legend wording and keys |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js` | open the card when the Habitat lens is chosen |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | two-area card standing/fallen counts |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | `dw-stage-1..4` decay cues |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` | **repair:** the New Woodland checkbox (no CR, final byte unchanged) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js` | **repair:** Off when the dialog opens; sends `standingDeadwood` for preset/custom |
| `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/StandingDeadwoodTests.cs` | **new** — SDW-01…16 and the fixture writer |
| `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs` | register SDW; fixture mode |
| `Tools/MultiRackSitkaP1Lab/tests/Ui/standing-deadwood-part2/drive-chromium.mjs` | **new** — targeted browser check (repair: identity/stage matching, opt-in path) |
| `Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md` | this handoff |

No serialized Unity file, asset, package, ProjectSettings, solution, csproj, roadmap, `Docs/Project/**`, spec, `src/Core/Phase1/**`,
Part 1 engine file (`src/Core/NaturalProcesses/Deadwood/*.cs`), Part 1 test or `tests/Core/NaturalProcesses/**` was touched. No
file was put under `src/Core/NaturalProcesses/Deadwood/Pipeline/**` (Part 1's HYG-01/recursive compile trap). No package, LFS or
dependency added.

## Design decisions

1. **Disabled default.** No state is the Disabled representation, so a Disabled woodland takes the exact pre-Part-2 code path. The
   model is versioned; any future change is `SnagDecayV2`, never an edit of v1. New Woodland keeps it Off by default.
2. **One record per stem, keyed by the Stage 4 `DeadwoodId`.** The Stage 4 record remains the death certificate for salvage and
   economy; the lifecycle tracks posture and decay. The Habitat summary counts lifecycle stems only, so nothing is counted twice.
3. **Cause mapping** (explicit, fail-closed for anything new): overcrowding, the legacy `self-thinning` and Senescence's
   `old-age` → `NaturalDeath` (standing); `windthrow` → `Windthrow` and `fell` (Leave as deadwood) → `RetainedFelling`, both fallen
   with `FallYear == EntryYear`; any other cause is refused (`DeadwoodCauseUnmapped`).
4. **Timing.** A stem decays in every annual step that begins after it became deadwood. **Year-0 rule:** a stem felled and left in
   Year 0 enters at engine year 1; players always see the record's own year.
5. **Read-time reconcile.** The retained-felling Execute path (`MultiAreaContinuation.Commands.Plan.cs`) stays outside the fence,
   so the lifecycle is reconciled (pure, idempotent) wherever it is read.
6. **Opt-in marker in the lineage (repair 1).** The finding allowed the save header / engine lineage or a required block. The
   lineage is the existing precedent (Economy appends `+economy-v1` the same way); it is outside every removable block, already
   validated by the frozen v2 header rules and by `VerifyRecipeGenesis`, and stays byte-identical when Disabled. Because Fell
   receipts carry the session lineage and the frozen v2 validator requires receipt lineage = header lineage, the marker is part
   of the live session's area-model version (and so of every token), not only the header. A save stripped of **both** the marker
   (header and every receipt) and the block is a consistent Disabled save of the same forest (the lifecycle never changes the
   forest, SDW-05); any marker can be removed together with its block, so that is inherent, not a gap.
7. **Exact replay rather than a minimum-trajectory bound (repair 1).** Given a stem's death record, the seed and the year, the
   engine's result is fully determined (rolls are keyed per stem, decay is deterministic double arithmetic), so the check uses the
   engine itself: no second implementation of the decay or fall rules to drift. Cost is one `Evaluate` per year over the stems
   present (the same work the live game already did); measured on the 51–60-year test woodlands only.
8. **One salvage gate (repair 1).** The check lives in `WindthrowWork.RequireAvailable`, so `SetSalvage`, pricing and execution
   cannot disagree; pending salvage is cleared by every Advance, so no stale order can outlive a breakdown.
9. **Recipe must be the woodland's own (repair 1).** Reuses the loader's genesis comparison (`GenesisMatches`, factored out of
   `VerifyRecipeGenesis` with identical behaviour). Scoped to an enabled deadwood model (the finding's scope); other recipe
   pairings are unchanged.
10. **Conditional wording (repair 1).** "deadwood records" only when the lifecycle is recorded: without it the old wording is
    accurate (every record is a lying log) and is pinned by the out-of-fence Scots pine Part 2 UI driver.
11. **Placement and protected paths.** No file under `src/Core/NaturalProcesses/Deadwood/Pipeline/**`; `src/Core/Phase1/**`
    untouched (2D gate G4 and protected-path guard).
12. **RNG placement.** `SNAG-FALL-v1-` sits immediately **before** the six frozen natural-process streams (JW-P2-03 pins those as
    the registry tail). If the integrator prefers a strict append at the very end, JW-P2-03 must be updated at the same time.

## Verification — repair cycle 1 (exact transcript on implementation HEAD `593e60cd…`)

Working directory `Tools/MultiRackSitkaP1Lab`; script `tools/verify.sh` in the repair evidence folder; one log per step
(`10-…` to `31-…`). The full 2D gate and `build/2d-gate/selftest.sh` were **not** run.

```text
$ bash build/build-p0-core-ref.sh                       (fresh worktree, before any edit; P0 tree matches the qualified tree)
P0 Core reference built: …/.p0ref/SitkaLab.Core.dll sha256=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
exit=0                                                   (00-p0ref-build.log)

$ git status --short                                     (empty)          HEAD 593e60cd500ea645135ce409cdf38d89c73342fa
$ dotnet --version
8.0.133                                                  (10-header.log)

$ dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --nologo --no-incremental
    0 Warning(s)
    0 Error(s)                                           exit=0   (11-build-ui-release.log)

$ dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --nologo --no-incremental
    0 Warning(s)
    0 Error(s)                                           exit=0   (12-…)
$ dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll      (run 1 and run 2)
PASS SDW-01 … PASS SDW-16                                 (16 SDW checks, all PASS; NB1c PASS in both runs)
92/92 passed, 0 failed                                   exit=0   (13-…, 14-…: 76 existing + 16 SDW)
cmp run1 run2 → byte-identical after masking the runner's random temp scratch-path line   (15-…)

$ dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release --nologo --no-incremental
    0 Warning(s)
    0 Error(s)                                           exit=0   (16-…)
$ dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll
348/348 passed, 0 failed                                 exit=0   (17-…)
  P2-03 M-08 Q6 hash 1/1/1/1/0 776a68df…e35ce22d | 1/1/1/1/1 776a68df…e35ce22d
  P2-10 MA-1-MIXED-v1 30-year fingerprint 93e9abda…8600b9251f
$ python3 -I -B tools/check_anchors.py <lab> build/2d-gate/frozen-anchors.json 17-core-tests-release.log
9/9 frozen SHA-256 anchors verified, zero drift          exit=0   (18-…)
$ (same build + run + anchor check in Debug, the configuration the 2D gate uses)
    0 Warning(s) / 0 Error(s); 348/348 passed, 0 failed; 9/9 frozen SHA-256 anchors verified, zero drift   (19-…, 20-…, 21-…)

$ dotnet build tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj -c Release --nologo --no-incremental   (Part 1, untouched)
    0 Warning(s) / 0 Error(s)                            exit=0   (22-…)
$ dotnet run --project tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj -c Release --no-build --no-restore   (twice)
TOTAL: 57/57 passed, 0 failed
DIGEST canonical-sha256 f8a67cba5afb1a087375f862289ca9b26b2d67dc330f7107a6d20a53e3eae409   (Part 1 pin, unchanged)
cmp run1 run2 → byte-identical                                     (23-…, 24-…, 25-…)

$ node tests/Ui/standing-deadwood-part2/drive-chromium.mjs <evidence>/browser-final        (Node v26.13.1)
Chromium 156.0.8078.79 for Linux Mint
standing deadwood fixture standing-deadwood-fixture checksum 1a6a9f86f791823ebaf35ebe50e9a23a7c9f863c40a1800c5e5682d6ee12f39f
102 passed, 0 failed                                     exit=0   (26-…)

$ bash tools/probe/build-probe.sh {merge-base 549d8e33 | pre-repair 6a827569 | repair HEAD}   (27-…, 28-…, 29-…; exit=0 ×3)
IDENTICAL v2-ma1-mixed.ccf2d.json              merge-base == repair, pre-repair == repair   sha256 29ead58d…92da9c
IDENTICAL v3-disabled-storm-money.ccf2d.json   merge-base == repair, pre-repair == repair   sha256 d85eab83…39c3a8
IDENTICAL v3-disabled-scots-pine.ccf2d.json    merge-base == repair, pre-repair == repair   sha256 da4c455e…5767fa
IDENTICAL lineage.txt                          merge-base == repair, pre-repair == repair   (30-byte-identity.log)

src/Core/Phase1, Part 1 engine and tests, tests/Core/NaturalProcesses changed vs MERGE_BASE: none; status: empty   (31-…)
```

**The nine frozen anchors (9/9 exact, zero drift, Release and Debug, on `593e60cd`):**

| # | Anchor | Value | How checked |
| --- | --- | --- | --- |
| 1 | Single-area Model 0 | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` | source pin; asserted by Model0FingerprintTests (PASS) |
| 2 | Multi-area 0/0/0/0 | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` | source pin; asserted by Model0Fingerprint/Stage4/Stage5/CrownC2 tests (PASS) |
| 3 | Multi-area 0/0/1/0 (Crown C2) | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` | source pin; asserted by Stage4Tests/Stage5Tests (PASS) |
| 4 | Stage 4 1/1/1/0 | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` | source pin; asserted by Stage5Tests (PASS) |
| 5 | Stage 5 1/1/1/1 | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` | source pin; asserted by Stage5Tests (PASS) |
| 6 | Stage 5 5.0 m purity | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` | source pin; asserted by Stage5GridStudy (PASS) |
| 7 | Phase 2 Q6 (1/1/1/1/1 vs 1/1/1/1/0) | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` | Core.Tests stdout pair, both halves |
| 8 | P0 Core binary `.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | DLL SHA-256 + three source pins |
| 9 | MA-1-MIXED 30-year fingerprint | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` | Core.Tests stdout |

**Byte identity (finding 1's requirement).** `tools/probe/` is a small console project outside the repository, built three times
against `git archive` trees of MERGE_BASE `549d8e33`, the reviewed tip `6a827569` and the repair `593e60cd`. With fixed headers it
writes: a **Version 2** save of the built-in MA-1-MIXED stand (five years, one executed Fell, so a receipt carries the token
lineage); a **Disabled Save v3** of a storm + Money Forest Maker woodland (a salvaged storm log, a stem felled and left as
deadwood, six years); and a **Disabled Save v3** of the Scots pine two-zone preset (three years), plus their token/header
lineage. **All four outputs are byte-identical across the three trees**: V2 `29ead58d…92da9c`, Disabled V3 storm + Money
`d85eab83…39c3a8`, Disabled V3 Scots pine `da4c455e…5767fa`, lineage `688fccbe…a10d` (`30-byte-identity.log`). The probe pins the
session's random 128-bit ID, which plan IDs and execution keys embed: a first, unpinned run differed only in those keys, between
MERGE_BASE and `6a827569` as much as against the repair (logs kept as `*.unpinned-session.log`). Inside the repair suite, SDW-01
(default = explicit Disabled, identical bytes), SDW-10 (V2 load
read-only and byte-identical re-encode), SDW-07/SDW-16 (enabled save → load → re-save byte-identical, lifecycle exact, years
after a load identical) all pass.

**Targeted browser check (102 PASS, both 1920×1080 and 1280×720, Chromium 156.0.8078.79, Node v26.13.1).** Default (Disabled)
woodland: the Habitat card reads "Not recorded in this woodland" for all five measures, with no measured zero and no lifecycle in
the payload. **New Woodland opt-in (repair):** the box "Standing deadwood and gradual decay (experimental)" is offered Off. The
Scots pine preset started with it Off records nothing: no state, no marker, a "Not recorded" card and "Scots pine deadwood
logs: 0". Started with it ticked, it records `SnagDecayV1` from Year 0 with `+snag-decay-v1`. The Habitat card shows the Core
figures, the pine card reads "Scots pine deadwood records: …", and Money On keeps it. After three years the card equals Core.
Saved through the dialog, the file carries the marker and the `standingDeadwood` block, and a fresh server reloads the identical
read-out and card. The 3-lane fixture (Year 51), loaded through Saved games, shows the card's five measure lines exactly equal to
Core. In the Habitat, Trees and Harvesting lenses **every** snag crown is matched to its Core stem by lane, tree, decay stage and
class (119), and every log by DeadwoodId, stage and class (153); decayed stems are never drawn. The inspector wording for a snag,
a fallen snag and a decayed stem is correct. The fresh felled log decays ≈6 % in its first year. After Advance the card shows the
new Core figures. Save → fresh server reload is identical. There were zero console errors, zero HTTP 5xx, clean server shutdowns
and no horizontal overflow.

## Fence proof (final tip, this handoff included)

`git status --short` is empty at the final tip (all work committed). `fence-a.txt` and `fence-b.txt` in the repair evidence folder
hold the same lists.

**(a) `git diff --name-only 549d8e3382e37a9ba33bf9d1a73a50314e4f3ad4..HEAD` — 26 files, all inside the allowed paths:**

```text
Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/JayWindstorms/WindthrowWork.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs
Tools/MultiRackSitkaP1Lab/src/Core/RngSalts.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/DeadwoodLifecycleFeatureBlockCodec.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/FeatureBlockRegistry.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Codec.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Format.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Woodland.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiSessionHost.cs
Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs
Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/StandingDeadwoodTests.cs
Tools/MultiRackSitkaP1Lab/tests/Ui/standing-deadwood-part2/drive-chromium.mjs
```

Against the original Part 2 fence (20 files), repair cycle 1 adds **exactly six** files: the four newly authorised ones
(`src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs`, `src/Core/MultiArea/JayWindstorms/WindthrowWork.cs`,
`src/Ui/MultiApi.Woodland.cs`, `src/Ui/MultiSessionHost.cs`) and two files under the originally allowed `src/Ui/multi/**`
(`src/Ui/multi/dialogs/woodland.js`, `src/Ui/multi/multi.html`). No file was dropped. `git diff --name-only 6a827569..593e60cd`
lists the 13 files the repair changed.

**(b) `git diff --name-only 4c4ae2f4492a92b71eadc6a433c5060a97c9e869..HEAD` — 48 files = Part 1's 22 files (the disclosed
prerequisite: its handoff, 5 engine files, 12 test files, 4 spec files, byte-identical to `9c9d36ba`) + the 26 files above:**

```text
Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md
Docs/Handoffs/MultiRack-Simulation-20261116/standing-snags-decay/IMPLEMENTATION-HANDOFF-PART1.md
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/JayWindstorms/WindthrowWork.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs
Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/DeadwoodContracts.cs
Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/DeadwoodDecay.cs
Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/DeadwoodEngine.cs
Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/DeadwoodHazard.cs
Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/DeadwoodReadout.cs
Tools/MultiRackSitkaP1Lab/src/Core/RngSalts.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/DeadwoodLifecycleFeatureBlockCodec.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/FeatureBlockRegistry.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Codec.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Format.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Woodland.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiSessionHost.cs
Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/DecayTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/DeterminismTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/Fixtures.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/HazardTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/HygieneTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/LifecycleTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/Program.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/ReadoutTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/TestRunner.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/ValidationTests.cs
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/VersionGateTests.cs
Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs
Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/StandingDeadwoodTests.cs
Tools/MultiRackSitkaP1Lab/tests/Ui/standing-deadwood-part2/drive-chromium.mjs
specs/multi-2d-standing-snags-decay-v1/checklists/requirements.md
specs/multi-2d-standing-snags-decay-v1/plan.md
specs/multi-2d-standing-snags-decay-v1/spec.md
specs/multi-2d-standing-snags-decay-v1/tasks.md
```

## Evidence

Repair cycle 1: `/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-Repair1-20261129/` (outside the repository):
`00-p0ref-build.log`; `10-…`–`31-…` (final verification on `593e60cd`; `27-…`–`30-…` re-run by `tools/verify-probe.sh` after the
probe pinned the session ID, the first run kept as `*.unpinned-session.log`); `browser-final/` (driver log, screenshots including
the New Woodland opt-in, server/Chromium logs); `browser-wip/` (pre-commit run of the same driver, superseded);
`mutants-summary.log`, `browser-mutants-summary.log`; `fence-a.txt`, `fence-b.txt`; `tools/verify.sh`, `tools/verify-probe.sh`,
`tools/check_anchors.py` (G3 replica), `tools/probe/` (byte-identity probe), `tools/run-mutant.sh`, `tools/mutants.sh`,
`tools/run-browser-mutant.sh`, `tools/browser-mutants.sh`; `33-final-status.log`.
Original Part 2: `/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-20261129/` (verification of `b2e4ef8f`).

## Known limitations

- **A save stripped of both the lineage marker and the block** (header and every Fell receipt re-signed, checksum recomputed)
  is a consistent Disabled save of the same forest and loads Disabled. Any opt-in marker can be removed together with its state;
  the repair closes the reported hole (the block removed alone is refused) and refuses every partial edit.
- **Load cost:** the exact-chronology check replays the engine over the woodland's deadwood once per load-time check (decode and
  the final restore re-check). It is the same work the live game did year by year; measured only on the 51–60-year test woodlands
  (the whole save suite runs in about half a minute), not on much longer runs.
- **The New Woodland dialog resets every box when its options arrive from Core** (pre-existing behaviour shared with Jay and
  Windstorms): a click in the first moment after opening, before the options load, is discarded. The browser driver waits for
  the freshly built options; players are unlikely to notice.
- **Pre-existing, not fixed (outside the findings):** the New Woodland preview prints a stray "null" line for a preset without a
  site label (`renderPreviewBox` passes `null` to `replaceChildren`; the line is unchanged since MERGE_BASE). Visible in the
  `*-new-woodland-opt-in.png` screenshots.
- Per-record `life` adds roughly 80–120 bytes per deadwood record to enabled woodlands' payloads; checked on the 3-lane 52-year
  fixture (all reads HTTP 200 under budget) and the 5-lane Scots pine opt-in woodland to Year 3 (HTTP 200), not stress-tested on
  much longer runs.
- Salvage still prices a storm log on its Stage 4 record's volume while it is decaying (economy unchanged by design); only a log
  that has decayed into the forest floor is refused.
- Part 1 limits carry over: no species-specific decay rates (species group affects snag fall only); every rate and threshold is
  Part 1 gameplay calibration, not a fitted Irish dataset.
- **Pre-existing, unrelated flake NB1c** (Phase1SaveSlots two-thread generation test, frozen v2 slot store, untouched): its two
  writers save fixed sample files whose header generations differ, and `NextGeneration` returns the saved primary's generation + 1,
  so the asserted gap is 1 in one thread order and 3 in the other. It failed in 4 of the 10 save-suite mutant copies (always
  "expected 1, got 3") and passed in the two final runs. Not fixed here (outside this task's findings); a candidate for the
  test owner.

## Not directly verified

- The full 2D gate, `build/2d-gate/selftest.sh`, the full UI sweeps (`tests/ui-smoke-multiarea.sh`, map-first-lenses, the Scots
  pine, Jay/windstorms and other Part 2 browser suites) — **not run**, per the packet. The Scots pine Part 2 driver pins "Scots pine
  deadwood logs: 0" on a Disabled woodland, which is unchanged; the Jay/windstorms driver addresses the Natural processes boxes
  by ID (`#woodland-jay`, `#woodland-nearby-oak`, `#woodland-storm`), which are unchanged (one new checkbox was added beside them).
- `tests/Core/NaturalProcesses` (JW-T64) — **not run**; its compile boundary is Part 1's G4 integration prerequisite, unchanged.
- Unity, Player builds and Windows — not applicable to this 2D lab and not run.

## G4 integration prerequisite (open, single integrator)

`tests/Core/NaturalProcesses` compiles `src/Core/NaturalProcesses/**` recursively, which includes Part 1's `Deadwood/**` once
Part 1 is integrated. At integration the single integrator must add a `Compile Remove` for `Deadwood/**` to that test project and
update JW-T64 (which asserts exactly two `Compile` elements). Owner decision: this stays with the integrator; this branch does not
edit `tests/Core/NaturalProcesses/**` (no change versus MERGE_BASE, `31-protected-paths.log`).

## Decisions needed

- Reviewer: independent delta re-review of `593e60cd` (repair cycle 1) against the seven findings, this handoff and the evidence
  (non-Claude reviewer preferred; I authored both the original work and the repair).
- Integrator: apply the G4 prerequisite above when combining Part 1 and Part 2; keep `SNAG-FALL-v1-` before the natural-process
  tail (as delivered) or append it last and update JW-P2-03.
- Test owner (optional, unrelated): de-flake NB1c (order-dependent assertion).

## Worker assessment

Ready for independent delta re-review: **Yes** (G2; G3 for the Save v3 block, the lineage marker and the deterministic stream;
G4 at integration together with Part 1). Every review finding has a fix and a failing-then-passing test or browser check; V2 and
Disabled V3 output are byte-identical to MERGE_BASE and to the reviewed tip; the nine frozen anchors are exact.

INTEGRATION DECISION: Worker assessment only (the canonical decision belongs to the reviewer/integrator) — repair cycle 1 (593e60cd500ea645135ce409cdf38d89c73342fa) addresses all seven review findings on feat/multi-2d-standing-deadwood-part2-v1, which is ready for independent delta re-review and, once approved, for the single integrator to merge into integration/2d-sim after Part 1 (9c9d36ba) is combined and the G4 NaturalProcesses prerequisite is applied; it has NOT been merged into integration/2d-sim or main.
