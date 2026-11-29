# Standing Deadwood (Snags) and Gradual Decay V1 — Part 2 Implementation Handoff

```text
IMPLEMENTATION HANDOFF
Task: MULTI-2D-STANDING-DEADWOOD-PART2-20261129 (Playable Milestone 9 Part 2: live loop, Save v3, Habitat lens)
Worker: T3 Code / Claude Opus 5.5 (claude-opus-5-5), sole implementation writer
Role: Primary
Branch: feat/multi-2d-standing-deadwood-part2-v1
Review ref: review/multi-2d-standing-deadwood-part2-v1 (same tip as the feature branch)
Stated base: 4c4ae2f4492a92b71eadc6a433c5060a97c9e869 (origin/integration/2d-sim, refreshed with git fetch --prune)
Part 1 prerequisite merged: 9c9d36ba98e2b404ce1704ec5e6158f45bc469d7 (feat/multi-2d-standing-snags-decay-engine-v1, delta APPROVED G2)
MERGE_BASE: 549d8e3382e37a9ba33bf9d1a73a50314e4f3ad4 (owner-approved --no-ff merge of 9c9d36ba onto 4c4ae2f4; additions only, 22 files)
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360 (origin/main, untouched)
Implementation commits: 3c35fa07c1670a5a62722bcfef6d0bb7499e2a8b, f69ccd0f3d8e9354aef54c963a7237fbeb15c3de,
                        b2e4ef8f7ebe19616be84a1cad4384fa1f46953f
Verified implementation HEAD: b2e4ef8f7ebe19616be84a1cad4384fa1f46953f (every check below ran on this exact commit)
Handoff commit: the commit that adds this file (documentation only); the feature branch tip and the review ref point at it
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md
EVIDENCE: /media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-20261129/
```

**State:** IMPLEMENTED ON TASK BRANCH. **Not merged** to `integration/2d-sim` or `main`. Not independently reviewed (I authored it, so no self-review). Unity is not involved (2D lab only) and was not run.

## Base and branch setup (owner-approved)

1. `git fetch origin --prune`; `git checkout -B feat/multi-2d-standing-deadwood-part2-v1 4c4ae2f4…`; `core.autocrlf=false`.
2. `4c4ae2f4` does not contain the Part 1 engine. `git merge-tree` against `9c9d36ba` was clean (22 additions, no conflicts), then
   `git merge --no-ff 9c9d36ba…` with a message stating it brings the Part 1 engine into the Part 2 base → **MERGE_BASE `549d8e33…`**.
3. Nothing was merged into `integration/2d-sim` or `main`; `origin/main` (`bdeb6a32…`), the desktop integration checkout and every
   other lane were not touched.

## What changed and why

### 1. Live annual loop and state

- `MultiAreaRoot` gains `MultiAreaDeadwoodLifecycleState? DeadwoodLifecycle = null` as its **last, optional** parameter, so every
  existing construction site compiles unchanged. The state is **versioned** (`Model`, only `SnagDecayV1` is constructible) and
  holds **one record per dead stem**: `Active` (standing or fallen stems still decaying, Part 1 `DeadwoodStem`s, ordinal by
  `DeadwoodId`) and `Completed` (a Stage 5 completion ledger, `DeadwoodLifecycleCompletion`).
- Each lifecycle stem uses the `DeadwoodId` of its Stage 4 `FallenDeadwoodRecord`. The Stage 4 record stays exactly as before
  (salvage, economy and history keep using it); the lifecycle adds posture and decay on top of it. Nothing is duplicated.
- **Opt-in:** `MultiAreaContinuation(..., DeadwoodModelVersion deadwoodModel = Disabled)` (optional trailing parameter). Enabling
  it is refused outside a Forest Maker woodland on the 1/1/1/1/1 selection (`DeadwoodRequiresForestMaker`); an undefined value
  is refused (`DeadwoodModelUnsupported`). `RestoreFromV3` re-creates an enabled woodland from its Save v3 block.
- **`AnnualPipeline`:** new fixed step `DeadwoodLifecycleStep`, placed right after `DeadwoodStep`
  (`Windstorm → AdultGrowth → Deadwood → DeadwoodLifecycle → Regeneration → YearRecord → Phase2B summary`), and the
  `YearInProgress.NextDeadwoodLifecycle` slot that `Advance` publishes. In one year (engine year = the year after):
  1. reconcile the start-of-year lifecycle with the start-of-year Stage 4 records (a stem felled and left on site since the last
     step joins as a fresh fallen stem; a storm stem extracted by salvage leaves);
  2. one Part 1 `DeadwoodEngine.Evaluate` over every stem that was deadwood at the start of the year (decay at the start-of-year
     posture, then exactly one `SNAG-FALL-v1-` roll per still-standing stem), seed = the woodland seed;
  3. this year's deaths (storm victims from `WindstormStep`, natural deaths from `DeadwoodStep`) join as fresh stems **after** the
     evaluation — they were not deadwood at the start of the year, so they do not decay or roll in the year they die.
  A snag that falls keeps its record and only changes `Posture`/`FallYear`; Stage 5 completions move to the ledger.
- **Disabled (default):** no state exists, the step returns before calling the engine — zero evaluation, zero draws, no state
  change, no save block, no payload field — so the frozen anchors cannot move (verified 9/9 below).
- **`RngSalts`:** `SnagFall = NaturalProcesses.Deadwood.SnagFallStreams.StandingPrefix` (`SNAG-FALL-v1-`, value owned by Part 1, no
  new literal), registered once and prefix-free against every family (case-insensitive, both directions; SDW-11).

### 2. Save v3 persistence (`standingDeadwood` block, version 1)

- New `DeadwoodLifecycleFeatureBlockCodec` in `src/Core/Saves/`, registered in `FeatureBlockRegistry.CreateDefault()`, key
  `SaveV3Format.DeadwoodLifecycleBlockKey = "standingDeadwood"`, written by `SaveV3Codec.Encode` **only when the woodland records
  the lifecycle**. A Disabled woodland writes no block, so its save is produced by the unchanged pre-Part-2 path (SDW-01: no
  block and no deadwood-lifecycle text in the file, and the default and an explicitly Disabled woodland save identical bytes).
- The key sorts after `economy`, `jayWindstorms`, `scotsPine`, `birchAlder` and `siteMoisture`, so it decodes last, after the
  deadwood records it is checked against are complete.
- Canonical JSON with fixed key order. Every double is written as its **exact IEEE-754 bits** (`{"k":"f64","b":"<16 hex>"}`,
  same tagged form as the frozen v2 payload): `remainingVolumeM3` and `returnedToFloorVolumeM3`. Position, size and original
  volume are **not** stored — they are read from the stem's own Stage 4 record (float→double, exact), so the two cannot disagree.
- **Fail-closed decode:** version gate; exact keys; strict enums; canonical re-encode; `model` must be `SnagDecayV1` (a block
  saying `Disabled` or anything else is refused — a woodland without the lifecycle omits the block); active stems strictly in
  `DeadwoodId` order; ledger in completion order; unique IDs and trees; every active stem rebuilt with **Part 1
  `DeadwoodStem.Restore`**, which **re-derives the decay stage from the stored remaining volume** and refuses a mismatch; identity
  (tree, area, species, entry kind, entry year) equal to what its record gives; a stem that has not yet been through an annual
  step must be at full volume and any evaluated stem below it; a natural snag falls after the year it died; ledger posture/fall/
  completion years and returned volume (≤ 5 % of the original, `DeadwoodDecay.IsComplete`) consistent; **every Stage 4 record
  has exactly one lifecycle record** (a salvaged stem may only appear decayed). The check re-derives the live storm deadwood IDs
  the same way the load does, and `RestoreVerifiedV3IntoFreshSession` re-checks the final root after every restore step.
- **Stage 5 ledger:** Part 1's public `Restore` cannot build a completed stem, so completions persist as
  `DeadwoodLifecycleCompletion` (id, tree, area, species, entry kind and year, posture held at breakdown, fall year, completion
  year, returned-to-floor volume). Active stems persist through `DeadwoodStem.Restore`. The Part 1 engine (`Deadwood/*.cs`) is
  unchanged.
- **Absent block ⇒ Disabled** (older v3 saves and any v3 save without the block load with no lifecycle — SDW-09).
- **Version 2 untouched:** no Phase1 DTO or `src/Core/Phase1/**` file changed; built-in stands still save Version 2; a v2 save
  loads (slot bytes untouched) and re-encodes byte-identically at its original header (SDW-10).

### 3. Habitat lens and map

- Core read-out: `MultiAreaUiReadout.DeadwoodLifecycle` (whole-woodland and per-area summaries, label tables) and
  `MultiAreaUiDeadwood.Life` (entry kind, posture, stage, remaining volume, fall year, decayed year, returned volume) — both
  omitted from the JSON when null, so Disabled payloads keep their exact shape. Counts and volumes come from Part 1
  `DeadwoodReadout.From` over the active stems; "decayed into forest floor this year / so far" comes from the ledger (summed in
  the engine's own order; SDW-06 checks both against an independent engine replay). Carried through every compaction tier
  (`MultiApi.View.cs`) and the lane-filtered stand payload (`MultiApi.Stand.cs`).
- **Habitat card** (new Habitat lens slot "Standing Deadwood & Gradual Decay", shown without a selected tree and opened when the
  lens is chosen): standing deadwood (snags) count and m³; fallen deadwood count and m³; coarse deadwood pieces 20 cm across or
  more; the five active stages (Fresh, Early decay, Moderate decay, Advanced decay, Very advanced decay); decayed into forest floor
  this year and so far (count and m³); the current lane's standing/fallen counts. When Disabled every measure reads **"Not
  recorded in this woodland"** under a "Not recorded" tag — never a zero.
- **Map** (every lens, including Trees, Harvesting and Habitat; snag/log keys join the Trees and Harvesting compact legend when
  recorded): a standing snag keeps the existing `#ccf-standing-dead` bare crown and D badge; a fallen stem is drawn only as the
  existing `#ccf-log`; a stem that decayed into the forest floor (or a storm tree extracted by salvage) is no longer drawn. Decay
  cue: snags and logs fade and grey stage by stage (`dw-stage-0..4`, `data-decay-stage`). Storm logs keep their exact wind bearing.
- **Inspector:** "Cause of death" (Died from overcrowding / Died of old age / Blown down by a storm / Felled and left as deadwood,
  with the recorded year), "Deadwood" (Standing deadwood / Fallen deadwood · stage, or Decayed into forest floor in year N),
  remaining or returned volume, and "Snag fell" for a natural death that came down. A decayed storm log is no longer offered for
  salvage in the Harvesting lens. The two-area card's "· N logs" becomes "· S standing · F fallen" when recorded.
- The Jay & windstorms card in the same lens now counts (and the map orients) only storm logs **still lying** when the lifecycle
  is recorded, so the two cards never contradict each other; without the lifecycle it is unchanged (SDW-01, SDW-06).
- Wording is plain throughout: zero `[C]`/`[E]`/`[I]`/`[T]` tags and no "calibration" in any player-facing deadwood text
  (SDW-06 and the browser check).

### 4. Tests

- `tests/Phase1.Save.Tests/StandingDeadwoodTests.cs` — **SDW-01…SDW-13** (registered in `Program.cs`):
  SDW-01 Disabled default (no state/block/read-out, explicit Disabled byte-identical, refusals); SDW-02 exact yearly decay of every
  stem for 49 years (standing ×0.99, fallen ×0.94 of remaining), stage boundaries first reached in years 3/6/13/24, Stage 5 exit in
  year 50 with the exact returned volume; SDW-03 snag→fallen (one record, identity/size/volume kept, fall-year decay at the standing
  rate, counted once, Stage 4 records ↔ lifecycle records one-to-one); SDW-04 entry kinds and the Year-0 rule; SDW-05 two runs
  identical and the lifecycle never changes the forest (inner v2 payload and storm history byte-identical with/without it);
  SDW-06 Habitat metrics vs an independent recount and an engine replay (years 50 and 51); SDW-07 Save v3 round trip with exact
  bits, byte-identical re-save and identical following years; SDW-08 twenty fail-closed refusals; SDW-09 absent block ⇒
  Disabled; SDW-10 Version 2 read-only and byte-identical; SDW-11 RNG registry; SDW-12 salvage interplay; SDW-13 browser fixture.
- `tests/Phase1.Save.Tests/Program.cs` also gains `--write-standing-deadwood-fixture <dir>` (writes one slot through the same
  `SaveV3Slots` store the server uses, then exits; with no arguments the runner is unchanged).
- `tests/Ui/standing-deadwood-part2/drive-chromium.mjs` — targeted Chromium (CDP) check at 1920×1080 and 1280×720.

## Files changed (MERGE_BASE `549d8e33` → HEAD)

| File | Change |
| --- | --- |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs` | `DeadwoodLifecycleStep` in the fixed step list; `YearInProgress.NextDeadwoodLifecycle`; `DeadwoodLifecycleRules` (cause → entry kind, record → fresh stem, Year-0 rule, completion ledger entry, reconcile) |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs` | lifecycle state + ledger records; `MultiAreaRoot.DeadwoodLifecycle`; constructor opt-in; `Advance` publish; read-out wiring; `ReadDeadwoodLifecycle()`; final restore re-check; storm card counts lying logs only when recorded |
| `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs` | `Life` on deadwood records; `DeadwoodLifecycle` read-out, summaries, label tables, builder |
| `Tools/MultiRackSitkaP1Lab/src/Core/RngSalts.cs` | `SnagFall` registered before the frozen natural-process tail |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/DeadwoodLifecycleFeatureBlockCodec.cs` | **new** — `standingDeadwood` block v1 |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/FeatureBlockRegistry.cs` | register the codec |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Codec.cs` | write the block when the lifecycle exists |
| `Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Format.cs` | `DeadwoodLifecycleBlockKey = "standingDeadwood"` |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs` | carry `Life` and `DeadwoodLifecycle` through every compaction tier |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs` | carry them through the lane-filtered stand payload |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | Habitat slot; lifecycle helpers; "Not recorded in this woodland" |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js` | Habitat card; inspector deadwood facts; no salvage for a decayed log |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js` | snag/log/decay drawing in both map paths; legend wording and keys |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js` | open the card when the Habitat lens is chosen |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | two-area card standing/fallen counts |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | `dw-stage-1..4` decay cues |
| `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/StandingDeadwoodTests.cs` | **new** — SDW-01…13 and the fixture writer |
| `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs` | register SDW; fixture mode |
| `Tools/MultiRackSitkaP1Lab/tests/Ui/standing-deadwood-part2/drive-chromium.mjs` | **new** — targeted browser check |
| `Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md` | **new** — this handoff |

No serialized Unity file, asset, package, ProjectSettings, solution, csproj, roadmap, `Docs/Project/**`, `src/Core/Phase1/**`,
Part 1 engine file (`src/Core/NaturalProcesses/Deadwood/*.cs`) or Part 1 test was touched. No package, LFS or dependency added.

## Design decisions

1. **Disabled default.** No state is the Disabled representation, so a Disabled woodland takes the exact pre-Part-2 code path
   (the step returns before the engine is called). The model is versioned; any future change is `SnagDecayV2`, never an edit of v1.
2. **One record per stem, keyed by the Stage 4 `DeadwoodId`.** The Stage 4 record remains the death certificate for salvage and
   economy; the lifecycle tracks posture and decay. The Habitat summary counts lifecycle stems only, so nothing is counted twice.
3. **Cause mapping** (explicit, fail-closed for anything new): `DensitySuppression` (overcrowding), the legacy `self-thinning` and
   Senescence's `old-age` → `NaturalDeath` (standing); `windthrow` → `Windthrow` and `fell` (Leave as deadwood) →
   `RetainedFelling`, both fallen with `FallYear == EntryYear`; any other cause is refused (`DeadwoodCauseUnmapped`) rather than
   guessed. Old age is mapped ahead of time; the Senescence Part 2 wiring is not on this branch.
4. **Timing.** A stem decays in every annual step that begins after it became deadwood: deaths during a step join after it; a
   felled stem left on site (Execute, during the year) is on the ground when the next step begins and decays in it.
5. **Year-0 rule.** The Part 1 engine numbers years from 1. A stem felled and left during Year 0 therefore enters at engine year
   1 (`EntryYear = FallYear = 1`), the first step that can evaluate it; every other entry year equals its recorded year. Players
   always see the death record's own year ("Felled and left as deadwood · year 0").
6. **Read-time reconcile.** The retained-felling Execute path (`MultiAreaContinuation.Commands.Plan.cs`) and salvage
   (`WindthrowWork.cs`) are outside this lane's fence, so the lifecycle is reconciled (pure, idempotent) wherever it is read: the
   Habitat lens, the next annual step and the save all see the same state, and a fresh Leave-as-deadwood log appears at once.
7. **Save v3 / Stage 5 ledger / exact doubles** — see section 2.
8. **Placement.** No file was put under `src/Core/NaturalProcesses/Deadwood/Pipeline/**`: Part 1's standalone test project
   compiles `Deadwood/**` recursively with only Species Wave 2, and its HYG-01 pins exactly the five Part 1 files
   (`SearchOption.AllDirectories`), so any file there breaks Part 1's approved gate. The wiring lives in the allowed
   `AnnualPipeline.cs`, `MultiAreaContinuation.cs` and `MultiAreaUiReadout.cs`.
9. **`src/Core/Phase1/**` untouched** although three Phase1 files were allowed: the 2D gate (G4 and the protected-path guard)
   requires that folder unchanged versus the base, and the design needed no Phase1 change.
10. **RNG placement.** `SNAG-FALL-v1-` sits immediately **before** the six frozen natural-process streams instead of after them,
    because `tests/Core.Tests/JayWindstormsPart2Tests.cs` (JW-P2-03, outside the fence) pins those six as the registry tail.
    No existing entry moved relative to another. If the integrator prefers a strict append at the very end, JW-P2-03 must be
    updated in Core.Tests at the same time.

## Verification (exact transcript on implementation HEAD `b2e4ef8f…`)

Working directory `Tools/MultiRackSitkaP1Lab`; script `tools/verify.sh` in the evidence folder; one log per step (`10-…` to
`27-…`). The full 2D gate and `build/2d-gate/selftest.sh` were **not** run.

```text
$ bash build/build-p0-core-ref.sh                       (before any edit; P0 tree matches the qualified tree)
P0 Core reference built: …/.p0ref/SitkaLab.Core.dll sha256=9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3
exit=0                                                   (00-p0ref-build.log)

$ git status --short                                     (empty)          HEAD b2e4ef8f7ebe19616be84a1cad4384fa1f46953f
$ dotnet --version
8.0.133

$ dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --nologo --no-incremental
    0 Warning(s)
    0 Error(s)                                           exit=0   (11-build-ui-release.log)

$ dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --nologo --no-incremental
    0 Warning(s)
    0 Error(s)                                           exit=0   (12-…)
$ dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll      (run 1 and run 2)
PASS SDW-01 … PASS SDW-13                                 (13 new checks, all PASS)
89/89 passed, 0 failed                                   exit=0   (13-…, 14-…: 76 existing + 13 new)
cmp run1 run2 → byte-identical after masking the runner's random temp scratch-path line   (15-…)

$ dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release --nologo --no-incremental
    0 Warning(s)
    0 Error(s)                                           exit=0   (16-…)
$ dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll
348/348 passed, 0 failed                                 exit=0   (17-…; identical count to MERGE_BASE baseline 01-…)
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
standing deadwood fixture standing-deadwood-fixture checksum 1888ec112b3c370c773c8734ca0dee1fcbd3099dcbc3408817b40bc50d31adde
68 passed, 0 failed                                      exit=0   (26-…)

src/Core/Phase1 changed vs MERGE_BASE: none;  Part 1 engine and tests changed vs MERGE_BASE: none   (27-…)
```

**The nine frozen anchors (9/9 exact, zero drift, Release and Debug):**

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

`tools/check_anchors.py` replicates the 2D gate's G3 stage logic read-only against `build/2d-gate/frozen-anchors.json`.

**Targeted browser check (68 PASS, both 1920×1080 and 1280×720):** the default (Disabled) woodland's Habitat card reads "Not
recorded in this woodland" for all five measures with a "Not recorded" tag, no measured zero and no lifecycle in the payload;
loading the 3-lane fixture (Year 51) through Saved games shows the card's five measure lines exactly equal to the Core read-out;
in the Habitat, Trees and Harvesting lenses one bare snag crown is drawn per standing stem and one log per fallen, still-decaying
stem in the visible lanes (decayed stems never drawn), with decay stages on every glyph and snag/log legend keys; inspector
wording for a snag ("Standing deadwood · Moderate decay", "Died from overcrowding"), a fallen snag (stage, remaining m³, "Snag
fell" year) and a decayed stem ("Decayed into forest floor in year 50"); the stem felled and left in Year 51 shows at once as
fresh fallen deadwood and loses ≈6 % in its first year; after Advance the card shows the new Core figures exactly; Save through
the dialog, a fresh server reloads the identical read-out and card; zero console errors, zero HTTP 5xx, clean server shutdowns,
no horizontal overflow. Screenshots are in `browser-final/`.

**Mutation spot-check** (`mutants/`, on `3c35fa07` + the strengthened SDW-06): eight deliberate defects — deaths decaying in the
year they die, salvaged stems kept, saving the un-reconciled state, no timeline check, "this year" counting every breakdown, storm
stems starting standing, no coverage rule, storm card counting decayed logs — are each caught by at least one SDW test. During one
mutant run the pre-existing two-thread slot test NB1c (Phase1SaveSlots generation race, untouched by this work) failed once under
load; it passed in every other run, including both final runs above.

## Fence proof

`git status --short` is empty at the final tip (all work committed). Outputs below are for the final tip (this handoff
included); `fence-a.txt` and `fence-b.txt` in the evidence folder hold the same lists.

**(a) `git diff --name-only 549d8e3382e37a9ba33bf9d1a73a50314e4f3ad4..HEAD` — 20 files, all inside the allowed paths:**

```text
Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaUiReadout.cs
Tools/MultiRackSitkaP1Lab/src/Core/RngSalts.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/DeadwoodLifecycleFeatureBlockCodec.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/FeatureBlockRegistry.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Codec.cs
Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Format.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Stand.cs
Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs
Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/StandingDeadwoodTests.cs
Tools/MultiRackSitkaP1Lab/tests/Ui/standing-deadwood-part2/drive-chromium.mjs
```

**(b) `git diff --name-only 4c4ae2f4492a92b71eadc6a433c5060a97c9e869..HEAD` — 42 files = Part 1's 22 files (the disclosed
prerequisite: its handoff, 5 engine files, 12 test files, 4 spec files) + the 20 Part 2 files above:**

```text
Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md
Docs/Handoffs/MultiRack-Simulation-20261116/standing-snags-decay/IMPLEMENTATION-HANDOFF-PART1.md
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs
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
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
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

The 22 Part 1 files are byte-identical to `9c9d36ba` (`git diff --name-only 549d8e33..HEAD` lists none of them).

## Evidence

`/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-20261129/` (outside the repository):
`00-p0ref-build.log`, `01-baseline-core-tests-MERGE_BASE.log` (348/348 and both stdout anchors at MERGE_BASE, before any
edit), `10-…`–`27-…` (final verification on `b2e4ef8f`), `browser-final/` (driver logs, screenshots, server/Chromium logs),
`mutants/` (mutation spot-check), `tools/verify.sh`, `tools/check_anchors.py`, `fence-a.txt`, `fence-b.txt`,
`28-final-status.log`.

## Known limitations

- **No player-facing opt-in yet.** The New Woodland creation path is outside this lane's fence (`src/Ui/MultiApi.Woodland.cs`
  `MultiWoodlandNewRequest`/`NewMultiWoodlandAsync`, `src/Ui/MultiSessionHost.cs` `BuildForestMaker`, and
  `src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs` `CreateSession`), so a woodland is enabled only through the Core
  constructor option or by loading a Save v3 file that carries the block (how the browser check runs). Proposed follow-up for
  the owner/integrator: pass a `DeadwoodModelVersion` through `ForestMakerGenerator.CreateSession` and
  `MultiSessionHost.BuildForestMaker`, add `bool StandingDeadwood = false` to `MultiWoodlandNewRequest`, and add a checkbox to
  `dialogs/woodland.js`. Likewise `MultiSessionHost.BuildFreshFromActive` (Money on/off, a fresh Year-0 woodland) rebuilds without it.
- **Salvage and economy are unchanged by design:** salvage still prices the Stage 4 record's original volume, whatever its decay.
  The page no longer offers salvage for a log that has decayed into the forest floor, but `WindthrowWork` (outside the fence)
  would still accept such an order sent directly to the API.
- **Absent block means Disabled.** There is no other saved marker of the opt-in, so a v3 file whose block was removed loads Disabled.
- Per-record `life` adds roughly 80–120 bytes per deadwood record to enabled woodlands' payloads; checked on the 3-lane, 52-year
  fixture (all reads HTTP 200 under budget), not stress-tested on much longer runs.
- Part 1 limits carry over: no species-specific decay rates (species group affects snag fall only); every rate and threshold is
  Part 1 gameplay calibration, not a fitted Irish dataset.

## Not directly verified

- The full 2D gate, `build/2d-gate/selftest.sh`, the full UI sweeps (`tests/ui-smoke-multiarea.sh`, map-first-lenses and the
  other Part 2 browser suites) — **not run**, per the packet. The Habitat lens now lists four slots; the map-first-lenses driver
  checks slot membership with `includes`, so it should be unaffected, but it was not run.
- `tests/Core/NaturalProcesses` (JW-T64) — **not run**; its compile boundary is Part 1's G4 integration prerequisite (a
  `Compile Remove` for `Deadwood/**`), unchanged by this branch.
- Unity, Player builds and Windows — not applicable to this 2D lab and not run.

## Decisions needed

- Owner/Manager: authorise the New Woodland opt-in follow-up above (out-of-fence files), or keep the model available only through
  saves/Core for now.
- Integrator: keep `SNAG-FALL-v1-` before the natural-process tail (as delivered) or append it last and update JW-P2-03.

## Worker assessment

Ready for independent review: **Yes** (G2; G3 for the Save v3 block and the deterministic stream; G4 at integration together with
Part 1). Recommended next step: an independent reviewer (not this thread) checks `b2e4ef8f…` against SPEC-multi-2d-standing-snags-decay-v1,
this handoff and the evidence; the single integrator then combines Part 1 and Part 2 into `integration/2d-sim`, applying Part 1's
NaturalProcesses `Compile Remove`/JW-T64 prerequisite.

INTEGRATION DECISION: Worker assessment only (the canonical decision belongs to the reviewer/integrator) — feat/multi-2d-standing-deadwood-part2-v1 is ready for independent review and, once approved, for the single integrator to merge into integration/2d-sim after Part 1 (9c9d36ba) is combined; it has NOT been merged into integration/2d-sim or main.
