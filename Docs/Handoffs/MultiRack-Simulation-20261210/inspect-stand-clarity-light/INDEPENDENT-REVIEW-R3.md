# Inspect Stand independent re-review, round 3

Reviewer: OpenAI Codex, actual provider OpenAI, model `gpt-6.1-sol`, high reasoning effort, through T3 Code. Fresh review context; I did not implement this feature or write rounds 1 or 2. No source changes made.

Exact feature SHA reviewed and tested: **`6d7a27d712e1458e28bd7d6d4153e1e8a4aae643`**. Base: `17025bd3cf5bebcba1926284553d74c98d58a9aa`. Repair comparison: `ffcbef3048bd314f5884746f63f0aad6ff7fdbc6` to that exact SHA (implementation `e5b60d461e4d54738c06d63044876e0a7cfb942c`, followed by a handoff SHA note).

Read AGENTS.md, CLAUDE.md, AgentWorkflow.md, current-milestone.md, multi-agent instructions, R2 and the builder's Repair 2 claims. Initial review branch/worktree was clean. Fetched the feature branch, checked out the exact SHA detached and confirmed it before building/testing. All original builds/suites ran detached using real Linux executables. Independent probes imported the exact worktree modules; mutations used an archived throwaway copy outside the worktree. Returned to `review/multi-2d-inspect-stand-clarity-light-v1` at `8a0753817da0f409a4a4746aaecac63a8c019497`, with clean status, before creating this document.

**R2-2 is owner-waived:** outer-band stem compression is an accepted visual trade-off of the 1.65x core spread. It is not re-opened, counted or used to block this verdict.

All line numbers refer to the reviewed SHA. `view25d/` abbreviates `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/`.

## R2-1 closure: original fixtures pass, underlying requirement remains open

Independent probes used vendored Three.js OrthographicCamera, Raycaster.setFromCamera, actual opaque meshes, and production **inspectOverlayMarkup -> nearestTreeAt(..., {solidOnly:true})**. Expected identities came from mesh-ray intersections, not repair helpers or builder tests.

The exact R2 50-degree case now passes: spherical oak A radius 2 m at (0,10,0), spherical beech B radius 1 m at A + 0.5*(0,cos50,sin50). Both asset crownPoints and recorded-size inputs select A at A's projected centre. The R2 box fixture also passes: A centre z=2 with depth 4 m, B centre z=3 with depth 1 m; at x=1.5,y=10, A's near face z=4 wins over B's z=3.5. Verbatim independent output:

```text
exact sphere asset=true: ray=A pick=A
exact sphere asset=false: ray=A pick=A
exact R2 box: ray=A pick=A
```

However, fixed slab directions still move a hidden crown's estimated surface ahead of a visible crown in plausible, non-edge layouts. **R3-1 below is blocking and keeps R2-1 open.**

## New findings

### R3-1 — blocking — fixed-direction bounds can select a hidden cone through a visible broadleaf crown

Locations: `view25d/turntable.js:771` (BOUND_DIRECTIONS, fixed tilts at :774), :785 (enterBoundedPoints), :825-834 (surface-depth choice), :856-858 (winner). Consumer: `view25d/adapter.js:1457-1468` emits the rival rank-toggle for the wrong tree.

The 29-direction convex bound does not preserve actual surface order. Cone slope depends on crown aspect ratio, while the added tilted slab normals use only 0.2 and 0.5. The bound can put a cone surface significantly ahead of its triangles. A small relative approximation error does not guarantee visibility order for overlapping crowns.

Reproducible rounded fixture (metres, ground y=0, both opaque solid rivals, DBH 40 cm):

| Crown | Geometry | Centre (x,y,z) | Scale (x,y,z) |
| --- | --- | --- | --- |
| A, hidden at pointer | ConeGeometry(1,2,32) | (-1.85,11.17,-0.83) | (2.54,4.44,2.54) |
| B, visible at pointer | SphereGeometry(1,24,16) | (0.95,8.41,-1.40) | (2.87,2.87,2.87) |

A is a 15.61 m conifer, crown base 6.73 m, radius 2.54 m; B is an 11.28 m broadleaf, crown base 5.54 m, radius 2.87 m. Stems are approximately 2.86 m apart. These are ordinary overlapping crowns with separate stems. CrownPoints are transformed geometry vertices. The same failure occurs when B uses recorded broadleaf size instead, so it does not depend on B's detailed crownPoints. A's cone has fewer than 240 vertices.

Camera: OrthographicCamera(-20,20,15,-15,.1,500), viewport 1200x900, 30 px/m; at (0,10+80*cos50,80*sin50), looking at (0,10,0). Click **(587.3,438.1)**. Actual B surface is 0.365 m ahead of A; pointer is **7.759 px inside both hulls**, beyond 3 px slack. An 11x11 integer-pixel grid centred here gives **82 wrong picks / 121 compared pixels** at 50 degrees. This is not a sub-pixel seam, leaf-card hole, stem band or slack fallback.

Verbatim output (grid counts compare rays meeting both crowns):

```text
rounded fixture deg=0: ray=B pick=A surfaceGap=0.321229696837932 rimDistance=31.17484285247175 wrongGrid=84/121
rounded fixture deg=1: ray=B pick=A surfaceGap=0.32579845629601323 rimDistance=31.5995140085825 wrongGrid=84/121
rounded fixture deg=5: ray=B pick=A surfaceGap=0.32693726043693516 rimDistance=32.80944065795621 wrongGrid=85/121
rounded fixture deg=10: ray=B pick=A surfaceGap=0.3276682380434863 rimDistance=32.795031398618406 wrongGrid=83/121
rounded fixture deg=20: ray=B pick=A surfaceGap=0.32977484744516516 rimDistance=26.63435804336048 wrongGrid=81/121
rounded fixture deg=50: ray=B pick=A surfaceGap=0.36516832651309983 rimDistance=7.758657165831834 wrongGrid=82/121
rounded recorded broadleaf 50deg ray=B pick=A
visible focal behind-bound test ray=B pick=A
visible crop behind-bound test ray=B pick=A
```

Changing visible B to role focal or crop also lets hidden rival A win. The intent remains presentation-only, but can preview-fell the wrong rival through the focal/selected Crop Tree.

Read-only module-load instrumentation exported original private helpers without modifying source. Both bounds return finite entries: **neither target uses the axis fallback** here. Smaller computed depth favours A while actual mesh rays favour B:

```text
rounded 50deg bounded enters=[{"id":"A","s":-170.73081235999538,"depth":-0.6830598614122461},{"id":"B","s":-170.44538013328116,"depth":-0.6819179041139296}]
rounded 50deg real hits=[{"id":"B","d":79.68841294668974,"world":[-0.4233333333333358,10.504148592977115,-0.016282887772852472]},{"id":"A","d":80.05358127320284,"world":[-0.4233333333333358,10.269422917244524,-0.2960180551012813]}]
```

Minimal standalone reproduction, run outside the worktree with REVIEW set to the designated worktree, Node v22.22.1 and NODE_OPTIONS=--no-warnings:

```js
import {pathToFileURL} from 'node:url';
const root = process.env.REVIEW + '/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/';
const T = await import(pathToFileURL(root + 'turntable.js'));
const V = await import(pathToFileURL(root + 'vendor/three.module.min.js'));
const a = 50 * Math.PI / 180;
const camera = new V.OrthographicCamera(-20,20,15,-15,.1,500);
camera.position.set(0,10+80*Math.cos(a),80*Math.sin(a));
camera.lookAt(0,10,0); camera.updateMatrixWorld(true);
const project = (x,y,z) => {
  const p = new V.Vector3(x,y,z).project(camera);
  return {x:(p.x+1)*600,y:(1-p.y)*450,depth:p.z};
};
function crown(id,geometry,position,scale,conifer) {
  const mesh = new V.Mesh(geometry,new V.MeshBasicMaterial());
  mesh.position.set(...position); mesh.scale.set(...scale); mesh.updateMatrixWorld(true);
  mesh.userData.id=id;
  const points=[], attr=geometry.attributes.position;
  for(let i=0;i<attr.count;i++) {
    const p=new V.Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
    points.push(p.x,p.y,p.z);
  }
  return {mesh,item:{treeId:id,label:id,role:'rival',rank:id==='A'?1:2,
    strength:'Strong',x:position[0],y:0,z:position[2],dbhCm:40,
    heightM:position[1]+scale[1],crownBaseM:position[1]-scale[1],
    radiusM:scale[0],conifer,crownPoints:points}};
}
const A=crown('A',new V.ConeGeometry(1,2,32),[-1.85,11.17,-.83],[2.54,4.44,2.54],true);
const B=crown('B',new V.SphereGeometry(1,24,16),[.95,8.41,-1.40],[2.87,2.87,2.87],false);
const out=T.inspectOverlayMarkup({items:[A.item,B.item],project,pxPerM:30,
  viewport:{width:1200,height:900,top:0,bottom:0},tagMode:'hover'});
const x=587.3,y=438.1,ray=new V.Raycaster();
ray.setFromCamera(new V.Vector2(x/600-1,1-y/450),camera);
console.log('ray='+ray.intersectObjects([A.mesh,B.mesh],false)[0].object.userData.id,
  'pick='+T.nearestTreeAt(out.targets,x,y,{solidOnly:true}));
// Observed: ray=B pick=A
```

Close this interior visibility error with regression coverage before integration. This is within R2-1 scope; it does not ask to change the waived spread trade-off.

### R3-2 — should-fix — stem regression does not detect removal of all stem solids

Location: `Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs:582-609`; target field `view25d/turntable.js:3033`.

On an independent throwaway copy, replacing `stemShape: stemShapeOf(it)` with `stemShape: null` leaves the whole clarity suite at **34 checks PASS**. Stem-only hits then fall back to recorded crown-centre depth; the stem test's selected examples retain the expected winner. It does not establish that the cylinder surface code is required. Add an overlap where surface depth and that fallback order disagree. This test gap is additional evidence, not a second gameplay blocker by itself.

## Independent adversarial sweeps and edge handling

Deterministic LCG seed 0x61372026, update `(imul(seed,1664525)+1013904223) >>> 0`, divided by 2^32. Forty two-tree layouts per elevation, 150 uniformly sampled pointer positions in the combined crown-hull bounding box per layout; **30,000 queries per sweep**. Cameras were 1,20,50,75,88 degrees from vertical. The 88-degree run deliberately stress-tests below the adapter's approximately 79-degree limit; the blocking 50-degree fixture is within normal limits. Exact overhead was tested separately above.

Shapes cycle A through sphere/ellipsoid/cone/box, with random B shape; radii approximately 1-3.4 m, centres y=7-14 m, ellipsoid/cone/box half-heights 2-6 m, separated stem x positions, overlapping crown positions. Spheres/ellipsoids use SphereGeometry(1,24,16), cones ConeGeometry(1,2,32), boxes BoxGeometry(2,2,2). Upright DBH 40 cm CylinderGeometry stems are included in rays. All meshes opaque. First run mixes procedural recorded sizes and asset crownPoints; **boxes always use crownPoints**, since a recorded broadleaf is an ellipsoid. Second run uses crownPoints for every crown and repeats the seed/layout/query sequence.

`mismatch` counts every disagreement, including intentional 3 px rim and wider stem bands. `interior` is a conservative blocker-candidate subset: actual ray meets both crowns, neither compared hit is a stem, distance to both crown-hull boundaries >3 px, actual surface gap >0.1 m, and two different non-null winners. Raw `edge` means **all remaining mismatches**, including band/fallback/tiny-gap/absence cases: it is not proof each is harmless edge slack. `nullPick` is a subset of mismatch. Only the reduced interior fixture above is needed to block.

Verbatim mixed-path results:

```text
sweep fromVertical=1: {"tested":6000,"mismatch":247,"interior":10,"edge":237,"nullPick":0}
sweep fromVertical=20: {"tested":6000,"mismatch":242,"interior":5,"edge":237,"nullPick":0}
sweep fromVertical=50: {"tested":6000,"mismatch":239,"interior":1,"edge":238,"nullPick":2}
sweep fromVertical=75: {"tested":6000,"mismatch":186,"interior":0,"edge":186,"nullPick":1}
sweep fromVertical=88: {"tested":6000,"mismatch":223,"interior":9,"edge":214,"nullPick":1}
sweep TOTAL {"tested":30000,"mismatch":1137,"interior":25,"edge":1112,"nullPick":4}
```

Verbatim all-asset-path results:

```text
sweep fromVertical=1: {"tested":6000,"mismatch":258,"interior":10,"edge":248,"nullPick":0}
sweep fromVertical=20: {"tested":6000,"mismatch":280,"interior":6,"edge":274,"nullPick":0}
sweep fromVertical=50: {"tested":6000,"mismatch":254,"interior":3,"edge":251,"nullPick":0}
sweep fromVertical=75: {"tested":6000,"mismatch":214,"interior":0,"edge":214,"nullPick":0}
sweep fromVertical=88: {"tested":6000,"mismatch":221,"interior":8,"edge":213,"nullPick":0}
sweep TOTAL {"tested":30000,"mismatch":1227,"interior":27,"edge":1200,"nullPick":0}
```

Additional independent results:

```text
ghost click=A hover=G
2px rim slack accepted vertices=40/40
focal pick=A
crop pick=A
empty ground pick=null
no view legacy pick=old-near
stem band dx=0: ray=S pick=S
stem band dx=7: ray=null pick=S
stem band dx=9.1: ray=null pick=null
perspective safety 1: finite=true pick=A
perspective safety 50: finite=true pick=A
perspective safety 88: finite=true pick=A
```

Ghost is in front: click ignores it while hover names it. Source :850 excludes every non-solid target before geometry irrespective of shape/depth. Isolated focal/selected Crop crowns remain hittable; R3-1 still wrongly bypasses them in overlap. Rim probe extends each vertex outward 2 px and retains the target. For an isolated 40 cm stem at 30 px/m, +7 px misses the cylinder but is inside its 9 px hit band: axis fallback retains S; +9.1 px is rejected. This is intended pointer tolerance, not counted as a visibility blocker. Hand-made targets with no camera view retain the old depth order.

Adapter :1889 really constructs an OrthographicCamera. Affine inversion is exact for that camera. Perspective probes at 1/50/88 degrees threw no exception, produced finite inverse entries and no NaN/Infinity in markup, and returned an identity. They establish safe finite degradation for those probes, **not perspective picking accuracy**; no general perspective accuracy guarantee exists.

## Regression closures, intent boundary and cost/lifecycle

- **F3 selected Crop gold marker:** ranked-selected fixture passes; source :3051-3055 keeps gold marker alongside rival rim/rank. Original closure retained.
- **F5 overhead outlines:** overhead Sitka/oak/beech and stretched-asset tests pass unchanged; repair does not alter crownSilhouetteOf. Original outline closure retained, independent of R3-1 depth error.
- **F8 tag layout:** 95/95 stress placement at both resolutions, insets/readout exclusion and no-overlap tests pass unchanged. No repair delta to layoutTags. Browser font/HUD appearance unverified.
- **T typing guard:** mounted input/textarea/contenteditable/focused-field tests pass; adapter checks both event target and focused element before inspectStandKeyAction. main.js/adapter.js byte-unchanged since ffcbef30.
- **Preview Fell remains presentation-only:** adapter :1451-1469 -> rank-toggle intent; existing main.js handleMapIntent -> toggleCompetitorRank/toggleDraft. Mounted real-adapter click and actual-main.js digit/intent tests passed, with no command/time advance/frame mutation. Wrong target identity remains the blocker; it does not introduce an engine cut.
- **No new event/resource leak identified:** repair registers no listeners, timers, GPU resources or RAF callbacks. Shared view and target shapes live in the current overlay result; update replaces it and disposal clears it. Existing close/reopen/disposal suites pass. No live heap/GPU profiling performed.
- **Some new per-draw CPU/allocation work exists:** adapter :496 calls refreshInspectOverlay each draw; turntable :3023 inverts once per overlay, :3033 constructs crown/stem shape arrays per target. Procedural samples regenerate in addition to silhouette work. Thus zero added per-frame work would be inaccurate. Ray construction/slab intersections occur in nearestTreeAt on click/hover, not every draw; hover invokes it twice. Bounds recompute directional extrema per queried target rather than caching them. No timing regression is proven, and this is not another blocker; actual frame cost is unverified.

## Scope, names and asset fences

Repair delta against ffcbef30 touches **only four files**: turntable.js, clarity tests, BUILD-HANDOFF.md, routing-ledger.jsonl. Inspected repair diff, cumulative main.js/adapter.js diff and relevant cumulative turntable changes/closures. Earlier regression tests pass. No gameplay or architecture change outside the repair was found.

Cumulative changed-file list from `git diff --name-only 17025bd3 6d7a27d7`:

```text
Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/BUILD-HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/routing-ledger.jsonl
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js
Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs
Tools/MultiRackSitkaP1Lab/tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
```

All inside task fence including owner-widened main.js. No package/dependency/LFS addition, engine edit, serialized asset edit, frozen baseline edit or generated project-file hand edit. No unrelated tracked changes present or absorbed. Protected test-instand-inspection unmodified.

```bash
git diff --quiet ffcbef30 6d7a27d7 -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
# exit 0
git diff --check 17025bd3 6d7a27d7
# exit 0, no output
# The requested account token is encoded here to keep this document name-free.
account_token=$(printf '\x6a\x65\x72\x6d\x75\x72')
git diff 17025bd3 6d7a27d7 | grep -E '^\+' | grep -n -i -E "/home/[a-z]|Users[/\\\\][a-z]|$account_token"
# exit 1, no output (no matches)
```

Ledger's 24 committed lines each parse through Python json.loads; content audit found no account paths. Verbatim: `ledger JSON valid lines=24 accountPaths=False`. Current-tree/fix-forward audit only, not a history-scrubbing assertion.

Pack regeneration: **NOT RUN to completion**, workshop pinned inputs unavailable. Bare --check first returned usage exit 2 for missing --workshop; retried complete command:

```bash
python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop "/media/$USER/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/" --check
```

Exit 1, verbatim:

```text
PACK-TREES FAIL: no location holds the pinned bytes of exports/asset-manifest.json (pinned 6258d2343527b00760ec6cb7fc0134d982d4cc652b7db0d8d8a8a55df0061290); tried exports/asset-manifest.json (missing); archive/oak-pilot-20261203/exports/asset-manifest.json.backup (missing)
```

Blob substitute: `git rev-parse 17025bd3:<path>` against working-tree `git hash-object <path>`, plus `git diff --quiet 17025bd3 6d7a27d7` on geometry.js, surround.js and the entire view25d/assets directory (exit 0). Geometry includes packed tree asset blocks; all byte-identical to base, not regenerated.

| Path under view25d unless stated | Identical base/current Git blob |
| --- | --- |
| geometry.js | `46e99fbfd488ee439e15bebd528095e5a67e9e6f` |
| assets/trees-provenance.json | `1bbecf8528166c8a07120b59e963d3e87aea013d` |
| surround.js | `b482ad3e0c6c4e724b9830491a14aac0b64158d7` |
| tests/view25d-slice/test-instand-inspection.mjs under lab root | `30db3b329c380999c0836b1ba21b36124baf1d49` |

## Exact verification commands and observed results

From lab directory, detached at exact SHA, real Linux executables:

```bash
git fetch origin feat/multi-2d-inspect-stand-clarity-light-v1
git checkout --detach 6d7a27d712e1458e28bd7d6d4153e1e8a4aae643
git rev-parse HEAD
# 6d7a27d712e1458e28bd7d6d4153e1e8a4aae643
export NODE_OPTIONS=--no-warnings
node_bin=$HOME/.local/node/bin/node
"$node_bin" --version
# v22.22.1
"$HOME/.dotnet/dotnet" build src/Ui/SitkaP1.Ui.csproj -c Release
```

Build exit 0, verbatim:

```text
Build succeeded.
    0 Warning(s)
    0 Error(s)
```

Each original suite below exited 0; lines observed independently:

| Exact command | Verbatim result line |
| --- | --- |
| `"$node_bin" tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `"$node_bin" tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 34 checks PASS` |
| `"$node_bin" tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `"$node_bin" tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `"$node_bin" tests/view25d-slice/test-instand-inspection.mjs` | `INSTAND-INSPECTION PASS: 84 assertions` |
| `"$node_bin" tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `"$node_bin" tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `"$node_bin" tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 42 passed, 0 failed` |
| `"$node_bin" tests/candidate-cycling/candidate-cycling.test.mjs` | `candidate-cycling: 73 passed, 0 failed` |
| `"$node_bin" tests/view25d-slice/test-camera-controls.mjs` | `CAMERA-CONTROLS PASS: 48 assertions` |
| `out=$(mktemp -d /tmp/ccf-r3-checks.XXXXXXXX); SKIP_DRIVE=1 NODE="$node_bin" bash tests/view25d-slice/run-view25d-slice-linux.sh "$out/slice"` (NODE_OPTIONS exported) | `OVERALL: PASS (27 passed, 0 failed)` |

Command `"$node_bin" build/2d-gate/module-graph.mjs` exited 0; verbatim:

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/contract.js, map/minimap.js, map/map-key.js, map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

Before/after build, `sha256sum .p0ref/SitkaLab.Core.dll` gave `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. After build, both src/Core/bin/Release/net8.0/SitkaLab.Core.dll and src/Ui/bin/Release/net8.0/SitkaLab.Core.dll matched. No reference bytes changed.

Independent probes were run with:

```bash
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" /tmp/ccf-r3-probe.mjs
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" /tmp/ccf-r3-asset-probe.mjs
```

Scratch probes were external verification evidence; the deterministic blocker reproduction is preserved above and was independently rerun against a fresh archive of the exact reviewed SHA (ray=B pick=A). Exploratory fixture setup was corrected before the reported sweep: a box without crownPoints represents an ellipsoid in production, so every reported box supplies actual crownPoints.

## Independent mutation probes

Created an archived copy outside the worktree, restored original turntable source between mutations, ran unmodified clarity test after each:

```bash
scratch=$(mktemp -d /tmp/ccf-r3-mutations.XXXXXXXX)
git archive HEAD Tools/MultiRackSitkaP1Lab | tar -x -C "$scratch"
# Save original source outside worktree; replace one exact occurrence per mutation.
NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" "$scratch/Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs"
```

| Mutation on copy only | Observed outcome |
| --- | --- |
| Replace `const depth = surfaceDepthOf(t, x, y, Boolean(inCrown), Boolean(onStem));` with `const depth = isNumber(t.depth) ? t.depth : 0;` | **Caught**, exit 1: `AssertionError [ERR_ASSERTION]: asset crownPoints: the click selects the visible foreground crown A`; actual B-hidden-beech, expected A-visible-oak. |
| Replace `stemShape: stemShapeOf(it)` with `stemShape: null` | **Survived**, exit 0: `inspect-stand-clarity: 34 checks PASS`. R3-2. |

No mutated module executed in or copied back into the real worktree.

## Unverified and publication constraints

No live browser/headless Edge/CDP smoke. Real page pointer events on packed crowns, GPU visibility/material alpha, actual font/HUD wrapping and frame/heap performance remain unverified. Vendored Three.js geometric comparisons and mounted stub-renderer tests do not claim those observations. No preview tools, protected ports :33767/:43649/:46593, or legacy CDP drivers used. Slice ran SKIP_DRIVE=1; no browser/server left running by this review. No Unity/Blender, full 2d-gate.sh, selftest.sh, Core.Tests or Phase1Save.Tests execution, as directed. Pack check NOT RUN to completion; byte-equality substitute passed.

Dashboard/publisher synchronization not performed or verified in this bounded documentation-only review; operational handoff item for coordinator. No source, active-task ledger or generated dashboard file edited by reviewer.

R1/R2 preserved unchanged, original blobs `90f36856ff23672c45144c7d9e0c78b70e204496` and `70a22752d3121435b3cb6e651cb0826406c3aa35`. Review branch receives only this new file. No integration/merge or feature-branch push performed by reviewer.

One blocking finding remains: R3-1, unresolved interior visibility part of R2-1. R3-2 is should-fix coverage; R2-2 owner-waived and not counted.

INTEGRATION DECISION: NEEDS CHANGES
