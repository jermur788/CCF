# Multi 2D playtest tidy and regression tests

Implemented on `fix/multi-2d-playtest-tidy-and-tests-20261214` from clean base `11d7467fe5ff89c5af345b418d0a4a2e293ddc67`. Implementation commit `985301a2a3c09bc9058b81ebcffbca0e1a5ae403`. The independent review decision follows below.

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
| Independent reviewer | GPT-6.2 Sol high | GPT-6.2 Sol high | GPT-6.2 Sol high | GPT-6.2 Sol high | `thread:delegated-task:command%3Amcp%3A3f0d2403-7fab-47c0-9f52-f590f83799ba%3Adelegate-task%3A964489b7-a867-4481-8bf8-bb77afeba02d` |

The routing ledger records the evidence for each role. The coordinator dispatch, inherited provider settings and active Codex runtime metadata confirm the independent reviewer routing.

## Independent review

Base SHA `11d7467fe5ff89c5af345b418d0a4a2e293ddc67`. Review scope covers the exact feature head and the packet's offline gates. The review branch is based directly on that feature head.

```text
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G3 MEASUREMENT INTEGRITY for crown picking. G2 ACCEPTANCE and the packet's offline gates passed.
Reviewed branch: fix/multi-2d-playtest-tidy-and-tests-20261214
Reviewed HEAD: 494340f8900dafb9eb2b713e9d354c082a0190c9
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- Tutorial start and Scenario 1 Replay reset the two candidate switches with the camera. Cancel clears the pending tutorial start or replay before a later saved Year-0 starter can trigger it.
- Rack-locked Tab and Shift+Tab, Q/E rack switching, and the Stand Inspection ring legend are covered by passing checks.
- The Clarity suite lost its multi-primitive crown-picking regression. All 44 checks still passed when the picker was made to use only the first crown primitive in memory. Packed Oak and Beech still have separate opaque and masked crown primitives.
Required fixes / remaining gates:
- Keep the refreshed Sitka tests and restore a focused two-primitive picking fixture with a ray that must select the second primitive. Verify that restricting the picker to the first primitive fails the check. Rerun the affected suite and obtain a narrow independent re-review.
Integration target: integration/2d-sim, pending separate authorization after review.
Post-integration verification:
- Pending. Repeat the packet gates on the integrated commit if integration is authorized.
```

### Findings and objections

- **G3 blocker.** The previous R4 test used a two-primitive packed Sitka crown and required first hits on both primitives. Its separate branch-only run ensured that the opaque interior primitive could win a first-hit comparison. The current Sitka LOD0 has one 20,674-triangle crown primitive, so updating its triangle count and using the enlarged grid are justified. Removing the two-primitive test leaves the production loop over crown primitives unguarded. I restricted `crownShapeOf` to its first valid mesh part in memory and ran the entire Clarity suite successfully. The live pack still contains two crown primitives for `sessile-oak:mature:0` and `beech:mature:0`. Keep the multi-part fixture independent of the current Sitka geometry. Use an expected hit from independent geometry or a Raycaster built from both supplied parts.
- The shared tutorial entry point sets both overlay flags and requests camera reset before queuing the render. Replay from a Builder stand defers that entry point until a different matching Year-0 starter session arrives. The real discard Cancel handler clears the runner's private pending value through the initialized store hook. It leaves progress and overlay state alone. Removing both changes in memory produced the four expected tutorial test failures.
- The updated candidate cycling checks exercise rack-local wrap in both directions for each filter and drive Q/E through the rack handler. The changed assertions replace obsolete cross-rack behavior. The lower-level candidate helper checks remain present.
- The Clarity suite uses solid rank-coloured floor rings and verifies rival link opacity, dashes and tag dials. The Wave 2 suite independently checks legend rendering, solid floor rings and the absence of the removed crown outline and top wire. Fixed fixture pixels preserve the click checks for three in-rack Fell intents and one cross-rack selection. The Clarity adapter fixtures now exercise the Crop switch off. The camera-recovery suite covers both switch states at the inspection input boundary.
- The full eight-path feature diff satisfies the fence. The source change in `woodland.js` is one Cancel hook call. No player-facing strings changed. The added-line privacy audit and `git diff --check` passed. No implementation, tests, map, engine, save schema, Unity assets or project instructions were changed by the reviewer.

### Independently reproduced gates

- Release build of `src/Ui/SitkaP1.Ui.csproj` on SDK 8.0.133 completed with 0 warnings and 0 errors. Build artifacts went to a temporary directory that was removed.
- The Linux ELF Node v26.15.0 executable ran with `NODE_OPTIONS=--no-warnings` and its default heap. The module gate found 46 reachable modules, zero cycles and exactly one module script.
- All six suites passed. Candidate cycling 76, Inspect Stand clarity 44, Wave 2 Stand Inspection 21, camera/Rack 1 recovery 3, Woodland Builder parity/unlock 21, and tutorial restart/Cancel 4. In the unmodified Clarity run the fixed click picked F, all 157 overlapping grid rays agreed, and 2,728 of 4,000 random pointers hit real geometry with zero lost or wrong hits. The stem-band comparison also had zero wrong hits.
- The read-only `.p0ref/SitkaLab.Core.dll` remained mode 0444 with SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the gates. The reference builder was never run. No server was started and ports 33767, 43649 and 46593 were left alone.
- Browser, native keyboard input, live save loading and Unity were outside this offline review. Core.Tests, Phase1Save.Tests, view25d-slice, selftest.sh and the full 2d-gate.sh were skipped. The tutorial tests pass simulated session changes at the starter-request boundary. Integration and its verification remain pending.

## G3 repair awaiting narrow independent re-review

This repair starts at `494340f8900dafb9eb2b713e9d354c082a0190c9` and preserves the decision and routing from review commit `5d850a8fa6811bcb424d7877664b794833916bef`. The NEEDS CHANGES decision stands pending independent re-review.

| Role | Requested | Selected | Resolved | Executed | T3 thread ID |
| --- | --- | --- | --- | --- | --- |
| Repair builder | GPT-6.3 Astra medium | GPT-6.3 Astra medium | GPT-6.3 Astra medium | GPT-6.3 Astra medium | `thread:delegated-task:command%3Amcp%3A3f0d2403-7fab-47c0-9f52-f590f83799ba%3Adelegate-task%3A2f927476-7b42-469f-af15-7bdd2784db2c` |

The new Clarity check uses two box primitives for A. An independent Three.js ray away from the stems hits A's second primitive, rival B, then A's first primitive. The refreshed packed Sitka checks are unchanged.

Run from Tools/MultiRackSitkaP1Lab with Linux Node v26.15.0 and the default heap. The following diagnostic exited 1 at the new assertion `the second crown primitive must beat rival B` with actual B and expected A. The hook changes only the loaded source in this process.

```sh
export NODE_OPTIONS=--no-warnings
node --input-type=module <<'JS'
import { registerHooks } from 'node:module';
registerHooks({ load(url, context, next) {
  const result = next(url, context);
  if (!url.endsWith('/view25d/turntable.js')) return result;
  const source = result.source.toString();
  const mutated = source.replace("kind: 'mesh', parts, axis", "kind: 'mesh', parts: parts.slice(0, 1), axis");
  if (source === mutated) throw Error('mutation missed');
  return { ...result, source: mutated };
}});
await import('./tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs');
JS
```

Repeated the Commands and results block above with `--artifacts-path "$a"` for the Release build, where `a` was a temporary directory removed after the run. SDK 8.0.133 reported zero warnings and errors. The graph passed with 46 reachable modules, zero cycles and one module script. Candidate cycling passed 76 checks, Clarity 45, tutorial restart 4, Wave 2 inspection 21, camera recovery 3 and parity/unlock 21. The Sitka click selected F, all 157 overlapping rays agreed, and 2,728 of 4,000 pointers hit geometry with zero lost or wrong hits. The stem band had zero wrong hits.

The pinned DLL stayed mode 0444 with the SHA-256 recorded above before and after the gates. The repair changed only the Clarity test and these two handoff files. Base-relative path, whitespace and added-line privacy checks passed. The same offline exclusions apply. No production edits, server, integration or live playtest.

## Independent re-review of the G3 repair

This decision supersedes NEEDS CHANGES for the exact repaired feature head. The earlier decision and routing entries remain above as review history.

| Role | Requested | Selected | Resolved | Executed | T3 thread ID |
| --- | --- | --- | --- | --- | --- |
| Independent re-reviewer | GPT-6.2 Sol high | GPT-6.2 Sol high | GPT-6.2 Sol high | GPT-6.2 Sol high | `thread:delegated-task:command%3Amcp%3A3f0d2403-7fab-47c0-9f52-f590f83799ba%3Adelegate-task%3Aec42e034-5047-45ca-b605-78edeba06bd3` |

The coordinator dispatch selected Codex GPT-6.2 Sol high. The active T3 run reports GPT-6.2 Sol, and its inherited settings resolve reasoning effort to high. The Codex harness reports GPT-6.2 Sol high as executed. The running T3 record had yet to populate its separate executed-model field.

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G3 MEASUREMENT INTEGRITY for the crown-picking regression. G2 ACCEPTANCE and the packet's offline gates passed.
Reviewed branch: fix/multi-2d-playtest-tidy-and-tests-20261214
Reviewed HEAD: 0d68fffaa53caf97996eb519000a1db74cbae08d
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- The independent Three.js ray hits A's second crown primitive, rival B, then A's first primitive. The normal picker selects A. A first-primitive-only picker selects B and fails the new assertion.
- The refreshed packed Sitka checks are unchanged and passed. All six offline suites passed with 170 checks. The module graph, Release build, file fence, whitespace, privacy, and pinned reference checks passed.
Required fixes / remaining gates:
- No fixes remain within this review. Integration requires separate authorization.
Integration target: integration/2d-sim, pending separate authorization.
Post-integration verification:
- Pending. Repeat the packet gates on the integrated commit if integration is authorized.
```

### Independent evidence

- The repair adds one Clarity fixture and updates the two handoff files. Removing the inserted fixture recovers the prior Clarity source byte for byte. The ray is outside both stem cylinders and its hit order is asserted by mesh identity before calling the production overlay and picker.
- I ran Clarity normally and with a Node `registerHooks` load hook that replaced the single `for (const part of parts)` loop in `enterMeshParts` with `for (const part of parts.slice(0, 1))`. The hook changed the loaded module in memory. Normal Clarity passed all 45 checks. The modified process exited 1 at `the second crown primitive must beat rival B`, with actual B and expected A, after the independent ray assertion passed.
- The Release UI build on .NET SDK 8.0.133 completed with zero warnings and errors, using temporary artifacts. The module graph had 46 reachable modules, zero cycles and one module script. Linux Node v26.15.0 ran with `NODE_OPTIONS=--no-warnings` and the default heap. The six suites passed in handoff command order with 76, 45, 4, 21, 3 and 21 checks.
- The packed Sitka click picked F. All 157 overlapping grid rays agreed. The random sweep compared 2,728 real hits from 4,000 pointers with zero lost or wrong hits. The stem-band check reported zero wrong hits.
- The feature and repair path fences, added-line privacy audit and `git diff --check` passed. The pinned `.p0ref/SitkaLab.Core.dll` retained mode 0444, its file metadata and SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The reference builder stayed outside this review. No server was started and ports 33767, 43649 and 46593 were left alone.
- This was an offline review. Browser rendering, native input, live save loading, Unity, Core.Tests, Phase1Save.Tests, view25d-slice, selftest.sh and full 2d-gate.sh were outside the review scope. Integration and its verification remain pending.
