# INDEPENDENT REVIEW: Deer Stem-Form Damage & Timber Grading Hook (Pure Engine, Part 1)

| Field | Value |
|---|---|
| Reviewer model | Gemini 4 Neon (High) |
| Reviewer thread | `8de6b8ae-de2e-42e2-88bf-ce1157483bc8` (thread freshness is asserted by dispatch context, not cryptographically proven) |
| Review timestamp (UTC) | `2026-12-11T09:00:19Z` (WSL verification window `2026-12-11T08:44:43Z` to `2026-12-11T08:59:03Z`) |
| Candidate branch | `origin/feat/multi-2d-deer-stem-form-damage-engine-v1` |
| Candidate HEAD | `a4e7e270e5822929c8d2559466858c1563d61232` |
| Base (`origin/integration/2d-sim`) | `66d0efe3a234ea62125fb4d5253810961e58eb07` |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` |
| Review branch | `review/multi-2d-deer-stem-form-damage-engine-v1` (candidate HEAD + this docs-only commit) |
| Diff scope | `66d0efe3a234ea62125fb4d5253810961e58eb07..a4e7e270e5822929c8d2559466858c1563d61232` (14 files, +1425 / -9) |
| Review gates | G2 (Acceptance) and G3 (Measurement Integrity for drift/digest evidence); G4 not applicable (reviewer stops before merge) |

INTEGRATION DECISION: APPROVED

## 1. Executive Summary

The candidate cleanly implements pure-engine deer stem-form damage tracking on individual planted juveniles (`sessile-oak`, `beech`, `scots-pine`, `downy-birch`, `common-alder`) and individual natural recruits (`scots-pine`, `downy-birch`, `common-alder`), inherits persistent forks onto promoted adults via a tree-ID side map, passes `StemQualityFlags.BrowseFormDamage` into the existing D-062 grader for forks within the `<= 4.9 m` butt-log zone, and persists non-default state in an optional additive Version 3 `stemFormDamage` block while keeping Version 2 untouched and undamaged Version 3 saves byte-identical to base.

Independent verification in WSL (`.NET 8.0.134`) confirmed `0 warnings / 0 errors` Release builds on candidate and base, `450/450` `SitkaP1.Core.Tests.dll` passing (`436/436` baseline + 14 new tests), `104/104` `Phase1Save.Tests.dll` passing (with a pre-existing `NB1c` thread-race flake noted in `DSF-R04`), byte-for-byte zero drift against base on zero-browse planted V3 saves, pure-Sitka V3 saves, and browsed-at-0.2 ecology, and `4/4` mutation checks caught by the new tests. Five non-blocking findings (`DSF-R01` through `DSF-R05`) are documented below; none block Part 1 approval.

## 2. Criterion-by-Criterion Assessment

| Criterion | Status | Evidence |
|---|---|---|
| Ref & HEAD integrity | PASS | Verified `origin/feat/multi-2d-deer-stem-form-damage-engine-v1 == a4e7e270e5822929c8d2559466858c1563d61232`, `origin/integration/2d-sim == 66d0efe3a234ea62125fb4d5253810961e58eb07`, `origin/main == bdeb6a324acaf4129c10fb0846faac8b64974360`. |
| Rule 1: Minimal state shape | PASS | `JuvenileBrowseHistory(YearsBrowsed=0, ConsecutiveBrowseYears=0, LastBrowseYear=null, FormDamage=None, FormDamageHeightM=null)` attached as init-only default property on `PlantedJuvenile` (`Phase2Records.cs:41`), `ScotsPineRecruit` (`ScotsPineLive.cs:72`), and `BirchAlderRecruit` (`BirchAlderLive.cs:93`). Adult side map `MultiAreaPhase2State.BrowseForkedTrees` + `BrowseForkHeightOf` (`Phase2Records.cs:161-164`). No bite counts, branch-level damage, deer species, or roaming deer. |
| Rule 2: Annual progression, RNG neutrality, species curves | PASS | `BrowseFormDamageRules.Advance` (`BrowseFormDamage.cs:80-108`) is a pure function of the already-computed `browsed` boolean, `yearAfter`, and pre-growth height `HeightM`. Zero RNG draws added, removed, or reordered. Runs before promotion in all 5 individual paths (`Phase2Annual.cs:558`, `ScotsPineLive.cs:323,352`, `BirchAlderLive.cs:359,390`). Clean year resets `ConsecutiveBrowseYears = 0`; `MinorRecoverable` clears to `None` when `year - last >= 2` (2 consecutive clean years); `PersistentFork` never recovers; `consecutive >= 2 || yearsBrowsed >= 3` embeds `PersistentFork` and retains lowest height via `MathF.Min`. Existing species curves reused verbatim; no invented per-species probabilities; Common alder evidence gap stated in `BrowseFormDamage.cs:17-18`. |
| Rule 3: Inheritance on promotion | PASS | `BrowseFormDamageRules.Inherit` (`BrowseFormDamage.cs:122-125`) copies `(treeId -> FormDamageHeightM)` into `BrowseForkedTrees` only when `HasPersistentFork`. Called at all 3 adult promotion sites (`Phase2Annual.cs:577`, `ScotsPineLive.cs:276`, `BirchAlderLive.cs:316`). Propagated sequentially across `AnnualPipeline.cs:554-595` and preserved by `Phase2Planting.Apply` (`state with { ... }`). Genesis adults, unbrowsed/recovered juveniles, and `backgroundBrowsePressure == 0` stands remain absent (false/null). |
| Rule 4: Grading hook (`D-062`) | PASS | Recursive search confirmed `EconomyQuoteCalculator.cs:269` is the sole live `GradeStem` call site in `src/Core` (covers both `Fell` and windthrow `Salvage`, across `ComputePending` and `ComputeForApproved`/`BuildSettlement`). `BrowseFormDamageRules.GradingFlags` (`BrowseFormDamage.cs:115-116`) enforces exact `height <= 4.9f`. `D062TimberAssortment.cs` is untouched (0 lines changed): downgrade masks reused verbatim, zero new multipliers, undamaged stems graded identically to base. |
| Rule 5: Additive V3 save & V2 isolation | PASS (with non-blocking `DSF-R01`) | Optional `stemFormDamage` block (v1) written only when `StemFormDamageFeatureBlockCodec.HasState(root)` (`SaveV3Codec.cs:185-190`); key sorts last after `birchAlder`, `scotsPine`, and `standingDeadwood`. Undamaged saves verified byte-identical to base (`cmp -s`). Older V3 saves without the block load to clean defaults (`BFD-06b`). Frozen V2 (`src/Core/Phase1/**`) untouched (`BFD-06d`). Damaged + undamaged round-trip verified (`BFD-06a`, `BFD-08`). Fail-closed validation matches sibling codecs; minor hardening gaps logged in `DSF-R01`. |
| File fence & diff hygiene | PASS | `git diff --name-only 66d0efe3..a4e7e270` lists exactly 14 files, all inside `src/Core/**`, `tests/Core.Tests/**`, and `Docs/Handoffs/MultiRack-Simulation-20261211/deer-stem-form-damage-engine/**`. `git diff --check` clean. Zero edits to `src/Ui/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `.p0ref`, frozen baselines, or existing test expectations. |
| Zero drift (G3 measurement integrity) | PASS | Independent base (`66d0efe3`) vs candidate (`a4e7e270`) probe in separate WSL scratch worktrees verified byte-for-byte identity (`cmp -s`) on: (a) 10-year zero-browse planted V3 save (1,403,548 bytes), (b) 4-year pure-Sitka V3 save (938,796 bytes), and (c) 10-year browsed-at-0.2 ecology digest. All 436 existing `Core.Tests` pass unchanged. `.p0ref/SitkaLab.Core.dll` SHA-256 confirmed unchanged (`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`). |
| Tests & mutation sensitivity | PASS | Candidate `SitkaP1.Core.Tests.dll` passes `450/450` vs base `436/436`. Candidate `Phase1Save.Tests.dll` passes `104/104` (run 3; pre-existing `NB1c` flake noted in `DSF-R04`). All 4 bounded mutations on scratch copies caused test failures (`7`, `2`, `1`, `1` failures). |
| Names & rack wording | PASS | Zero personal names in added diff lines. Zero player-facing strings added; no `"lane"` or `"area"` in added string literals (only internal `"stemFormDamage block: ..."` refusal messages). |
| Out-of-scope suites (`UI`, `Unity`, `2d-gate.sh`, `tests/Core/*`) | NOT TESTED | Explicitly excluded by review packet (pure engine only; no browser/Playwright/Edge/Node/UI/Unity/`module-graph.mjs`/`selftest.sh`/`2d-gate.sh`). The 12 standalone `tests/Core/*` sub-runners were not re-run by this reviewer; their counts in `BUILD-HANDOFF.md` remain builder-reported. |

## 3. Independent Commands Run & Exact Results

All builds, tests, drift comparisons, and mutation runs executed in WSL2 Ubuntu using `$HOME/.dotnet/dotnet` (`8.0.134`) in isolated detached scratch worktrees (`CCF-Review-DeerStemForm-Cand-20261211` at `a4e7e270` and `CCF-Review-DeerStemForm-Base-20261211` at `66d0efe3`) with `.p0ref/` copied read-only from the primary checkout. Both scratch worktrees and temporary directories were deleted afterward (`CLEANUP_DONE=1`).

| # | Command / Check | Result |
|---|---|---|
| 1 | `git fetch origin` + `git rev-parse` on candidate, base, `origin/main` | `a4e7e270e5822929c8d2559466858c1563d61232`, `66d0efe3a234ea62125fb4d5253810961e58eb07`, `bdeb6a324acaf4129c10fb0846faac8b64974360` (all exact) |
| 2 | `git diff --name-only 66d0efe3..a4e7e270` and `git diff --check 66d0efe3..a4e7e270` | 14 files (all inside fence); `--check` clean (0 issues) |
| 3 | `sha256sum` on primary checkout `.p0ref/{SitkaLab.Core.dll,SitkaLab.Core.dll.sha256,provenance.txt}` (before & after) | `SitkaLab.Core.dll` = `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches packet SHA-256; unchanged before and after); `.sha256` = `c0670d30...4b33f5`; `provenance.txt` = `556317ad...701324` |
| 4 | Candidate: `dotnet build MultiRackSitkaP1Lab.sln -c Release -nologo` | **0 warnings, 0 errors** |
| 5 | Candidate: `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` (direct) | **450/450 passed, 0 failed** (exit 0) |
| 6 | Candidate: `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release -nologo` + direct run of `Phase1Save.Tests.dll` | Build: **0 warnings, 0 errors**. Runs 1 & 2: `103/104` (only pre-existing `NB1c` lock-race flake failed: `expected 1, got 3`); Run 3: **104/104 passed, 0 failed** (exit 0). All V3/species/economy/deadwood/senescence/CWB tests passed on every run. |
| 7 | Base (`66d0efe3`): `dotnet build MultiRackSitkaP1Lab.sln -c Release -nologo` | **0 warnings, 0 errors** |
| 8 | Base (`66d0efe3`): `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` (direct) | **436/436 passed, 0 failed** (exit 0) |
| 9 | Base (`66d0efe3`): `dotnet build` + direct run of `Phase1Save.Tests.dll` | Build: **0 warnings, 0 errors**. Run: **104/104 passed, 0 failed** (exit 0) |
| 10 | Independent drift probe compiled separately against base `src/Core` and candidate `src/Core` + `cmp -s` | `ZERO=3:1edad257befc458b5ceb35e325a9bfc9efa8b4a7c84b7c2c2ce1104e9c72442a` (1,403,548 B, `ZERO_BROWSE_BYTES=IDENTICAL`); `SITKA=3:f6b65d21694b5c0acc238829b489602d29c0821110ea0df64e8e5ccf1af38321` (938,796 B, `PURE_SITKA_BYTES=IDENTICAL`); `BROWSED_ECO=ed6dfa89cbd44bbb21a647eecfd9fdd926d1fc236943cd52f1425012f6fb9121` (`BROWSED_ECO=IDENTICAL`) |
| 11 | Hostile `StemFormDamageFeatureBlockCodec` decode probe (9 crafted re-signed payloads) | Refused: `nan_height` (`FloatNotFinite`), `negative_height` (`SaveInconsistent`), `duplicate_juvenile_id` (`SaveNotCanonical`), `out_of_order_juveniles` (`SaveNotCanonical`). Accepted: `impossible_None_with_consec1`, `future_lastBrowseYear_999999`, `negative_lastBrowseYear_intMin`, `empty_block`, `negative_zero_height` (see `DSF-R01`). |
| 12 | Grep over added lines for personal names and `"lane"`/`"area"` string literals | Clean (0 matches) |

## 4. Mutation Check Results (Scratch Copy Only)

Each mutation was applied individually in the detached candidate scratch worktree, rebuilt (`Release`, 0 warnings / 0 errors), executed via `SitkaP1.Core.Tests.dll`, and reverted before the next check. No mutations were committed.

| ID | Mutation | Result | Failing Tests |
|---|---|---|---|
| M1 | Let `PersistentFork` recover to `None` (`BrowseFormDamage.cs:88`: `MinorRecoverable` -> `!= StemFormDamage.None`) | **CAUGHT** (`443/450`, 7 failed) | `BFD-02`, `BFD-04a`, `BFD-04b`, `BFD-05`, `BFD-06a`, `BFD-06c`, `BFD-08` |
| M2 | Drop `<= 4.9 m` butt-log gate (`BrowseFormDamage.cs:116`: remove `&& height <= ButtLogZoneTopM`) | **CAUGHT** (`448/450`, 2 failed) | `BFD-02b`, `BFD-04c` |
| M3 | Remove `BrowseFormDamage` pass-through (`EconomyQuoteCalculator.cs:269`: pass `StemQualityFlags.None`) | **CAUGHT** (`449/450`, 1 failed) | `BFD-04c` |
| M4 | Change recovery clean years from 2 to 1 (`BrowseFormDamage.cs:61`: `RecoveryCleanYears = 1`) | **CAUGHT** (`449/450`, 1 failed) | `BFD-01` |

## 5. Findings

### DSF-R01 — Non-blocking: Save-codec hardening gaps on crafted re-signed `stemFormDamage` blocks
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/Saves/StemFormDamageFeatureBlockCodec.cs:227-238`, `StemFormDamageFeatureBlockCodec.cs:76-142`, and `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/BrowseFormDamage.cs:89`.
- **Failure scenario:** Although `StemFormDamageFeatureBlockCodec` properly rejects malformed JSON, wrong block versions, tampered hashes, non-canonical ordering, duplicates, unknown IDs, orphan/missing forks, `NaN`/infinity, and negative heights (matching or exceeding sibling `BirchAlderFeatureBlockCodec` validation on juvenile fields), our independent hostile codec probe confirmed it accepts four crafted re-signed payloads that the engine itself cannot produce:
  1. `FormDamage == StemFormDamage.None` with `ConsecutiveBrowseYears == 1` (impossible: any positive consecutive run means the juvenile was just browsed and must be `MinorRecoverable` or `PersistentFork`).
  2. Unbounded `LastBrowseYear`: `999999` (permanently prevents `MinorRecoverable` recovery) and `int.MinValue` (`-2147483648`, which silently underflows unchecked `year - last` at `BrowseFormDamage.cs:89` to a negative int).
  3. An empty `stemFormDamage` block (`parts.IsEmpty`), which silently disappears on re-save because `SaveV3Codec` omits empty blocks.
  4. Signed negative zero `-0.0f` (`80000000`), because IEEE-754 `-0.0f >= 0f` is true.
- **Why non-blocking:** None of these states can be produced by normal engine execution, save/load, or older V3/V2 files; triggering them requires crafting JSON and re-signing both `contentHash` and the outer V3 SHA-256 `checksum`. Sibling codecs (`BirchAlderFeatureBlockCodec.cs:171-179`) have comparable latitude on juvenile metadata fields.
- **Recommended fix:** In a follow-up hardening pass: (a) add `if (h.FormDamage == StemFormDamage.None) Rule(h.ConsecutiveBrowseYears == 0, ...)` to `RequireValid`; (b) bound `LastBrowseYear` in `Apply` to `[1, restored.EcologicalYear]` (and `<= lastAssessmentYear` where assessed) and guard `year - last` against underflow (`checked` or `long` subtraction); (c) refuse `parts.IsEmpty` in `DecodeParts` (since `HasState` never writes an empty block); (d) reject negative-zero sign bit (`F32.Bits(height) != 0x80000000u`); add regression tests in `BFD-06c`.

### DSF-R02 — Non-blocking: Scots pine, Downy birch, and Common alder every-year browse rule causes near-100% forking while their graders ignore the flag
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/ScotsPineLive.cs:447`, `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/BirchAlder/BirchAlderLive.cs:497-505`, `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Economy/D062TimberAssortment.cs:283-286`.
- **Failure scenario:** Under the pre-existing `LiveLoopGlue` rule (`!sheltered && pressure > 0f && height < 1.5f`), every unsheltered planted sapling (starting at 0.6 m, growing `<= 0.40 m/yr`) and every natural recruit (starting at 0.1 m, never sheltered) is marked `Browsed = true` every year until 1.5 m at *any* positive deer pressure (even `0.01`, well below default `0.2`). Consequently, virtually 100% of unsheltered planted pine/birch/alder and 100% of natural pine/birch/alder recruits acquire `PersistentFork`. Simultaneously, `GradeScotsPine` and `GradeBirchAlder` ignore `stemQuality`, so those recorded forks have zero timber-value effect.
- **Judgement & severity:** **Non-blocking for Part 1.** This is an honest consequence of strictly obeying Rule 2 (reusing existing browse outcomes, no new RNG draws, no invented per-species probabilities) and Rule 4 (no new grading rules). Nothing is presented as empirical without a source: all thresholds are tagged `[Calibration]`, Common alder's evidence gap is stated in `BrowseFormDamage.cs:17-18`, and the behaviour is disclosed in `BUILD-HANDOFF.md` §9. However, it **will** become a misleading ecological/gameplay distortion if Part 2 UI displays fork badges on natural pine/birch/alder or if their graders later penalize `BrowseFormDamage` without first replacing the deterministic every-year glue rule with a probabilistic/palatability-based browse model.
- **Recommended fix:** Before exposing pine/birch/alder forks in UI or wiring them into Part 1 pine/birch/alder graders, authorize a dedicated species-browse model (and research Common alder palatability) so light deer pressure does not fork 100% of natural recruits.

### DSF-R03 — Non-blocking: Sitka spruce & natural broadleaf abundance-band deferral
- **Location:** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Stage5Annual.cs:146-168`, `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Phase2Annual.cs:253-288`, `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Stage5Bands.cs:192-209`.
- **Judgement & severity:** **Acceptable for this packet (non-blocking).** `BUILD-HANDOFF.md` §7 slightly overstates the record-shape obstacle: tracking a cohort `damagedFraction` without altering frozen `Stage5Band`/`Phase2Band` or V2 saves *would* be feasible via a side map. However, the decisive blocker is genuinely forced by the packet's own constraints: Stage 5 / Phase 2 bands compute only a continuous expected browse fraction (`LastBrowsedFraction`, e.g., `0.03/yr` for Sitka at default pressure `0.2`, `palatability = 0.15`), merge bands by abundance-weighted averages, and promote one adult with no per-stem identity. Converting that tiny continuous fraction into a boolean `PersistentFork` + `FormDamageHeightM` on a promoted Sitka adult cannot be done without either a new RNG draw (forbidden by Rule 2) or an invented deterministic threshold (forbidden by "no invented rules", and nonsensical for Sitka where `p <= 0.15` even at pressure `1.0`). Because the packet explicitly permitted deferring paths that cannot carry state drift-free and the builder documented the deferral clearly, it is acceptable here — while noting the live gameplay gap that Sitka spruce (the main commercial conifer excluded by `FormDefects`) cannot inherit a browse fork until a follow-up packet authorizes a keyed promotion roll or individual Sitka recruitment/planting.

### DSF-R04 — Non-blocking (pre-existing, outside diff): Intermittent thread-order flake in `Phase1.Save.Tests` (`NB1c`)
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs:679-712` (untouched by this branch).
- **Failure scenario:** `NB1c` races two threads (`model0Bytes` and `pendingBytes`) behind a `Barrier(2)` and asserts `generations[1] - generations[0] == 1L`. Because `pendingBytes` embeds a higher save generation than `model0Bytes`, if the `pendingBytes` thread acquires `LockSlot("gen")` first, the next generation jumps by 3 (`expected 1, got 3`). Observed on candidate runs 1 and 2 (`103/104`), passed on candidate run 3 (`104/104`) and base (`104/104`).
- **Recommended fix:** Track separately in a test-stability maintenance task (use identical-generation or freshly incremented payloads inside the lock scope).

### DSF-R05 — Non-blocking: `BrowseFormDamageDriftProbe.EcologyDigest` omits `BirchAlder.Recruits`
- **Location:** `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/BrowseFormDamageDriftProbe.cs:101-127`.
- **Failure scenario:** `EcologyDigest` hashes trees, Stage 5 cells/bands, Phase 2 bands, planted juveniles, `ScotsPine.Recruits`, and `TreeSpecies`, but not `BirchAlder.Recruits`. Because `PlantedWoodland` uses preset `ScotsPineTwoZone064` (where `BirchAlder` is null), this causes no blind spot for the current probe, but any future reuse on a wet-valley preset should include `BirchAlder.Recruits`.

## 6. Handoff Accuracy Verdict (`BUILD-HANDOFF.md`)

- **"Six extra engine suites run" vs "six other `tests/Core` suites not run":** **Both statements are true and consistent.** `Tools/MultiRackSitkaP1Lab/tests/Core/` contains exactly **12** subdirectories: 6 listed as run in §6 (`BirchAlder`, `CustomWoodlandBuilder`, `Demo1Rectangular`, `EconomyDispositions`, `Scenario2`, `ScotsPine`) and 6 listed as not run in §10 (`Corridors`, `Deadwood`, `NaturalProcesses`, `Senescence`, `WoodlandImport`, `WoodlandInspection`). Note: this reviewer did not re-run those 6 extra `tests/Core/*` sub-runners (marked `NOT TESTED` above).
- **Verified claims in `BUILD-HANDOFF.md`:** File list (§2), state/progression/grading rules (§3), counterfactual quote figures (§4: Oak `€916.76 -> €753.12`, Sitka `€438.17 -> €177.34`, Beech `€309.55` unchanged, Job `€1,664.48 -> €1,240.01`), Release build warning/error counts, `Core.Tests` counts (`436/436` base, `450/450` candidate, 14 new tests), `Phase1Save.Tests` count (`104/104` on clean run), all 3 frozen drift digests, and `.p0ref` SHA-256 values all match independent observation.
- **Minor inaccuracies noted:** (1) §5 line 116 states *"A history must be one the rule can produce"* — slightly overstates `RequireValid` due to `DSF-R01` (`None` with `ConsecutiveBrowseYears = 1`, unbounded `LastBrowseYear`); (2) §7 item 1 overstates that a cohort damaged-fraction *"would have to live in `Stage5Band`"* (see `DSF-R03`), though the substantive deferral justification stands.

## 7. Standard Integration Decision

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 acceptance; G3 measurement integrity (base-vs-candidate byte-level drift/digest verification); G4 not applicable (reviewer stops before merge)
Reviewed branch: feat/multi-2d-deer-stem-form-damage-engine-v1 (review branch: review/multi-2d-deer-stem-form-damage-engine-v1)
Reviewed HEAD: a4e7e270e5822929c8d2559466858c1563d61232
Context commit: N/A (PACKET ONLY — base 66d0efe3a234ea62125fb4d5253810961e58eb07)
Reasons:
- All five pre-settled design rules (minimal state, RNG-neutral annual progression before promotion, adult inheritance, verbatim D-062 grading hook within <= 4.9 m, and additive V3 save block with untouched V2) are implemented cleanly within the file fence.
- Independent WSL verification confirmed 0-warning Release builds, 450/450 Core.Tests (vs 436/436 base), 104/104 Phase1Save.Tests (with pre-existing NB1c race flake noted in DSF-R04), byte-identical zero drift against base on zero-browse V3 save, pure-Sitka V3 save, and browsed-0.2 ecology, unchanged .p0ref SHA-256, and 4/4 mutation checks killed.
- Sitka/natural-band deferral (DSF-R03) and pine/birch/alder every-year browse consequence (DSF-R02) are honestly documented consequences of Part 1 constraints; save-codec hardening items (DSF-R01) are non-blocking follow-ups.
Required fixes / remaining gates:
- None blocking Part 1 integration.
- Follow-up before or alongside Part 2 UI/grading: address DSF-R01 (tighten stemFormDamage codec bounds/invariants) and DSF-R02 (species browse model before exposing or pricing pine/birch/alder forks); G4 integration gate applies when an authorized integrator merges to integration/2d-sim.
Integration target: integration/2d-sim (base 66d0efe3a234ea62125fb4d5253810961e58eb07)
Integrated HEAD: <not integrated — reviewer stops before merge>
Post-integration verification:
- Not applicable (not merged).
```
