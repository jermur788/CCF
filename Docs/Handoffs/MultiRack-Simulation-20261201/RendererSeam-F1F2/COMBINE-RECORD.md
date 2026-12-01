# COMBINE RECORD — MULTI-2D-RENDERER-SEAM-F1F2 (2.5D seam cleanup + crown record)

- **Task class:** Integration (G4) — single-integrator combine
- **Role:** Integrator (this record is the only code change; no re-review, no "improvements")
- **Date:** 2026-12-01
- **State:** `INTEGRATED` (branch merge only) · `NOT VERIFIED IN UNITY` · `NOT ACCEPTED`

## Merged sources

| # | Source SHA | Subject |
|---|---|---|
| 1 | `519e33af8cf8a60b4142e73fa733fc343c505b7a` | `feat/multi-2d-renderer-seam-f1f2-v1` — F-1/F-2 follow-up (complete read-only `MapFrame`, controller-owned shared state, `CAMERA_CHANGE` map intent) |
| 2 | `50a4f87cae019250fa54b49444c49ef6c42285bb` | `docs/2d-crownui-combine-record` — crown UI combine record (one docs file) |

- **Pre-merge base:** `901a8b3f525159fa78da5daa7f762c6a0a646944` (`origin/integration/2d-sim`)
- **Merge commits:** `243cf53d9f238f590c0cc0a8a9b98614aee43d1c` (feature, `--no-ff`), `8b3081d37603c61260819d0d85bdbc6f74c15af2` (docs, `--no-ff`)
- Both merges were performed by SHA, `--no-ff`, clean (`ort` strategy, no conflict). `merge-tree` dry-run of the feature merge reported no conflict markers and no `changed in both` entries.

## Owner waiver (recorded, non-blocking)

Per the Project Owner's direct instruction dated 2026-12-01 ("MANAGER GO-AHEAD — SINGLE-INTEGRATOR COMBINE"), findings **R-1** (deep-copy/freeze of nested geometry arrays in `MapFrame`) and **R-2** (extra F-2 smoke assertions) from `FOLLOWUP-F1F2-REVIEW.md` (`6c5f1c03`) are **waived as non-blocking**, and `519e33af` is **accepted for integration as-is**. No deep clone was implemented and no assertions were added. The `NEEDS CHANGES` verdict is deliberately not treated as a blocker (render cost).

## Verification

All commands run on the integration lane `/media/jer/Files/CCF-Integration-2d-sim` (ext4), branch `integration/2d-sim`.

| # | Check | Result | Exit code |
|---|---|---|---|
| 1 | `./build/build-p0-core-ref.sh` | PASS — `SitkaLab.Core.dll` sha256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | 0 |
| 2 | `dotnet --version` | `8.0.133` (global.json pins; SDK 10 never used) | 0 |
| 3 | `dotnet build MultiRackSitkaP1Lab.sln --nologo` | Build succeeded — 0 Warning(s), 0 Error(s) | 0 |
| 4 | `dotnet build src/Ui/SitkaP1.Ui.csproj --nologo` | Build succeeded — 0 Warning(s), 0 Error(s) | 0 |
| 5 | Core.Tests (`SitkaP1.Core.Tests.dll`) | **375/375 passed, 0 failed** (incl. elevation E-01..E-03) | 0 |
| 6 | Phase1.Save.Tests (`dotnet run`) | **104/104 passed, 0 failed** (see NB1c note below) | 0 |
| 7 | `node build/2d-gate/module-graph.mjs` | **PASS — 26 modules, acyclic**, all reachable from main.js, 1 module script tag | 0 |
| 8 | `ui-smoke-multiarea.sh` (DOTNET=/usr/bin/dotnet) | **OVERALL: PASS (377 passed, 0 failed)** | 0 |
| 9 | Frozen anchors (9) + `v2Golden` + `wwwrootTreeId` | **All verified** (verbatim below) | 0 |
| 10 | Forbidden-path guard | **NONE** (verbatim below) | 0 |
| 11 | `tests/s0c-parity/run-parity-edge.sh` | **NOT TESTED** — requires installed Microsoft Edge on a Windows/WSL2 host; this is native Linux ext4, no Edge binary, not WSL | n/a |

### NB1c flake (owner-acknowledged, non-blocking)

`Phase1.Save.Tests` was run three times total. The required §3 run **passed 104/104**. Two subsequent redundant re-runs (performed only to capture a log file for the `v2Golden` anchor check) each hit the pre-existing, owner-acknowledged `NB1c` thread-ordering flake:

- Run 1 (required §3 gate run): **104/104 passed, 0 failed** — exit 0.
- Run 2 (redundant capture): **103/104 passed, 1 failed** — `FAIL NB1c: a generation read and written inside the slot scope is unique per save — the second save carries the next generation after the first: expected 1, got 3`
- Run 3 (redundant capture): **103/104 passed, 1 failed** — identical `NB1c` failure text.

This is the documented root cause: *order-dependent fixture generations in an untouched test*. The combine's diff touches **no** files under `tests/Phase1.Save.Tests/` (confirmed by the forbidden-path guard and the `901a8b3f..HEAD` diff). The `golden` case passed in every run. The required gate result stands: **104/104 PASS**.

### Frozen anchors — verbatim

All 9 baselines in `build/2d-gate/frozen-anchors.json` plus `v2Golden` and `wwwrootTreeId` verified unchanged (mechanism: `2d-gate.sh` stages G3/G4/G7 logic reproduced faithfully):

```
anchor 1  [Single-area Model 0]                 source-pin        7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece -> OK
anchor 2  [Multi-area 0/0/0/0]                  source-pin        a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d -> OK
anchor 3  [Multi-area 0/0/1/0 (Crown C2)]       source-pin        814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287 -> OK
anchor 4  [Stage 4 1/1/1/0]                     source-pin        8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb -> OK
anchor 5  [Stage 5 1/1/1/1]                     source-pin        c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35 -> OK
anchor 6  [Stage 5 5.0 m purity]                source-pin        c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8 -> OK
anchor 7  [Phase 2 Q6 (1/1/1/1/1 vs 1/1/1/1/0)] core-stdout-pair  776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d (both) -> OK
anchor 8  [P0 Core binary .p0ref/SitkaLab.Core.dll] dll+source-pin 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3 -> OK
anchor 9  [MA-1-MIXED 30-year fingerprint]      core-stdout-single 93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f -> OK
v2Golden: PinnedFileSha256=c0ea8a460d9ebee53dc6e2f03bd88c72032d2916fa9614f1fc370532b5b7bee7,
          PinnedEmbeddedChecksum=9629ac1648fabd85702fc4105075cebe9f69e884a816edcce4c441a3866c9086,
          byteLength=24703, SchemaVersion=2 -> OK
wwwrootTreeId: actual=dabdbd7fa07cd01148af14464c45ceea02548378 == pin=dabdbd7fa07cd01148af14464c45ceea02548378 -> OK
```

### Forbidden-path guard — verbatim

```
git diff --name-only 901a8b3f..HEAD | grep -E '^(Assets/|Packages/|ProjectSettings/|Docs/Project/|Tools/MultiRackSitkaLab/)|src/Core/Phase1/|src/Ui/wwwroot/|fixtures/|2D_Simulator_Strategic_Roadmap'
NONE
```

The `901a8b3f..HEAD` diff is confined to `Tools/MultiRackSitkaP1Lab/` (not the forbidden `Tools/MultiRackSitkaLab/`), `Docs/Handoffs/`, and `specs/multi-2d-renderer-seam-v1/`. `2D_Simulator_Strategic_Roadmap.md`, `src/Core/Phase1/`, `src/Ui/wwwroot/`, `fixtures/`, `Assets/`, `Packages/`, `ProjectSettings/` are untouched by this combine.

## Not run

- `selftest.sh` — out of scope for this combine (per packet §3 "Skip").
- All Unity runs — no Unity in scope (`UNITY REQUIRED: No`).
- Unrelated legacy browser sweeps — skipped.
- `tests/s0c-parity/run-parity-edge.sh` — NOT TESTED (no Windows/WSL Edge host on this lane).

## Remote state

- `origin/main` **unchanged** at `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified via `git rev-parse origin/main` after fetch and again at handoff).

## Model / effort provenance

- **Requested:** `T3 Code / codex / gpt-6.2-sol / reasoningEffort=high` (packet ROUTING)
- **Selected:** `UNKNOWN` (orchestrator selection not observed by this process)
- **Resolved:** `opencode-go/deepseek-v4-pro` (harness runtime identity)
- **Executed:** `opencode-go/deepseek-v4-pro` / effort `UNKNOWN` (no per-turn executed reasoning-effort telemetry exposed)
