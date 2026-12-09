# Independent re-review of in-stand Crop Tree inspection, repair round 1

| Item | Reviewed value |
|---|---|
| Reviewer model | GPT-6.2 Sol (Codex) |
| Feature branch | `origin/feat/multi-2d-instand-crop-flyin-v1` |
| Pinned base | `503556ee737b166789fbb439a58581877d40197c` |
| First reviewed feature head | `aa0934a53ea17d8b65a890dc6f1a5a8a45b8dba8` |
| Re-reviewed feature head and repair commit | `d0f6a5683dc198c8dd6f5a648d72a938a709b506` |
| First review commit | `9bffe95792e3cd913603c60f738818f9ca2c8c6d` |
| Review branch | `review/multi-2d-instand-crop-flyin-v1` |

Read the first review before the repair handoff and compared `aa0934a5..d0f6a568`. The gates ran in a detached WSL checkout of the exact feature head. The existing review branch was already checked out in the first review's Windows worktree. This report was prepared in a separate sparse WSL checkout of the same review branch at the pinned review commit. Probe code and logs are under `/var/tmp/ccf-instand-r1.Z5pWywXO` on the WSL host.

## First-review findings

| # | Finding | Status | Independent evidence |
|---|---|---|---|
| 1 | Escape during 2D-to-2.5D loading cleared the selection and unsent Fell draft | Resolved | Ran the feature's page functions with promises held at each import. Escape during the inspection module import left the renderer unmounted. Two Escapes during the adapter import restored 2D once. Both preserved the selected tree and unsent tick, skipped the lower keyboard layers and focused the opener. A subsequent inspection opened normally. [main.js:299](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L299), [main.js:2986](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L2986) |
| 2 | Repeating Right Arrow could orbit left | Resolved for the reported held-key case | The mounted adapter took each standalone Left or Right press to its full 15° step. Thirty 30 ms repeats in either direction yielded zero backward samples. Switching arrow direction with a glide pending exposed a separate failure below. [adapter.js:1496](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1496), [turntable.js:406](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L406) |
| 3 | Hidden racks fed footprints without tree models and changing the drawn racks kept a stale model | Not resolved | The page fed zero records from the hidden rack and the model marked context incomplete. The scene disposed the stale layer when the visible racks changed. The new close path throws when the inspection originated in 2D, as reproduced below. [main.js:195](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L195), [adapter.js:597](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L597) |
| 4 | The crown opacity aid left solid inspection crowns at 36% | Resolved | The mounted probe confirmed solid crowns at opacity 1 with transparency off and depth writes on. Ordinary close restored the full material snapshot for aid on and off. A direct 2.5D rack-change close restored the 36% setting. Destroy and simulated context loss restored the borrowed materials before release and reset the retired renderer's aid control. [adapter.js:1374](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1374), [adapter.js:1418](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1418) |
| 5 | Fading stand trees still wrote depth over floor marks and ghosts | Resolved | The mounted mid-flight trunk had partial opacity and `depthWrite === false`. After ordinary close, a rack-change close, destroy and simulated context loss, its original depth-write flag was restored. The ordinary close probes also matched all saved material flags. [turntable.js:533](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L533) |
| 6 | WebGL context loss dropped keyboard focus | Resolved in the event probe | Dispatched a cancelable `webglcontextlost` event into the mounted adapter with the real page fallback wired and Close focused in the test DOM. The event was prevented, 2D took over, the side panel was released and focus returned to the opener. [adapter.js:1860](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1860), [main.js:100](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L100) |

## Findings at the repaired head

1. **Medium · blocks · A rack change throws during the return to 2D.** Open from flat 2D with the middle rack selected in a three-rack woodland. While inspecting, resize from 1600 px to 1000 px so the page's actual lane selector drops a rack. The mounted probe ran that transition with the actual page end and switch handlers. `onEnd` ran once, released the panels, returned to 2D and focused the opener. In the same call stack, `switchViewMode('2d')` destroyed the adapter, cleared `currentBuild` and reset `hasInitialCameraFit`. The old rebuild then attempted `currentBuild.bounds` and threw `TypeError: Cannot read properties of null (reading 'bounds')`, aborting the caller's remaining render work. U25's changed-rack callback only records the reason, so it leaves the renderer alive. [store.js:470](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js#L470), [main.js:395](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L395), [main.js:131](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L131), [adapter.js:599](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L599), [adapter.js:608](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L608), [adapter.js:1450](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1450)
2. **Medium · blocks · The opposite arrow can complete a turn in the previous direction.** With motion enabled, repeat Right Arrow quickly after the initial flight, release Right, then press Left once before the key glide settles. The mounted adapter completed a 72.63° rightward turn after that Left press. The new cap bounds the pending rightward angle, but the leftward step subtracts only 15° from the queued angle. The last key press can therefore produce a full glide in the opposite direction from the requested orbit. [adapter.js:1496](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1496), [turntable.js:406](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L406)

## Independent gates

Ran from `Tools/MultiRackSitkaP1Lab` in WSL using .NET SDK 8.0.134 and Linux Node v22.22.1.

| Command | Exact result lines |
|---|---|
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.`<br>`    0 Warning(s)`<br>`    0 Error(s)` |
| `$HOME/.local/node/bin/node build/2d-gate/module-graph.mjs` | Full output line below |
| `$HOME/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 38 checks PASS` |
| `PATH=$HOME/.local/node/bin:$PATH SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <evidence-dir>` | `PASS U25 test-instand-inspection.mjs (INSTAND-INSPECTION PASS: 60 assertions)`<br>`OVERALL: PASS (25 passed, 0 failed)` |
| `git diff --check 503556ee..d0f6a568` | Exit 0, no output |
| `sha256sum .p0ref/SitkaLab.Core.dll` before and after the gates | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll` |
| `git ls-remote origin refs/heads/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360   refs/heads/main` (tab separator) |

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

All nine feature paths are within the builder's allowed scope. The pinned feature checkout was clean after verification. The protected Core, Assets, Packages, ProjectSettings and project-context paths had no changes. Source and mounted tests show that inspection runs in the existing stand renderer, reuses tree geometry and uses the engine's crown radii, competitor identities and ranks. The JavaScript distance filter and framing control display. The mounted tests cover inert camera commands, exact state restoration on normal close, mid-flight reversal, reduced motion and resource release over 20 cycles.

The independent harness used the real stand adapter, scene objects and extracted page functions with a stub WebGL renderer, simulated event listeners and DOM, and controlled animation frames. The synthesized context-loss event verifies cleanup and focus logic. Actual browser input and focus behavior, WebGL pixel output, hardware context loss, GPU memory, raycast picking and performance were outside this round's verification. Skipped as requested: the full 2D gate, screenshot matrices, Core.Tests, Phase1Save.Tests, selftest.sh and Unity.

## Local browser playtest

From the reviewed feature checkout in WSL with the frozen reference DLL present, run:

```bash
cd Tools/MultiRackSitkaP1Lab
"$HOME/.dotnet/dotnet" build src/Ui/SitkaP1.Ui.csproj -c Release
fixture=$(mktemp -d /tmp/ccf-crop-review-r1.XXXXXXXX)
cp -a fixtures/derived/. "$fixture/"
mkdir "$fixture/data"
XDG_DATA_HOME="$fixture/data" "$HOME/.dotnet/dotnet" src/Ui/bin/Release/net8.0/sitkap1-ui.dll "$fixture"
```

Open the printed URL ending in `/multi`. Finish the introduction, choose a woodland, select a living crown, and choose **Retain as Crop Tree**. After the competitor list loads, select **Inspect in the stand**. Try it from flat 2D and from 2.5D. To exercise the resize finding, start from flat 2D on the middle rack of a three-rack woodland with adjoining racks shown, open inspection above 1024 px wide, then resize below 1024 px.

The Release server started against a disposable copy of the derived fixtures and returned the following HTTP smoke results.

```text
HTTP /multi: 200 OK, 1 module script, 0 inline style attributes, live inspection controls present
HTTP /multi/map/view25d/adapter.js: 200 OK
UI shutdown exit code: 0
```

INTEGRATION DECISION: NEEDS CHANGES
