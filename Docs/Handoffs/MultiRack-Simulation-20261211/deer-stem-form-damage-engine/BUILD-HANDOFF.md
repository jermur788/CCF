# BUILD HANDOFF: Deer stem-form damage and timber grading hook (pure engine, Part 1)

The builder wrote this. It is not an independent review. Nothing has been merged.

| Item | Value |
|---|---|
| Base | `66d0efe3a234ea62125fb4d5253810961e58eb07` (`origin/integration/2d-sim`, Oak Pass 2 combine; checked after `git fetch origin`) |
| Branch | `feat/multi-2d-deer-stem-form-damage-engine-v1` |
| Code HEAD (last code + test commit) | `24712b567a6ef4276e6e50917e88cab598d87a30` |
| Final HEAD | the commit that adds this file. The exact SHA is in the return message, checked against `git ls-remote origin` |
| Protected refs | `origin/main` = `bdeb6a324acaf4129c10fb0846faac8b64974360` and `origin/integration/2d-sim` = `66d0efe3…` were not changed. Nothing was merged, rebased or pushed to them |
| Scope | `Tools/MultiRackSitkaP1Lab/src/Core/**`, `tests/Core.Tests/**` (new tests and one registration line) and this folder. No UI, Assets, Packages, ProjectSettings, `Docs/Project`, `.p0ref` or frozen baseline file was edited |

## 1. What it does

When deer bite a young tree's leading shoot two years running (or in any three years), the tree keeps a lasting fork in its stem. A tree bitten only once grows it out. When the young tree becomes an adult it keeps that fork. When the adult is felled and quoted, the fork reaches the existing D-062 timber grader as `StemQualityFlags.BrowseFormDamage`. The grader's existing rules decide what that costs.

The code only **records** the browse outcome the engine already computes. It adds no random draw and changes no growth, browse, survival or promotion outcome.

## 2. Modified files

| File | Purpose |
|---|---|
| `src/Core/MultiArea/BrowseFormDamage.cs` (new) | `StemFormDamage` enum, the `JuvenileBrowseHistory` record, the yearly `Advance` rule, the `GradingFlags` butt-log hook, `Inherit`. Also the species-source and evidence-gap comments |
| `src/Core/MultiArea/Phase2Records.cs` | `PlantedJuvenile.BrowseHistory` (init-only, default Unbrowsed). `MultiAreaPhase2State.BrowseForkedTrees` (adult tree ID → fork height, default empty) and `BrowseForkHeightOf` |
| `src/Core/MultiArea/Phase2Annual.cs` | Planted Sessile oak / European beech: advance the history from the existing browse event. On `PL-` promotion, inherit the fork |
| `src/Core/MultiArea/ScotsPine/ScotsPineLive.cs` | `ScotsPineRecruit.BrowseHistory`. Planted pine and natural pine recruits: advance from the existing browse outcome. On `PL-`/`PN-` promotion, inherit |
| `src/Core/MultiArea/BirchAlder/BirchAlderLive.cs` | `BirchAlderRecruit.BrowseHistory`. Planted and natural Downy birch / Common alder: same as pine |
| `src/Core/MultiArea/Economy/EconomyQuoteCalculator.cs` | Pass `BrowseFormDamageRules.GradingFlags(fork height)` as the existing `stemQuality` argument of `D062TimberAssortmentEngine.GradeStem` |
| `src/Core/Saves/StemFormDamageFeatureBlockCodec.cs` (new) | The additive Version 3 block `stemFormDamage` (canonical JSON, content hash, fail-closed validation) |
| `src/Core/Saves/SaveV3Format.cs` | The block key `stemFormDamage` |
| `src/Core/Saves/SaveV3Codec.cs` | Write the block only when there is non-default state |
| `src/Core/Saves/FeatureBlockRegistry.cs` | Register the codec |
| `tests/Core.Tests/BrowseFormDamageTests.cs` (new) | 14 new tests, BFD-01 … BFD-08 (see §8) |
| `tests/Core.Tests/BrowseFormDamageDriftProbe.cs` (new) | Zero-drift probe. It uses only APIs that exist on the base commit, so the same file runs against base |
| `tests/Core.Tests/Program.cs` | One line: `BrowseFormDamageTests.Register();`. No existing test or expectation was changed |
| `Docs/Handoffs/MultiRack-Simulation-20261211/deer-stem-form-damage-engine/BUILD-HANDOFF.md` (new) | This file |

## 3. State, progression and grading rules as implemented

**State.** Each planted juvenile and each natural recruit carries `JuvenileBrowseHistory(YearsBrowsed, ConsecutiveBrowseYears, LastBrowseYear?, FormDamage, FormDamageHeightM?)`. The default is `(0, 0, null, None, null)`. Adults carry it through `MultiAreaPhase2State.BrowseForkedTrees`: tree ID → fork height (m). A tree that is not in the map has `hasBrowseFormDamage = false` and its height is null.

Why a side map and not a new `AnnualTree` field: `AnnualTree` is the frozen adult record. The frozen v2 payload, every digest and every growth path rebuild it. The side map works the same way as the existing species map, `TreeSpecies`.

**Yearly step** (`BrowseFormDamageRules.Advance`). It runs inside each juvenile's existing annual step, after the browse outcome is known and before promotion in that same step:

- **Unbrowsed year** (also a sheltered juvenile, one above its escape height, or a woodland at pressure 0):
  - `ConsecutiveBrowseYears = 0`.
  - `MinorRecoverable` becomes `None` once `year − LastBrowseYear ≥ 2`, which means two clean years in a row.
  - `PersistentFork` never recovers.
- **Browsed year:**
  - `YearsBrowsed++`, `ConsecutiveBrowseYears++` and `LastBrowseYear = year`.
  - If `Consecutive ≥ 2` or `YearsBrowsed ≥ 3`, the juvenile gets `PersistentFork`. `FormDamageHeightM` is the **pre-growth height of that year**, which is the height the leader was exposed at. It is recorded at the first transition. After that the lowest value is kept.
  - Otherwise the juvenile becomes `MinorRecoverable` if it was `None`. Note: the packet says "first browse → MinorRecoverable". This build also applies that to a later, separate browse after recovery that does not trigger a fork. The packet does not say what happens to that second browse, and this was the smallest consistent reading.
- A juvenile that dies **before** its browse is assessed (light, vegetation, establishment) gets no history change that year.

**Where "browsed this year" comes from.** Existing engine values only:

- **Sessile oak and European beech (planted).** The existing per-juvenile browse event in `Phase2Annual` (Unity AssessBrowse): `p = min(0.95, pressure · palatability · V(h) · access)`, compared with the existing `JuvenileBrowseKey` roll.
  - Palatability is 1.0 for oak and 0.5 for beech.
  - `V(h)` is full up to 1.2 m and tapers to 0 at the 1.8 m escape height.
  - Source: `Phase2Species` (Gameplay Calibration / Transfer from Unity).
- **Scots pine, Downy birch and Common alder (planted and natural recruits).** The existing deterministic live-loop rule: browsed when unsheltered, below the 1.5 m `LiveLoopGlue.BrowseEscapeHeightM`, and pressure > 0.
  - These three species have no per-species palatability, and none was invented.
  - **Common alder remains an evidence gap.** It has no sourced alder-specific palatability or height vulnerability. A code comment in `BrowseFormDamage.cs` says this.
- **Sitka spruce and natural broadleaf bands.** Not carried. See §7 Deferred paths.

**Grading.** `GradingFlags(height)` returns `BrowseFormDamage` when `height ≤ 4.9 m`, and `None` when the height is above 4.9 m or there is no fork. 4.9 m is the D-062 nominal Sitka sawlog length, so this is the butt-log zone.

The flag is passed as the existing whole-stem `stemQuality` argument of `GradeStem`. The existing masks then apply unchanged:
- Sitka sawlog, pallet and stake exclude it (`FormDefects`).
- Oak veneer excludes it.
- Oak beam, fencing and second planking do not exclude it.
- Beech rungs do not exclude it.

No price, multiplier or rule was added. Scots pine and birch/alder are graded by their Part 1 engines, which take no stem-quality flags. Their inherited forks are recorded but do not change their value (see §9).

`EconomyQuoteCalculator` is the only live `GradeStem` call site in `src/Core`. Nothing else in `src/Core` calls it.

## 4. Counterfactual quote (test BFD-04c)

Setup:
- The `MA-1-MIXED` demo with Economy on. Three trees in one Fell work plan: a Sessile oak, a Sitka spruce and a European beech.
- Each stem is set to 70 cm DBH and 28 m, and pruned to 6.0 m (1 lift).
- Control: no fork. Damaged: identical stems with an inherited fork at 0.70 m.

| Stem | Control (no fork) | Damaged (fork 0.70 m) | Difference |
|---|---|---|---|
| Sessile oak `MA-B-002` | 2× oak-veneer-planking (1,912,492 cm³, €439.15) + 7× oak-beam (3,233,187 cm³, €469.04) + 1× oak-fencing (85,931 cm³, €8.57) = **€916.76** | 9× oak-beam (5,123,426 cm³, €743.24) + 1× oak-fencing (99,126 cm³, €9.88) = **€753.12** | −€163.64 (−17.8 %). Veneer is lost and the butt logs fall to beam |
| Sitka spruce `MA-A-001` | 5× sitka-sawlog (5,182,433 cm³) = **€438.17** | 9× sitka-pulp (5,243,663 cm³) = **€177.34** | −€260.83 (−59.5 %). Hook-level evidence only: no live Sitka juvenile inherits a fork yet (§7) |
| European beech `MA-B-003` | 10× beech-second-planking + 1× beech-firewood = **€309.55** | identical = **€309.55** | €0. The existing beech rungs do not exclude BrowseFormDamage |
| Job timber revenue | **€1,664.48** | **€1,240.01** | −€424.47 |

In every case:
- Stem volume is identical.
- Every damaged log carries the flag.
- No control log carries it.
- A fork at 6.5 m (above the butt log) gives logs and revenue identical to the control.

## 5. Save format: mechanism and compatibility

**Mechanism.** A new Version 3 feature block, `stemFormDamage` (block version 1). This follows the pattern of `birchAlder`, `scotsPine` and `standingDeadwood`: canonical JSON with exact keys, an inner `contentHash` (SHA-256 of the body), a version gate, and fail-closed decoding. The block holds:
- `juveniles`, `scotsPineRecruits` and `birchAlderRecruits`: only non-default histories, in live list order. Each entry has the ID, `yearsBrowsed`, `consecutiveBrowseYears`, `lastBrowseYear`, `formDamage` and `formDamageHeightM` (f32 bits or null).
- `forkedTrees`: ordinal tree ID and `forkHeightM`.

**Why a new block.** The packet asked for this trade-off to be explained.
- Juveniles live in the frozen v2 payload (`src/Core/Phase1/**`). Adding fields there would change Version 2.
- Adding fields to the `scotsPine` / `birchAlder` blocks would mean bumping their versions, and existing pine and birch saves would then no longer be byte-identical.
- A separate optional block is written **only** when some juvenile or recruit has been browsed or some adult carries a fork. So every undamaged save is byte-identical to base, and an older Version 3 save without it loads with defaults.
- The key `stemFormDamage` sorts after `birchAlder`, `scotsPine` and `standingDeadwood`. Blocks decode in ordinal order, so every juvenile and recruit it names already exists when it is applied.
- Cost: an older build refuses a newer *damaged* save, because an unknown block key fails closed. This is the same forward-compatibility rule as every other block.

**Validation on load.**
- Every named juvenile, recruit and tree must exist.
- Entries must follow the canonical order, once each.
- A history must be one the rule can produce. For example, only `PersistentFork` has a height.
- Every fork must match the promoted juvenile or recruit it came from, bit for bit. Every promoted forked juvenile or recruit must have its fork.

**Version 2.** Untouched. Built-in woodlands (`MA-1`, `MA-1-MIXED`, Economy off) still save the frozen v2 format with no stem-form field (BFD-06d). Limitation: browse history in such a session is not persisted, and loading resets it to defaults. Ecology is unaffected, and v2 sessions have no Economy, so no quote is affected.

**Evidence.**

| Test | Result |
|---|---|
| BFD-06a | Save and restore. Juveniles, including histories, are `SequenceEqual`. Forks and recruits are identical. A re-save writes the identical canonical block. The year after load equals the year without a load |
| BFD-06b | An older V3 save (this file without its last block, checksum resealed) loads with every history Unbrowsed and no forks. It re-saves without the block. An undamaged woodland writes no block |
| BFD-06c | Refusals for a tampered hash, block version 2, an unknown juvenile, an orphan fork, and a missing fork |
| BFD-08 | Recruit histories round-trip through the block |
| Existing `Phase1.Save.Tests` | `SP2-S1` now writes the block for its browsed pine and still passes its `SequenceEqual` round trip |

Sample block from BFD-06a:

```json
{"juveniles":[{"id":"PJ0001","yearsBrowsed":3,"consecutiveBrowseYears":0,"lastBrowseYear":3,"formDamage":"PersistentFork","formDamageHeightM":{"k":"f32","b":"3f6b8520"}},{"id":"PJ0003","yearsBrowsed":2,"consecutiveBrowseYears":0,"lastBrowseYear":4,"formDamage":"None","formDamageHeightM":null}],"scotsPineRecruits":[],"birchAlderRecruits":[],"forkedTrees":[{"treeId":"PL-PJ0001","forkHeightM":{"k":"f32","b":"3f6b8520"}}],"contentHash":"4313539c6cc34325c9268c2d1908a2496fa65500008857cbd53b8733b3303a98"}
```

## 6. Verification (all actually run)

Environment: WSL2 Ubuntu, `$HOME/.dotnet/dotnet` 8.0.134 (`global.json` pins 8.0.133 with `latestPatch`). Commands ran from scripts, with `GIT_DIR`/`GIT_WORK_TREE` set to this worktree. The worktree's `.git` file points at a `//wsl.localhost` path that Linux git cannot follow. `TMPDIR=$HOME/ccf-deer-tmp`, not `/tmp`. No protected port was used: no server, browser, Playwright, Node or Unity.

Commands, run inside `Tools/MultiRackSitkaP1Lab`:

```bash
$HOME/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release -nologo
$HOME/.dotnet/dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll          # run directly, not dotnet test
$HOME/.dotnet/dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release -nologo
$HOME/.dotnet/dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll
# extra engine suites, each built and its own runner run directly:
#   tests/Core/{EconomyDispositions,Scenario2,BirchAlder,ScotsPine,Demo1Rectangular,CustomWoodlandBuilder}
```

| Check | Baseline (clean base 66d0efe3) | After |
|---|---|---|
| Solution build, Release | 0 warnings, 0 errors | 0 warnings, 0 errors |
| `SitkaP1.Core.Tests.dll`, run directly | **436/436 passed, 0 failed** | **450/450 passed, 0 failed** (436 existing + 14 new) |
| New tests in it | none | **14** (BFD-01, 02, 02b, 03, 04a, 04b, 04c, 05, 06a, 06b, 06c, 06d, 07, 08), all pass |
| `Phase1Save.Tests.dll`, run directly (not touched) | **104/104 passed** | **104/104 passed** |
| EconomyDispositions | 22/22 | 22/22 |
| Scenario2 | checks 8, passed 8 | checks 8, passed 8 |
| Demo1Rectangular | 29/29 | 29/29 |
| BirchAlder (canonical digest) | `ca2e61bd…1740f23` | `ca2e61bd…1740f23` (identical) |
| ScotsPine (canonical digest) | `96d214ce…36ba1748` | `96d214ce…36ba1748` (identical) |
| CustomWoodlandBuilder (canonical digest) | `86db0555…dce8cbf5` | `86db0555…dce8cbf5` (identical) |
| Frozen digests inside Core.Tests | ContinuationTests years 1–10, P2-03 Q6 hash, Model 0 fingerprints and the rest | all unchanged: every existing test passes with no expectation edited |

**Zero drift against base (BFD-07).**

`BrowseFormDamageDriftProbe.cs` was copied unchanged into a scratch console project, outside the repository, under `$HOME/ccf-deer-probe/`. It was built against a pristine `git archive 66d0efe3` copy of `src/Core` and against this branch's `src/Core`. Save text is normalised only for:
- the wall-clock `savedUtc`,
- the random engine-minted execution key and plan ID,
- the hashes and checksum that cover those values.

| Digest | Base run 1 | Base run 2 | This branch |
|---|---|---|---|
| Zero-browse planted woodland, Version 3 save after 10 years | `3:1edad257…9c72442a` | same | same |
| Pure Sitka preset, Version 3 save after 4 years | `3:f6b65d21…cf38321` | same | same |
| Ecology (trees, cells, bands, juveniles, recruits, species map) of a planted run **at browse pressure 0.2** over 10 years | `ed6dfa89…6fb9121` | same | same |

These three values are frozen as constants in BFD-07. The third row shows that even a woodland **with** deer damage has the same ecology as base.

**`.p0ref`.** The packet's recorded SHA-256 `9a99f781…e1934b3` is the SHA-256 of the file `Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll`. It equals:
- the first field of `.p0ref/SitkaLab.Core.dll.sha256`,
- the `dllSha256=` line of `.p0ref/provenance.txt`,
- `<P0CoreExpectedSha256>` in `src/Core/SitkaP1.Core.csproj`.

The three files were copied read-only from the primary checkout (`~/Development/CCF-HP/Tools/MultiRackSitkaP1Lab/.p0ref/` in WSL), which was not modified. It was computed with `sha256sum .p0ref/SitkaLab.Core.dll`.

| Moment | DLL hash |
|---|---|
| Before (source and copy) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| After all runs | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (unchanged; primary-checkout source also unchanged) |

The other two files: `.sha256` file `c0670d30…4b33f5`, `provenance.txt` `556317ad…701324`, the same before and after. `.p0ref/` is git-ignored and is not part of any commit.

**Fence audit, whitespace and names.**

Audit command:

```bash
git diff --name-only 66d0efe3a234ea62125fb4d5253810961e58eb07..HEAD
```

It lists exactly the 13 code and test files in §2 plus this handoff. Filtering that list against the allowed roots leaves nothing:

```bash
grep -v -E '^Tools/MultiRackSitkaP1Lab/(src/Core/|tests/Core\.Tests/|tests/Phase1\.Save\.Tests/)|^Docs/Handoffs/MultiRack-Simulation-20261211/deer-stem-form-damage-engine/'
```

| Check | Result |
|---|---|
| `git diff --check` | clean |
| Line endings and characters | All new files are LF-only ASCII |
| Personal names in added lines | none |
| "lane" or "area" in any added string literal | none. No player-facing string was added; the new refusal messages say "stemFormDamage block: …" |

**Each commit builds and matches base.** The drift probe was run against a `git archive` of each of the four code commits. Every one built with 0 errors and gave the same three base digests.

## 7. Deferred paths (not forced, by rule)

1. **Stage 5 Sitka spruce abundance bands** (`Stage5Annual.GrowAndSurvive` / `Promote`, and the Sitka slot of `Phase2Annual`).
   - Browse is applied as an expected *fraction* (`LastBrowsedFraction`) of a density band. There is no browsed-or-not outcome for any one stem. Deriving one would need a new random draw or a new threshold rule.
   - A cohort damaged-fraction would have to live in `Stage5Band`. That record's shape is frozen, together with the 1/1/1/1/0 fingerprint, and it is saved in the frozen v2 payload.
   - Promotion picks one stem from a band with no individual identity.
   - Result: Sitka adults never inherit a fork. Sitka value changes only through the hook (BFD-04c).
2. **Phase 2 natural Sessile oak and beech abundance bands** (`Phase2Annual` broadleaf slots, natural `Promote`, jay-delivered acorns). Same reasons as Sitka.
3. **Built-in woodlands saved as Version 2.** Histories are not persisted (see §5).

All planted juveniles (oak, beech, Scots pine, Downy birch, Common alder) and all individual natural recruits (Scots pine `SPR`, birch `BR`, alder `AR`) are handled.

## 8. New tests

| Test | What it covers |
|---|---|
| BFD-01 | An isolated browse gives MinorRecoverable, then None after exactly two clean years. An unbrowsed year leaves the default untouched |
| BFD-02 | Consecutive browsing gives a fork at the first-transition height (0.66 m). The fork survives 13 clean years. Three separated browses also fork. The lowest height is kept |
| BFD-02b | The ≤ 4.9 m grading-flag boundary |
| BFD-03 | Pure step at pressure 1.0: 8 sheltered oaks have zero damage, and 5 of 8 open twins fork. The live pipeline at pressure 1.0: the sheltered pine and oak are Unbrowsed and the open pine forks. The pine and birch rules never browse a sheltered stem |
| BFD-04a | A promoted forked juvenile gives the adult a fork of 0.70 m. A recovered juvenile and an unbrowsed one give nothing |
| BFD-04b | The full live pipeline at 0.2, in a felled gap. The open pine forks at 0.920 m and promotes; `PL-PJ0001` inherits 0.920 m. The sheltered pine has no fork. The open oak, browsed in years 2 and 4, recovers to None before promotion and passes no fork |
| BFD-04c | The counterfactual quote in §4 |
| BFD-05 | Two runs from the same seed give identical histories and forks. Pressure 0 leaves everything at the defaults |
| BFD-06a–d | Saves (§5) |
| BFD-07 | Zero drift against base (§6) |
| BFD-08 | Natural pine and birch recruits each fork at 0.420 m, promote to `PN-SPR0001` / `PN-BR0001` and inherit. Their histories round-trip in the block |

## 9. Known limitations

- **Scots pine, Downy birch and Common alder take the existing every-year rule.** Every unsheltered stem below 1.5 m is browsed each year when pressure > 0, so practically every unsheltered planted or natural stem of these species forks. This is what the existing model says, but the rule has no per-species probability.
- **Pine, birch and alder grading ignores the fork.** Their Part 1 graders take no stem-quality input, so an inherited fork does not change their value. Changing that would need a new grading rule, which is outside this packet.
- **Beech value does not change.** The existing beech ladder does not exclude `BrowseFormDamage`. The rule was reused as written.
- **Unpruned oak.** It can never make veneer, so its value is unchanged by a fork. Beam does not exclude the flag.
- **The fork is a whole-stem flag.** It is passed through the existing whole-stem `stemQuality` argument, so every log of the stem is graded as damaged, not only the butt log. The 4.9 m test decides only whether the flag is passed. Fork heights are always below the escape heights (1.5–1.8 m), so they always fall inside the butt-log zone.
- **No read-out or UI shows the history or fork.** UI is out of scope. No player-facing string was added.
- **Calibration values have no source.** The recovery after 2 clean years and the fork thresholds (2 in a row or 3 in total) are the packet's settled rules, labelled [Calibration] in code. No empirical source is claimed.

## 10. Not verified (stated plainly)

- No Unity, Blender, browser, Playwright, UI test, `module-graph.mjs`, `selftest.sh` or `2d-gate.sh` was run. They are out of scope for this packet.
- The `tests/Core` suites not listed in §6 were not run: Corridors, Deadwood, NaturalProcesses, Senescence, WoodlandImport and WoodlandInspection. They are not required by the packet.
- No independent review has happened.

## 11. Unrelated work preserved

- The primary checkout `~/Development/CCF-HP` was only read: `git worktree list`, and the `.p0ref` copy source.
- No other worktree was touched.
- This worktree was created by T3 at the primary checkout's local HEAD `74e90a7b`. Git showed every file as modified, but those were file-mode-only differences (`core.filemode` on a Windows mount, 0 content lines). They were not user work. The branch was switched with `core.filemode=false`, and the status was clean before any edit.
- Scratch files (probe copies and run logs) are outside the repository, under `$HOME/ccf-deer-probe/` and `C:/Users/hp/.t3/scratch-deer/`.
