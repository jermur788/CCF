# Independent review: Playable Milestone 4 Part 2 (Jay Acorn Dispersal and 2D Windstorms live wiring)

| Item | Value |
|---|---|
| Candidate | `feat/multi-2d-jay-windstorms-part2-v1` @ `75f781dc05543c3f61c7000eea8639c49bfcc094` (the review branch `review/multi-2d-jay-windstorms-part2-v1` points at the same SHA, checked with `git ls-remote`) |
| Verified implementation commit named in handoff | `ed493eb76071cd6cb57f92c7d3d074a8b60b27cb` (the tip adds only the handoff document) |
| Base | `origin/integration/2d-sim` @ `135b8561b595219b1b54ac547c94ea8d1f371be2` (unchanged; the candidate is not merged into it) |
| Protected main | `origin/main` @ `bdeb6a324acaf4129c10fb0846faac8b64974360` (unchanged on the remote) |
| Date | 2026-11-28 |
| Reviewer | Claude Opus 5.5 (`claude-opus-5-5`), Claude Code harness, independent review sub-agent, default effort |
| Checkout | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-JayWindstorms-P2-Verify-20261128` (detached at the candidate). Read-only: no edits, formatting or commits. Scratch output went to `/tmp/jayrev/` only. |

**Author independence caveat.** All four candidate commits carry the owner's git identity (`jermur788`), and the handoff names no worker model. This session's own Gemini and DeepSeek implementation attempts did not produce this branch. I did not write any of it, and I reviewed it from the diff and the specs without relying on the handoff's conclusions. I cannot independently establish which agent or person wrote it.

## 1. What I re-ran and what I only inspected

**Re-ran on this host.** The SDK was `~/.dotnet/dotnet` **8.0.134**, with `PATH=$HOME/.local/share/vite-plus/bin:$PATH` for node. Logs are in `/tmp/jayrev/`.

| Gate | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln` | exit 0, **0 Warning(s), 0 Error(s)** |
| `SitkaP1.NaturalProcesses.Tests` | **49/49** passed (salvage 11/11, storm 12/12, and the other suites) |
| `SitkaP1.Core.Tests` | **331/331** passed, including all 5 `JW-P2-*` Core tests |
| `Phase1Save.Tests` | **60/60** passed, including both `JW-P2-05` tests and the legacy V2 golden |
| `dotnet build src/Ui/SitkaP1.Ui.csproj` | exit 0, 0 W / 0 E |
| `node build/2d-gate/module-graph.mjs` | **PASS**: 17 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| `tests/ui-smoke-multiarea.sh` (`DOTNET=~/.dotnet/dotnet TMPDIR=/tmp`) | **377 passed, 0 failed**. Z03 (no lab-tree file change) and Z04 (git status unchanged) passed. |
| Frozen anchors | I grepped all 9 `sha256` values in `build/2d-gate/frozen-anchors.json` against my own Core log, and **9/9** appear verbatim: `7e3a2a86…`, `a692a6d5…`, `814e8165…`, `8a926776…`, `c4b670ed…`, `c67edc6b…`, `776a68df…`, `9a99f781…` (the P0 DLL), `93e9abda…`. The V2 golden `c0ea8a46…` is asserted by a passing save test. I did not run the G3 Python script itself. |
| Tree identity, base vs head (`git rev-parse <rev>:<path>`) | Identical: `src/Core/Phase1` (`fe970e3f…`), `src/Ui/wwwroot` (`dabdbd7f…`), `src/Core/NaturalProcesses` (`b52426b8…`), `tests/Core/NaturalProcesses` (`bab25d24…`), `Docs/Project`, `Assets`, `Packages`, `ProjectSettings`, and the Strategic Roadmap blob (`595b269b…`). `src/Ui/multi/map/maplibre` exists in neither tree. |
| Fence (`git diff --name-only base..HEAD` against the allowed prefixes) | All 46 paths are inside `src/Core/MultiArea/`, `src/Core/Saves/`, `src/Core/RngSalts.cs`, `src/Ui/`, `tests/Core.Tests/`, `tests/Phase1.Save.Tests/`, `tests/jay-windstorms-part2-ui/`, `specs/multi-2d-jay-windstorms-v1/` and the jay-windstorms handoff folder. No added line in `src/` mentions birch or alder. |

**Not run (NOT TESTED on this host).**
- **Edge/CDP browser gate.** `tests/jay-windstorms-part2-ui/drive-chromium.mjs` needs Linux Chromium and `/usr/bin/dotnet` (SDK 10 here). I could not use either. The claimed evidence directory `/media/jer/Files/CCF/Verification/Multi-2D-JayWindstorms-Part2-20261128/` is not mounted, so I could not inspect the 42/42 log, screenshots, payload sizes or the 1280×720 layout. I also could not verify the handoff's statement that native Chromium was a "packet-authorized substitution" for Edge, because I do not have the packet text. Section 4 covers this.
- Full `build/2d-gate.sh`, its self-test, Unity, and the P0 rebuild.
- Any negative-tamper probe of the new save block. Writing a probe would mean editing the checkout, so I reviewed the codec by reading it instead.

## 2. Findings

### F-1 (blocking): the pipeline slot change is not recorded against frozen S0-06

**Where.** `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs:114-122` and the deleted `ReservedPhase3DisturbanceStep` (base lines 182-194).

**Evidence.**
- `Steps` changed from `AdultGrowth, ReservedPhase3Disturbance, Deadwood, Regeneration, YearRecord, ReservedPhase2BYearEndSummary` to `Windstorm, AdultGrowth, Deadwood, Regeneration, YearRecord, ReservedPhase2BYearEndSummary`. That changes both membership and order.
- S0-06 (`specs/multi-2d-s0-seam-extraction-v1/spec.md:620`) and `build/2d-gate/s0a-move-table.json:530` (`expectedSteps`) still give the old order.

**My ruling on the substance: authorised.**
- S0 §6.2 (`spec.md:388`) says "The reserved positions are provisional. Phase 3 and Phase 2B decide them in their own specs". It also says the before-Deadwood placement "is a modelling assumption … the Phase 3 spec must confirm it."
- The frozen integrator checklist, item 5 (`frozen-contracts-s0b.md:77`), allows "a reserved slot or a new slot added by reviewed spec amendment".
- The jay spec §5 item 1 and item 8 require the storm "after approved management and before competition/growth". The provisional slot ran after `AdultGrowth`, so it could not meet that requirement. Moving the storm ahead of `AdultGrowth` is the correct reading. Management is executed before `Advance`, so the start-of-year root already reflects committed management.
- The move-proof gate is `gateEnforce: false` on trunk, so no gate fails.
- With StormModel 0, `WindstormStep.Run` returns before any read or draw, so the change has no effect when the feature is off. The 9/9 anchors confirm this.

**Why it is still blocking: the record is missing.**
- The amendment in spec §5.1 describes the ecological order in prose. It does not say that `ReservedPhase3DisturbanceStep` was removed and `WindstormStep` was inserted at index 0.
- It does not confirm or replace the S0 before-Deadwood assumption. Storm deadwood is now written inside `WindstormStep`, and `DeadwoodStep` deliberately skips windthrow deaths (`AnnualPipeline.cs:223`).
- The implementation handoff does not mention the change.
- The brief's ordering check requires any deviation from the S0-06 order to be "explicitly reasoned and recorded, not silently dropped".

**Remedy (documentation only).**
1. Add an explicit item to `specs/multi-2d-jay-windstorms-v1/spec.md` §5.1. It should state the new `Steps` array verbatim and the removal of `ReservedPhase3DisturbanceStep`, cite S0 §6.2 and frozen-contracts item 5 as the authority, and confirm that storm deadwood is written in `WindstormStep`, not in `DeadwoodStep`.
2. Add a "Deviations" line to the Part 2 handoff.
3. Optionally, refresh `expectedSteps` in `s0a-move-table.json` or annotate it as historical, so a later forced `gateEnforce` run does not mislead anyone.

### F-2 (non-blocking): extracted windthrow logs still count as current deadwood in History and the Scots pine readout

**Where.** `src/Core/MultiArea/MultiAreaHistoryQuery.cs:851-865` (`BuildCurrentComparison` reads raw `root.Stage4.Deadwood`) and `src/Core/MultiArea/ScotsPine/ScotsPineReadout.cs:78`.

**Evidence.** Spec §5.1 says an extracted log "remains historical and is excluded from on-site deadwood". The candidate filters extracted IDs in `Stage4ViewOf` (`MultiAreaContinuation.cs:582`), and that covers the canopy readout, the map and ecology, which all take `MultiAreaStage4View`. `TotalCurrentDeadwoodCount` / `TotalCurrentDeadwoodVolumeM3` in History, and the Scots pine deadwood count, still include extracted logs.

**Failure scenario.** Storm, then Sell-extract 2 logs: History's current-deadwood total stays at the pre-extraction value. Simulation state is not affected.

**Remedy.** Exclude `JayWindstorms.ExtractedDeadwoodIds` in both places, and add a Core assertion after the JW-P2-02 extraction.

### F-3 (non-blocking): carried notes R4-01 and R4-02 are neither closed nor dispositioned

**Where.** `src/Core/NaturalProcesses/SalvageAccounting.cs` (R4-01: additions are snapshotted before the existing-stock refusal) and `StormAdapter.ExposureBands` (R4-02: no explicit null guard).

**Evidence.**
- The `src/Core/NaturalProcesses` tree is byte-identical to base. That is consistent with the frozen-engine fence.
- The live wiring does not call `MergeWindthrowDeadwood`.
- The one live `ExposureBands` call (`MultiAreaContinuation.cs:544`) always passes a non-null array.
- So neither residual is reachable from Part 2. However, the Part 2 handoff does not mention either note, and the brief lists both as "carried notes closed".

**Remedy.** Record in the handoff that both remain open low residuals behind the frozen Part 1 fence, unreachable from live wiring, with an owner or follow-up. Alternatively, get explicit owner authorisation to touch the engine.

### F-4 (non-blocking): the new save block has no negative tamper tests

**Where.** `tests/Phase1.Save.Tests/JayWindstormsSaveTests.cs` (two positive tests only).

**Evidence.** By reading `src/Core/Saves/JayWindstormsFeatureBlockCodec.cs`, the fail-closed behaviour looks correct:
- exact member sets via `J.Keys`;
- a re-encode equality check (`:144`, `SaveNotCanonical`);
- refusal of an all-off block (`:102`);
- `LastResolvedStormYear` must equal the saved year (`:57`);
- every windthrow victim needs exactly one deadwood record from a resolved storm year (`:74-77`);
- salvage requires Money (`:84`);
- the block requires a Forest Maker recipe (`SaveV3Codec.cs:226`);
- windthrow deadwood without the block is refused (`SaveV3Codec.cs:270-273`).

None of these paths is exercised by an automated test.

**Remedy.** Add table-driven tamper tests: an unknown member, a reordered member, a wrong `lastResolvedStormYear`, a missing block with windthrow deadwood, an extracted ID that is not windthrow, and an all-off block.

### F-5 (non-blocking): no test covers Fell and salvage sharing one contractor minimum

**Where.** `tests/Core.Tests/JayWindstormsPart2Tests.cs:102-134`.

**Evidence.** The test title says "share one floor", but the plan contains only two salvage orders, with no Fell. In the code (`EconomyQuoteCalculator.cs:224-262`), salvage stems join the same `harvest` list as Fells inside one `fells.Count > 0 || salvage.Count > 0` job, so a single minimum is applied by construction. Spec §5.1 explicitly claims "Fell and extraction in the same plan share one contractor settlement and one minimum", and no test checks it.

**Remedy.** Add one mixed Fell + Sell plan asserting a single `250_000` minimum and two disposition lines.

### F-6 (observation): windthrow and felling openings decay on different schedules

**Where.** `WindstormStep.cs:48` and `:62` versus `MultiAreaContinuation.Commands.Plan.cs:264-275`.

**Evidence.** A felling opening is added at Execute and is read at full strength (1.0) by that year's storm. A windthrow opening is added and then immediately multiplied by 0.794 in the same step, so it is first read the next year at about 0.794. I could not check this against the frozen Unity opening layer. It is a calibration detail, not a spec violation.

**Remedy.** Record the convention in spec §5.1, or decay before adding.

### F-7 (observation): the fallen-log orientation is documented only in code and was not seen rendered

**Where.** `src/Ui/multi/map/renderer-svg.js` (the `rotate(bearing - 90)` comment).

**Evidence.**
- The UI text says "Fallen log icons point in the direction the storm blew towards."
- The bearing is one value per storm year, shared by all logs (no per-tree bearings). That is correct.
- Whether compass 0° renders as map-up depends on the map's v axis, which I could not view.

**Remedy.** The integrator's browser pass should confirm one known bearing visually.

### F-8 (observation): windthrow deaths are counted in one place and not the other

**Where.** `MultiAreaHistoryQuery.cs:773` excludes windthrow deaths from the History natural-death tree list. The canopy summary's cumulative natural deaths (`MultiAreaContinuation.cs:579`) still counts them. This is defensible, since windthrow is reported separately, but the two numbers will differ. Label or align them.

### F-9 (observation): the browser evidence is unverifiable here, and Chromium may not satisfy an Edge requirement

**Where.** The handoff's Verification and Deviations sections.

**Evidence.** I could not inspect the Chromium 156 run (42/42, 267,594 B grouped payload, 525,093 B MA-1 soft-limit fallback). If the packet requires Edge, a Chromium run on Linux is a substitution. The integrator must confirm it against the packet text. The handoff's "packet-authorized" wording is not evidence on its own.

**Remedy.** Either quote the packet clause authorising Chromium, or run an Edge/CDP pass at 1920×1080 and 1280×720 on the Windows host before or immediately after the merge.

## 3. Review checks, by inspection and tests

1. **Zero drift when everything is off.**
   - `WindstormStep` returns at `:20` unless `WindthrowV1`.
   - Jay runs only when the mast is `good` and `JayAcornDispersal` is on (`Phase2Annual.cs:92`).
   - A root with all options off has `JayWindstorms = null` (`MultiAreaContinuation.cs:250`).
   - JW-P2-01/04 asserts zero draws.
   - 9/9 anchors, and `Phase1` is identical to base.
   - **PASS**
2. **Storm once per year.**
   - One woodland-wide `StormAdapter.Resolve` per `Advance`, using the woodland generator seed.
   - `LastResolvedStormYear` is set even in calm years.
   - The save requires `LastResolvedStormYear == EcologicalYear`.
   - `AdvanceYears` (4 years) gives exactly 4 `STORM-OCCURS` draws.
   - Each victim gets one `AnnualDeath("windthrow","uprooted")`, one deadwood record using the Part 1 ID, and one capped opening.
   - `DeadwoodStep` skips windthrow, so no duplicate record is created.
   - **PASS**
3. **Ordering integrity.**
   - Victims are evaluated on the start-of-year roster after management.
   - The light field comes from the pre-storm inputs.
   - Membership changed without an explicit record (F-1).
   - **FAIL (record only)**
4. **Jay conservation.**
   - Candidates are `OAK-<TreeId>` for each positive-potential living oak after adult growth.
   - All diverted candidates leave the ordinary sources.
   - A delivered packet is capped at the withdrawn source's lattice-summed input, so the total cannot rise.
   - Exported candidates contribute nothing.
   - Test `:94` asserts the total cannot exceed the off case.
   - **PASS**
5. **Nearby Oak Woodland.**
   - Off by default, and it requires Jay (`RequireValid`).
   - One edge, defaulting to West.
   - The cap of 4 per 0.64 ha is asserted.
   - Nearby deliveries are accounted separately and do not change the local debit (test `:99`).
   - The source ID comes from the frozen engine.
   - **PASS**
6. **Salvage.**
   - Leave is the default; a Leave choice is not an order.
   - Sell and Keep go through `SetSalvage`, then `Approve` attaches them to `plan.SalvageOrders`.
   - At Execute, `ApplyApproved` requires `ReferenceEquals(plan, root.Approved)` and a matching plan ID and execution key.
   - Settlement is grouped, with revenue only for Sell.
   - `RequireAvailable` guards against `DeadwoodAlreadyExtracted`, before and after save/load.
   - The mixed Fell + salvage minimum is untested (F-5).
   - **PASS**
7. **Save v3.**
   - The block is canonical and fail-closed by code, registered, written only when the feature state exists, and round-trips exact F32 bits.
   - Older saves load as off (tested).
   - Budget sizes: the coordinator reproduced them in the smoke run; I did not measure them separately beyond my own 377/377 smoke pass.
   - Tamper tests are missing (F-4).
   - **PASS**
8. **Carried notes.** See the table in section 4.
9. **UI.**
   - Readouts exist in the Regeneration, Harvesting and Habitat lens slots.
   - History groups storm and mast outcomes in one "Windstorms and oak mast" card, plus a salvage summary.
   - Exposure is shown as Stable / Watch / Exposed counts.
   - There is one bearing per storm year.
   - The teaching note dates Darragh and Eowyn and explicitly makes no market claim.
   - No `[C]`, `[E]`, `[ENG]` or `[OWNER]` tags appear in live strings, and no birch or alder text was added.
   - The module graph passes and the smoke run passes.
   - The no-4th-column check at 1280×720, dark theme and rendered glyphs are **NOT TESTED** here.
10. **Fence.** Clean, as listed in section 1. Not merged. Main untouched. **PASS**

## 4. Packet items and carried notes

| Item | Result | Basis |
|---|---|---|
| JW-P2-01 AnnualPipeline wiring (storm, victims, opening, jay debit, delivered through ordinary establishment) | **PASS** (behaviour) / **FAIL** (S0-06 record, F-1) | code and Core tests |
| JW-P2-02 continuation state, Work Plan salvage, grouped settlement | **PASS** | code; JW-P2-02; save round-trip |
| JW-P2-03 six frozen salts registered, prefix-free | **PASS** | `RngSalts.cs` diff; JW-P2-03; existing RngSalts tests 331/331 |
| JW-P2-04 Forest Maker options, all off and StormModel 0 by default | **PASS** | `ForestMakerRecipe`/`MultiApi.Woodland` diff; JW-P2-01/04 |
| JW-P2-05 Save v3 persistence and old-save defaults | **PASS** (tamper paths inspected only, F-4) | Save tests 60/60 |
| JW-P2-06 `/multi` readouts, glyph, explanations, salvage choices, teaching note | **PASS** by code and 377/377 smoke; rendered layout **NOT TESTED** | inspection |
| Edge browser gate (1920×1080, 1280×720) | **NOT TESTED** | not runnable here; evidence not mounted (F-9) |
| Zero-drift anchors 9/9, Phase1 tree identical, V2 golden | **PASS** | re-run |
| Fence and protected main | **PASS** | re-run |
| R4-01 (additions snapshot ordering) | **FAIL** (not closed, not dispositioned; unreachable from live wiring) | F-3 |
| R4-02 (explicit null guard) | **FAIL** (not closed, not dispositioned; live caller never passes null) | F-3 |
| R1-07 (bearing precision) | **PASS**: exact `(float)(u*360.0)` as F32 bits, documented in spec §5.1, round-trip bit-tested | |
| R1-08 (no market claim, no tags) | **PASS** | |
| R1-09 (candidate derivation and debit, year guard, authoritative salvage approval) | **PASS** | |

**Handoff claims I could not reproduce:**
- the Chromium 42/42 run;
- the payload figures 267,594 B and 525,093 B (the smoke harness passed for me, but I did not extract these figures);
- the external evidence files;
- SDK 8.0.133 (I used 8.0.134).

Everything else numeric reproduced.

## 5. Integration conditions

1. Fix F-1 on the feature branch with a documentation-only commit (spec §5.1 slot record and a handoff deviation line), then run a focused delta re-review of that commit.
2. In the same repair, preferably: fix F-2, disposition R4-01/R4-02 in the handoff (F-3), and add the F-4 and F-5 tests. If the coordinator accepts them as follow-ups instead, record them in `active-tasks` or the handoff.
3. Resolve F-9: quote the packet's Chromium authorisation, or run the Edge/CDP pass at both viewports on the Windows host.
4. A single integrator merges `--no-ff` into `integration/2d-sim` only, never `main`. After the merge, re-run the solution build, the NaturalProcesses, Core and Phase1Save suites, the 9 anchors, `module-graph.mjs` and `ui-smoke-multiarea.sh` on the merge commit.

INTEGRATION DECISION: NEEDS CHANGES
