# Independent review of the Crop Tree turntable (Style E)

Reviewed `review/multi-2d-crop-turntable-style-e-v1` and `feat/multi-2d-crop-turntable-style-e-v1` at `f21258c3553bfe97bf2a601da9ffa6d105ce0e74`. The feature commit is `7ec71a7e656ab925899f956c0231d26814263bac`. The base is `origin/integration/2d-sim` at `4ae2b942b0a3d581f309eb91dde8065898a91976`. WSL Git reported a clean review worktree before verification. A remote ref check confirmed both the feature and integration pins and protected `main` at `bdeb6a324acaf4129c10fb0846faac8b64974360`.

## Gates

Commands ran from `Tools/MultiRackSitkaP1Lab` in WSL. I verified the source DLL hash before copying the packet's ignored reference files into the review worktree, then verified the copy before and after the builds.

| Gate | Exact command | Status | Observed result |
| --- | --- | --- | --- |
| Release build | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS | `Build succeeded.`<br>`    0 Warning(s)`<br>`    0 Error(s)` |
| Release build, exact SDK | `~/.dotnet/dotnet ~/.dotnet/sdk/8.0.133/dotnet.dll build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS | `Build succeeded.`<br>`    0 Warning(s)`<br>`    0 Error(s)` |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS | `MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, map/view25d/turntable.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]` |
| Turntable checks | `~/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | PASS | `crop-turntable: 20 checks PASS` |
| Reviewed diff | `git diff --check 4ae2b942b0a3d581f309eb91dde8065898a91976 f21258c3553bfe97bf2a601da9ffa6d105ce0e74` | PASS | No output. Exit 0. |
| Reference pin | `sha256sum .p0ref/SitkaLab.Core.dll` | PASS | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll` |
| WSL TCP listeners | `ss -H -ltn '( sport = :33767 or sport = :43649 or sport = :46593 )'` | PASS | No output. Exit 0. The Windows TCP listener check below also printed no matches. |
| Excluded gates | Full `build/2d-gate.sh`, browser screenshot matrices, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh`, Unity | NOT TESTED | Skipped per the review packet. |

The default build selected SDK `8.0.134`. I also ran the exact SDK build above. The module graph returned the same output through Linux Node `v22.22.1` with `~/.local/node/bin/node build/2d-gate/module-graph.mjs`. For the Windows port check, I ran the following through WSL.

```bash
netstat.exe -ano -p tcp | awk '$4 == "LISTENING" && $2 ~ /:(33767|43649|46593)$/ { print }'
```

The test fixture exercises numeric engine rank with a different ID and distance order, preserves gaps at ranks 3 and 4, covers a nonzero, absent and zero share, and checks inclusion at 9.5 m and exclusion at 9.51 m. It asserts missing height and missing radius are skipped, standing pending and approved trees remain living, and stumps carry no crown fields. It compares all three ghost settings and the default. Disposal assertions cover tracking, deduplication, reverse release, a no-op second dispose and early canvas removal. They do not mount a successful view or inspect browser listeners or a partially initialized WebGL renderer.

<details>
<summary>Exact targeted test output</summary>

```text
PASS model is built for a living Crop Tree with a matching engine report, and is frozen
PASS competitor ranks follow exactly the engine order (not id or distance order)
PASS an engine entry without a drawable tree is skipped without renumbering the others
PASS shares pass through verbatim; an absent share stays absent (never filled or computed)
PASS competitor tree records copy the frame values unchanged
PASS neighbours are the living trees within the 9.5 m display radius by xM / zM
PASS the Crop Tree and competitors are never double-counted as neighbours
PASS a tree missing heightM or radiusM produces no 3D record (missing is never zero)
PASS felled trees become stumps with no crown footprint fields; other dead trees are not drawn
PASS no model when the tree is not a Crop Tree, has no matching report, or lacks a recorded size
PASS items from another rack in the frame: neighbours across the rack line count once; the selected rack wins
PASS the model does not mutate its inputs
PASS ghost opacities are exactly 0.10 / 0.16 / 0.22 and the default is subtle
PASS the two view modes are the named modes, Whole trees by default
PASS camera framing is deterministic; close-up aims lower with a narrower lens; never below the floor
PASS the resource tracker releases each handle exactly once, newest first; a second dispose is a no-op
PASS a resource added after dispose is released at once; a failing release does not stop the others
PASS a failed open (WebGL2 unavailable) releases the canvas it had created and rethrows
PASS a failure while creating the renderer also releases what was created before it
PASS open refuses a missing host or model before creating anything
crop-turntable: 20 checks PASS
```

</details>

## Findings

### Blocking (3)

1. **Closing during a Control press leaks a document listener.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:590` and `:615` register the canvas and controls. The vendored controls' `disconnect()` at `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/OrbitControls.js:482` removes the capture `keydown` listener but leaves the `keyup` registered on Control down at `:1840`. After canvas detachment, the `keyup` callback at `:1851` looks up the detached canvas root and attempts removal from that root. An independent Node probe using the actual controls and tracker with DOM-like root changes reproduced accumulation even after Control release. The document retains stale control instances across reopen cycles.

   ```text
   Document keyup listeners after close / after Ctrl release over three cycles: 1/1, 2/2, 3/3
   ```

2. **Partial renderer construction leaves cleanup to garbage collection.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:592` acquires WebGL2 and `:599` constructs the renderer before registering cleanup at `:602`. The vendored renderer attaches three canvas listeners before its GL initialization can throw (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/vendor/three.module.min.js:6`). I injected a failure after that attachment with a fake WebGL2 context and ran the real constructor. The canvas was removed, but the context loss extension was never requested and all three listeners remained registered on the detached canvas. This disproves immediate release on failed open. Browser GPU retention duration was not measured.

   ```text
   Renderer construction failure: tracked releases=host-canvas, host children=0, Three.js canvas listeners=1/1/1, explicit context losses=0
   ```

3. **The gate checker lost its executable bit outside the allowed edit.** `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs:1` still has its shebang, but `git diff --summary` reports `mode change 100755 => 100644 Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs`. The packet allows the layer and lazy-import allow-list changes. Node invocation still passes, while direct execution loses its base-branch behavior.

### Medium (3)

1. **Surrounding context depends on the stand map's visible racks.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:187` uses only the active and visible racks. The existing visibility selector at `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:479` limits single-rack view to the active rack and can omit one adjacent rack at narrow widths. A tree within 9.5 m on an omitted rack therefore has no footprint, while the overlay describes bare floor as open ground and labels the count by radius alone. The fixture at `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs:178` supplies both racks directly and does not exercise this page filter.

2. **A ranked competitor loses its engine share when the 3D record is unavailable.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:179` emits rank, ID, label and reason for an undrawn entry, dropping its share. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:218` displays that reduced record. The test data at `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs:70` already contains engine shares for both omitted entries. The competitor text list can preserve them even when a mesh cannot be drawn.

3. **Keyboard users can change presets and close the dialog, but cannot orbit or zoom.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1315` offers drag, scroll and pinch. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:300` handles Escape and Tab and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:615` sets up pointer-based OrbitControls. The primary inspection interaction has no keyboard equivalent.

### Low (1)

1. **An unsized Crop Tree can still offer an unusable opener.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:153` and `:169` check living status, Crop status and the report before showing the button. The model separately rejects missing dimensions at `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:161`, so the player can see an enabled opener whose only result is an announcement. This differs from the handoff claim that the opener stays hidden in this case.

## Scope, data and presentation audit

- **Changed paths.** I inspected the pinned diff and both `git show --stat 7ec71a7e656ab925899f956c0231d26814263bac` and `git show --stat f21258c3553bfe97bf2a601da9ffa6d105ce0e74`. The nine paths comprise eight feature paths and `BUILD-HANDOFF.md`. The forbidden-path diff is empty for `src/Core/**`, `src/Ui/multi/map/view25d/surround.js`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` and `.p0ref`. The reference copy and build outputs are ignored. The only unexpected tracked change is the checker mode change listed above.
- **Routes, embedding and lazy loading.** The static module route and embedded resource each gained one entry at `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs:84` and `Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj:53`. The HTML retains exactly `<script type="module" src="multi/main.js"></script>` at `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:12`. The graph confirms acyclicity, route and embed coverage, LF-only modules and no BOM. The only added dynamic import and allow-list entry are the turntable in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:237` and `Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs:70`. Static startup dependencies reach neither the turntable nor Three.js in a fresh 2D session. The stand's existing 2.5D switch and the turntable open action are the two lazy paths.
- **Engine data and display arithmetic.** The path reads the current Crop selection and matching engine report. It takes input from the frozen MapFrame and the unchanged report array (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:153`, `:187`, `:434`). The underlying scene uses the engine crown radius (`Tools/MultiRackSitkaP1Lab/src/Core/PlayerMapScene.cs:61`). On budget-projected payloads the server rounds the scene radius to three decimals (`Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs:468`). The turntable uses that delivered radius as-is and positions trees from the frame's recorded coordinates. Elevation is carried into records and intentionally flattened for the footprint plane. Engine status supplies the standing, planned and felled distinctions used for drawing. Ranks are the `topFive` indices plus one. The list merges drawn and undrawn groups by those assigned ranks and formats available drawn shares to one decimal. The JS does presentation work such as 9.5 m distance selection, unit conversion, footprint scaling, display marker sizes, camera framing and badge placement. It performs no forestry, competition or money calculation.
- **Read-only path.** No explicit network/data call, new API route, command dispatch, save or shared store write is present on the open, toggle or close path. The dynamic same-origin asset import can issue module requests. Existing `buildMapFrame()` also refreshes its renderer revision cache when dependencies differ (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:345`, `:743)). This is a page-local rendering side effect of constructing a new frame.
- **Style E and copy.** Footprint fill and rim use the same recorded radius. The transparent render order is footprint, rim, silhouette, bark dot, badge (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:81`, `:397`, `:418`). Stumps are made by the separate stump-only path at `:461` and `:547`, with a pale cut face and growth ring. Neighbours share the selectable 0.10 / 0.16 / 0.22 ghost material. The exact legend line is “Each shaded floor circle is that tree's true crown footprint.” (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1321`). The UI uses Crop Tree, competitor and neighbour without calibration tags. Letter and number badges, text rank rows, the cut shape and the absence of a stump circle provide non-colour cues.
- **Close path and accessibility.** The labelled modal, labelled groups, pressed states, text list, focus on Close, Tab wrap and opener focus restoration are implemented in markup and handlers. The overlay has a literal Close button and an Escape path. Normal close runs the single tracker in reverse order, removes the turntable's own listeners, cancels its pending animation frame and disposes geometries, materials and textures before disposing the renderer and requesting context loss (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:309`, `:602`, `:689`, `:729`). The page guards duplicate opens, closes a mounted view on `pagehide` and clears the handle on close. A later open creates one fresh turntable renderer. The two failure cases above qualify the handoff's unconditional release claim.

## Build handoff claims and verification limits

- **Reproduced.** The Release and module-graph results, all 20 targeted test lines, reference pin, protected port state at review time, static route and resource registration, the one-script invariant, the lack of CR or BOM in the nine changed files and the existing no-final-LF endings of `multi.html` and `multi.css`. The code audit confirmed the source-level behavior described above, with the findings and display/cache details recorded here.
- **Contradicted or qualified.** The checker change also includes a mode change. The opener can show when a size is missing. Both document listener cleanup and renderer construction failure cleanup have gaps. Racks omitted from the visible frame provide no surrounding context, and an undrawn competitor loses its engine share in the overlay. Statically confirmed lazy imports do not reproduce the browser's network trace.
- **Not independently reproduced.** The builder's HTTP 200 and served-byte checks, synthetic Edge/SwiftShader/WebGL2 run, GL error and resource counts, 20 browser open/close cycles, forced browser context-loss callback, live-page 16/16 Edge/CDP scenario, default stand coordinates and ID uniqueness observation, screenshot and viewport findings, and the builder's process history. Real input, visual rendering and badge placement, performance, native GPU/context lifetime, touch, HiDPI, narrow screens, assistive technology output, a live rack-border Crop Tree, and live old stumps remain unverified. Linux Node 26 was not tested. No source, test, API route or protected project path was changed in this review.

INTEGRATION DECISION: NEEDS CHANGES
