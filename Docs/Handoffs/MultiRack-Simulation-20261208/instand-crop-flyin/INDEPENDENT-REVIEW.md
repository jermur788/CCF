# Independent review of in-stand Crop Tree inspection

| | |
|---|---|
| Reviewer model | GPT-6.2 Sol (Codex) |
| Reviewed branch | `origin/feat/multi-2d-instand-crop-flyin-v1` |
| Pinned base | `503556ee737b166789fbb439a58581877d40197c` |
| Reviewed head | `aa0934a53ea17d8b65a890dc6f1a5a8a45b8dba8` |
| Review branch | `review/multi-2d-instand-crop-flyin-v1` |
| Evidence | `/tmp/ccf-instand-review-evidence.n2zjUkFh` (local to WSL) |

## Findings

1. **High · blocks · Escape can clear the player's unsent Fell draft while inspection loads.** In flat 2D with a Crop Tree selected and a competitor ticked, click **Inspect in the stand**, then press Esc while the adapter import is pending. The app marks the request as opening, but its keyboard gate checks only the active inspection. Esc reaches the ordinary tree-card close, which deletes the selection and its draft. An isolated Node probe ran the actual opener, key handler, and tree-card close against a delayed view-switch promise and reproduced the deletion. [main.js:302](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L302), [main.js:2966](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L2966), [main.js:2814](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L2814)
2. **High · blocks · Holding Right Arrow can orbit left.** With motion enabled, hold Right Arrow after the flight settles. Each repeat adds 15° to the pending goal and restarts the 160 ms cubic ease from the current pose. At a 30 ms repeat interval the goal gets more than 180° ahead and the shortest-angle interpolation starts moving backwards. The mounted adapter probe produced ten leftward frames in thirty Right Arrow repeats. [adapter.js:1481](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1481), [turntable.js:335](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L335)
3. **Medium · blocks · Inspection shows footprints and stem dots from racks outside the rendered stand.** In a two-rack woodland, enable single-rack focus with a Crop Tree near the rack line. Both racks' details stay loaded. The page builds inspection records from the hidden rack, so their footprints and dots are drawn even though the stand renderer has no corresponding trees. The context can say it is complete, and framing uses those off-rack records. The mounted two-rack fixture with only Rack 1 rendered reported complete context, four solid models, two ghost models and eight footprints. The same stale model is reused if the visible racks change during a resize. [main.js:192](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L192), [main.js:2852](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L2852), [turntable.js:847](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L847)
4. **Medium · blocks · The Crop Tree and competitors stay translucent when Reduce crown opacity was on.** Enable **Reduce crown opacity** in 2.5D before opening inspection. The supposedly solid copies inherit the current crown materials' 36% opacity and disabled depth writes, and the inspection stays that way after the flight. The mounted probe reproduced a solid crown opacity of 0.36. The regular view should still recover its 36% setting when inspection closes. [turntable.js:640](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L640), [turntable.js:723](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L723), [geometry.js:1874](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js#L1874)
5. **Medium · blocks · Fading foreground trees can abruptly reveal floor marks and ghost neighbours at the end of the glide.** When a foreground trunk overlaps a footprint or ghost in the late approach, it still writes depth as it fades. The depth-tested inspection passes draw later. They can stay occluded until the foreground tree becomes hidden at exactly zero opacity. The mounted probe confirmed an outgoing trunk was still visible, with depth writes enabled, below 1% opacity. The screen-space effect follows from the render order and depth flags. [turntable.js:515](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L515), [turntable.js:797](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L797), [turntable.js:80](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js#L80)
6. **Low · non-blocking · WebGL context loss drops keyboard focus.** If the context is lost while the floating Close button has focus, the fallback hides that button and switches to 2D. It bypasses the normal end handler that focuses the opener, and the fallback itself only announces the loss. This is a source finding. [main.js:100](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L100), [main.js:360](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L360), [main.js:376](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js#L376)

## Independent gates

Ran the gates from `Tools/MultiRackSitkaP1Lab` in a detached WSL checkout of the exact feature head. The prepared Windows checkout uses CRLF for the Bash runner. The Release build used .NET 8.0.134 and the JavaScript gates used Linux Node v22.22.1.

| Command | Exact result lines |
|---|---|
| `$HOME/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | `Build succeeded.`<br>`    0 Warning(s)`<br>`    0 Error(s)` |
| `$HOME/.local/node/bin/node build/2d-gate/module-graph.mjs` | Full output line below |
| `$HOME/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 37 checks PASS` |
| `PATH=$HOME/.local/node/bin:$PATH SKIP_DRIVE=1 NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh <external evidence dir>` | `PASS U25 test-instand-inspection.mjs (INSTAND-INSPECTION PASS: 50 assertions)`<br>`OVERALL: PASS (25 passed, 0 failed)` |
| `git diff --check 503556ee..HEAD` after the gates | Exit 0, no output |
| `sha256sum .p0ref/SitkaLab.Core.dll` before and after the gates | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll` |
| `git ls-remote origin refs/heads/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360 refs/heads/main` |

The first build attempt encountered a NuGet service-index connection reset. An explicit restore from the local cache with `-p:NuGetAudit=false` succeeded, then the exact Release build above succeeded.

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

All nine feature paths are inside the builder's allowed fence. The feature diff leaves `build/2d-gate/module-graph.mjs`, protected project and Core paths, and the hedgerow and placement implementation untouched. The served page has one module script, zero inline `style=` attributes and the inspection controls inside the map. Source review confirms that inspection uses the mounted renderer, reuses tree geometry, uses engine rank and crown-radius inputs, and uses the 9.5 m radius for display filtering. Inspection screen copy uses “rack”.

The mounted test verifies the settled view, engine order in Select Tree mode, the adapter's mid-flight reversal and double close, reduced-motion snapping, scene rebuilds, destruction mid-flight, exact material and visibility restoration, and resource-release events over 20 cycles. The mounted test uses a stub WebGL renderer and no-op DOM listener registration. Listener behavior was reviewed in source. Real-browser keyboard and pointer behavior, real WebGL rendering, GPU resource counts, raycast picking after close, and frame times remain unverified in this review.

Skipped as directed: full `2d-gate.sh`, screenshot matrices, `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, and Unity.

## Local browser playtest

From the repository root in WSL, with the frozen reference already present, run:

```bash
cd Tools/MultiRackSitkaP1Lab
"$HOME/.dotnet/dotnet" build src/Ui/SitkaP1.Ui.csproj -c Release
fixture=$(mktemp -d /tmp/ccf-crop-review-fixture.XXXXXXXX)
cp -a fixtures/derived/. "$fixture/"
XDG_DATA_HOME="$fixture/data" "$HOME/.dotnet/dotnet" src/Ui/bin/Release/net8.0/sitkap1-ui.dll "$fixture"
```

Open the printed URL ending in `/multi`. Finish the introduction, choose a woodland, select a living crown, and choose **Retain as Crop Tree**. After the competitor list loads, select **Inspect in the stand**. Repeat from the flat map and the 2.5D stand. The review started the Release server with this fixture layout and checked its routes with a local HTTP client:

```text
HTTP /multi: 200 OK; 1 module script; 0 inline style attributes; inspection controls present; old canvas host absent.
HTTP /multi/map/view25d/adapter.js: 200 OK.
UI shutdown exit code: 0
```

INTEGRATION DECISION: NEEDS CHANGES
