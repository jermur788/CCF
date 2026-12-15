# Wave 1 build handoff

The implementation candidate is on `feat/multi-2d-wave1-controls-colours-workplan-20261215`. Independent review and integration are pending. Use the pushed tip including this handoff for review. Its first parent is the tested implementation commit.

| Reference | SHA |
| --- | --- |
| Canonical project context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Clean starting checkout and origin/integration/2d-sim | `0bc1eff8ba41db09283df116721bddbdfffc6530` |
| Implementation and tests | `39b24f6ae8c4837501b96065338919b6944221ea` |
| Protected origin/main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

## What changed

1. I, Inspect and physical middle-click retarget the selected tree while keeping both viewing angles. Exit restores the saved position, target, polar and azimuth angles, zoom and overhead state immediately.
2. T and Overhead look straight down. A selected tree gets a 9 m neighbourhood radius. Without a selection the stand footprint fits, including long stands turned end-on. R restores the angled overview. Shift+T toggles inspection tags so T always has the same camera action.
3. The Active Rack pill and boundary follow Q/E and tree picks. New and loaded woodlands start on Rack 1. The existing area ID accessor shares one value with `activeRackId`. Both candidate overlays filter the engine lists for the active rack, including in inspection. There is no optional All Racks candidate mode.
4. Competitors use `#d94848`, `#e66c37`, `#f09336`, `#f2b84b` and `#eed268` in rank order on the map, in inspection, in the legend and in the panel. Separate outlines keep ranks visible alongside double gold crop rings, green habitat and pale blue approved work. The adapter applies display colours to the existing batches. Diagnostics sample badge atlas pixels and rendered object materials.
5. The Work Plan opens at the top with approved basal area and Execute visible. Each rack's approved felling and pruning orders expand separately. Browser checks approved one real order of each kind, expanded both lists and stopped before execution.
6. History, engine-supplied notes, lesson text and the rendered technical article use Mean DBH. The stored value remains `quadraticMeanDbhCm`. The article source sits outside the write scope, so a scoped observer updates the displayed text in `main.js`. Tutorial edits cover DBH only. The existing lesson still describes T as fitting the stand and omits the selected-tree case.

## Routing evidence

The coordinator owns the adjacent verbatim seven-record portable ledger snapshot (SHA-256 `f0c97fa77b22e3d0a810abe8e88b00cec587dffb72abfc475c8df490420f2319`). Attempt 01 was rejected before launch because the local dispatch specified a project. Attempt 02 provided the builder receipt. Thread identifiers are in the links and the ledger.

| Role | Requested | Selected | Resolved | Executed |
| --- | --- | --- | --- | --- |
| [Camera Framing and Rack Focus Controls](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/3bcb6453-8240-4861-9843-f03a594260b4) | Codex gpt-6.2-sol medium | Codex gpt-6.2-sol medium | Codex gpt-6.2-sol medium | Codex gpt-6.2-sol medium per coordinator |
| [Wave 1 implementation](t3-thread://v2/ac150346-a782-45eb-8cae-4e08fe9bab79/thread:delegated-task:command%3Amcp%3Add6a24c3-0f72-490b-828e-047597262866%3Adelegate-task%3ACCF-MULTI-2D-WAVE1-20261215%253Abuilder%253A02) | Codex gpt-6.3-astra high | Codex gpt-6.3-astra high | Codex gpt-6.3-astra high | Runtime reports Codex gpt-6.3-astra high. Independent execution identity and effort are UNKNOWN in the launch snapshot |
| Independent reviewer | Antigravity gemini-4-neon high, medium fallback | Pending candidate dispatch | UNKNOWN | UNKNOWN |

## Reproduction and evidence

Run from `Tools/MultiRackSitkaP1Lab` on Linux with Node v26.15.0, .NET SDK 8.0.133 and Chromium 156.0.8078.79. Set `B` to the external evidence directory `Verification/Multi2D-Wave1-Controls-20261215/builder` under durable CCF storage. Each browser destination contains its driver log and supporting evidence. Use fresh destinations for a replay. The drivers use ephemeral loopback servers and temporary browser profiles.

```bash
export NODE_OPTIONS=--no-warnings
export CCF_ANGLE=gl WAVE2_ANGLE=gl
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
node tests/candidate-cycling/candidate-cycling.test.mjs
node tests/playtest-camera-rack1-recovery/playtest-fixes.test.mjs
node tests/wave1-controls-colours-workplan/controls.test.mjs
node tests/wave2-stand-inspection/drive-wave2.mjs "$B/final/task2" 1920x1080 1280x720 --task2
node tests/playtest-controls-tutorial/drive-controls-tutorial.mjs "$B/final/controls" 1920x1080 1280x720
for size in 1920x1080 1280x720; do
  node tests/playtest-camera-rack1-recovery/drive-playtest-fixes.mjs "$B/final/camera-$size" "$size"
done
node tests/wave1-controls-colours-workplan/drive-wave1.mjs "$B/final2/wave1" 1280x720 1920x1080
node tests/wave2-stand-inspection/drive-wave2.mjs "$B/final2/wave2" 1280x720 1920x1080
```

The release build produced zero warnings and zero errors. All 46 modules are reachable, the graph is acyclic and there is one module script. The five suites passed 21, 60, 81, 3 and 4 checks respectively, 169 in total. Logs are under `final2/`.

| Browser checks | 1280×720 | 1920×1080 | Evidence under builder |
| --- | ---: | ---: | --- |
| Focused Wave 1 | 30/30 | 30/30 | `final2/wave1/` |
| Full Stand Inspection | 28/28 | 28/28 | `final2/wave2/` |
| Stand Inspection task 2 | 12/12 | 12/12 | `final/task2/` |
| Controls and tutorial | 14/14 | 14/14 | `final/controls/` |
| Camera and Rack 1 recovery | 13/13 | 13/13 | `final/camera-<size>/` |

The accepted browser runs cover 194 checks. At both sizes, Wave 1 verified the full camera tuple immediately after exit and again after settling for three entry methods from each of two angles. The engine reported 19 and 15 Crop candidates and 1 and 0 Habitat candidates in Racks 1 and 2. Q/E and tree picks matched those lists exactly. All five rank colours matched across surfaces. No page errors, console errors or horizontal overflow appeared in the Wave 1 run. The harnesses reported clean server shutdown. The task 2, controls and camera runs preceded the last inspection spacing adjustment. Wave 1 and full Stand Inspection ran again after it.

## Earlier results retained for diagnosis

The earlier runs used the commands above on intermediate versions with the evidence prefix changed to the indicated directory. The first full Stand Inspection run used `1920x1080 1280x720`. The first two focused Wave 1 runs used `1280x720` only. The first controls and camera runs passed 28/28 and 26/26 respectively.

- `initial/` had 19/21 Stand Inspection and 59/60 shortcuts checks. The old habitat colours and fixed-angle help expectation conflicted with this packet. Updated tests check the new colours and preserved angles.
- `run1/task2/` reached 12 passes and two fatal tree-pick failures. A stale badge-state lookup after the palette change broke rendering. Correcting it restored both runs.
- `run1/wave1/` passed nine checks before an assertion assumed Rack 2 must contain a Habitat candidate. The revised check compares the actual engine list, including the empty rack. `run2/wave1/` passed 29 checks at 720p before the extra shortcut check. The next `final/wave1/` run passed 60/60.
- `run1/wave2/` recorded 32 passes, one Close timing failure (53.4 ms at 1080p) and a 720p timeout when the tutorial card covered the target. The driver now minimises the card for obstructed physical picks, restores it for cue and fit checks, follows the current lesson step and clears Habitat before the Crop right-click check.
- `final/wave2/` passed 54/56. The wrapped legend touched the status pill at 720p. Moving the pill down 8 px cleared the overlap. Close took 51.9 ms at 1080p. Both previous timing misses occurred during concurrent browser runs. The isolated rerun kept the original 50 ms threshold. Close measured 22.5 ms at 720p and 22.3 ms at 1080p in that run. Timing under concurrent browser load remains variable.

## Scope and transfer

The code commit contains 14 UI files and seven tests. Only this handoff and the coordinator's ledger snapshot are added by the second commit. The pinned read-only DLL SHA-256 stayed `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No engine math, Core sources, protected renderer files, package files, Unity assets or `Docs/Project` files changed. Core.Tests, Phase1Save.Tests, selftest.sh, the full 2d-gate.sh, pack-trees.py and Unity were excluded by the packet.

Repository checks and the only publication command use the feature branch. The coordinator handles independent review against its pushed tip and any later integration.

```bash
base=0bc1eff8ba41db09283df116721bddbdfffc6530
branch=feat/multi-2d-wave1-controls-colours-workplan-20261215
git diff --name-only "$base" HEAD
git diff --check "$base" HEAD
git status --short --branch
sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
git ls-remote origin refs/heads/main refs/heads/integration/2d-sim "refs/heads/$branch"
git push origin "HEAD:refs/heads/$branch"
git ls-remote origin refs/heads/main refs/heads/integration/2d-sim "refs/heads/$branch"
```

## Routing reconciliation

The table above records the build-time snapshot. The coordinator appended the following routing facts after the independent review. This metadata update follows the approved feature commit.

| Role and thread ID | Requested | Selected | Resolved | Executed |
| --- | --- | --- | --- | --- |
| Coordinator `3bcb6453-8240-4861-9843-f03a594260b4` | `codex/gpt-6.2-sol` (medium) | `codex/gpt-6.2-sol` (medium) | `codex/gpt-6.2-sol` (medium) | `codex/gpt-6.2-sol` (medium) |
| Builder `thread:delegated-task:command%3Amcp%3Add6a24c3-0f72-490b-828e-047597262866%3Adelegate-task%3ACCF-MULTI-2D-WAVE1-20261215%253Abuilder%253A02` | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (high) | `codex/gpt-6.3-astra` (UNKNOWN) |
| Reviewer `thread:delegated-task:command%3Amcp%3Add6a24c3-0f72-490b-828e-047597262866%3Adelegate-task%3ACCF-MULTI-2D-WAVE1-20261215%253Areview%253A01` | `antigravity/gemini-4-neon` (high), medium fallback authorized | `antigravity/gemini-4-neon` (high) | `antigravity/gemini-4-neon` (high) | `antigravity/gemini-4-neon` (high) (host execution ID `gemini-4-neon-high`) |

The T3 run records confirm the executed Astra model. Independent execution-time effort telemetry for Astra is unavailable. The launch resolved to high. T3 confirms the executed Gemini model and high effort for both review runs.

The independent verdict is recorded in `INDEPENDENT-REVIEW.md` at review commit `4f52a7521ef2cf59bdd5303bdc8ba4488cd6696e`, which reviews feature commit `0b377eeebc9e19dc0e47c6354bad260a00bfdf44`.

`INTEGRATION DECISION: APPROVED`
