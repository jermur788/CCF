# Independent Review — Jay Acorn Dispersal and 2D Windstorms, Part 2 (live wiring)

- **Task** MULTI-2D-JAY-WINDSTORMS-P2-20261128
- **Reviewer** Claude Opus 5.5 (independent, read-only; did not author Part 2)
- **Candidate** `feat/multi-2d-jay-windstorms-part2-v1` at `75f781dc05543c3f61c7000eea8639c49bfcc094` (code candidate `ed493eb76071cd6cb57f92c7d3d074a8b60b27cb`; the tip adds only the handoff)
- **Base** `135b8561b595219b1b54ac547c94ea8d1f371be2`
- **Protected `origin/main`** `bdeb6a324acaf4129c10fb0846faac8b64974360` (observed unchanged by `git ls-remote`)
- **Unity** NOT RUN (out of scope for this lab task)

## INTEGRATION DECISION: APPROVE WITH NITS

No blocking defects were found. The storm runs once per year, the jay seed debit holds, salvage is gated by the approved Work Plan, and Save v3 round-trips, all on independent re-runs and reviewer probes. The nits below are presentation and documentation consistency issues. The most visible one is N-1, which an integrator should fix or ticket. None of them changes simulation state.

## Blocking findings

None.

## Non-blocking findings (nits)

**N-1. History "Natural deaths" counts windthrow victims, but the death IDs and the alert leave them out.**
`src/Core/MultiArea/AnnualPipeline.cs:173` prepends windthrow deaths to the area report's `Deaths`. `MultiAreaHistoryQuery.cs:772` publishes `NaturalDeathCount = NaturalDeaths.Count` (windthrow included), while the adjacent `NaturalDeathTreeIds` filters windthrow out. `src/Ui/multi/api.js:473` filters windthrow out of the mortality alert. Evidence: `browser/1920x1080-fresh-history.png` shows Year 0→1 natural deaths of 9 + 11 = 20. In the same frame the alert says "8 natural deaths (Lane A: 1, Lane B: 7)" and the storm row says "12 fallen stems" (20 = 8 + 12). The lane cards ("Deaths 9/yr") and `MultiAreaContinuation.cs:579` (cumulative) also include windthrow. No ecology is double-counted, but `NaturalDeathCount` no longer equals the length of `NaturalDeathTreeIds`, and players see three different death totals. Pick one convention: either exclude windthrow from the count, or include it and label it ("20 deaths, 12 windthrow").

**N-2. The legend still says fallen logs are schematic.** `src/Ui/multi/multi.html:601` reads "Fallen logs: direction schematic, not simulated", and the symbol comment at `:367` says the same. Windthrown logs now carry the shared storm bearing, so the legend should qualify this, for example "windthrown logs point the way the storm blew; other logs are schematic".

**N-3. The S0 step-list record was not updated.** `AnnualPipeline.cs:116` inserts `WindstormStep` before `AdultGrowthStep` and deletes `ReservedPhase3DisturbanceStep`. This is allowed, because S0 spec §6.2 makes the reserved positions provisional and assigns them to the Phase 3 spec. The move-proof table also has `gateEnforce: false`. However, `build/2d-gate/s0a-move-table.json:530` still lists the old `expectedSteps`. This spec's §5.1 records the storm placement but never says it retires the reserved Phase 3 slot or moves disturbance before adult growth. One sentence in spec §5.1 would close this.

**N-4. Stale documentation.** `specs/multi-2d-jay-windstorms-v1/plan.md:4` still says "Part 2 QUEUED behind Playable Milestone 1", and its branch line names the Part 1 engine branch. `src/Core/Saves/SaveV3Format.cs:35` inserts `JayWindstormsBlockKey` between the Scots pine XML doc comment and `ScotsPineBlockKey`, so that comment now documents the wrong constant.

**N-5. The survey-mode refusal for salvage uses generic text.** `api/multi/salvage/set` (`MultiRoutes.cs:146`) is a POST outside `InspectionAllowedPosts`, so the existing default-deny admission check refuses it. `MultiCommandAsync` also re-checks under the lock, so survey mode cannot mutate state through this route. There is no entry in `InspectionRefusedActionNames` (`MultiWoodlandInspection.cs:54`), so the message reads "This change is not available…". A Year-0 survey also cannot contain windthrow deadwood. **I judge the handoff's NOT TESTED survey-mode gap not material.**

**N-6. Test coverage relies on reviewer probes.** The candidate's own tests do not prove three things: (a) resume parity, meaning save, load and continue equals an uninterrupted run; (b) a Fell and a salvage order sharing one contractor minimum (JW-P2-02 covers only Sell plus Keep salvage); (c) Scots pine plus windthrow deadwood-ID remapping through the V2 projection. All three passed in my probes (below). I recommend adopting them as permanent tests.

**N-7. Observations for the owner (no change requested in this task).**
- Spec §5.1 makes each positive-potential mature oak one candidate `OAK-<TreeId>` that carries its whole ordinary seed potential. A diverted tree therefore moves its entire crop as one packet to one destination cell, capped at its withdrawn input. The debit holds, but at most `cap` whole trees are relocated as point packets, which is coarse. This is a recorded [ENG] simplification, not established ecology.
- Stage 4 deadwood carries no decay (`Stage4Models.cs:149`). A windthrown stem can therefore be salvaged decades later at full graded price. This is consistent with the locked multiplier of 1.00, but it is a realism gap worth a later decision.
- The handoff's other NOT TESTED items are an enabled full-size or multi-decade woodland in the browser, and Edge (Chromium substitution). Neither is material to integration. Probe 5 below covers a 0.64 ha, 5-lane woodland over 26 years with storms at the Core level. The Chromium substitution was authorised by the packet.

## Verified areas (no defect found)

- **Pipeline placement.** `WindstormStep` runs after management, which is committed by Execute before Advance. It runs before adult growth, on `WorkingAreas`. It rebuilds the CrownModel woodland only when there are victims. `AdultGrowthStep` consumes the storm-adjusted roster, restores the pre-storm `Before` summary, and clears crop marks on windthrown trees through the existing living-ID filter. `DeadwoodStep` skips windthrow deaths, so each victim gets exactly one Part 1 `DW-WINDTHROW-<year>-<TreeId>` record.
- **Storm.** One `StormAdapter.Resolve` call per destination year runs with `LastResolvedStormYear`. Decode enforces `LastResolvedStormYear == EcologicalYear`, so a reload cannot re-roll a year. Openings use cap 2 and a three-year half-life, which match frozen Unity (`ForestEcologyController.cs:18,1790`). Storm Model 0 returns before any draw.
- **Jay.** Diversion runs only on the existing `good` oak mast with Jay ON. Diverted sources (delivered or exported) leave `OrdinarySources`. Delivered seed is `min(potential, withdrawn lattice budget)`. Nearby input is separate. There is no microsite or browse modifier, because delivered seed enters `RequestedEstablishment` like ordinary rain.
- **Salvage.** `SetSalvage` refuses while a plan is approved, and refuses unknown, extracted or non-windthrow IDs. Extraction happens only through `ExecuteApproved` → `WindthrowWork.ApplyApproved`, which checks `ReferenceEquals(plan, root.Approved)` and the plan/execution key. Settlement is the existing grouped D-062 harvest job with one floor. Keep credits retained volume and earns zero revenue. Replays return the original receipt. Extracted IDs are excluded from the active deadwood view.
- **Save v3.** The bearing is stored as the exact F32 bits of `(float)(u*360.0)`. The block is canonical and strictly keyed. Old saves load with Off / Storm Model 0. `src/Core/Phase1/**`, `src/Core/NaturalProcesses/**` and `tests/Core/NaturalProcesses/**` are byte-identical to base (empty diff).
- **UI.** The glyph rotation `rotate(bearing − 90)` is correct for the U-east/V-south map frame. No `[C]`/`[E]` tags were added. There is one module script tag. The module graph is acyclic with 17 modules. The History event table has three columns.

## Checks run by the reviewer

All runs used the review worktree at `75f781dc`, from `Tools/MultiRackSitkaP1Lab`, with `/usr/bin/dotnet` 8.0.133. The `.p0ref/SitkaLab.Core.dll` SHA-256 was `9a99f781…34b3`.

| Check | Result |
|---|---|
| `/usr/bin/dotnet build MultiRackSitkaP1Lab.sln` | 0 warnings, 0 errors |
| `dotnet run --project tests/Core/NaturalProcesses/SitkaP1.NaturalProcesses.Tests.csproj` | 49/49 passed |
| `dotnet run --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 331/331 passed (includes the anchor pins) |
| `dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 60/60 passed |
| `node build/2d-gate/module-graph.mjs` | PASS, 17 modules, acyclic, 1 module script tag |
| `git diff --stat 135b8561..75f781dc -- src/Core/Phase1 src/Core/NaturalProcesses tests/Core/NaturalProcesses` | empty |
| `git ls-remote` | feature = review = `75f781dc`; main = `bdeb6a32` |
| Reviewer probes: a disposable `git archive` copy in `/tmp/jw2probe`, extra test file, `PROBE_ONLY=1`; never committed | 5/5 PASS, below |

The reviewer probes:

1. Save at Year 2, reload, then advance 8 years on both. The digests match: every tree's height and DBH bits, death cause and year, deadwood IDs, latest storm, mast and exposure.
2. One plan with a Fell (LeaveAsDeadwood), a Fell (Sell) and a windthrow Sell gives 3 stem lines and one contractor charge of 250,000 at the 250,000 floor. Save and load with mixed windthrow and sequential deadwood IDs, then resume for 5 years: digests match.
3. A salvage-only approved plan reloads as 1 draft. It re-approves, executes, sells (revenue > 0), and extracts once.
4. Seeds 311, 312 and 9001 give different storm histories over 40 years. Jay ON with Storm Model 0 makes 16 jay draws and zero STORM or WINDTHROW draws over 15 years.
5. The Scots pine two-zone woodland (custom seed 311, Jay plus storms, Money) at Year 26 has 433 deadwood records: 177 windthrow and 256 other, including pine. Save, reload and 3 more years give equal digests.

I also read the implementer's evidence: `browser.log` (42/42), `ui-smoke.log` (377/377), `frozen-anchors.log` (9/9), and the 1280×720 Habitat and 1920×1080 History screenshots.

I did not run the full `2d-gate.sh`, its self-test, the UI smoke suite or Chromium myself; I relied on the implementer's recorded evidence for those. Edge was not run.
