# Independent re-review of in-stand Crop Tree inspection, repair round 2

| Item | Reviewed value |
|---|---|
| Reviewer model | GPT-6.2 Sol (Codex) |
| Feature branch | `origin/feat/multi-2d-instand-crop-flyin-v1` |
| Pinned base | `503556ee737b166789fbb439a58581877d40197c` |
| Round 0 feature head | `aa0934a53ea17d8b65a890dc6f1a5a8a45b8dba8` |
| Round 1 feature head | `d0f6a5683dc198c8dd6f5a648d72a938a709b506` |
| Round 2 feature head and repair commit | `98d9964bcfd07c588c59fe707971c90e932b695b` |
| Prior review heads | `9bffe95792e3cd913603c60f738818f9ca2c8c6d` and `4c40d59d9b831fb6076a4b876e6b068c1546332c` |
| Review branch | `review/multi-2d-instand-crop-flyin-v1` |
| WSL evidence | `/var/tmp/ccf-instand-r2.P1bwMabN` |

## Earlier findings

| Finding | Status | Independent evidence at round 2 |
|---|---|---|
| R0-1 · Esc during open cleared the tree selection and its unsent Fell draft | Resolved | Paused each import separately. Esc preserved both the selection and the tick, bypassed the page's lower keyboard layers and restored focus to the opener. Two Esc presses during adapter import returned to 2D once, and the next open worked. [main.js:299](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L299) |
| R0-2 · Holding an arrow key could orbit backwards | Resolved | A standalone press moved 15° in each direction. Thirty repeats at 30 ms per direction produced zero backward samples. [adapter.js:1498](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1498) |
| R0-3 · Undrawn racks contributed footprints and a rack change left a stale model | Resolved | The live page's frame-data function supplied zero records for the hidden rack and the model marked context incomplete. The resize probe below closed and released the stale layer when the visible rack set changed. [main.js:195](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L195), [adapter.js:599](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L599) |
| R0-4 · The crown-opacity aid left inspection crowns at 36% | Resolved | Solid inspection crowns used opacity 1 with transparency off and depth writes on. Ordinary close restored the visibility and material snapshot exactly with the aid on or off. A rack-change close in 2.5D restored the 36% aid. Destroy and simulated context loss restored the borrowed materials before release. [adapter.js:1418](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1418) |
| R0-5 · Fading foreground trees still wrote depth over footprints and ghosts | Resolved | A partly faded foreground trunk had `depthWrite === false`. Close, rack-change close, destroy and event-driven fallback restored its previous depth-write flag. [turntable.js:533](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L533) |
| R0-6 · WebGL context loss dropped keyboard focus | Resolved in the event probe | A cancelable `webglcontextlost` event was prevented. With Close focused, the page released the panel, switched to 2D and focused the opener. [adapter.js:1862](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1862), [main.js:100](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L100) |
| R1-1 · Rack-change close from flat 2D threw while the stand rebuilt | Resolved | Started from flat 2D on the middle rack of a three-rack stand. The page's real resize callback and lane selector changed the width from 1600 to 1000 px and the drawn set from three racks to two. The adapter rebuild, draw and page camera-control call completed before the callback switched to 2D. The page announced the rack change once, restored focus and retained the selected tree and its draft. No exception or rejected callback. [main.js:3651](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L3651), [adapter.js:1452](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1452) |
| R1-2 · The opposite arrow completed the previous turn | Resolved | After 30 fast Right repeats, one Left moved left on the first sampled frame and completed −15.00°. After 30 fast Left repeats, one Right moved right on the first sampled frame and completed +15.00°. [turntable.js:407](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L407) |

## Deferred close checks

With reduced motion enabled, Esc restored the renderer immediately from either starting view. Until the callback ran, the panels stayed inert, the opener stayed hidden, Close kept focus, and a synchronous reopen was refused. The callback then hid the controls, released the panels, returned to the starting view and focused the opener. An opener call after completion started a new inspection. Two Esc presses in separate event-loop turns reversed the animated approach and then landed immediately, with one close notification. Destroy during an active inspection emitted zero close callbacks. A context-loss event dispatched after renderer cleanup and before the queued callback triggered a single 2D fallback with opener focus. The stale close callback left that fallback intact. [main.js:299](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L299), [main.js:395](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L395), [adapter.js:1953](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1953)

**Low · synthetic-only, non-blocking.** Calling the Esc handler twice synchronously from one JavaScript stack during a reduced-motion close from flat 2D can leave the page in 2.5D. The second call sees an idle renderer and clears the page's inspection object, so the first close's deferred callback exits. This scenario requires a reentrant or script-batched dispatch. The shipped Close and Esc listeners have no such dispatch path, and the browser drains the queued close microtask between ordinary input events. The separate-turn Esc probe exercised the player-facing sequence. [main.js:395](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L395), [main.js:409](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L409), [main.js:3551](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L3551), [adapter.js:1452](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1452)

## Independent gates

Ran from `Tools/MultiRackSitkaP1Lab` in detached WSL LF checkouts at the pinned head, using .NET SDK 8.0.134 and Linux Node v22.22.1. The first build in the sparse checkout failed with `CS2001` for two linked C# files under `Assets/ForestPrototype`. The exact build command passed in the full checkout.

| Command | Exact result lines |
|---|---|
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.`<br>`    0 Warning(s)`<br>`    0 Error(s)` |
| `$HOME/.local/node/bin/node build/2d-gate/module-graph.mjs` | Full output line below |
| `$HOME/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 38 checks PASS` |
| `PATH=$HOME/.local/node/bin:$PATH SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence-dir>` | `PASS U25 test-instand-inspection.mjs (INSTAND-INSPECTION PASS: 64 assertions)`<br>`OVERALL: PASS (25 passed, 0 failed)` |
| `git diff --check 503556ee..98d9964b` | Exit 0, no output |
| `sha256sum .p0ref/SitkaLab.Core.dll` before and after the gates | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll` |
| `git ls-remote origin refs/heads/main` | See exact output below |

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
bdeb6a324acaf4129c10fb0846faac8b64974360	refs/heads/main
```

The full feature diff affects nine allowed paths. The working trees remained clean. The pinned diff shows no changes under protected Core, Assets, Packages, ProjectSettings or project-context paths. The frozen DLL matched before and after the gates and matched the copy in the builder's worktree. Source inspection confirms the display uses the mounted stand renderer, existing tree geometry and the engine's crown radii, competitor identities and ranks.

The independent probes used the mounted adapter, production resize, key, open, close and switch functions, real lane selection, and controlled animation frames. A stub WebGL renderer, simulated DOM and fixtures stood in for browser rendering, native input and live woodland data. Real-browser input and focus behavior, WebGL pixel output, hardware context loss, GPU memory, raycast picking and performance were outside this round's verification. Skipped as requested were the full 2D gate, screenshot matrices, Core.Tests, Phase1Save.Tests, selftest.sh and Unity.

## Local browser playtest

From the reviewed feature checkout in WSL with the frozen reference DLL present, run the following.

```bash
cd Tools/MultiRackSitkaP1Lab
"$HOME/.dotnet/dotnet" build src/Ui/SitkaP1.Ui.csproj -c Release
fixture=$(mktemp -d /tmp/ccf-crop-review-r2.XXXXXXXX)
cp -a fixtures/derived/. "$fixture/"
mkdir "$fixture/data"
XDG_DATA_HOME="$fixture/data" "$HOME/.dotnet/dotnet" src/Ui/bin/Release/net8.0/sitkap1-ui.dll "$fixture"
```

Open the printed session URL ending in `/multi`. Finish the introduction, choose a woodland, select a living crown, choose **Retain as Crop Tree**, then select **Inspect in the stand** once the competitor report loads. In flat 2D, start from the middle rack of a three-rack woodland with adjoining racks shown, open inspection above 1024 px wide, then resize below 1024 px. In 2.5D, let the flight settle, press Right repeatedly, and press Left before the turn settles.

INTEGRATION DECISION: APPROVE
