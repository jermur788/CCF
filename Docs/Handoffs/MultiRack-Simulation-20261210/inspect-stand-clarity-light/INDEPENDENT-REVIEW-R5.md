# Inspect Stand independent re-review, round 5

Reviewer: **OpenAI Codex**, provider **OpenAI**, actual model **gpt-6.1-sol**, high reasoning effort, through T3 Code. Fresh context; I did not implement the feature or write rounds 1-4. No source edits.

Exact reviewed/tested SHA: **1b23e3e198aecf5c1b9a86abb23f47b3aa519fb9**.
Feature branch: feat/multi-2d-inspect-stand-clarity-light-v1.
Base: 17025bd3cf5bebcba1926284553d74c98d58a9aa.
Repair comparison: 22c8b8b60bb6c4a85d21594c060f3bc154015b1b to reviewed SHA (code commit 8054a46e96557a906576711e379095d0677c908c, then handoff SHA note).

**APPROVED for integration of this source change. R4-1 closed. No blocking findings.** One newly observed, pre-existing, nonblocking cache issue is recorded below. This is not live-browser/GPU qualification or an integration operation.

**R2-2 remains owner-waived:** outer-band trunk compression of the 1.65x blow-up is not reopened, counted or used to block.

## Worktree and review method

Used only $WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210. Did not access the dirty owner checkout or create another worktree. Initial branch review/multi-2d-inspect-stand-clarity-light-v1, HEAD 8766e8b3875b24a2e1e4529abf793febd9d1d450, clean.

Read AGENTS.md, CLAUDE.md, AgentWorkflow.md, current-milestone.md, ecology/teaching and multi-agent instructions; then R4 including its standalone reproduction; then builder Repair 4 as claims. Inspected full source/test repair delta and cumulative main/adapter wiring. No sub-reviewers or delegated work.

Fetched feature branch, detached at exact reviewed SHA and confirmed HEAD. All builds, original suites, independent probes, mutation-copy creation and audits ran in that detached state. Returned clean to review branch at 8766e8b3 before creating this document. Only this new document is published; R1-R4 unchanged.

Scratch created by mktemp -d /tmp/ccf-r5-review.XXXXXXXX. Scripts/logs/archived mutation copies lived outside worktree and are deleted after evidence capture. Vendored Three.js only, no dependencies or renderer/server.

Below, view25d/ means Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/. Line references are to reviewed SHA.

## R4-1 closure: unchanged standalone reproduction

Extracted first JavaScript fence of R4 verbatim with Python and ran unchanged against exact-SHA worktree. Real packed sitka-spruce:mature:0, both Crown primitives, production createInspectionLayer -> inspectOverlayMarkup -> nearestTreeAt(...,{solidOnly:true}), click (663.2,323.3), grid x=658..668 / y=318..328.

Verbatim:

~~~text
packed ray=F pick=F fullOutlinePick=F
{"wrong":0,"compared":108,"fullWrong":0}
~~~

Previously 80/108 wrong and centre A. Now foreground F wins without replacing its sampled outline.

Original unmodified clarity suite also independently printed:

~~~text
  R4-1 (a) grid x=658..668, y=318..328: 0 wrong / 108 rays meeting both crowns; click (663.2, 323.3) -> F
  R4-1 (b) {"tested":4000,"compared":2265,"multi":919,"noHit":1735,"seam":0,"subPixel":0,"lost":0,"interior":0,"firstHitPrimitive":[103,2144]}
  R4-1 (c) on the stem band: F crown in front 92 outside F's rim + 962 inside; bare stem 378; wrong 0
~~~

## Own packed-asset sweeps

New independent harness/seed **0x9b6f207d** (2607751293); LCG seed=(Math.imul(seed,22695477)+1)>>>0, divided by 2^32. Not builder seed/generator.

Decoded all nine available LOD0 models: Sitka spruce, sessile oak and beech, each dominant/mature/suppressed. No Scots pine exists in payload. Two extra passes offer production layer only Trunk plus respectively one of the two mature Sitka Crown primitives, so foliage cannot hide branch coverage.

Each pass: polar degrees from vertical **0.25,9,27,43,67,84**; blow-up **1 and 1.65**; three randomized layouts/combination; focal F and ranked solid rivals A/B; spacing 0.8-5.4 m, random azimuth, independent scales x/z 0.65-1.45 and y 0.72-1.32, yaw 0-2pi, x/z tilt +/-0.06 radians. Ground=0.025*x-0.015*z. Dimensions, heights, radii, ground and instance transforms vary independently.

Real production layer supplies overlay items, crown geometries and shifted matrices. Reference: Three.js Raycaster on each actual crown part using its packed front/double-sided setting, plus 128-segment upright cylinders of recorded DBH/base height for stem contract. Each layout gets 100 random pointers in bounds of **all projected actual crown vertices**, expanded 4 px, not bounds of sampled rims. OrthographicCamera(-22,22,16.5,-16.5,.1,500), 80 m from (0,10,0), 1200x900.

Classification: no actual ray hit counted separately (slack/hole fallback); for actual hits compare first tree identity. An identity difference is seam only if picked tree's ray surface is within 1 cm, then sub-pixel only if a 0.05 px offset sees picked identity, otherwise lost (null) or wrong-rival/interior. **No actual-hit mismatch needed either exclusion.** No alpha texel sampling on either side: geometric visibility.

Verbatim:

~~~text
SWEEP beech:dominant:0 null {"queries":3600,"compared":2335,"multi":1068,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":21,"primitive0":1,"primitive1":2320}
SWEEP beech:mature:0 null {"queries":3600,"compared":2293,"multi":1085,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":11,"primitive0":0,"primitive1":2278}
SWEEP beech:suppressed:0 null {"queries":3600,"compared":2238,"multi":1047,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":28,"primitive0":0,"primitive1":2229}
SWEEP sessile-oak:dominant:0 null {"queries":3600,"compared":2262,"multi":1123,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":65,"primitive0":1,"primitive1":2251}
SWEEP sessile-oak:mature:0 null {"queries":3600,"compared":2233,"multi":1131,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":55,"primitive0":0,"primitive1":2221}
SWEEP sessile-oak:suppressed:0 null {"queries":3600,"compared":2283,"multi":1046,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":57,"primitive0":1,"primitive1":2272}
SWEEP sitka-spruce:dominant:0 null {"queries":3600,"compared":1959,"multi":879,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":80,"primitive0":12,"primitive1":1946}
SWEEP sitka-spruce:mature:0 null {"queries":3600,"compared":1966,"multi":749,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":54,"primitive0":5,"primitive1":1952}
SWEEP sitka-spruce:suppressed:0 null {"queries":3600,"compared":2064,"multi":965,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":83,"primitive0":17,"primitive1":2047}
SWEEP sitka-spruce:mature:0 0 {"queries":3600,"compared":422,"multi":24,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":1737,"primitive0":358,"primitive1":0}
SWEEP sitka-spruce:mature:0 1 {"queries":3600,"compared":2024,"multi":702,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":30,"primitive0":2014,"primitive1":0}
TOTAL {"seed":2607751293,"queries":39600,"compared":22079,"multi":9819,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":2221,"primitive0":2409,"primitive1":19516}
~~~

Primitive indices are per offered mesh list. Each one-primitive pass names offered primitive index 0, even when original foliage primitive 1. Stem first hits excluded from primitive totals.

**0 wrong-rival/interior and 0 lost hits / 22,079 actual-hit comparisons**, including 9,819 multi-tree rays, out of 39,600 queries. There were 2,221 fallback selections where no actual triangle/stem was hit, mostly sparse branch-only crown outline interior. These are outline/rim/stem-band fallback, not selection through a visible foreground crown. Zero seam/sub-pixel exclusions. GPU alpha visibility unverified.

## Conservative bounds, points and recorded size

Source turntable.js:826-858: whole ball centred on all-position-vertex box, reaching farthest vertex; each 32-triangle run ball visits every indexed vertex reference in run. Convexity ensures entire triangle is inside ball. lineNearBall adds numerical reach slack, not an inscribed approximation.

Own inspection module imported from scratch data URL with absolute vendor import/private helpers exported; production file untouched. Checked every position vertex and every indexed group reference of all 18 Crown parts in nine LOD0 models. For each vertex, also applied/inverted matrix combining translation (including 1/1.65 displacement), Euler rotation (.13,1.9,-.08), nonuniform scale (.6,1.35,1.6).

~~~text
BOUND {"parts":18,"vertices":146130,"groupReferences":258972,"violations":0,"transforms":292260,"transformFailures":0}
POINTS-BOUND {"hullPoints":16,"hullViolations":0}
~~~

Latter checks two stretched eight-corner hulls. Ball remains in local geometry coordinates; enterMeshParts:954-966 inverts **current** matrix each query. A local ball transforms into enclosing ellipsoid, and inverse line preserves its parameter; no world-sphere/max-scale approximation. Direct matrix change on already-built targets honoured (MATRIX-CHANGED F). Replacing geometry object also honoured. **In-place geometry edits are not invalidated: R5-1.** Conservation verified for immutable geometry snapshot/current matrix, not unannounced mutation of an existing geometry object.

No bounding prefilter for analytic recorded-size cones/ellipsoids/cylinders. Points-only uses convex hull of all supplied points and enclosing balls around its triangles; cannot encode holes or recover packed vertices omitted by sampling. Production packed crowns supply crownMesh; no claim that points-only envelope reproduces their nonconvex mesh.

Own fallback-path sweep, separate seed **0x65b3d92f** (1706285359), same LCG, same six elevations/two blow-up spacings, four layouts and 100 pointers/combination. F/A/B, roles focal/rival/selected Crop Tree; radius .7-3.3 m, crown base 4-10 m, crown height 3-10 m, varied offsets/yaw. Points path uses all transformed sphere/cone/box vertices; recorded path uses recorded-size upright sphere/ellipsoid and cone. Truth meshes use actual matrices, plus stems. Recorded facet cases recast against 128x96 spheres/512-segment cones.

~~~text
FALLBACK-SWEEP {"seed":1706285359,"path":"points","queries":4800,"compared":2835,"multi":672,"wrong":0,"lost":0,"seam":0,"subPixel":0,"noHitFallback":232,"bad":[]}
FALLBACK-SWEEP {"seed":1706285359,"path":"recorded","queries":4800,"compared":2563,"multi":549,"wrong":0,"lost":0,"seam":3,"subPixel":0,"noHitFallback":212,"bad":[]}
~~~

Points: 0 wrong/lost in 2,835 actual hits. Recorded: 0 interior wrong/lost in 2,563; three low-resolution facet discrepancies agree with dense reference (seam counter), not genuine wrong rival. Fallback counts are no-hit rays only. Confirms conservative admission/ordering for these paths, not triangle identity for nonconvex points-only crowns.

## R5-1 - should-fix, nonblocking: mutable geometry cache stays stale

Location: view25d/turntable.js:924-943, especially unconditional geometry-identity cache return at :926. Related immutable-input assumption: points-array identity cache :970-976.

After first pick, changing same BufferGeometry position attribute in place (including Three.js geometry.translate, incrementing position version) never refreshes copied vertices/group balls/whole ball. New overlay does not help: WeakMap is module-level. Old ball can reject newly visible crown and return rival behind it.

Independent minimal scenario: 1-degree orthographic view; F is 1 m box centred (0,14,0), B a 3 m box centred (4,10,0). Warm F cache, then F.geometry.translate(4,0,0), recompute rendering bounds. Cast at projection of (4,14,0). Raycaster sees F; picker B. Replacing F geometry with clone restores F. Changing only F current matrix translation on already-built target also restores F.

~~~text
GEOMETRY-CACHE {"positionVersion":1,"ray":"F","pick":"B","sameData":true}
GEOMETRY-REPLACED F
MATRIX-CHANGED F
~~~

Synthetic reversal is real, but found **no production in-place Crown position/index mutation after cache creation**. Packed geometry decoded once; production tree size/placement and LOD buckets update instance matrices, not crown vertices; ground-skin position changes unrelated. meshDataOf byte-unchanged from 22c8b8b6: not introduced by Repair 4. All actual packed production-path sweeps pass.

Thus should-fix/explicit immutability-contract follow-up, **not integration blocker for bounded R4-1 repair**. Future dynamic crown edits must invalidate on attribute identity/version/index changes, replace geometry, or explicitly clear cached data; points arrays likewise need replacement/invalidation contract. Proposed "no stale ball when geometry changes" property does **not** hold universally. Do not copy that claim into integration documentation.

No other new finding/nit. No hidden-rival pick reproduced in plausible current production layout.

## Safety, tolerance, intent and lifecycle

- Source :1073-1087 tests crown/stem before touch flags. :1105-1124 has no inCrown/onStem early continue; only solidOnly before exact work. True-hit flag beats slack/axis fallback. Packed sweep includes all actual hits without rim/band exclusions; original ring-hole tests pass.
- Touch still uses 3 px rim slack and stem-band half-width. Axis fallback only after that tree has no true solid hit; another tree's true hit wins. Hand-made no-camera targets still require rim/band touch and old recorded depth.
- Own real packed ghost/focal/selected Crop probe, three elevations, 7,503 grid queries: zero ghost clicks, 979 ghost hover identities; focal and selected solid Crop both picked. Verbatim: GHOST {"queries":7503,"ghostClick":0,"ghostHover":979,"roleHits":{"F":964,"A":861}}.
- Perspective/no-depth/constant-depth/singular/NaN-depth projections: three finite-markup targets, zero nonfinite depth/centre/hull values, no exceptions on picks. Perspective retains finite affine approximation; other four null view. Safe degradation, not perspective accuracy certification. Hand-made no-view returns near, preserving recorded-depth order.
- Picking/caching/intersection only through nearestTreeAt on click/hover. Adapter :1439-1440 calls twice per hover, :1457 once per Preview Fell click. Per-frame refresh projects/rebuilds outlines/markup, does not intersect triangles.
- Preview Fell adapter.js:1451-1466 validates ranked rival and emits only RANK_TOGGLE; main handles existing draft/rank toggle. Real mounted adapter/main tests pass, frame frozen, no engine/time mutation. No new mutation/API path.
- WeakMap keys reclaimable: own Node --expose-gc probe after dropping eight geometries/eight point arrays: CACHE-GC {"references":16,"stillLive":0}. Existing 20 open/close resource tests and listener/renderer disposal tests pass. No new listener/timer/RAF in repair. No long-running browser heap/GPU profiling claim.

## Independent cost measurement

Real production layer: 11 Sitka mature LOD0 trees, 9,562 crown triangles/tree; 6 solids (F plus 5 rivals), 5 ghosts, blow-up 1.65, polar 50 degrees, azimuth .38 radians. Actual geometry shared across instances. First pick before any pick on those geometries; then warm-up and 31x31 uniform screen grid (961 queries, misses included) across crown rims' bounds +20 px. Hover pair=unrestricted pick followed by solidOnly pick. Node on host, not browser frame time.

~~~text
COST {"trees":11,"solids":6,"ghosts":5,"crownTriangles":9562,"queries":961,"coldMs":33.67280000000005,"meanMs":0.07198439125910737,"p50Ms":0.02179999999998472,"p95Ms":0.2539999999999054,"p99Ms":0.607300000000123,"maxMs":1.9415000000001328,"hoverPairMeanMs":0.2076696149843906,"hoverPairMaxMs":10.35270000000014,"overlayMeanMs":3.97882198}
~~~

Cold cache creation + first pick: **33.673 ms** once for two shared Crown geometries. Warm click mean **0.072 ms**, p95 **0.254 ms**, max **1.942 ms**. Hover pair mean **0.208 ms**, worst **10.353 ms**. Overlay rebuild mean **3.979 ms**. Live frame/heap cost unverified.

## Independent mutation bite

While HEAD exact reviewed SHA: git archive HEAD Tools/MultiRackSitkaP1Lab | tar -x -C "$scratch/mutations". No source mutation in worktree. Restored pristine source between mutations. Only scratch test wrapper changed to catch/report failing groups and continue with process.exitCode=1; assertions/thresholds unchanged, asynchronous groups retained. Original suite ran separately unmodified: 42 PASS.

| Own mutation | Failing groups/evidence |
| --- | --- |
| Replace turntable.js with exact 22c8b8b6 version: old sampled-outline gates | Exit 1; **3 failing groups**, all new R4-1 (a)/(b)/(c). (a) 80 wrong/108, centre A; (b) lost 191, interior 62; (c) wrong 54. Earlier 39 pass. |
| Whole ball radius multiplied by .7, group balls unchanged | Exit 1; **4 failing groups**: R3-1 original fixture/randomized sweep; R4-1 (b)/(c). (b) lost 37, interior 33; (c) wrong 92. (a) still passes 0/108. R3 sweep interior points/mesh/recorded=49/51/6. |
| Each 32-triangle group ball radius multiplied by .7, whole ball unchanged | Exit 1; **7 failing groups**: R2-1 (a) point/real-camera variants; R3-1 fixture/sweep; all R4-1 groups. (a) 100 wrong/108, centre A; (b) lost 91, interior 59; (c) wrong 59. R3 sweep interior=51/46/6. |
| stemShape: stemShapeOf(it) replaced by null | Exit 1; **4 failing groups**: R2-1 (c), R3-2 stem solids, R4-1 (b)/(c). (b) interior 5/lost 0; (c) wrong 49. R2-1 error "S-stem-front: the click selects S-stem-front"; R3-2 error "(1) the stem in front takes the click". |

Verbatim outcome lines:

~~~text
MUTATION old-outline exit 1 failed groups 3
MUTATION whole-ball-70 exit 1 failed groups 4
MUTATION group-balls-70 exit 1 failed groups 7
MUTATION no-stem-solids exit 1 failed groups 4
~~~

Effective real-packed-asset guards: all three detect old outline gate; sweep/stem-band tests catch bad whole ball even when centre fixture passes. Group-ball mutation fails all three. R3-2 remains independently mutation-protected.

## Delta, regression, account and fence audits

Read git diff 22c8b8b6 1b23e3e1: four files, 457 insertions/28 deletions (turntable 80-line delta, clarity +251, handoff +145, ledger +9). All prior clarity lines retained in order; no assertion weakened.

~~~text
main-adapter delta exit=0
diff-check exit=0
account-name added-line matches=0
ledger JSON valid lines=42 accountPaths=False
all prior clarity lines retained in order=True
meshDataOf unchanged since R4=True
~~~

Commands: git diff --quiet 22c8b8b6 1b23e3e1 -- <main.js> <adapter.js>; git diff --check 17025bd3 1b23e3e1. Requested added-line account grep executed (account token constructed from bytes to keep document name-free): no output, grep exit 1. Independent Python equivalent also zero. All **42** committed ledger lines parse as JSON; no account paths.

Cumulative path list exactly:

~~~text
Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/BUILD-HANDOFF.md
Docs/Handoffs/MultiRack-Simulation-20261210/inspect-stand-clarity-light/routing-ledger.jsonl
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/turntable.js
Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs
Tools/MultiRackSitkaP1Lab/tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
~~~

Allowed fences only, including owner-widened main.js. No surround.js, geometry.js, dialogs, store.js, tutorial, index.html, styles.css, MultiApi*.cs, MultiRoutes.cs, src/Core, wwwroot, Assets, Packages, ProjectSettings, Docs/Project, roadmap or .p0ref tracked changes. No packages/dependencies/LFS. Protected test-instand-inspection unchanged.

F1/F2: engine light cells/cached candidates reach inspection independently of page overlay/filters; no new light/forestry calculation. F3 gold marker for selected Crop Tree and ranked selected Crop Tree, F5 overhead asset/species outlines, F8 inset-aware de-overlapped tags, T typing/focus guard, R3-1 original fixture/all paths, mesh-hole/hand-over, R3-2 stem solids all pass. Main/adapter unchanged by repair; inspected cumulative wiring and reran mounted behavioural tests.

## Exact verification commands/result lines

From designated worktree, exact detached SHA:

~~~bash
git fetch origin feat/multi-2d-inspect-stand-clarity-light-v1
git checkout --detach 1b23e3e198aecf5c1b9a86abb23f47b3aa519fb9
git rev-parse HEAD
# 1b23e3e198aecf5c1b9a86abb23f47b3aa519fb9
cd Tools/MultiRackSitkaP1Lab
export NODE_OPTIONS=--no-warnings
node_bin="$HOME/.local/node/bin/node"
"$node_bin" --version
# v22.22.1
"$HOME/.dotnet/dotnet" build src/Ui/SitkaP1.Ui.csproj -c Release
~~~

Verbatim build:

~~~text
Build succeeded.
    0 Warning(s)
    0 Error(s)
~~~

Original individual suites: all independently exited 0, **440 checks/assertions in ten listed suites**. Runner overlaps them, not 27 extra independent assertions.

| Exact command from lab root | Verbatim result line |
| --- | --- |
| "$node_bin" tests/crop-turntable/turntable.test.mjs | crop-turntable: 48 checks PASS |
| "$node_bin" tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs | inspect-stand-clarity: 42 checks PASS |
| "$node_bin" tests/view25d-slice/test-sitka-pass5.mjs | SITKA-PASS5 PASS: 38 assertions |
| "$node_bin" tests/view25d-slice/test-realistic-trees.mjs | REALISTIC-TREES PASS: 25 assertions |
| "$node_bin" tests/view25d-slice/test-instand-inspection.mjs | INSTAND-INSPECTION PASS: 84 assertions |
| "$node_bin" tests/view25d-slice/test-light-overlay.mjs | LIGHT-OVERLAY PASS: 18 assertions |
| "$node_bin" tests/view25d-slice/test-competitor-badges.mjs | COMPETITOR-BADGES PASS: 22 assertions |
| "$node_bin" tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs | time-safety-shortcuts: 42 passed, 0 failed |
| "$node_bin" tests/candidate-cycling/candidate-cycling.test.mjs | candidate-cycling: 73 passed, 0 failed |
| "$node_bin" tests/view25d-slice/test-camera-controls.mjs | CAMERA-CONTROLS PASS: 48 assertions |
| SKIP_DRIVE=1 NODE="$node_bin" NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh "$scratch/slice" | OVERALL: PASS (27 passed, 0 failed) |

"$node_bin" build/2d-gate/module-graph.mjs, exit 0, full verbatim result:

~~~text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/contract.js, map/minimap.js, map/map-key.js, map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
~~~

Before/after build and after probes, sha256sum .p0ref/SitkaLab.Core.dll remains **9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3**.

Pack attempt:

~~~bash
python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop "/media/$USER/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/" --check
~~~

**NOT RUN to completion**, workshop unavailable, exit 1:

~~~text
PACK-TREES FAIL: no location holds the pinned bytes of exports/asset-manifest.json (pinned 6258d2343527b00760ec6cb7fc0134d982d4cc652b7db0d8d8a8a55df0061290); tried exports/asset-manifest.json (missing); archive/oak-pilot-20261203/exports/asset-manifest.json.backup (missing)
~~~

Substitute: git rev-parse 17025bd3:<path> equals git hash-object <path>:

| Path | Identical base/current Git blob |
| --- | --- |
| view25d/geometry.js (including packed blocks) | 46e99fbfd488ee439e15bebd528095e5a67e9e6f |
| view25d/surround.js | b482ad3e0c6c4e724b9830491a14aac0b64158d7 |
| view25d/assets/trees-provenance.json | 1bbecf8528166c8a07120b59e963d3e87aea013d |
| tests/view25d-slice/test-instand-inspection.mjs | 30db3b329c380999c0836b1ba21b36124baf1d49 |

Also git diff --quiet 17025bd3 1b23e3e1 -- Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/assets exits 0: all packed assets unchanged.

Independent probe command forms, REVIEW set to exact-SHA designated review worktree and scratch the mktemp directory:

~~~bash
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" "$scratch/r4-verbatim.mjs"
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" "$scratch/sweep.mjs"
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" "$scratch/fallback-sweep.mjs"
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" "$scratch/bounds-safety.mjs"
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" --expose-gc "$scratch/cost-gc.mjs"
REVIEW="$WORKTREES/CCF-Multi-2D-InspectStand-ClarityLight-Review-20261210" SCRATCH="$scratch" python3 "$scratch/mutate.py"
~~~

Initial PowerShell-to-WSL read wrappers had quoting/trailing-CR errors; corrected wrapper for later commands. Extra trailing exit with CR also made aggregate build/test shell report exit 1 after successful commands. Wrapper error, not build/test failure: build result above and individual recorded suite exit codes are from actual commands; slice output is runner's own final PASS. No failed test hidden/repaired.

## Limits and publication

No live browser/headless Edge/CDP smoke. Real page pointer delivery on packed crowns, GPU alpha-test texels, live HUD/font layout and long-running browser frame/heap performance unverified. Perspective safety-only; production orthographic. Pack regeneration could not complete; byte identity passed. In-place geometry invalidation fails as R5-1.

Skipped legacy CDP drivers, selftest.sh, full 2d-gate.sh, Core.Tests, Phase1Save.Tests, Unity/Blender as directed. No preview tools, protected ports :33767/:43649/:46593, or servers used. No launched process left running.

Dashboard/publisher synchronization not performed/verified within one-file review scope; coordinator operational follow-up remains. No canonical-context/live-lock edits.

Returned to docs-only review branch before writing. Commit/push only this new R5 document with reviewer co-author trailer; fast-forward plain push only review branch, followed by ls-remote verification. No merge or feature/integration/main push. R1-R4 preserved; final publication checks require git diff --name-only 8766e8b3 HEAD lists only this file, otherwise clean status.

R4-1 closed with exact reproduction, independent packed sweeps and effective mutations. R3-1/R3-2 closures retained. R2-2 owner-waived, not counted. R5-1 nonblocking pre-existing mutable-cache debt; no remaining blocking finding.

INTEGRATION DECISION: APPROVED
