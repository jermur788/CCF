# CCF — proposed 2D, 2.5D and immersive Unity direction

**Handoff to Neon | 1 December 2026 | Discussion and architectural review only**

This is a self-contained briefing for Neon, which does not have GitHub access. Treat the source findings below as dated evidence reported by the CCF research worker and checked in part by the Manager, not as your own repository inspection. No code, implementation, approvals, local work, agent dispatch or changes to existing milestones are requested. Provider: Neon (capabilities beyond discussion not assumed); difficulty: high-level architecture, medium-high; claim: NOT RUNNING / no production task; no branch/worktree or physical lease granted. The Manager owns this documentation-only handoff. Reply with your understanding, trade-offs, risks and suggestions; identify assumptions requiring verification.

## 1. Product and owner direction

CCF is a simulation-first continuous-cover forestry management game, initially focused on Irish woodland management. The long-term game includes an immersive first-person forest experience, but the management simulator should become a complete playable game in its own right first.

Owner's latest proposed direction:
- Develop the existing C# browser simulator and functional 2.5D renderer concurrently, not wait for all forestry mechanics to finish.
- Functionality first: low-cost primitive tree graphics, complete management capability, replaceable assets. Higher-quality art comes later.
- Retain a precise overhead analytical view; investigate real geometry for tilted views and uneven terrain rather than a disposable sprite-isometric stage.
- Most woodland-wide measurement, planning, economics and management take place on the map. Eventually enter a single rack or small management area in high-quality Unity, walk through it, observe stem/crown quality and regeneration and make genuine forestry decisions by sight.
- Leave immersive Unity integration until the final major development stage. Preserve existing Unity work; no formal cancellation or suspension of the current approved Compact30 milestone has been issued.

## 2. Current implementation evidence and limits

Standalone simulator: Tools/MultiRackSitkaP1Lab, .NET 8 C# authoritative annual engine and local loopback HTTP server, browser HTML/CSS/ES-module JavaScript UI with SVG overhead map. Server validates management commands and owns saves, Work Plan, annual simulation and state. Browser consumes validated snapshots; it does not calculate forestry. Existing frame fencing includes session identity, source revision and plan revision. Already implemented workflows vary by candidate; research identified crop/fell/prune, planting/protection/clear, competition, annual advance, economy, history, save/load, builder, tutorial and inventory inspection. Six species are represented by current source labels; enabled scope varies by woodland.

Engine/render separation is real, but browser renderer interchangeability is incomplete. map/contract.js already defines mount, render, setSelection, focusArea, destroy. SVG adapter has no-op methods; main.js still calls SVG rendering, and SVG coordinate transforms, hit testing, camera and selection logic are embedded in controllers. A bounded seam change is required, not a Core rewrite.

Research inspected integration/2d-sim at 79d56047560c0a960363e72f696ccb067ed75495. The Manager subsequently observed head 901a8b3f525159fa78da5daa7f762c6a0a646944 (14 commits ahead, Crown UI changes included) and confirmed remaining SVG coupling. Neither exact deployed state nor full owner acceptance has been established. MapLibre Part 1 isolated adapter was independently approved at 5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa; Part 2 wiring/G4 status needs refreshing. Its satellite background + SVG overlay is not a qualified 3D forest renderer. Standalone and Unity share some C# math source, but not a proven single running engine, shared save format or live bridge. Authoritative terrain elevation is not established in the browser model. Do not infer native performance, integration or acceptance from these findings.

## 3. Proposed near-term architecture

```mermaid
flowchart TD
    C["Existing authoritative C# engine / one state"] --> S["Validated snapshot and fence"]
    S --> UI["Shared browser controller and panels"]
    UI --> O["Existing overhead SVG"]
    UI --> T["Optional genuine 3D / 2.5D renderer"]
    O --> I["Selection and management intent"]
    T --> I
    I --> W["Existing commands and Work Plan"]
    W --> C
```

Preferred candidate: locally vendored Three.js WebGL2, orthographic camera with tilt, rotate, pan, zoom and rack focus. Actual metre-scale tree positions/heights/DBH/crown radius and source status; simple cones/ellipsoids/cylinders; no expensive real-time shadows or elaborate artwork. Crown radius is radius, not diameter; DBH in cm; tree bases use local X/Z metres, Y up. Use source crown base where known, disclose missing values. Art variation must not consume simulation RNG. No decorative crown shrinking to reveal ground. Source light index is not graphical shading.

Retain exact overhead SVG as reference and fallback (including no WebGL support), shared panels, existing list/keyboard paths and approval semantics. Normalize a read-only frame and selection/ground intent with stable area+ID and frame key. Raycast angled view; reject stale frames, show selected ID, offer hidden/overlapping alternatives, separate click from drag. Plant ground ray yields provisional exact X/Z, existing Core validates and explicit queue follows. Renderer never directly mutates state.

Terrain first: existing flat ground plus explicitly labelled synthetic slope/uneven ridge fixture, vertical trunks at sampled ground elevation, draped boundaries, horizontal area/spacing unchanged. Real elevation, DEM import, hydrology, slope-dependent ecology/harvest and save policy are separate decisions. Never imply illustrative slope is authoritative site data.

## 4. MapLibre decision remains open

Three.js and MapLibre are complementary, not necessarily alternatives. MapLibre handles geography, satellite imagery, geographic reference and terrain; Three.js handles individual tree geometry and local scene interaction. Options:
- Separate views: overhead SVG/MapLibre geographic view and independent local Three.js stand renderer. Research recommends this initially for local synthetic woodland simplicity.
- Combined MapLibre terrain/background plus Three.js custom 3D layer: potentially valuable for real-world land, but coordinate transforms, projection, shared graphics context, picking, terrain elevation, offline resources and precision need qualification. Existing adapter is SVG-based, not this implementation.
- MapLibre-only native terrain/extrusions: useful geographic view but limited actual tree shape; not the preferred stand renderer without more evidence.
- Babylon.js or other credible alternative only if material Three.js limitation.

If satellite/georeferenced terrain and 3D trees must coexist in the first version, undertake a small controlled comparison before locking renderer choice. No required online service; licence/attribution, coordinate system, vertical datum and DEM accuracy matter. Preserve MapLibre work; reuse only after verified integration and approved file scope. Technology is provisional.

## 5. Long-term: two permanent graphical clients, one game

Recommended direction for discussion: preserve browser management application permanently; do not assume it must be rewritten natively in Unity. Three.js and MapLibre JS do not directly become Unity renderers. Portable geometry/textures (e.g. glTF/GLB), data, units and asset metadata can potentially be reused; materials, shaders, camera and picking code will require adaptation. Use lower-detail management assets and higher-detail immersive assets from compatible families if practical.

```mermaid
flowchart TD
    B["Browser: SVG / Three.js / MapLibre"] <-->|"Snapshots and fenced commands"| E["Local C# service / authoritative engine"]
    U["Unity: selected rack, high-quality first person"] <-->|"Snapshots and fenced commands"| E
    E <--> S["One authoritative save system"]
    L["Future trusted local launcher"] -.-> B
    L -.-> U
    L -.-> E
```

Practical player journey: open CCF browser management map → select Rack 5 → Enter woodland → local launcher starts/activates Unity → load selected rack's real snapshot and neighbouring visual buffer → walk, inspect and mark exact tree IDs → engine records proposed Work Plan changes → return to browser, review costs, approve, execute and advance time → revisit Unity using latest snapshot. Unity should not run separate ecology or invent tree quality; the same authoritative wider forest continues to determine cross-rack effects. Approval remains commitment gate. Initially allow one active management client at a time; stale/session/plan fences, duplicate protection, state refresh and single save authority prevent divergence.

Implementation later: read-only actual rack snapshot → reconstruct primitive Unity scene → send one genuine management proposal → verify browser shows same ID/plan → qualify shared saves/fences → automatic launch and return → refine art. One trusted desktop launcher could make one installation/shortcut manage the processes. A normal webpage cannot directly launch arbitrary programs; explicit local controller and scoped security needed. All local/offline, no cloud required by proposal. Pause browser rendering while walking; Unity close-on-return saves RAM but adds load latency; standby is optional if resources permit. Unity is not currently a verified client of the existing server.

Other packaging options: embed browser in Unity (potentially preserves web code but plugin/licensing/platform/WebGL and resource overhead), rebuild map natively in Unity (smooth camera continuity but significant browser UI/renderer redevelopment and heavier baseline), embed Unity Web build in browser (possible constraints on immersive graphics and memory). Preferred initially separate apps with local bridge, possible later unified packaging; not approved. Continuous zoom from estate down to ground is not assumed essential.

## 6. Parallel development and costs

One authoritative C# simulation lane continues approved feature work. Separate browser renderer writer owns isolated new modules against frozen real frames; one shared UI/controller owner manages shared paths and registration; one integrator coordinates exact candidates. Avoid simultaneous edits to main.js, store.js, map adapter, route/resource files and shared drivers. Reuse existing code, do not build speculative infrastructure. Existing physical locks, context and grants must be checked before production.

First playable slice: existing two racks, actual primitive trees and source sizes, angled camera, inspect and propose genuine Crop/Fell, approve/execute once, advance one real year, switch overhead, verify same IDs/state/plan/outcomes; flat + labelled slope ground-pick test. Then extend remaining management actions/lenses and shared save/history/builder/tutorial workflows. Preserve accurate overhead for specialised editing. Prove real feature, not disconnected art demo. Higher-quality assets after parity; immersive Unity last.

Research planning estimates (productive developer-hour equivalents, not token counts, currency, elapsed times or commitments):
| Scope | Low | Base | High |
|---|---:|---:|---:|
| First playable slice | 24 | 48 | 96 |
| Full proposed functional parity and qualification | 48 | 100 | 200 |
Base first-slice ideal critical effort with isolated renderer and shared controller parallel after contract work is 40 h-equivalent vs 48 total; real calendar depends on capacity and review. Excludes new ecology, final artwork, Unity integration and estate-scale optimisation. Suggested 48 h-equivalent checkpoint and 2–4 h local technical probe within that budget; revisit after actual results. Not an approved spend.

Target ordinary integrated GPU supporting WebGL2, native hardware evidence required; SVG fallback. Proposed 30 FPS during camera motion, low idle draw, on-demand rendering, limited shadows and profile before instancing/culling/LOD. Measure exact same forest, visible vs simulated counts, median/p95 frame time, picking/command feedback, RAM, CPU, GPU/VRAM, load, idle and actual annual computation separately. Actual target hardware and thresholds unknown. Preserve determinism, source dimensions, all existing saves, protected P0/Legacy40/Reference Future and existing Work Plan rules. No production Unity use or Windows build.

## 7. Specification status and questions for Neon

Manager accepted the discovery for drafting, not production. Four DRAFT files published in specs/multi-2d-functional-25d-v1 at commit 76850a2df1d1e6c07c13cbfba950b8f02a8cc72c. No implementation permission or canonical milestone change. Owner decisions pending: sequencing/current Unity commitments, overhead default, Three.js vs combined satellite/3D, synthetic terrain vs authoritative terrain, budget and target hardware. Future Unity packaging and portable asset/state approach merit consideration before locking the specification.

Please respond with:
1. Your understanding of the proposed product and architecture.
2. Critique of browser management + later separate Unity local client: practical transitions, single authority, save/state and performance risks.
3. Whether separate or combined MapLibre/Three.js best fits anticipated real-world geography; what evidence would change that recommendation.
4. What to design now to avoid future rework, versus what must be deferred; smallest meaningful playable slice and any overlooked costs or risks.
5. Material questions for the owner, with recommended defaults. Separate facts, inference, and proposals; do not claim access to GitHub or actual CCF runtime.

References for provenance only; you do not need to access them:
- Research: https://github.com/jermur788/CCF/blob/5a000d9a6c66a7da1afce427218b0698fa345317/Docs/Handoffs/MultiRack-Simulation-20261116/phase1-2d/2D-25D-PARALLEL-SPEC-DISCOVERY-RESULT-20261201.md
- Draft spec: https://github.com/jermur788/CCF/blob/76850a2df1d1e6c07c13cbfba950b8f02a8cc72c/specs/multi-2d-functional-25d-v1/spec.md (plan.md, tasks.md, checklists/requirements.md alongside)
- Canonical context main bdeb6a324acaf4129c10fb0846faac8b64974360; live coordination refreshed for documentation publication, not evidence of local lane availability. No new canonical context change or mirror refresh required by this briefing.
