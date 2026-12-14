# Multi 2D playtest tidy and regression tests

Implemented on `fix/multi-2d-playtest-tidy-and-tests-20261214` from clean base `11d7467fe5ff89c5af345b418d0a4a2e293ddc67`. Implementation commit `985301a2a3c09bc9058b81ebcffbca0e1a5ae403`. Independent review and integration remain pending.

## Behaviour and scope

- The shared tutorial start function switches off Crop and Habitat candidates when requesting the camera reset. Scenario 1 Replay waits for the fresh starter session before applying either change.
- Cancel in the unsaved progress prompt invokes a store hook that clears the runner's private pending replay. This keeps the module graph acyclic. Cancel leaves progress and the current view intact.
- The candidate tests drive forward and reverse wrapping for both filters in one rack and exercise Q and E through the shortcut handlers.
- Clarity tests compare floor rings with STAND_INSPECTION_RING_LEGEND and check rival link opacity, dashes and tag dials. Further obsolete expectations surfaced after the initial failure. The suite now uses projected hulls and fixed adapter click points, checks cross-rack selection, and accounts for the removed top wire and the Crop switch. The current packed mature Sitka has one crown primitive with 20,674 triangles. The original click and minimum 100 overlapping rays remain, with an expanded grid. All 4,000 random pointers use the full model. The ray comparison found zero lost or wrong hits.
- The new tests use a stub at the starter request boundary and exercise the real Cancel handler and deferred session check. All four failed in a diagnostic run with both fixes removed in memory, then passed with the fixes present.

## Commands and results

Run from Tools/MultiRackSitkaP1Lab with the real Linux Node 26.15.0 executable and default heap. The SDK selected by global.json was 8.0.133.

```sh
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
export NODE_OPTIONS=--no-warnings
node build/2d-gate/module-graph.mjs
node tests/candidate-cycling/candidate-cycling.test.mjs
node tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs
node tests/playtest-tidy/tutorial-restart.test.mjs
node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
node tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs
node tests/woodland-builder-parity-unlock/unlock-parity.test.mjs
sha256sum .p0ref/SitkaLab.Core.dll
```

Release succeeded with zero warnings and errors. The graph contained 46 reachable modules, no cycles and one module script. All six suites passed, respectively 76, 44, 4, 21, 3 and 21 checks.

The pinned reference was absent. Only the DLL was copied, mode 0444. Source, copy and final SHA-256 matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The reference builder was never run. Base-relative name and whitespace checks and added-line privacy audit covered the feature diff. No server was started and protected ports were left alone.

No browser or Unity playtest was performed. Core.Tests, Phase1Save.Tests, view25d-slice, selftest.sh and full 2d-gate.sh were excluded. No map, engine, generated UI or asset changes.

## Routing

The latest owner decision supersedes the original coordinator request for Opus 5.5 medium and the conflicting Step 1 builder request for Opus 5.5 high. Each cell records model and effort.

| Role | Requested | Selected | Resolved | Executed | T3 thread ID |
| --- | --- | --- | --- | --- | --- |
| Read-only coordinator | GPT-6.3 Astra medium | GPT-6.3 Astra medium | GPT-6.3 Astra medium | GPT-6.3 Astra, medium configured, execution effort unavailable separately | `8cdd1505-1c6f-4816-b573-165454e4ccad` |
| Builder | GPT-6.3 Astra medium | GPT-6.3 Astra medium | GPT-6.3 Astra medium | GPT-6.3 Astra medium | `thread:delegated-task:command%3Amcp%3A3f0d2403-7fab-47c0-9f52-f590f83799ba%3Adelegate-task%3A6e1fa236-2b22-459d-8919-09ffc6317ae6` |
| Independent reviewer | GPT-6.2 Sol high | Pending | Pending | Pending | Pending |

The routing ledger records the evidence for each role. Review is reserved for a separate thread.
