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

Historical verdict for `f21258c3` was `INTEGRATION DECISION: NEEDS CHANGES`.

## Re-review of `460f8525` (2026-12-08)

I fetched and merged `origin/feat/multi-2d-crop-turntable-style-e-v1` at `460f8525650bdee35ef6e3e35567d90660f40dda` into the review branch with merge commit `a84bd539c4228622370ec2978756120246907790`. The worktree was clean after the merge. At that point the only path differing from the feature tip was this review document. I reviewed the pinned range `4ae2b942b0a3d581f309eb91dde8065898a91976..460f8525650bdee35ef6e3e35567d90660f40dda`, including repair commit `056867e92919356bc4ecd78de8d63d7aa1340175` and the handoff update. The fetched integration ref had advanced to `627d0e05`. The review and its gates use the requested base and candidate.

### Gates rerun

The commands ran in WSL from `Tools/MultiRackSitkaP1Lab`. The existing ignored P0 reference passed the pin check before and after the Release build. The Release build selected SDK `8.0.134`.

| Gate | Exact command | Status | Observed result |
| --- | --- | --- | --- |
| Release build | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS | `Build succeeded.`<br>`    0 Warning(s)`<br>`    0 Error(s)` |
| Module graph through Node | `node build/2d-gate/module-graph.mjs` | PASS | Full output below. Exit 0. |
| Module graph direct execution | `./build/2d-gate/module-graph.mjs` | PASS | Identical output below. Exit 0. |
| Turntable checks | `~/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | PASS | `crop-turntable: 26 checks PASS` |
| Candidate diff | `git diff --check 4ae2b942b0a3d581f309eb91dde8065898a91976 460f8525650bdee35ef6e3e35567d90660f40dda` | PASS | No output. Exit 0. |
| Worktree diff | `git diff --check` | PASS | No output. Exit 0. |
| Reference pin | `sha256sum .p0ref/SitkaLab.Core.dll` | PASS | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll` |
| WSL TCP listeners | `ss -H -ltn '( sport = :33767 or sport = :43649 or sport = :46593 )'` | PASS | No output. Exit 0. The Windows TCP listener command recorded in the original review also returned no output and exit 0. |
| Excluded gates | Full `build/2d-gate.sh`, browser screenshot matrices, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh`, Unity | NOT TESTED | Skipped per the original packet. |

<details>
<summary>Exact module graph and targeted test output</summary>

Both graph invocations printed the following line.

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, map/view25d/turntable.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

```text
PASS model is built for a living Crop Tree with a matching engine report, and is frozen
PASS competitor ranks follow exactly the engine order (not id or distance order)
PASS an engine entry without a drawable tree is skipped without renumbering the others
PASS shares pass through verbatim; an absent share stays absent (never filled or computed)
PASS an engine competitor that cannot be drawn keeps its engine share; an absent share stays absent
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
PASS a renderer that fails to build after the context was acquired: context loss requested, host empty, error rethrown
PASS stand-in reproduces the vendored leak: dispose + detach while Control is held leaves a document keyup listener
PASS turntable controls: no document key listener survives close, Control held or not, over three cycles and after release
PASS keyboard: arrows orbit and tilt, + / = / - zoom, other keys do nothing
PASS keyboard: camera steps stay inside the polar and distance clamps, so the camera never goes below the floor
PASS open refuses a missing host or model before creating anything
crop-turntable: 26 checks PASS
```

</details>

### Finding-by-finding resolution

| Original finding | Verdict | Independent evidence |
| --- | --- | --- |
| 1. Control-press listener (blocking) | Resolved | The regression at `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs:379` uses real vendored OrbitControls on a DOM-like root. Its negative control uses the old dispose-then-detach order and retains the document listener after Control release. A separate three-cycle probe compared the old and repaired wiring and dispatched release after each close. The repair in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:641` synchronously removes the capture listener from the saved root, disposes OrbitControls and detaches the canvas in that order. The tracker unwinds in reverse registration order on both close and dispose, so this is deterministic. |
| 2. Context on failed renderer construction (blocking) | Resolved | The supplied test at `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs:350` supplies an acquired fake context to the real renderer constructor and checks a single guarded loss request and an empty host. My additional fake-context probe throws after Three.js attaches the context listeners. It observed one loss request before detach and the original error rethrown. The three vendor listeners remain on the detached canvas for collection. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:606`, `:621`. |
| 3. Executable bit (blocking) | Resolved | `git diff --summary 4ae2b942b0a3d581f309eb91dde8065898a91976 460f8525650bdee35ef6e3e35567d90660f40dda` lists three created files and no mode change. The graph checker has mode `100755` at both endpoints. Direct execution passed. |
| 4. Full-rack context (medium) | Not resolved | The turntable now iterates all overview areas, uses frozen frame items for loaded racks, puts the active rack first and preserves first-occurrence-wins. It still skips an area when `areaView()` is missing. On stands with three or more racks, the ordinary single-rack loader requests and publishes detail for the active rack alone. My probe exercised the actual loader, composition, turntable input selection and model with a stubbed three-rack payload. The same selection drew zero neighbours in single-rack mode and one in adjacent-rack mode, with the other stem 3 m from the Crop Tree. The review handoff's default-woodland case does not cover lane-filtered reads. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:190`, `:200`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js:609`, `:613`, `:665`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js:609`. |
| 5. Undrawn competitor share (medium) | Resolved | Undrawn rows copy a numeric share and omit the property when absent. In the actual overlay list assembler an undrawn entry displayed `12.0%`, and an undrawn entry with no share displayed no percentage. The model tests also preserve 0 and retain engine ranks. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:179`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:231`. |
| 6. Keyboard orbit and zoom (medium) | Not resolved in full | Arrows and plain `+`, `=`, `-` route to the camera only while the overlay is open. The key handler leaves focus in place, cancels default actions for those keys and returns before page shortcuts. The camera steps clamp distance and polar angle, and the polar ceiling is below 90° with a positive target height. The handler bypasses cancellation for the Ctrl/Meta browser zoom chords, so the browser retains those shortcuts. The source probe measured zero of six modifier chords canceled. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:321`, `:2870`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:303`, `:824`. |
| 7. Opener for unsized Crop Tree (low) | Resolved | The same height and radius fields used by the frame must be finite before the button is shown. I exercised the actual button gating with a null height, an absent radius and a drawable tree. The first two were hidden and the drawable tree was shown. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:153`, `:172`. |

<details>
<summary>Exact independent probe output</summary>

These Node probes used the vendored controls and renderer, or the candidate's actual page functions with stubbed DOM and transport inputs. They ran from stdin without changing any source or test file.

```text
Document keyup count at close / after release, old: 1/1, 2/2, 3/3; repaired: 0/0, 0/0, 0/0
Late renderer throw: extension lookup, one loss request, then canvas detach; original error rethrown; Three.js canvas listeners=1/1/1
Single rack: request=B, overview=3, detail=1, neighbours=0
Adjacent racks: request=A,B,C, overview=3, detail=3, neighbours=1
Overlay camera keys: 7/7 canceled while open, 0/7 routed while closed, focus unchanged; Ctrl/Meta zoom chords canceled: 0/6
Opener hidden for null height and absent radius; shown with valid sizes
Overlay undrawn rows: 12.0% kept, absent percentage omitted
```

</details>

### Scope and regression audit

- The repair touched the graph checker mode, turntable page and module, and focused tests. The handoff commit touched only `BUILD-HANDOFF.md`. The pinned diff still changes nine allowed paths. There were no edits to `src/Core/**`, `surround.js`, vendored code, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` or tracked reference files. No owner name appears in the repair prose or added UI copy. Protected `origin/main` still resolved to `bdeb6a324acaf4129c10fb0846faac8b64974360` after fetch.
- The one module script, static route and embedded resource are unchanged from the first review. The only new lazy import relative to base is the turntable alongside the pre-existing 2.5D adapter. The graph checks passed for route, embed, acyclicity and byte hygiene. I also checked all nine changed files for CR bytes and BOMs. Three.js remains unreachable from the static 2D entry path.
- Model source is still the frozen rack frame and engine `topFive` in original rank order. There is no new fetch, API route, command dispatch, shared store write or forestry, competition or money calculation. The repair reuses the existing rendering frame cache and adds camera geometry. Source inspection confirms the crop and competitor badges, footprint → rim → ghost → dot → badge order, stump-only geometry, ghost values and default, focus paths and the exact legend sentence “Each shaded floor circle is that tree's true crown footprint.”
- I found no separate new issue or regression in the previously verified scope. The open issues are the incomplete rack coverage and uncanceled browser zoom chords recorded above. The supplied tests still pass the original 20 checks. I did not repeat the builder's live Edge checks, test native browser zoom or GPU release timing, or verify screen-reader behavior.

Historical verdict for `460f8525` was `INTEGRATION DECISION: NEEDS CHANGES`.

## Final verification of `5e6fee5a` (2026-12-08)

I fetched and merged `origin/feat/multi-2d-crop-turntable-style-e-v1` at `5e6fee5ae9690ae97584cba205c9bbad86cfa967` into the review branch with merge commit `d06060a701c3ca03270c5dad5d6c4bd7184dbc26`. The worktree was clean after the merge. The only path differing from the feature tip was this review document. I reviewed the pinned range `4ae2b942b0a3d581f309eb91dde8065898a91976..5e6fee5ae9690ae97584cba205c9bbad86cfa967`, including repair `9e99e3ac45aa5a52bbb5a33a962fd4a31ae1c074` and the handoff update.

### Gates rerun

The commands ran in WSL from `Tools/MultiRackSitkaP1Lab`. The ignored reference was present and matched before and after the Release build. The Release build selected .NET SDK `8.0.134`.

| Gate | Exact command | Status | Observed result |
| --- | --- | --- | --- |
| Release build | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS | `Build succeeded.`<br>`    0 Warning(s)`<br>`    0 Error(s)` |
| Module graph through Node | `node build/2d-gate/module-graph.mjs` | PASS | Exact output below. Exit 0. |
| Module graph direct execution | `./build/2d-gate/module-graph.mjs` | PASS | Identical output below. Exit 0. |
| Turntable checks | `~/.local/node/bin/node tests/crop-turntable/turntable.test.mjs` | PASS | `crop-turntable: 30 checks PASS` |
| Candidate diff | `git diff --check 4ae2b942b0a3d581f309eb91dde8065898a91976 5e6fee5ae9690ae97584cba205c9bbad86cfa967` | PASS | No output. Exit 0. |
| Worktree diff | `git diff --check` | PASS | No output. Exit 0. |
| Reference pin | `sha256sum .p0ref/SitkaLab.Core.dll` | PASS | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll` |
| WSL TCP listeners | `ss -H -ltn '( sport = :33767 or sport = :43649 or sport = :46593 )'` | PASS | No output. Exit 0. The Windows TCP listener command recorded in the original review also returned no output and exit 0. |
| Excluded gates | Full `build/2d-gate.sh`, browser screenshot matrices, `Core.Tests`, `Phase1.Save.Tests`, `selftest.sh`, Unity | NOT TESTED | Skipped per the original packet. |

<details>
<summary>Exact module graph and targeted test output</summary>

Both graph invocations printed the following line.

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, map/view25d/turntable.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

```text
PASS model is built for a living Crop Tree with a matching engine report, and is frozen
PASS competitor ranks follow exactly the engine order (not id or distance order)
PASS an engine entry without a drawable tree is skipped without renumbering the others
PASS shares pass through verbatim; an absent share stays absent (never filled or computed)
PASS an engine competitor that cannot be drawn keeps its engine share; an absent share stays absent
PASS competitor tree records copy the frame values unchanged
PASS neighbours are the living trees within the 9.5 m display radius by xM / zM
PASS the Crop Tree and competitors are never double-counted as neighbours
PASS a tree missing heightM or radiusM produces no 3D record (missing is never zero)
PASS felled trees become stumps with no crown footprint fields; other dead trees are not drawn
PASS no model when the tree is not a Crop Tree, has no matching report, or lacks a recorded size
PASS items from another rack in the frame: neighbours across the rack line count once; the selected rack wins
PASS complete context: three racks all loaded -> contextComplete, 3 of 3, no caveat, neighbours from every rack
PASS single-rack input: only the selected rack loaded -> incomplete, 1 of 3, caveat names the loaded rack
PASS a rack listed in the overview with no items counts as not loaded
PASS the model does not mutate its inputs
PASS ghost opacities are exactly 0.10 / 0.16 / 0.22 and the default is subtle
PASS the two view modes are the named modes, Whole trees by default
PASS camera framing is deterministic; close-up aims lower with a narrower lens; never below the floor
PASS the resource tracker releases each handle exactly once, newest first; a second dispose is a no-op
PASS a resource added after dispose is released at once; a failing release does not stop the others
PASS a failed open (WebGL2 unavailable) releases the canvas it had created and rethrows
PASS a failure while creating the renderer also releases what was created before it
PASS a renderer that fails to build after the context was acquired: context loss requested, host empty, error rethrown
PASS stand-in reproduces the vendored leak: dispose + detach while Control is held leaves a document keyup listener
PASS turntable controls: no document key listener survives close, Control held or not, over three cycles and after release
PASS keyboard: arrows orbit and tilt, + / = / - zoom, other keys do nothing
PASS keyboard: Ctrl / Meta / Alt chords are left to the browser (null); plain and Shift keys still map
PASS keyboard: camera steps stay inside the polar and distance clamps, so the camera never goes below the floor
PASS open refuses a missing host or model before creating anything
crop-turntable: 30 checks PASS
```

</details>

### Resolution

| Item | Verdict | Independent evidence |
| --- | --- | --- |
| Rack completeness disclosure | Resolved for missing detail, with a low-severity empty-rack caveat below | The page passes an active-rack-first entry for each overview rack and uses the frozen frame items from every available rack. The model derives total, loaded count, labels and completeness from those entries. The counts describe what is drawn. The original three-rack fixture produced 1 of 3 in single-rack mode, named Rack 2 as the only loaded rack, and warned that missing trees can make bare floor misleading. With all three populated racks available it produced 3 of 3, drew the other rack's neighbour and cleared and hid the caveat. The probe recorded no additional requests while building the turntable input or filling the overlay. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:193`, `:237`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:152`, `:266`. |
| Keyboard modifiers | Resolved by design | Plain arrows and `+`, `=`, `-` moved the camera and canceled their defaults only while the overlay was open. Shift-plus also worked. Focus stayed in place, the open-overlay handler returned before page shortcuts, and repeated steps respected the polar and distance limits. All 21 Ctrl/Meta/Alt combinations of those seven keys left the camera and default action alone. The code documents preserving browser zoom and history navigation, and the test checks all three modifiers plus Shift. Preserving standard browser zoom and navigation is appropriate here because camera inspection has unmodified shortcuts and the browser controls remain available while reading the overlay. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:329`, `:2879`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:332`, `:873`, `Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs:517`. |

<details>
<summary>Exact independent probe output</summary>

The Node probes exercised the actual lane loader, frame composition, turntable input, model, overlay text assembly, page key routing and camera method with stubbed DOM and transport inputs. The camera probe used the vendored PerspectiveCamera. They ran from stdin without changing source or tests.

```text
Single rack: request=B, racks=1/3, complete=false, neighbours=0, disclosure=This view has Rack 2 loaded only. Trees on the other racks are not shown, so bare floor may not be open ground.
Adjacent racks: request=A,B,C, racks=3/3, complete=true, neighbours=1, disclosure=(hidden)
All three detail records with one empty rack: model reports 2/3 and shows a conservative disclosure.
Camera: all 7 plain keys and Shift+ move and cancel defaults only while open, 21 Ctrl/Meta/Alt chords leave camera and defaults alone, focus unchanged, polar and distance clamps confirmed.
Opener: valid sizes shown, null height and absent radius hidden.
```

</details>

### Scope and prior regressions

- The final repair touched the turntable adapter in `main.js`, its module, copy and CSS, and the focused test. The handoff commit touched only `BUILD-HANDOFF.md`. The pinned full diff has nine allowed paths. Its forbidden-path diff is empty for Core, `surround.js`, vendored code, Assets, Packages, ProjectSettings, project docs and tracked reference files. No owner name appears in the repair prose or added UI copy. Protected `origin/main` still resolved to `bdeb6a324acaf4129c10fb0846faac8b64974360` after fetch.
- The stand's lane loader, visibility selector and detail API are unchanged from base. The turntable added no fetch or data route. One static module route and one embedded resource serve its asset, and the HTML still has the single module script for `multi/main.js`. The graph's only added lazy target remains `turntable.js` alongside the existing 2.5D adapter. The checker is `100755` at both pinned endpoints. None of the nine changed files contains a CR byte or BOM.
- The model still reads engine geometry, status and `topFive` order and shares, including undrawn share rows. Completeness is display counting. No forestry, competition or money calculation was added. The footprint → rim → ghost → dot → badge order and stump path are unchanged. The exact legend line is “Each shaded floor circle is that tree's true crown footprint.” (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html:1321`). The 30-check run retains the earlier Control-press disposal, failed renderer construction, resource tracking, ghost defaults and engine-order assertions. The independent handler probe also repeated opener gating and the three-rack probe checked the undrawn 12.0% share.

### Residual non-blocking issue and limits

A loaded rack with no tree items is counted as unloaded (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:207` and `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js:152`). Custom woodlands explicitly permit empty racks (`Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaExperiment.cs:86`). With all three detail records supplied and one empty rack, the probe showed 2 of 3 and a warning even though the view has all available trees. This is a new, conservative false warning in a supported case. It does not hide a tree or claim an unshown gap is open, so I am treating it as low severity and non-blocking. I found no separate regression. Live rendering, native browser shortcuts, assistive technology output and actual GPU release timing were not independently tested in this round.

INTEGRATION DECISION: APPROVE
