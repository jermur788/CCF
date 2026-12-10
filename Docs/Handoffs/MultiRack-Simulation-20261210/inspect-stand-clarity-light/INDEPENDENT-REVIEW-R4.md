# Inspect Stand independent re-review, round 4

Reviewer: OpenAI Codex, provider OpenAI, actual model `gpt-6.1-sol`, high reasoning effort, through T3 Code. Fresh context; I did not implement the feature or write rounds 1-3. No source modifications made.

Exact SHA reviewed and tested: **`22c8b8b60bb6c4a85d21594c060f3bc154015b1b`**. Base: `17025bd3cf5bebcba1926284553d74c98d58a9aa`. Repair comparison: `6d7a27d712e1458e28bd7d6d4153e1e8a4aae643` to that SHA, including code commit `ea2d3690c203672cc87a41fa7d78edf9abd1c0d0` and the handoff-only successor.

Read AGENTS.md, CLAUDE.md, AgentWorkflow.md, current-milestone.md, multi-agent instructions, R3 including its reproduction, and the builder's Repair 3 claims. Designated review worktree initially clean at `b6e895b058438f99d129dc8c7497a5e57ba72aca`. Fetched feature branch, checked out exact SHA detached and confirmed HEAD. All builds, original suites, independent ray comparisons and mutation-copy creation occurred at that SHA. Returned to `review/multi-2d-inspect-stand-clarity-light-v1` at `b6e895b0`, clean, before creating this document. Only this document is published.

**R2-2 remains owner-waived:** outer-band trunk compression from the 1.65x blow-up is an accepted visual trade-off. It is not reopened, counted or used to block.

Line references are to the reviewed SHA. `view25d/` abbreviates `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/`.

## Verdict and closure

**NEEDS CHANGES.** R3-1's original cone/sphere fixture is repaired, but selecting a hidden rival through a visible foreground crown still occurs on actual packed Sitka LOD0 crowns. New blocking finding **R4-1** reproduces it through the production inspection layer. **R3-2 is closed:** independently removing stem solids fails the unmodified clarity suite, and the new R3-2 group also fails when the harness continues past earlier failures.

No new should-fix or nit. The sampled-outline limitation was acknowledged by the builder, but is not owner-waived. Its demonstrated consequence is a wrong rival identity, not merely an unclickable decorative sliver.

## R3-1 original reproduction

Extracted and ran the exact standalone JavaScript from R3, unchanged, against the new modules. Verbatim:

```text
ray=B pick=B
```

Independently expanded that rounded cone A / sphere B fixture using real vendored Three.js OrthographicCamera, Mesh and Raycaster. At 50 degrees, pointer (587.3,438.1); at other angles, projection of (-0.4233,10.5041,-0.0163), as in R3. Each 11x11 integer-pixel grid surrounds the rounded pointer and compares every ray meeting both meshes; **no near-surface pixels silently removed**.

At every centre, Raycaster=B and pick=B for all four combinations: A points/B points, A mesh/B mesh, A points/B recorded, A mesh/B recorded.

| Degrees from vertical | Points/points wrong/compared | Mesh/mesh wrong/compared | Points/recorded and mesh/recorded, each | Those wrong pixels with surface gap <2 cm |
| --- | --- | --- | --- | --- |
| 0 | 0/121 | 0/121 | 2/121 | 2 |
| 1 | 0/121 | 0/121 | 2/121 | 2 |
| 5 | 0/121 | 0/121 | 2/121 | 2 |
| 10 | 0/121 | 0/121 | 1/121 | 1 |
| 20 | 0/121 | 0/121 | 2/121 | 2 |
| 50 | 0/121 | 0/121 | 4/121 | 4 |

Recorded B is analytic, while the reference sphere has 24x16 facets: zero disagreements outside the 2 cm facet/seam band used by the builder's test. These differ from the original 0.365 m reversal. At 50 degrees, B as focal or selected Crop Tree remains selected with either points or recorded B.

## R4-1  blocking  sampled rim rejects the real foreground crown before ray testing

Locations: `view25d/turntable.js:1086-1091` (sampled hull prefilter); `:1059-1061` (crown intersection requires inCrown); `:2166-2169` (240-vertex sampling per primitive). Consumer: `view25d/adapter.js:1457-1465` emits rank-toggle for the wrong rival.

The full geometry and shifted matrix are correctly handed over, but their exact intersection is never attempted outside the sampled 2D hull plus 3 px and stem band. That hull is inscribed, not a conservative enclosing bound. Actual foreground triangles project outside it, while a hidden rival passes its own hull test.

Reduced production-layer fixture:

- Real packed `sitka-spruce:mature:0`, decoded from unchanged TREES block. Two Crown primitives total 9,562 triangles; Trunk excluded.
- Inspected Crop Tree F at map (0,0), rival A at (3.16,1.09), height 22 m, crown base 8 m, radius 2.85 m, DBH 34 cm, flat ground. Ordinary overlapping mature trees with separate stems.
- Production `createInspectionLayer`, blowUp=1.65, places A at scene (5.214,0,-1.7985); F stays at origin. Both solid.
- OrthographicCamera(-20,20,15,-15,.1,500), position (-20.84,68.51,50.42), lookAt(0,10,0), 1200x900, 30 px/m. Approximately 43 degrees from vertical, inside production range.
- Click **(663.2,323.3)**. Raycaster meets **F** at 76.63123859558998, then A at 78.50503434758839: **F is 1.873795751998415 m nearer**. Production `inspectOverlayMarkup -> nearestTreeAt(...,{solidOnly:true})` returns **A**.
- Pointer is **5.796952762014414 px outside F's sampled rim**, **14.639192372352626 px inside A's rim**. Stem-segment distances 179/106 px exclude band explanations. F has 461 sample vertices across its two Crown primitives; those do not bound its full crown.
- Integer grid x=658..668, y=318..328: **80 wrong picks / 108 rays meeting both crowns**. Not sub-pixel or a 3 px rim touch.
- Replace only the probe's crownPoints with all transformed actual crown vertices; keep same crownMesh, matrices, exact ray code, camera and inputs. Centre becomes F; grid **0 wrong / 108**. No production edits. This isolates the prefilter.

Verbatim:

```text
packed ray=F pick=A fullOutlinePick=F
{"wrong":80,"compared":108,"fullWrong":0}
```

Meshes use the packed primitives' actual front/double-sided settings. As requested, geometric visibility is the Three.js Raycaster criterion; alpha-cut texture pixels are not sampled by either Raycaster or this picker. No GPU visibility claim.

A conservative mesh prefilter must allow every real crown hit to reach the exact test. An exterior crown triangle must also be tested when the pointer lies over that tree's stem band: removing only the early continue while retaining surfaceHitOf's inCrown gate is insufficient. Add regression through the real packed-asset layer; the current box-geometry hand-over test and primitive sweeps miss this.

### Standalone reduced reproduction

Run outside the repository with REVIEW set to the designated worktree, detached at the reviewed SHA, Linux Node v22.22.1 and NODE_OPTIONS=--no-warnings. Uses existing packed assets, no dependencies/network/WebGL. Mesh copies use the layer's actual crown geometry and matrices; independently verified below against drawn instance matrices.

```js
import {pathToFileURL} from 'node:url';
const root=process.env.REVIEW+'/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/';
const T=await import(pathToFileURL(root+'turntable.js'));
const V=await import(pathToFileURL(root+'vendor/three.module.min.js'));
const G=await import(pathToFileURL(root+'geometry.js'));
const packed=G.decodeTreesPayload().models['sitka-spruce:mature:0'];
const primitives=packed.primitives.map(p=>{
  const geometry=new V.BufferGeometry();
  geometry.setAttribute('position',new V.BufferAttribute(p.position,3));
  geometry.setIndex(new V.BufferAttribute(p.index,1));
  return {node:p.node,role:p.alpha==='MASK'?'foliage':'bark',geometry,
    material:new V.MeshBasicMaterial({side:p.doubleSided?V.DoubleSide:V.FrontSide})};
});
const items=[['F',0,0],['A',3.16,1.09]].map(([treeId,xM,zM])=>({
  treeId,label:treeId,xM,zM,speciesId:'sitka-spruce',speciesLabel:'Sitka spruce',
  elevationM:0,heightM:22,crownBaseM:8,radiusM:2.85,dbhCm:34,
  status:'Living',isCrop:treeId==='F',isHabitat:false
}));
const model=T.buildTurntableModel({items,competition:{
  targetTreeId:'F',topFive:[{treeId:'A',sharePercent:20}]}},'F');
const assetRecords=items.map(t=>({
  treeId:t.treeId,speciesId:t.speciesId,variant:'mature',
  trunkMatrix:new V.Matrix4().makeTranslation(t.xM,0,-t.zM).toArray(),
  crownMatrix:new V.Matrix4().makeTranslation(t.xM,0,-t.zM).toArray(),
  barkColor:[1,1,1],foliageColor:[1,1,1]
}));
const layer=T.createInspectionLayer({model,assetRecords,modelFor:()=>({primitives}),
  groundAt:()=>0,sceneZ:z=>-z,standBatches:[],blowUp:1.65});
const meshes=[],fullItems=layer.overlayItems().map(it=>{
  const crownPoints=[];
  for(const p of it.crownMesh){
    const original=primitives.find(v=>v.geometry===p.geometry);
    const mesh=new V.Mesh(p.geometry,original.material);
    mesh.matrixAutoUpdate=false;mesh.matrix.copy(p.matrix);mesh.updateMatrixWorld(true);
    mesh.userData.id=it.treeId;meshes.push(mesh);
    const pos=p.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const v=new V.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      crownPoints.push(v.x,v.y,v.z);
    }
  }
  return {...it,crownPoints};
});
const camera=new V.OrthographicCamera(-20,20,15,-15,.1,500);
camera.position.set(-20.84,68.51,50.42);camera.lookAt(0,10,0);camera.updateMatrixWorld(true);
const project=(x,y,z)=>{
  const p=new V.Vector3(x,y,z).project(camera);
  return {x:(1+p.x)*600,y:(1-p.y)*450,depth:p.z};
};
const overlay=items=>T.inspectOverlayMarkup({items,project,pxPerM:30,
  viewport:{width:1200,height:900},tagMode:'hover'});
const out=overlay(layer.overlayItems()),full=overlay(fullItems),ray=new V.Raycaster();
const pick=(out,x,y)=>T.nearestTreeAt(out.targets,x,y,{solidOnly:true});
const hits=(x,y)=>{
  ray.setFromCamera(new V.Vector2(x/600-1,1-y/450),camera);
  return ray.intersectObjects(meshes,false);
};
console.log('packed ray='+hits(663.2,323.3)[0].object.userData.id,
  'pick='+pick(out,663.2,323.3),'fullOutlinePick='+pick(full,663.2,323.3));
let wrong=0,compared=0,fullWrong=0;
for(let x=658;x<=668;x++)for(let y=318;y<=328;y++){
  const h=hits(x,y);
  if(!h.some(v=>v.object.userData.id==='F')||!h.some(v=>v.object.userData.id==='A'))continue;
  compared++;
  if(pick(out,x,y)!==h[0].object.userData.id)wrong++;
  if(pick(full,x,y)!==h[0].object.userData.id)fullWrong++;
}
console.log(JSON.stringify({wrong,compared,fullWrong}));
layer.dispose();
```

## Independent randomized sweeps

Own generator, not builder's: `seed=(Math.imul(seed,1103515245)+12345)>>>0`, divided by 2^32. Primitive seed **0xd4e61a09**. Each path resets seed; elevations **1,11,43,77,88 degrees**, randomized azimuth. 40 two-tree layouts/elevation, 150 pointers in combined crown bounds expanded 4 px: **30,000 queries/path**. 88 degrees deliberately exceeds adapter limit; blocker is at normal 43 degrees.

SphereGeometry(1,24,16), ellipsoids by nonuniform scaling, ConeGeometry(1,2,32), BoxGeometry(2,2,2); radius 1-3.4 m, half-height 2-6 m (spheres use radius), centre height 7-14 m with minimum ground clearance, stem spacing 0.8-4.8 m. Actual 40 cm CylinderGeometry stems (64 segments) included in rays. Boxes on recorded sweep use points, since a recorded broadleaf describes an ellipsoid. Mesh, points and recorded shape kinds each exercised.

Classification in order: rim distance<=3.01 px; stem-band contact; recorded two-crown gap<=0.1 m; ray meets nothing but outline fallback selects a tree; otherwise interior/wrong-rival or other. Interior means actual ray meets both crowns with gap>0.1 m, away from rims/bands, but pick selects wrong tree. Remaining cases separately diagnosed.

Verbatim totals:

```text
TOTAL {"path":"points","seed0":3571849737,"extraKind":null,"tested":30000,"mismatch":1447,"interior":0,"rimSlack":1385,"stemBand":62,"facet":0,"hullEnvelope":0,"outlineOnly":0,"other":0,"wrongRival":0,"nullPick":0}
TOTAL {"path":"mesh","seed0":3571849737,"extraKind":null,"tested":30000,"mismatch":1447,"interior":0,"rimSlack":1385,"stemBand":62,"facet":0,"hullEnvelope":0,"outlineOnly":0,"other":0,"wrongRival":0,"nullPick":0}
TOTAL {"path":"recorded","seed0":3571849737,"extraKind":null,"tested":30000,"mismatch":1181,"interior":0,"rimSlack":1085,"stemBand":65,"facet":7,"hullEnvelope":0,"outlineOnly":20,"other":4,"wrongRival":22,"nullPick":4}
TOTAL {"path":"mesh","seed0":2417869947,"extraKind":"torus","tested":6000,"mismatch":941,"interior":0,"rimSlack":318,"stemBand":34,"facet":0,"hullEnvelope":0,"outlineOnly":589,"other":0,"wrongRival":0,"nullPick":0}
TOTAL {"path":"mesh","seed0":3322067313,"extraKind":"cards","tested":6000,"mismatch":916,"interior":0,"rimSlack":395,"stemBand":26,"facet":0,"hullEnvelope":0,"outlineOnly":495,"other":0,"wrongRival":0,"nullPick":0}
TOTAL {"path":"points","seed0":1253456151,"extraKind":"torus","tested":2000,"mismatch":316,"interior":0,"rimSlack":0,"stemBand":0,"facet":0,"hullEnvelope":316,"outlineOnly":0,"other":0,"wrongRival":55,"nullPick":0}
```

Convex points and mesh: all 1,447 disagreements are deliberate tolerance picks where actual ray meets nothing: 1,385 rim slack, 62 stem band. Zero wrong-rival picks/null losses.

Recorded: 1,085 rim, 65 band, 7 facet/seam, 20 drawn-outline-only, 4 null losses (2 at 77 degrees, 2 at 88). Its 22 cross-tree differences: 14 rim, 1 band, 7 facet. Recast each against 128x96 spheres/512-segment cones: **21/22 agree with analytic pick**; remaining case has 1.42 mm reference surface gap. No large interior reversal. Four nulls lie outside the inscribed recorded-size silhouette, unchanged in repair. Twenty outline-only cases occur at low angles where the drawn conifer underside extends below the analytic cone.

Additional rotated/scaled mesh torus probe, seed **0x901dc47b**, 12 layouts x100 pointers x5 elevations=6,000; double-sided crossed-card crowns, seed **0xc602b971**, same 6,000. Torus: 941 mismatches=318 rim+34 band+589 empty-hole/outline fallback; cards: 916=395 rim+26 band+495 empty-gap/outline fallback. **Zero wrong-rival identities/interior mismatches/null losses in either mesh sweep.** A true hit behind a hole beats foreground hull/band contact. No independent defect in true-hit-before-slack priority found; R4-1 happens before that comparison.

Points-only torus stress, seed **0x4ab63917**, 4 layouts x100 x5=2,000: 316 differences including 55 cross-tree identities. These are documented convex-envelope loss of nonconvex topology. Points alone cannot encode a hole; this does not prove exact torus picking on points path. Production supplies crownMesh and passed mesh-hole checks. Distinct from R4-1 on real mesh path.

### Real packed assets through production layer

Own seed **0x7f0396ad**, same LCG, actual Sitka mature LOD0, sessile oak mature LOD0 and beech mature LOD0 models cycling. Each layout: inspected Crop Tree+two ranked solid rivals, actual model reference dimensions, correct species metadata, flat ground, actual crown triangles/material sidedness, production blow-up/sampled rims. Six layouts x100 pointers/elevation: **3,000 queries**. Cylinder meshes of recorded DBH/base height included in truth rays; trunk primitives never merged into crown meshes.

Verbatim final run:

```text
REAL-ASSETS {"deg":1,"tested":600,"mismatch":44,"wrongRival":1,"interior":1,"rimSlack":1,"stemBand":0,"holeFallback":0,"nullPick":42,"other":42}
REAL-ASSETS {"deg":11,"tested":600,"mismatch":68,"wrongRival":4,"interior":3,"rimSlack":2,"stemBand":0,"holeFallback":0,"nullPick":63,"other":63}
REAL-ASSETS {"deg":43,"tested":600,"mismatch":47,"wrongRival":13,"interior":9,"rimSlack":2,"stemBand":5,"holeFallback":0,"nullPick":31,"other":31}
REAL-ASSETS {"deg":77,"tested":600,"mismatch":60,"wrongRival":14,"interior":13,"rimSlack":5,"stemBand":0,"holeFallback":6,"nullPick":36,"other":36}
REAL-ASSETS {"deg":88,"tested":600,"mismatch":51,"wrongRival":12,"interior":10,"rimSlack":10,"stemBand":1,"holeFallback":11,"nullPick":19,"other":19}
REAL-ASSETS-TOTAL {"tested":3000,"mismatch":270,"wrongRival":44,"interior":36,"rimSlack":20,"stemBand":6,"holeFallback":17,"nullPick":191,"other":191}
```

Here interior labels wrong identities **more than 3 px from every sampled rim and off bands**, not necessarily inside the underestimated foreground rim. The foreground is inside its actual triangle silhouette but outside its sampled rim. Thirty-six such errors plus 8 near a rim/band: **44 real wrong-rival picks**. Also 191 actual hits lost as null. Re-evaluating all **235/235** actual-hit mismatches (44 wrong+191 null) with full vertices only for the outline fixes **all 235**. Other 35 differences are deliberate fallback where no real triangle/stem is hit. Thus raw mismatches were diagnosed, not all called slack. The initial other field above holds those 191 nulls; this diagnostic resolves them. The 43-degree Sitka case was reduced/rounded/rerun standalone above.

## Production wiring, safety and lifecycle

- **Mesh hand-over:** source `turntable.js:2360-2371` passes every non-Trunk asset primitive and same shifted matrix to rendering/crownMesh; `:2394-2400` does equivalent for procedural crown batches; `:2908-2909` exposes arrays. Independently checked three real Sitka trees at blow-up 1 and 1.65: **12 crown-part hand-overs, 0 mismatches**, no Trunk. New committed layer test also passes procedural crown beside trunk batch. Points/recorded fallbacks independently exercised.
- **Ghost:** independent foreground ordinary neighbour returns `click=A hover=G`. solidOnly rejects it before depth/geometry. Focal/selected Crop Tree top clicks retain their identity; empty ground returns null.
- **Tolerance:** 2 px outward probes at **60/60** isolated hull vertices retain A. Isolated stem-band offsets 0 and 7 px select A; 9.1 px returns null. A ray miss in the band uses axis depth; true hits take priority. No-view hand-made targets return `old-near`, preserving recorded-depth order.
- **View safety:** perspective probes 1/50/88 degrees each have finite inverses/markup and identity A; no exception/NaN. No-depth, singular and zero-depth projections degrade to null view, finite markup, no exception. Safety evidence, not perspective-accuracy guarantee; production uses OrthographicCamera.
- **Intent:** mounted real-adapter and actual-main tests pass. `adapter.js:1451-1466` emits only RANK_TOGGLE; `main.js:2587-2588` passes it to toggleCompetitorRank/toggleDraft. No cut, engine mutation or time advance. R4-1 still gives that intent the wrong rival.
- **Cost placement:** exact intersections/lazy triangle-hull cache creation occur only in nearestTreeAt on click/hover. Hover calls twice. Per-frame refresh still projects sampled outlines/builds overlay shapes, but does not intersect triangles. Zero per-frame overlay work would be an inaccurate claim.
- **Caches:** meshDataCache/hullCache are WeakMaps. Current part.matrix is inverted each query, not cached with geometry. Direct matrix change on already-built targets: `{"first":"B","second":"A","ray":"A"}`. New blow-up layers supply newly shifted matrices, independently checked. Node --expose-gc releases 16/16 discarded geometry/point-array keys: `CACHE-GC {"references":16,"stillLive":0}`. No new listeners/timers/RAF in repair; existing disposal/close/reopen tests pass. No long-running browser heap/GPU profiling.

### Per-click cost

Real production inspection layer, **11 trees**, Sitka mature LOD0 **9,562 crown triangles/tree**; 50-degree camera; 31x31 uniform screen grid (961 positions, including misses). Warm-up pass then clicks and two-pick hover pairs. Node timings on this host, not browser performance.

Verbatim final run:

```text
COST {"trees":11,"crownTriangles":9562,"queries":961,"coldMs":0.5366999999996551,"meanMs":0.12859283246617942,"p50Ms":0.06530000000020664,"p95Ms":0.42840000000069267,"p99Ms":0.503099999999904,"maxMs":0.808100000000195,"hoverPairMaxMs":4.131800999999541,"overlayMeanMs":2.028360174999898}
```

Milliseconds: cold 0.537, mean 0.129, p50=0.065, p95=0.428, p99=0.503, max 0.808; worst hover pair 4.132; overlay rebuild mean 2.028. These include the faulty prefilter; a conservative repaired prefilter needs its own measurement.

## R3-2 and independent mutations

Used `mktemp -d /tmp/ccf-r4-review.XXXXXXXX`, then `git archive HEAD Tools/MultiRackSitkaP1Lab | tar -x -C $scratch/mutations` at reviewed SHA. Mutations only on archived throwaway copy; restored source between mutations; no mutated source entered worktree.

Unmodified clarity suite: **39 checks PASS**. Three own mutations, each run with original clarity test and real Linux Node:

| Mutation | Observed outcome |
| --- | --- |
| Sole `stemShape: stemShapeOf(it)` becomes `stemShape: null` | **Caught, exit 1**: `AssertionError [ERR_ASSERTION]: S-stem-front: the click selects S-stem-front`; actual R-crown, expected S-stem-front (`inspect-stand-clarity.test.mjs:612`). |
| Restore centre ordering: replace surfaceHitOf destructuring with `const depth = isNumber(t.depth) ? t.depth : 0; const exact = true;` | **Caught, exit 1**: `AssertionError [ERR_ASSERTION]: asset crownPoints: the click selects the visible foreground crown A`; actual B-hidden-beech, expected A-visible-oak (`:433`). |
| Drop production mesh hand-over: replace overlay item's crownMesh expression with null | **Caught, exit 1**: `AssertionError [ERR_ASSERTION]: asset R1: its crown primitive, not its trunk` (`:837`). |

For stem mutation only, additionally changed throwaway check wrapper to catch/report each group and continue; assertions unchanged. **Two check groups fail**, verbatim:

```text
MUTATION FAIL R2-1 (c): a stem in front of a crown takes the click; a stem behind a crown does not (real Raycaster) :: S-stem-front: the click selects S-stem-front
MUTATION FAIL R3-2: stems are real solids: a stem in front takes the click, a stem behind does not, a bare stem over a stem behind wins :: (1) the stem in front takes the click
```

This closes R3-2: removing all stems no longer passes clarity tests. Third mutation is caught structurally. R4-1 remains absent from the committed suite, which passes despite that blocker.

## Regression, scope and account audits

Repair delta: four files, turntable.js (+335/-72), clarity tests (+278/-1), BUILD-HANDOFF.md (+165), routing-ledger.jsonl (+9). Read full delta. Only removed pre-existing test line is the Three.js import; TorusGeometry added. No assertion/threshold removed/weakened; earlier 34 check bodies intact.

Cumulative `git diff --name-only 17025bd3 22c8b8b6`:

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

All allowed, including owner-widened main.js. No surrounding geometry, dialogs, store, tutorial, HTML/styles, APIs/routes, src/Core, wwwroot, Assets, Packages, ProjectSettings, Docs/Project, roadmap or .p0ref changes. No dependency/package/LFS changes. Protected test-instand-inspection unchanged.

```bash
git diff --quiet 6d7a27d7 22c8b8b6 -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
# exit 0
git diff --check 17025bd3 22c8b8b6
# exit 0, no output
```

Reconfirmed selected-Crop gold marker F3, overhead species/asset outlines F5, de-overlapped inset/readout-aware tags F8, T input/textarea/contenteditable/focused-field guard and light/candidate wiring F1/F2: existing behavioural checks pass. Inspected cumulative main/adapter changes: cached engine light cells/candidates flow to inspection regardless of page overlay/filters; no new light/forestry calculation. Both byte-unchanged since R3.

Added-line account audit used requested case-insensitive pattern, with account token encoded to keep document name-free:

```bash
account_token=$(printf '\x6a\x65\x72\x6d\x75\x72')
git diff 17025bd3 22c8b8b6 | grep -E '^\+' | grep -n -i -E "/home/[a-z]|Users[/\\\\][a-z]|$account_token"
# no matches
```

Executed independent Python equivalent, verbatim:

```text
account-name added-line matches=0
ledger JSON valid lines=33 accountPaths=False
```

All 33 committed ledger lines parse with json.loads. Current-tree/fix-forward audit, not history scrubbing.

## Exact verification commands and observed results

From designated worktree:

```bash
git fetch origin feat/multi-2d-inspect-stand-clarity-light-v1
git checkout --detach 22c8b8b60bb6c4a85d21594c060f3bc154015b1b
git rev-parse HEAD
# 22c8b8b60bb6c4a85d21594c060f3bc154015b1b
cd Tools/MultiRackSitkaP1Lab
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

Each original command independently exited 0:

| Exact command from lab root | Verbatim result line |
| --- | --- |
| `"$node_bin" tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `"$node_bin" tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 39 checks PASS` |
| `"$node_bin" tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `"$node_bin" tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `"$node_bin" tests/view25d-slice/test-instand-inspection.mjs` | `INSTAND-INSPECTION PASS: 84 assertions` |
| `"$node_bin" tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `"$node_bin" tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `"$node_bin" tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 42 passed, 0 failed` |
| `"$node_bin" tests/candidate-cycling/candidate-cycling.test.mjs` | `candidate-cycling: 73 passed, 0 failed` |
| `"$node_bin" tests/view25d-slice/test-camera-controls.mjs` | `CAMERA-CONTROLS PASS: 48 assertions` |
| `SKIP_DRIVE=1 NODE="$node_bin" NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh $scratch/slice` | `OVERALL: PASS (27 passed, 0 failed)` |

Ten individual counts total 437; 27-test runner overlaps them, not additional independent assertions.

Command `"$node_bin" build/2d-gate/module-graph.mjs` exited 0. Verbatim full result:

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/contract.js, map/minimap.js, map/map-key.js, map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

Before/after build, `sha256sum .p0ref/SitkaLab.Core.dll`: **`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`**. Both built copies, src/Core/bin/Release/net8.0/SitkaLab.Core.dll and src/Ui/bin/Release/net8.0/SitkaLab.Core.dll, match. No reference bytes changed.

Pack regeneration attempt:

```bash
python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop "/media/$USER/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/" --check
```

**NOT RUN to completion**, workshop unavailable, exit 1, verbatim:

```text
PACK-TREES FAIL: no location holds the pinned bytes of exports/asset-manifest.json (pinned 6258d2343527b00760ec6cb7fc0134d982d4cc652b7db0d8d8a8a55df0061290); tried exports/asset-manifest.json (missing); archive/oak-pilot-20261203/exports/asset-manifest.json.backup (missing)
```

Substitute byte checks: `git rev-parse 17025bd3:<path>` equals `git hash-object <path>`; also `git diff --quiet 17025bd3 22c8b8b6 -- <geometry.js> <surround.js> <view25d/assets>` exits 0.

| Path under view25d unless stated | Identical base/current Git blob |
| --- | --- |
| geometry.js, including packed blocks | `46e99fbfd488ee439e15bebd528095e5a67e9e6f` |
| assets/trees-provenance.json | `1bbecf8528166c8a07120b59e963d3e87aea013d` |
| surround.js | `b482ad3e0c6c4e724b9830491a14aac0b64158d7` |
| tests/view25d-slice/test-instand-inspection.mjs under lab root | `30db3b329c380999c0836b1ba21b36124baf1d49` |

Independent probe commands; scratch outside repository, REVIEW points at designated worktree detached at exact reviewed SHA:

```bash
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" $scratch/r3-verbatim.mjs
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" $scratch/probe.mjs
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" $scratch/recorded-diagnostic.mjs
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" --expose-gc $scratch/assets-correct-species.mjs
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" $scratch/assets-details.mjs
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" $scratch/minimal-packed.mjs
NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" $scratch/mutations/Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs
```

Exploratory probe syntax corrected before reported sweeps. Packed sweep rerun with each model's correct species metadata; counts unchanged. Final blocker uses correctly labelled real Sitka trees and was rerun standalone. These setup corrections are not production edits. Temporary mutation copies/probes are deleted after recording evidence; standalone blocker preserved above.

## Unverified and publication

No live browser/headless Edge/CDP smoke. Real page pointer events on packed crowns, GPU alpha-test visibility, live font/HUD appearance and long-running browser frame/heap performance unverified. Geometry comparisons/mounted stub-renderer tests do not imply those observations. No preview tools, protected ports :33767/:43649/:46593, or servers used. No process/server left by this review.

As directed, skipped legacy CDP drivers, selftest.sh, full 2d-gate.sh, Core.Tests, Phase1Save.Tests, Unity and Blender. Slice used SKIP_DRIVE=1. Pack regeneration could not complete; byte identity passed. Dashboard/publisher synchronization not performed/verified in this bounded documentation-only review; coordinator operational follow-up remains.

R1-R3 preserved unchanged on docs-only review branch. Only new R4 document is staged/committed; status otherwise clean; publication verifies `git diff --name-only b6e895b0 HEAD` contains only this path. Push only review branch, fast-forward; no feature/integration/main push or merge.

One blocker remains, R4-1: production sampled-hull prefilter can select a hidden rival through the actual foreground packed crown. Original R3-1 fixture repaired; overall visibility closure incomplete. R3-2 closed. R2-2 owner-waived, not counted.

INTEGRATION DECISION: NEEDS CHANGES
