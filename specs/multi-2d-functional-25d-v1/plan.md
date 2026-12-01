# Functional 2.5D management view V1 — Plan

**Status: DRAFT — NOT APPROVED; no production launch, write grant, implementation or integration authority.**
**Feature:** multi-2d-functional-25d-v1 | **Date:** 2026-12-01 | **Class:** SPEC REQUIRED | **Author:** Overall Manager (browser)
**Context:** canonical main bdeb6a324acaf4129c10fb0846faac8b64974360; research source 79d56047560c0a960363e72f696ccb067ed75495; updated drafting source 901a8b3f525159fa78da5daa7f762c6a0a646944 on integration/2d-sim (observed, not an approved launch base). [Discovery report](https://github.com/jermur788/CCF/blob/5a000d9a6c66a7da1afce427218b0698fa345317/Docs/Handoffs/MultiRack-Simulation-20261116/phase1-2d/2D-25D-PARALLEL-SPEC-DISCOVERY-RESULT-20261201.md).

Read [spec.md](spec.md), [tasks.md](tasks.md) and [checklist](checklists/requirements.md) together. No approved launch base or writer grant.

## Architecture and renderer selection

```mermaid
flowchart TD
    Core["Existing authoritative C# / annual pipeline"] --> Store["Validated composite frame / current fence"]
    Store --> Bridge["Thin read-only frame + intent controller"]
    Bridge --> SVG["Existing precise SVG"]
    Bridge --> Three["Optional orthographic 3D"]
    SVG --> Intent["Stable ID or ground point + frame key"]
    Three --> Intent
    Intent --> UI["Existing panels / command / Work Plan"]
    UI --> Core
```

Preferred: locally vendored Three.js WebGL2, one pinned reviewed release, local ES modules, no remote runtime, physics, new graphics service or Node runtime for end user. Orthographic camera, simple geometry, ray/instance selection, shared source dimensions, optional slope fixture. Keep SVG available. MapLibre is separately valuable for geographical imagery; if integrated satellite+3D becomes immediate owner scope, compare custom layer on exact local/offline contract before choosing. Babylon.js credible alternate only if material Three limitation. Avoid flat intermediate sprite renderer with likely duplicate picking/terrain work. Sprite/mesh LOD may later be used within 3D. See research §4 for actual library/MapLibre evidence and primary links; no version selected or current CCF compatibility proven.

Controller seam: retain five-method interface, extend only necessary explicit intent/camera/fit/resize/lifecycle methods after contract audit. Immutable MapFrame and frameKey from published validated frame; stale callback suppressed, current state validates selected ID/mode. Share existing commands, dialogs, lens/legend and list paths. No new simulation calculations or generic event bus. Do not persist view/camera state. Keep DOM accessibility and exact overhead hit semantics. Assets have registry entry for anchor, units, normalization and species/stage; substitute primitive without moving base or ID. On-demand drawing; no permanent animation loop. Batch/instancing or chunk cull only as measured, do not reduce authoritative simulation scope. Separate rendering time from annual computation.

## Admission / integration policy

- Canonical main context above; report baseline older, updated source observed at 901a8b3f. [Compare](https://github.com/jermur788/CCF/compare/79d56047560c0a960363e72f696ccb067ed75495...901a8b3f525159fa78da5daa7f762c6a0a646944) 14 commits, Crown UI source and tutorial combine receipt. Direct source check shows SVG still coupled. No exact-head qualification claim. Latest live source and coordination refreshed immediately before approved production; identify actual deployment, current combined driver status, MapLibre Part 2 and shared-file owners, other authoritative local ledgers, active grants, physical Ops/worktree/process custody.
- Approval first: resolve OQ-01–05 and four-file spec, G5 for product/milestone direction, G4 shared-file scope and integration, G1 if costly launch, G3 measurement/fixtures, G2 acceptance. Authorise exact per-task packet only. No competing shared writer; freeze frame+intent semantics and capture real fixture at pinned source, later re-pin combined candidate. No new production paths/read/compile-linked permission implied by proposal. Preserve all existing approved core work, do not preempt local leases or Unity locks. Stop only blocked work. Use actual delivery integrator for integration/2d-sim, never main.
- Separate UI project build path, pinned SDK/global.json; check existing static module registration, MIME/CSP/capability restrictions. Pin archive/hash/license/third-party notices; same-origin offline test. Do not broaden network policy. No package install or cloud service at runtime. No Unity dependencies.
- Early small spike after approval, 2–4 productive h inside A/B: same real captured frame, test vendor import offline, primitives, camera and pick/ground ray, hardware availability. Only compare MapLibre custom layer if owner requires integrated imagery. If blocked by broad refactor, offline/CSP or GPU, report exact problem and smallest solution/cost; retain SVG. No speculative framework.

## Work sequence, dependencies and ownership

```mermaid
flowchart LR
    O["Approved spec + real preflight"] --> A["A frame/intent contract"]
    O --> P["Existing approved forestry work"]
    A --> B["B isolated primitive renderer"]
    A --> C["C shared controller owner"]
    B --> D["D real playable slice"]
    C --> D
    D --> GATE{"Manager review / owner go-no-go"}
    GATE --> E["E parity slices"]
    E --> F["F targeted qualification"]
    P --> G["G sole integration owner"]
    D --> G
    F --> G
```

A and C one shared UI owner (or successor after release). B isolated new renderer files only, fixed fixture until C. D combine B/C through one integrator on bounded candidate, actual two-rack inspect/mark/approve/execute/advance/switch; slope test. E in serial shared-controller batches alongside other non-overlapping work. F independent review where mandatory and exact candidate tests; G one-at-a-time integration, not an automatic merge. Existing core workers continue approved scopes; no duplicate C# ecology. Source changes affecting frame must be documented and reconciled with single owner, not merged ad hoc. If genuinely missing source projection, stop affected package and request exact additive G4, separate Core owner. Task file sets are proposals, not grants; read/compile scopes named by actual packet.

## Costs and resource gate

| Package | Low h | Base h | High h |
|---|---:|---:|---:|
| A frame/controller design | 6 | 12 | 24 |
| B primitives/terrain/picking | 8 | 16 | 32 |
| C live controller | 4 | 8 | 16 |
| D playable slice + check | 6 | 12 | 24 |
| E remaining parity | 10 | 24 | 48 |
| F targeted qualification/review | 8 | 16 | 32 |
| G integration/coordination | 6 | 12 | 24 |
| A–D subtotal | 24 | 48 | 96 |
| Total | 48 | 100 | 200 |

Planning productive-hour equivalents, no AI token/currency or elapsed-time estimates. A–D base ideal critical path 40 h-equivalent before queue/review if B/C parallel; same 48 effort. No promise of savings. Budget checkpoint proposed 48 h-equivalent for first slice, then owner decision before E; if trending high stop scope expansion and explain. Capacity: one local JS/browser renderer worker, one shared UI controller/integrator (could be serial on one worker if capacity constrained), existing authorised Core workers unaffected, FREE HERE for docs/reviewable research. No GPU-heavy parallel sessions without actual host capacity. 8 GB RAM test tier/16 GB candidate for concurrent tooling, not measured requirements. Target ordinary integrated GPU supporting WebGL2 hardware acceleration, Edge/Chrome Windows WSL/local service, Linux Chromium candidate; SVG fallback required without GPU. No actual GPU/CPU/RAM/power inventory verified. High-quality art, larger estate optimization, new simulation and Unity excluded from estimates.

## Verification and threshold calibration

Tier 1 focused module/geometry/pick, actual Ui build and affected existing tests. Tier 2 exact combined candidate genuine browser workflows, targeted negative/save risks, independent review and G3/G4 as applicable. Tier 3 only milestone/releases, no broad harness or Windows Player. Record actual base failures without weakening. Preserve P0/frozen reference/Legacy40/old saves/determinism.

Use actual two-rack frame, same seed/root for SVG and 3D; existing supported 5-lane ~1,344 initial-stem preset only after verify, custom clipped polygon/moisture and juvenile/deadwood fixture, flat/0.5 slope/uneven 1:1 synthetic fixture. Stress renderer-only 500/5k/20k/100k if useful, stop at resource limit, not simulated estate claim or release gate. No engine cap relaxation. Capture exact hardware/OS/browser/driver/library hash, hardware vs software rendering, viewport 1280x720 and 1920x1080, DPR, visible/total/drawn counts, frame shape, payload, load. Measure cold/warm, same camera path, median/p95 frame intervals and actual presented timing if available (rAF proxy disclosed), input→visible feedback, separate command/year compute and display, CPU/RAM/GPU/VRAM/power where available, idle draw count, recovery. Raw evidence path and reproduction with durable GitHub report; unknown metrics remain unknown.

Proposed calibration only: >=30 FPS-equivalent and p95 frame interval <=33.3ms during camera interaction on qualified actual fixtures; feedback p95 <=100ms excluding server; compare command/refresh overhead with exact same-base SVG (suggest <=20% or <=200ms additive; approve threshold after measure); warm/cold view toggle <=2/5 s; no continuous renderer draw after 10 s settle; investigate >250 MB extra process working-set on typical preset. Do not treat software SwiftShader as target GPU proof; no power promise. Confirm owner-approved target and thresholds before formal qualification, do not silently raise thresholds. Existing SVG fallback remains valid even when graphics fail.

## Risk / stop / return

Wrong base, active conflict, unknown physical admission, ungranted shared/compile paths, missing source semantics, changed protected pins, stale/malformed frame, failed gates, actual offline/GPU incompatibility: stop affected action, report blocker/cost and continue already-authorised nonconflicting lanes. No unapproved save changes, extra tools, new mechanics, model rewrite or Unity. Report IMPLEMENTED/REVIEWED/INTEGRATED/VERIFIED/ACCEPTED separately. First slice not full parity; actual owner playtest and approval before expansion. G4 exact integrated 2D candidate with scoped review, no default/main merge. Preserve current milestones until separate owner authority.
