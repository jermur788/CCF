# Functional 2.5D management view V1 — Specification

**Status: DRAFT — NOT APPROVED; no production launch, write grant, implementation or integration authority.**
**Feature:** multi-2d-functional-25d-v1 | **Date:** 2026-12-01 | **Class:** SPEC REQUIRED | **Author:** Overall Manager (browser)
**Context:** canonical main bdeb6a324acaf4129c10fb0846faac8b64974360; research source 79d56047560c0a960363e72f696ccb067ed75495; updated drafting source 901a8b3f525159fa78da5daa7f762c6a0a646944 on integration/2d-sim (observed, not an approved launch base). [Discovery report](https://github.com/jermur788/CCF/blob/5a000d9a6c66a7da1afce427218b0698fa345317/Docs/Handoffs/MultiRack-Simulation-20261116/phase1-2d/2D-25D-PARALLEL-SPEC-DISCOVERY-RESULT-20261201.md).

## 1. Authority and decision status

Manager verdict: research accepted for drafting, **READY WITH NAMED LOCAL EVIDENCE GAPS**, not runtime qualification. GitHub readback and packet→report comparison confirm exactly one new authorised report. The integration branch advanced 14 commits after research; the new head incorporates Crown UI source and tutorial combine record. Direct inspection confirms the same five-method renderer contract and main.js still calls SVG rendering and imports SVG-specific functions. No claim of exact-head deployment, combined-driver result, owner acceptance or released physical writer. The live main active-tasks ledger was refreshed and starts with older Nov 24 save entries; absence of newer entries does not establish available lanes. Main remains the canonical context; attachment stamps are stale; no context publication run.

Authority order: current owner direction, decision-log, current-milestone, game-brief, approved specs, then implementation evidence. D-002/D-004 immersive experience remains intended; D-020 presentation authority and D-063 specification discipline apply. Compact30 D-083/D-085 current external demo/Windows gate unchanged. This draft proposes a separate interim browser milestone; no suspension or supersession of approved Unity work is authorised. Approval of this feature does not confer unrelated Core, Unity, build or source-integration authority. Existing S0, Map Pass 2, lens, Phase 1, economics, woodland builder, survey, ecology and satellite requirements remain controlling in their domains.

### Owner choices (proposed defaults, not accepted)
| ID | Choice | Recommended default / consequence |
|---|---|---|
| OQ-01 | Milestone sequencing | Parallel browser simulator + 2.5D; immersive Unity final major stage; preserve Compact30 commitments pending separate explicit G5 decision on any suspension/resequence. |
| OQ-02 | First view and scope | Existing overhead default; optional angled view, primitive assets, genuine two-rack loop first; incremental parity. |
| OQ-03 | Rendering geography | Three.js local mesh candidate, SVG fallback; MapLibre satellite remains separate; no requirement for combined satellite+3D now. If combined imagery is required now, re-scope technology gate with bounded comparison. |
| OQ-04 | Terrain authority | Flat existing woods; labelled synthetic slope/uneven fixtures for presentation only. Real terrain import/persistence/effects excluded until separately approved. |
| OQ-05 | Expenditure/target | A–D base 48 productive-hour-equivalent checkpoint; local spike 2–4 h within budget, ordinary WebGL2 integrated GPU target; calibration before binding thresholds. Not an elapsed-time deadline or token cap. |

## 2. Goal and user experience

A player stays in the same live standalone C# browser simulator session, switches from precise overhead to an adjustable orthographic angled view, focuses a rack, selects and inspects actual trees, proposes interventions using existing commands, approves and executes the Work Plan, advances a genuine year and observes actual consequences. Both views show one authoritative state. Core/gameplay development continues in separately owned lanes. Replaceable primitive graphics first; no dependence on authored artwork or Unity. A genuine playable feature is the objective, not a disconnected visual demo.

**Slice S1:** actual existing two-rack fixture (select exact supported fixture ID and seed at admission), focus either rack, select actual tree incl. ambiguous overlap, inspect and mark eligible Fell/Crop as appropriate, approve/execute exactly once, advance one real year, switch overhead and compare source ID/selection/plan/annual outcomes; test flat, plus labelled nonflat presentation fixture with ground pick and no model effect. No claim of full parity.
**S2:** remaining spatial interactions (prune, plant, shelter, spot/clear, competition, status, ecology, salvage where available), actual six supported species/life states, rack focus, all five lenses and mini-map.
**S3:** full existing workflow parity in the same application, including economy, history/skip, save/reload, tutorial, custom builder and read-only inventory. Complex polygon editing, exact analysis and survey may remain in overhead with explicit accessible path. New game features added by separately approved specs; record parity against exact candidate. No requirement to force every specialised task into angled view.

## 3. Source baseline and seam
- [Renderer contract](https://github.com/jermur788/CCF/blob/901a8b3f525159fa78da5daa7f762c6a0a646944/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js) defines mount/render/setSelection/focusArea/destroy, not a proven interchangeable renderer.
- [Main](https://github.com/jermur788/CCF/blob/901a8b3f525159fa78da5daa7f762c6a0a646944/Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js) imports SVG-specific resolveMapPoint/legend and calls svgRenderer.render(); [SVG adapter](https://github.com/jermur788/CCF/blob/901a8b3f525159fa78da5daa7f762c6a0a646944/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js), [work plan](https://github.com/jermur788/CCF/blob/901a8b3f525159fa78da5daa7f762c6a0a646944/Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js) and [interactive modes](https://github.com/jermur788/CCF/blob/901a8b3f525159fa78da5daa7f762c6a0a646944/Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js) are shared integration boundaries.
- C# composite snapshots, fenced commands and existing save semantics are authoritative (research §§3.1–3.3). No engine rewrite or new mutation API. Preserve all capability/loopback/CSP policy, old saves, P0 pin, Legacy40, frozen Reference Future v1 and deterministic anchors. Existing compile-links SitkaGrowthModel.cs / SimulationRandom.cs and P0 reference do not grant new read/write/compile scope.
- MapLibre Part 1 reviewed, original Part 2/G4 not established by this draft; reconcile actual status and Crown UI exact combined-driver/owner choices with Delivery before sharing any frame/controller files. Do not copy approved adapter wholesale or use its review as 3D proof.

## 4. Functional requirements
| ID | Requirement | Acceptance |
|---|---|---|
| FR-25D-01 | Optional genuine 3D angled management view; preserve precise overhead, switch without reset, plan change or simulation mutation. | AC-01,02,07 |
| FR-25D-02 | Read-only validated C-FENCE frame; stable area+object identity and source units; missing data disclosed, stale picks rejected. | AC-01,02,04 |
| FR-25D-03 | Orthographic camera: rack fit/focus, zoom, pan, rotation, tilt, north/reset, accessible controls. Exact overhead remains available. | AC-02,03,07,09 |
| FR-25D-04 | Source-scale distinct primitive adult/juvenile/deadwood/protection markers where data exists; replaceable assets, source status, no cosmetic ecological changes. | AC-05,10 |
| FR-25D-05 | Inspect/select actual IDs, hidden/overlapping alternatives, existing competition, Crop/Fell/Prune, Work Plan approval/execute/year loop. | AC-02,04,05 |
| FR-25D-06 | Ground ray for plant/spot/cell returns provisional exact coordinates; explicit preview/queue and source legality; no silent snap or auto-order. | AC-03,04 |
| FR-25D-07 | Existing lenses, overlays, rack focus/adjacency, minimap, status, list/keyboard paths retain analytical access. | AC-05,07 |
| FR-25D-08 | Same economy/time/history/save/load/custom builder/read-only inventory; specialised geometry/analysis may use overhead. | AC-05,06 |
| FR-25D-09 | Flat default and labelled synthetic nonflat fixtures; vertical tree anchor and draped boundaries, no terrain-induced model change. | AC-03,10 |
| FR-25D-10 | Reuse current commands, panels/tutorial, no duplicate gameplay; explicitly identify any overhead-only workflow until parity. | AC-04,05,07 |
| FR-25D-11 | Preserve future immersive Unity direction and document single-state bridge requirements only. | protected-path/authority review |

## 5. Interaction and dimensional contract

Build one immutable frame from validated store data, not a raw root dump; retain session/source/plan revision and UI presentation generation as frameKey. Source fields and units: horizontal X/Z metres, map u/v using existing extent conversion; scene Y-up, metre scale, source +Z map convention; adult height in m, DBH in cm (reference radius DBH/200 m), crown radius r in metres (width 2r), source crown base where known. Join species via existing lookup; exact IDs for adults/juveniles/deadwood, aggregate cohorts only as aggregate; do not infer missing dimensions or tree quality. Use existing compaction precision and active/adjacent detail, not invented hidden-lane geometry. Geometry/asset ID separate from tree ID; stable visual variation by identity hash, never model RNG. Neutral clearly approximate placeholder for unsupported visual detail.

Renderer owns camera/projection/picking, not forestry; normalized intent kind+areaId+object ID or provisional u/v+frameKey. Shared controller verifies current frame/mode/busy/lock state and uses existing chooseTree, preview, command and confirmation paths. Preserve existing overhead server hit order, rejection and re-read. Oblique ray picks visible object, show ID/base highlight; list/cycle or overhead exposes hidden/overlapping candidates. Drag never marks. Ground ray ignores crowns, intersects terrain, exact existing XZ→u/v; display preview and require explicit queue, Core validates. Never directly mutate from renderer. Do not bypass work approval, execution key, session/source/plan fences, or partial queue outcome reporting.

Terrain: flat Y=0 for existing woods, separate deterministic display-only h(X,Z) fixtures 0.5 rise/run and uneven ridge/valley including 1:1 segment. Label "Illustrative slope — simulation uses horizontal ground." Same triangles for anchors and ray; vertical trunks, drape clipped polygons/cells, planar area and spacing unchanged, no simulated light/slope/economy effects, no persisted elevation. Synthetic fixture is not factual real-world terrain; no production model, save or DEM import. Source-derived light index distinct from visual shading, no crown shrink to reveal ground. If real terrain becomes authoritative, separate evidence, units, datum and save spec required.

## 6. Non-functional requirements
| ID | Requirement | Acceptance |
|---|---|---|
| NFR-25D-01 | Local pinned open-source vendor, licence/hash/notices, same-origin offline; preserve host/capability/CSP controls. | AC-08 |
| NFR-25D-02 | Determinism, old saves, protected baselines; renderer ephemeral and rebuildable. | AC-01,06,10 |
| NFR-25D-03 | Target hardware responsive, measured limits, on-demand render, no idle GPU loop; visible subset only for display. | AC-09 |
| NFR-25D-04 | Fail-safe SVG fallback on unsupported WebGL2/failed load/context loss; no stale mutation, recover from current frame. | AC-08 |
| NFR-25D-05 | Labelled accessible controls, redundant status coding, no orphan selection/controls, list/keyboard path. | AC-02,07 |
| NFR-25D-06 | Single writable owner per file set; shared seam integrator; stable contract and targeted qualification. | G4 review/path inventory |
| NFR-25D-07 | Replaceable art independent of dimensions/identity and gameplay; primitives before visual polish. | AC-10 |

## 7. Acceptance gates (all pending)
AC-01 same authoritative root/state, source fence and RNG for view-only actions and identical command sequences; AC-02 stable accurate selection including overlap/hidden and stale frame; AC-03 exact known terrain/ground placement, horizontal metric and source legality; AC-04 actual inspect/mark/approve/execute/year and refusal/duplicate/stale tests; AC-05 scoped workflow/overlay parity matrix; AC-06 save/restart/reload/continue and old-save protections unchanged; AC-07 layout/accessibility/no orphan controls; AC-08 offline/vendor/fallback/context lifecycle/capability protections; AC-09 measured native hardware responsiveness, load, idle and resource baseline; AC-10 truthful dimensions/terrain, replace second asset without state/anchor change.
S1 requires AC-01–04,07–10 as applicable to slice and narrow save-risk check; S2/S3 require all scoped FR/NFR/AC before full feature qualification, independent review as required, exact integrated candidate and owner playtest separately. See [checklist](checklists/requirements.md). Thresholds in plan are calibration proposals, not measured or approved gates.

## 8. Explicit exclusions and future Unity

No high-quality assets, detailed shadows, new ecology/hydrology/economics, new forestry actions, broad spatial editor, real DEM import or new save policy, server/network service, speculative refactor, Unity source/build/physical lane or Windows player. Existing approved work continues unchanged. Unity final integration later needs authoritative snapshot + schema/model/session fences, stable IDs/units and rack polygon, neighbouring ecological influence, tree-quality data where available and honest missing measurements, shared proposed commands/Work Plan, a single save authority. Current Unity and standalone C# share some source, not a verified common runtime; no bridging or compatibility claim. Retain protected historical saves and milestones.

## 9. Readiness and approval
Research and source review permit drafting; no native GPU/terrain-picking measurements, current deployed build identity, exact compact frame capture, final combined qualification or live physical ownership established. Re-pin latest source, inspect frame variants and actual grants, obtain explicit owner approval of OQ-01–05 + all four documents, record applicable G4/G5 and later actual local preflight. If material owner choice changes, amend this draft and linked plan/checklist. No launch, implementation branch, merge or worktree grant from this document.
