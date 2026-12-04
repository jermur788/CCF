# TASK PACKET — Scenario 2 Working Mixed Forest, Part 1 (preset & pocket generator)

## Routing

| Field | Value |
|---|---|
| Manager / coordinator | DeepSeek V4.1 Flash (read-only coordination) |
| Primary builder | Claude Opus 5.5, effort `high` (T3 `claudeAgent`) |
| Independent reviewer | separate fresh read-only thread (not this builder) |
| Repository | `https://github.com/jermur788/CCF` |
| Worktree | `/media/jer/Files/CCF-Multi-2D-Scenario2-MixedForest-20261204` |
| Branch | `feat/multi-2d-scenario2-mixed-forest-core-v1` |
| Base | `origin/integration/2d-sim` = `d3e8ec8602fc0428ffbe481739a09cec23a20377` |
| Current tip | `9412e039` — two ported, already-reviewed commits on top of base |
| Verification tier | Core-only (browser/UI tier explicitly excluded by the packet) |
| Task class | Approved bounded implementation packet (design defaults pre-settled by owner) |

## Why this branch already has code

The owner approved reusing the earlier Part 1 implementation
(`feat/multi-2d-scenario2-mixed-forest-core-20261202-v1`, independent review
**APPROVED WITH NON-BLOCKING FINDINGS**). Its only red gate was a pre-existing
`#area-switch` UI-smoke drift at base, which this packet explicitly excludes.
The two implementation commits were cherry-picked onto current `d3e8ec8`:

- `c017fe3a` feat(2d-sim): working-mixed-forest-v1 preset and pocket generator
- `9412e039` test(2d-sim): Scenario 2 suite (S2-01..S2-08)

You are finishing and re-qualifying that work. Do not rewrite it from scratch.

## Objective

Deliver the pure-.NET **Scenario 2 — Working Mixed Forest** stand preset and
spatial-pocket generator inside the shared forestry engine, with **zero UI or
2.5D file overlap**, fully verified on the current 2D trunk base.

## Authorised write fence (exact)

Allowed:

- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Scenarios/**`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/**` — **additive preset registration only**; every existing preset must stay byte-identical
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/SiteMoistureSetting.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/ScotsPineReadout.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core/Scenario2/**`
- `Docs/Handoffs/MultiRack-Simulation-20261204/scenario2-working-mixed-forest/**`
- Port cleanup only: delete `tests/Core.Tests/Scenario2Tests.cs` and restore the single `Scenario2Tests.Register();` line in `tests/Core.Tests/Program.cs` to base. No other change to `tests/Core.Tests/**`.

The two `ScotsPine/` files are an owner-approved, two-file widening: the 25 % dry
ridge needs a real `SiteMoistureMode`, and `Scenarios/**` cannot add an enum mode.

Forbidden:

- `src/Ui/**`, `map/view25d/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**`
- `origin/main`, `integration/2d-sim` (no merge), any other worktree or branch
- `.sln`, `global.json`, `build/**`, `.p0ref/**`, `Docs/Project/**`
- Any pre-existing preset, mode, test assertion, or frozen anchor
- Any shared save/engine behaviour change (see S2-06 below)

Before finishing, `git diff --name-status d3e8ec8...HEAD` must contain only
paths in the fence.

## Pre-settled design (do not redesign)

1. Preset `working-mixed-forest-v1`, display `"Scenario 2 — Working Mixed Forest"`.
2. `60 m × 80 m` (`0.48 ha`), `3` equal parallel `20 m × 80 m` racks; open
   grassland perimeter; touching racks interact for Hegyi competition, shading
   and seed rain.
3. Seed `20261202`, start age `30`, `1,500` stems/ha (`720` living stems).
4. Species shares: Sitka `50 %`, Scots pine `20 %`, sessile oak `15 %`,
   European beech `15 %`, tolerance **±3 percentage points** each.
5. Pockets: pine aligned to the `DryFreeDraining` ridge (25 % of area), oak and
   beech on `FreshMoistMineral` (75 %), Sitka matrix across all racks.
6. Switches: economy on, standing deadwood on, browse `0.25`, jay acorn
   dispersal on, storm model `0`.
7. Version 3 save contract; no schema change; 6-species state round-trips.
8. Zero drift: existing growth, mortality and deadwood rules verbatim.

## Known defect you must resolve (S2-06)

On the old base the suite's "re-saving the restored woodland gives identical
bytes" passed by luck. On `d3e8ec8` it fails intermittently (~1 run in 4):

```
FAIL S2-06 ... assertion failed: re-saving the restored woodland gives identical bytes
```

Root cause: `MultiAreaContinuation.CaptureSaveBytes` writes
`new Phase1SaveHeader(label, Phase1SaveHeader.FormatUtc(DateTime.UtcNow), ...)`.
Two captures can straddle a clock tick, so full-file byte equality is **not** a
valid invariant of the save format.

Required resolution, inside `tests/Core/Scenario2/**` only:

- Assert canonical/semantic determinism instead of raw header bytes: equal
  decoded blocks/canonical JSON, equal state fingerprint, equal restored
  options, and identical two-year continuation.
- Document the reason in the test and the handoff.
- Do **not** change shared save code, and do **not** weaken any pre-existing test.
- Run the new suite at least 5 times in separate processes to prove stability.

## Test layout (required change)

The packet wants the suite under `tests/Core/Scenario2/**`, matching the
existing standalone convention (`tests/Core/BirchAlder`, `tests/Core/Corridors`,
…). Those projects are **not** in `MultiRackSitkaP1Lab.sln`.

- Create `tests/Core/Scenario2/SitkaP1.Scenario2.Tests.csproj` + runner,
  referencing `../../src/Core/SitkaP1.Core.csproj`.
- Move/adapt the eight S2 tests there; keep S2-01..S2-08 intent.
- Remove the suite from `tests/Core.Tests/` so that project returns to its exact
  base composition.
- Do not add the new project to the `.sln`.

## Verification gates (all must be run and reported)

Toolchain: `export DOTNET_ROOT=/home/jer/.dotnet; export PATH=/home/jer/.dotnet:$PATH`.
`global.json` pins `8.0.133`; .NET 10 must not be selected. `.p0ref` is seeded and
must keep SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

1. `dotnet build MultiRackSitkaP1Lab.sln -c Debug --disable-build-servers` → 0 warnings, 0 errors.
2. `dotnet build tests/Core/Scenario2/SitkaP1.Scenario2.Tests.csproj -c Debug --disable-build-servers` → 0/0.
3. `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Debug --disable-build-servers` → 0/0.
4. Run `tests/Core.Tests/bin/Debug/net8.0/SitkaP1.Core.Tests.dll` → all pass, count equals base.
5. Run `tests/Phase1.Save.Tests/bin/Debug/net8.0/Phase1Save.Tests.dll` → all pass.
6. Run the new Scenario2 suite twice, diff deterministic output; then ≥5 total runs, all pass.
7. Frozen anchors 1–9 with zero drift: Core.Tests source-pin tests +
   `.p0ref` hash + S2-08 pre-existing preset hash comparison.
8. Targeted evidence for: deterministic generation, 3-rack geometry, species
   shares within ±3 pp, clustering vs shuffled control, V3 save round-trip,
   30-year stability.
9. `git diff --name-status d3e8ec8...HEAD` inside the fence only.

Do **not** run the full `build/2d-gate.sh`: its G2 includes the UI smoke this
packet excludes, and it halts the later stages. Report the UI/browser tier as
`NOT TESTED — excluded by packet`.

## Stop and report if

- you need a path outside the fence;
- a pre-existing preset, test or anchor would change;
- the 25/75 site cannot be preserved without further shared-code edits;
- S2-06 needs a shared save change;
- a gate fails beyond one bounded repair attempt.

## Deliverables

- Committed, pushed `feat/multi-2d-scenario2-mixed-forest-core-v1`.
- `BUILDER-RESULT.md` in the handoff folder with exact HEAD, files changed,
  commands run, PASS/FAIL/NOT TESTED per gate, the S2-06 root cause and fix,
  determinism hashes, and the frozen-anchor result.
- Standard worker handoff fields (what changed, verification, remaining gates,
  known limitations, decisions needed).

Do not create the review branch, do not merge, and do not push to
`integration/2d-sim`.
