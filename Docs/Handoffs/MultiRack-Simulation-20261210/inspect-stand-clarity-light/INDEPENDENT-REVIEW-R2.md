# Inspect Stand independent re-review, round 2

Reviewer: OpenAI Codex, actual model `gpt-6.1-sol`, high reasoning effort, through T3 Code. Fresh reviewer; no implementation work or source edits performed.

Exact candidate reviewed: `ffcbef3048bd314f5884746f63f0aad6ff7fdbc6`. Parent `8123b282f7ab812b9c9b8d8bb1c4f590b91c31e0`; original candidate `836685849d86d8e314125f0a12ff81c1248a8ca5`; base `17025bd3cf5bebcba1926284553d74c98d58a9aa`.

Initial worktree: clean, already detached at the exact candidate. Fetched the feature branch, explicitly checked out that SHA detached and confirmed it before building/testing. Read AGENTS.md, CLAUDE.md, AgentWorkflow.md, current-milestone.md, multi-agent instructions, the round-1 review and the repair claims. Inspected both `git diff 836685849d ffcbef3048` and `git diff 17025bd3 ffcbef3048`. All builds and original suites below ran detached at the candidate. Independent and mutation probes ran against its archived source outside the worktree.

Returned to `review/multi-2d-inspect-stand-clarity-light-v1` at `e03f005beae4b250f1b5d59a6abb8e2617367436` before creating this document. The original INDEPENDENT-REVIEW.md stays unchanged (blob `90f36856ff23672c45144c7d9e0c78b70e204496`). Only this new document is authorised for this review commit.

Paths and line numbers below refer to the candidate. `view25d/` abbreviates `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/`; `main.js` is in `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

## F1-F10 closure

| Finding | Closure | Independently observed evidence |
| --- | --- | --- |
| F1: light unavailable on ordinary entry | Fixed | `main.js:546` builds inspection light cells from Stage 4 ground with the existing lightPaint, independently of the page overlay; `:726` includes them in the rack frame. Real main.js I02 passed: overlay off paints no normal light cells but supplies the two independently expected positive-light cells; light and undergrowth modes retain those inspection values. Mounted clarity entry test supplies the new fields with the page overlay and filters off and draws light. API composition passes Stage 4 through independently of the overlay. A genuinely absent grid still disables modes honestly. |
| F2: potential roles absent with filters off | Fixed | `main.js:869` selects cached candidate entries by rack independently of filters; normal candidateHaloLists remains filter-controlled. Real main.js I01 and mounted late-arrival test passed. Independent lifecycle probe of the real ensureCandidates body confirmed one read, shared pending promise, safe settlement after exit and cache reuse on reopen. Details below. |
| F3: ranked selected Crop loses gold crown marker | Fixed | `view25d/turntable.js:2545,2902` keeps selected identity alongside rival role. Ranked selected fixture passes: solid gold marker, rival rim, selected glyph and readout survive together. |
| F4: crown clicks toggle another rival | Partially | The old stem-band-only algorithm is gone. Mounted SVG-crown clicks, overlapping broadleaf silhouettes, stem/top/empty-ground and see-through-neighbour exclusions pass. However, the replacement compares crown-centre depth, which can select a hidden rival behind the actual front crown surface. Independently reproduced with real Three.js sphere and box meshes. Blocking R2-1 below. |
| F5: overhead outlines collapse | Fixed | Hulls of projected crown samples replace vertical wedges. Independent Sitka/oak/beech probes at 0/50/90 degrees produced nondegenerate overhead rings and sensible ordinary/side extents (verbatim below). Asset-matrix stretch fixture passed. Real packed-tree visual fidelity remains unverified. |
| F6: account names in committed materials | Fixed at reviewed tree | Required added-line home/user-folder/account-token audit returned no matches. Ledger path fields are redacted; JSON parses. Fix-forward preserves old history as authorised; this is not a history-scrub claim. |
| F7: boundary jump reverses/collides with outer trees | Partially | Original 9.5/10/11 m probe now yields 9.5/10/11. Continuity, dense monotonicity checks and exact 1.65x core pass. No centre reversal or centre coincidence occurs under this strictly increasing radial transform. New outer-band compression can nevertheless overlap previously separate finite-width trunks: R2-2 below. |
| F8: dropped tags / HUD and readout conflicts | Fixed for reproduced geometry | New right/left insets, clamped starts, grid fallback and reserved readout pass the 95-tag stress at both resolutions, with no crowded tags or overlaps. Independent faithful equivalent of the original 35-anchor corner/offscreen case places 35/35 at both resolutions with zero overlaps. Resize invalidates cached bar height. Real font metrics, HUD wrapping and resize interaction still need browser observation. |
| F9: weak/self-derived tests and missing typing dispatch | Fixed for listed gaps | Hand-worked spread and cell expectations, SVG-derived crown clicks, mounted input/textarea/contenteditable/focus events and real main.js digit/intent dispatch now execute. My typing-guard mutation is caught (it survived round 1). Three independent mutations all fail. Existing tests still miss the surface-depth and trunk-clearance cases found here; passing suites do not close F4/F7. |
| F10: unnecessary renderer API surface | Fixed for specific exposed API | Unused setCropInspectionOption and overlay state/last getters removed; per-target midpoint diagnostics removed. inspectStandInputsOf centralises frame inputs. Remaining diagnostics are test-facing readouts. Large in-module implementation remains a maintainability cost, but no additional blocking architecture issue was found within the module-registration fence. |

## Remaining / new findings

### R2-1 - blocking - centre depth can select an occluded rival (F4 remains open)

Locations: `view25d/turntable.js:2747` computes a single depth at the recorded crown centre; `:749` chooses the smallest such depth for both stem and crown hits; `:2884` installs it on every target. `view25d/adapter.js:1452` uses that result to emit the rival rank-toggle intent.

Failure scenario: two solid rival crowns overlap. The larger crown's near surface is in front, although the smaller crown's centre is nearer the camera. The two-dimensional hulls both contain the pointer, so centre sorting chooses the smaller, hidden rival. Stem hits also inherit crown-centre depth, rather than depth at the hit.

Independent normal-angle probe: at 50 degrees from vertical, opaque spherical oak A has radius 2 m and centre (0,10,0). Beech B has radius 1 m and centre A + 0.5 * (0,cos(50deg),sin(50deg)). Thus A's near surface is 2 m toward the camera, B's is only 1.5 m toward it. A Three.js Raycaster against the actual meshes identifies A at the projected centre. The exact candidate's inspectOverlayMarkup -> nearestTreeAt returns B. This is not a colour/readability judgement or an expected-value derived from the helper.

Verbatim result:

```text
F4 normal 50deg: ray visible=A-visible-oak nearestTreeAt=B-hidden-beech cursor={"x":500,"y":346.7911113762044,"depth":-0.06427876096865394}
F4 asset-surface probe: visible=A-visible-front z=4 selected=B-centre-nearer
F4 targets=[{"id":"A-visible-front","depth":-0.02},{"id":"B-centre-nearer","depth":-0.03}]
```

The second fixture used actual BoxGeometry crown points: A centre z=2 and depth 4 m; B centre z=3 and depth 1 m. Both screen hulls contain the click; front faces are z=4 and z=3.5. This independently confirms the same error with the asset crownPoints path. Existing overlap tests only establish cases where centre order agrees with surface order. A repair needs hit-surface depth (or an equivalent correct picking method), with ghost exclusion retained and regression coverage for different crown sizes and crown-versus-stem overlap. Until then a click can preview-fell a different tree from the opaque tree under the pointer.

### R2-2 - should-fix - outer-band compression can merge visible trunks (F7 partially open)

Locations: `view25d/turntable.js:508,521` (radial map); `:2389` (unscaled lower-trunk sleeve).

The repaired map is continuous, injective and order-preserving. But radial spacing in the 4.318-9.5 m band is multiplied by approximately 0.458333. Collinear stems at true distances 7.0 and 7.6 m draw at 8.3541667 and 8.6291667 m: separation 0.275 m. Two recorded 40 cm trunks originally have 0.20 m of clearance; their drawn cylinders now intersect. Strength sleeves are wider still (radius = DBH/200 * 1.18). Heights and trunk diameters are preserved in the matrices, but overlap prevents reliable thickness comparison in this case. Core separation remains exactly 1.65x. This is a new finite-width collision, not a recurrence of centre reversal.

```text
F7 edge=[9.5,10,11] core2=3.3 7-to-7.6 spacing=0.27500000000000036 two-40cm-trunks-overlap=true
```

No new forestry arithmetic is needed to address this presentation issue. Preserve continuity and core scale while accounting for visible clearance, or return the documented compression trade-off for explicit owner disposition. I do not classify this as an additional blocker in this review.

## main.js, immutability, scope and lifecycle

The +20/-1 main.js delta is limited to five local hunks serving inspection light/candidate inputs and the existing candidate-read gate. It adds a network read on first inspection entry when candidates were not already cached. This is the existing POST api/multi/candidates read, not a simulation command. Inspected `MultiApi.Habitat.cs:117`: fence validation and ReadMarteloscope execute under the existing lock, then DTOs are returned; no command, advance, cut, save or mark mutation is introduced.

ensureCandidates stores a per-root in-flight promise before asynchronous completion; repeated callers reuse it. Settled refusals are cached too. Existing settleWithin imposes a 15-second outcome timeout and ignores later transport completion. Request-generation checks reject superseded reads; currentCandidates rejects an old-root cache. Closing inspection does not abort HTTP, but the reply only settles the shared cache and renders the page; it does not reopen inspection, move selection or execute a command. renderCandidateTools calls ensureCandidates only while filters are on, and settled/pending cache gates prevent repeated reads. It cannot refetch on every renderer animation frame.

I extended only a throwaway copy of the real main.js harness to export its original ensureCandidates body (the checked-in harness normally probes that function), controlled the existing readOnlyPost stub, closed inspection before resolving and reopened it. Initial harness exploration accidentally called the probe wrapper; I corrected the export to __realEnsureCandidates before drawing these conclusions.

```text
R2 candidate lifecycle: PASS shared pending promise; late exit reply cache only; reopen no refetch; reads=1
R2 freeze: candidate container=true array=true entry=false
```

The new wrappers and lists are shallow-frozen; existing candidate entries and shared polygon points are not deep-frozen. API-decoded engine payloads are ordinary JavaScript objects. Inspection reads them and creates its own Sets, placements, matrices and sample arrays; source trace and unchanged-frame assertions found no writes to engine objects. Do not describe the payloads as universally immutable merely because outer frame objects use Object.freeze.

Normal stand overlayCells and filtered candidateHaloLists keep their old semantics, independently asserted by I01/I02. The new fields are consumed by inspection only. One normal-page observable change exists: after inspection fills the cache with filters off, candidate toggle titles show counts instead of the generic engine text (`main.js:1030`). I consider this acceptable, non-blocking disclosure of an existing read, not a normal-stand painting regression. It does not activate halos or filters.

The time-safety-shortcuts diff has +56/-1: two added checks, added test-only exports and a setter in the loader-generated module. The removed line is replaced only to extend its export list. No existing assertion, fixture expectation or shortcut handler check was removed or weakened. It is an acceptable additive main.js regression test under the packet's tests/** allowance, despite being beyond the initially enumerated feature suites.

Enter/exit disposal trace: finishCropInspection detaches/restores the stand, disposes overlay SVG/control nodes and delegated click listener; destroy also removes renderer keyboard/pointer listeners. Layer resources are registered with the existing tracker. Mounted close/reopen, unchanged inspection lifecycle and disposal checks pass. No new leak identified; real GPU allocation/release was not measured.

T is captured only when inspection exists, with modifiers/repeats excluded and both event target and focused-element typing guards (including input, textarea and editable ancestors). Page 1-5 remain routed to the draft; the added actual-page dispatch test confirms no lens/time/command call. Camera shortcut handling stays on the prior path. Bar height is remeasured after control changes and container-size changes; side insets remain the entry snapshot. Browser resize layout changes beyond that snapshot were not exercised.

Fence audit: exactly eight changed files versus base: BUILD-HANDOFF.md, routing-ledger.jsonl, main.js, view25d/adapter.js, view25d/turntable.js, crop-turntable/turntable.test.mjs, inspect-stand-clarity/inspect-stand-clarity.test.mjs and time-safety-shortcuts/time-safety-shortcuts.test.mjs. No forbidden path changed; protected test-instand-inspection.mjs is blob-identical to base. No packages, assets, engine source, frozen reference or project settings changed. Added player-facing extraction copy uses racks; the feature's copy test passes. Ledger JSON parsing and name redaction audit pass.

## Requirement assessment

| Requirement | Assessment |
| --- | --- |
| 1. Natural crowns; tinted bare trunks; non-colour strength rims; links; wire-gated overtopping | Met in source/offline probes, including repaired overhead silhouettes. Live packed-crown appearance unverified. |
| 2. Selected Crop stays gold; quiet potential Crop/Habitat/large; Bark Discs | Met in mounted/source tests, including default filters off and late lists. |
| 3. 1.65x blow-up; click and 1-5 Preview Fell only | Partially: exact core scale and safe draft-only intent path verified. R2-1 blocks correct target selection; R2-2 records compressed trunk overlap. |
| 4. Hover default; All (T); typing scope; de-overlap at both resolutions | Synthetic geometry/input requirements pass, including original corner stress and 95-tag stress. Live text/HUD/resize layout unverified. |
| 5. Off / Light Map / Light + Sun Shafts from existing 2.5 m cells | Met in main.js and mounted tests with overlay off. No new forestry/light model added. Preview shafts/opened outlines are presentation cues and do not alter engine light values. |
| 6. Normal view, Pass 5, picking, camera and locked shortcuts | Offline normal-view/Pass 5/camera/shortcut regressions pass. Inspection picking still fails R2-1. Normal candidate-title change accepted as above. |
| Engine/state and presentation boundary | Met by source trace and tested digit/intent route. No cuts, time advance or engine mutation from preview. Shallow freezes accurately qualified above. |
| File fence, reference assets, names and copy | Pass at candidate tree; additive shortcut suite acceptable. Historical names remain in older commits under authorised fix-forward policy. |

## Verification commands and verbatim results

All original suites below ran from `$REVIEW/Tools/MultiRackSitkaP1Lab` while detached at the exact candidate. Linux Node printed `v22.22.1`; `NODE_OPTIONS=--no-warnings`. `node_bin="$HOME/.local/node/bin/node"` and `dotnet_bin="$HOME/.dotnet/dotnet"`. Build used the installed SDK selected by global.json (8.0.134); no claim of an additional pinned-SDK rebuild.

```bash
git fetch origin feat/multi-2d-inspect-stand-clarity-light-v1
git checkout --detach ffcbef3048bd314f5884746f63f0aad6ff7fdbc6
git rev-parse HEAD
export NODE_OPTIONS=--no-warnings
node_bin="$HOME/.local/node/bin/node"
dotnet_bin="$HOME/.dotnet/dotnet"
"$node_bin" --version
"$dotnet_bin" build src/Ui/SitkaP1.Ui.csproj -c Release
```

| Command | Verbatim result line(s), exit 0 |
| --- | --- |
| Build above | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` |
| `"$node_bin" tests/crop-turntable/turntable.test.mjs` | `crop-turntable: 48 checks PASS` |
| `"$node_bin" tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` | `inspect-stand-clarity: 28 checks PASS` |
| `"$node_bin" tests/view25d-slice/test-sitka-pass5.mjs` | `SITKA-PASS5 PASS: 38 assertions` |
| `"$node_bin" tests/view25d-slice/test-realistic-trees.mjs` | `REALISTIC-TREES PASS: 25 assertions` |
| `"$node_bin" tests/view25d-slice/test-instand-inspection.mjs` | `INSTAND-INSPECTION PASS: 84 assertions` |
| `"$node_bin" tests/view25d-slice/test-light-overlay.mjs` | `LIGHT-OVERLAY PASS: 18 assertions` |
| `"$node_bin" tests/view25d-slice/test-competitor-badges.mjs` | `COMPETITOR-BADGES PASS: 22 assertions` |
| `"$node_bin" tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs` | `time-safety-shortcuts: 42 passed, 0 failed` |
| `"$node_bin" tests/candidate-cycling/candidate-cycling.test.mjs` | `candidate-cycling: 73 passed, 0 failed` |
| `"$node_bin" tests/view25d-slice/test-camera-controls.mjs` | `CAMERA-CONTROLS PASS: 48 assertions` |
| `evidence_dir=$(mktemp -d /tmp/ccf-r2-slice.XXXXXXXX); SKIP_DRIVE=1 NODE="$node_bin" NODE_OPTIONS=--no-warnings bash tests/view25d-slice/run-view25d-slice-linux.sh "$evidence_dir"` | `OVERALL: PASS (27 passed, 0 failed)` |

Module graph command: `"$node_bin" build/2d-gate/module-graph.mjs`, exit 0:

```text
MODULE-GRAPH PASS: 41 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, candidate-cycling.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/contract.js, map/minimap.js, map/map-key.js, map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/turntable.js, map/view25d/adapter.js, modes/interactive.js, tutorial/persistence.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/runner.js, main.js]
```

Before and after build, `sha256sum .p0ref/SitkaLab.Core.dll` remained `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Both `src/Core/bin/Release/net8.0/SitkaLab.Core.dll` and `src/Ui/bin/Release/net8.0/SitkaLab.Core.dll` matched it after build.

Pack regeneration check: **NOT RUN to completion**. Attempted:

```bash
python3 -I -B src/Ui/multi/map/view25d/assets/pack-trees.py --workshop "/media/$USER/Videos/ZX20-Backup-20261207/data/CCF-Asset-Workshop/Realistic-Tree-Pilot-20261202/" --check
```

Exit 1:

```text
PACK-TREES FAIL: no location holds the pinned bytes of exports/asset-manifest.json (pinned 6258d2343527b00760ec6cb7fc0134d982d4cc652b7db0d8d8a8a55df0061290); tried exports/asset-manifest.json (missing); archive/oak-pilot-20261203/exports/asset-manifest.json.backup (missing)
```

Blob-equality substitute, using `git rev-parse "17025bd3:$path" "HEAD:$path"` and `git hash-object "$path"` before leaving detached state: all three values matched for each path.

| view25d path | Matching blob |
| --- | --- |
| geometry.js | `46e99fbfd488ee439e15bebd528095e5a67e9e6f` |
| assets/trees-provenance.json | `1bbecf8528166c8a07120b59e963d3e87aea013d` |
| surround.js | `b482ad3e0c6c4e724b9830491a14aac0b64158d7` |

At repository root: `git diff --check 17025bd3 ffcbef3048` exited 0 with no output. `git diff --name-only 17025bd3 ffcbef3048` returned the eight paths listed above. `git diff --exit-code 17025bd3 ffcbef3048 -- Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-instand-inspection.mjs` exited 0 with no output. Added-line audit matching Linux home paths, Windows user-folder paths and the forbidden account token returned no matches; the literal account token is intentionally not repeated in this document. `git diff --exit-code HEAD` and `git status --porcelain=v1 --untracked-files=all` were clean before branch switch.

Independent exact-code closure output (20 px/m, 2 m crown radius; sizes are width x height in pixels):

```text
F5 Sitka 0:80.0x80.0 50:80.0x240.2 90:80.0x288.0
F5 oak 0:80.0x80.0 50:80.0x214.5 90:80.0x280.0
F5 beech 0:80.0x80.0 50:80.0x214.5 90:80.0x280.0
F8 1920x1080 placed=35 crowded=0 overlaps=0
F8 1280x720 placed=35 crowded=0 overlaps=0
```

The F8 probe uses 35 boxes of 110x22 px, x = 20 + (i % 7)*25, y = viewportHeight - 90 + floor(i/7)*60, insets left=80/right=300/top=150/bottom=64, reserved readout (92,162,420,76). This reproduces the offscreen/corner scenario rather than just a centred layout.

## Mutation probes

Created a throwaway directory using mktemp under /tmp, outside all worktrees. Extracted `git archive HEAD Tools/MultiRackSitkaP1Lab/src/Ui/multi Tools/MultiRackSitkaP1Lab/tests/inspect-stand-clarity` there while HEAD was the exact candidate. Each isolated replacement was restored before the next. Ran the real Linux node with NODE_OPTIONS=--no-warnings on `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs` in the copy after each change. No worktree source was mutated.

| Isolated replacement | Verbatim failure evidence |
| --- | --- |
| adapter: `inspectStandKeyAction(event, typing)` -> `inspectStandKeyAction(event, false)` | Exit 1: `AssertionError [ERR_ASSERTION]: t in <input>: typed, not taken`; actual false, expected true. |
| turntable: `depth < best.depth - 1e-9` -> `depth > best.depth + 1e-9` | Exit 1: `AssertionError [ERR_ASSERTION]: overlap: the nearer crown wins`; actual B2, expected B1. |
| turntable: `return coreEndM + ((dM - edges.innerM)` -> `return 1.5 + coreEndM + ((dM - edges.innerM)` | Exit 1: `AssertionError [ERR_ASSERTION]: 4.3182 m -> 7.125 m (got 8.625008333333334)`; actual false, expected true. |

All three mutations were caught. These establish protection for the tested guard, centre-order comparator and continuity value; they do not prove that crown-centre ordering is itself correct. R2-1 survives the unmodified passing suite.

To reproduce the essential F4 normal-angle probe from the lab directory against the exact candidate (no server required):

```js
// Run with: NODE_OPTIONS=--no-warnings "$HOME/.local/node/bin/node" --input-type=module
import * as T from './src/Ui/multi/map/view25d/turntable.js';
import {SphereGeometry,Mesh,MeshBasicMaterial,Raycaster,Vector3}
  from './src/Ui/multi/map/view25d/vendor/three.module.min.js';
const a=50*Math.PI/180, cp=Math.cos(a), sp=Math.sin(a);
const project=(x,y,z)=>({x:500+x*20,y:500-(y*sp-z*cp)*20,depth:-(y*cp+z*sp)/100});
function crown(id,rad,shift,rank) {
  const y=10+shift*cp,z=shift*sp,g=new SphereGeometry(rad,32,16);
  const pos=g.getAttribute('position'),pts=[];
  for(let i=0;i<pos.count;i++) pts.push(pos.getX(i),pos.getY(i)+y,pos.getZ(i)+z);
  const mesh=new Mesh(g,new MeshBasicMaterial());
  mesh.position.set(0,y,z); mesh.updateMatrixWorld(); mesh.userData.id=id;
  return {mesh,item:{treeId:id,role:'rival',rank,strength:'Strong',x:0,y:0,z,
    heightM:y+rad,crownBaseM:y-rad,radiusM:rad,dbhCm:40,conifer:false,crownPoints:pts}};
}
const A=crown('A-visible-oak',2,0,1),B=crown('B-hidden-beech',1,.5,2);
const overlay=T.inspectOverlayMarkup({items:[A.item,B.item],project,viewport:{width:1280,height:720}});
const p=project(0,10,0);
const ray=new Raycaster(new Vector3(0,10+20*cp,20*sp),new Vector3(0,-cp,-sp));
console.log(ray.intersectObjects([A.mesh,B.mesh])[0].object.userData.id,
  T.nearestTreeAt(overlay.targets,p.x,p.y,{solidOnly:true}));
// Observed: A-visible-oak B-hidden-beech
```

## Unverified and handoff limits

No live browser or headless Edge smoke was run. Actual packed-crown rendering, font widths, wrapped HUD layout at both resolutions, native hover/click/keyboard/camera interaction, real resize/panel layout, frame cost and GPU retention remain unverified. Sampled convex hulls approximate textured/asymmetric crowns; no claim of pixel-exact alpha silhouette fidelity. Workshop bytes were unavailable for pack regeneration; blob equality is narrower substitute evidence.

No server/browser was started and protected ports were untouched. Excluded legacy CDP drivers, selftest.sh, full 2d-gate.sh, Core.Tests, Phase1Save.Tests and Unity were not run. No source fix, merge or other branch push was performed. Dashboard synchronization is for the coordinator: this document is the only permitted write, and dashboard state was not verified here.

Eight round-1 findings close in the tested scope; F4 and F7 are partial. F9's listed gaps close, with the two newly exposed scenario gaps explicitly retained. R2-1 is the remaining integration blocker; R2-2 is a should-fix.

INTEGRATION DECISION: NEEDS CHANGES
