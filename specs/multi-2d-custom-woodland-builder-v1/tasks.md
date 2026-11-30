# Full Custom Woodland Builder V1 Bounded Tasks

- **Spec ID** `SPEC-multi-2d-custom-woodland-builder-v1`
- **Spec status** APPROVED / IMPLEMENTING (Part 2)
- **Task list owner** Overall Manager (implementation packets 2026-11-28 and 2026-11-30)
- **Last updated** 2026-11-30

| Task | Scope | Completion evidence |
| --- | --- | --- |
| T-01 | Stamp the approved Option A spec quartet and the scope fence | `spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` |
| T-02 | Implement the polygon layer and the four boundary templates with validated corner chamfers | Console cases BOUND-01 to BOUND-09 |
| T-03 | Implement exact parallel lane clipping and sliver refusal | Console cases LANE-01 to LANE-06 |
| T-04 | Implement the 2.5 m moisture grid, four patterns and per-cell paint overrides | Console cases MOIST-01 to MOIST-09 |
| T-05 | Implement the four deer browsing presets with `[E]` provenance | Console cases DEER-01 to DEER-03 |
| T-06 | Implement the six-species mix allocator and the deterministic stand generator | Console cases MIX-01 to MIX-04, GEN-01 to GEN-06 |
| T-07 | Implement recipe validation, the fail-closed living-tree cap and the canonical build result | Console cases CAP-01/02, DET-01/02 |
| T-08 | Run the pinned standalone console gate, repeat it for the determinism digest and check the diff fence | Console case DET-01 plus handoff command receipts |
| T-09 | Wire the custom recipe and non-convex clipped lanes into `ForestMaker` and the ordinary multi-area engine | Core cases CWB-P2-01/05, headless create and map checks |
| T-10 | Carry the authoritative 2.5 m moisture field through `SiteMoistureField` and the area view | CWB-P2-01/02, map moisture-cell checks |
| T-11 | Persist the custom payload in Version 3 `genesisRecipe`, keep prior v3/v2 saves compatible and refuse tampering | CWB-P2-02/03/04 and real restart-load |
| T-12 | Build the New Woodland modal: four templates, corners, patterns, paint, deer presets and six-species mix | Headless builder checks at both viewports |
| T-13 | Render clipped non-rectangular lanes, 2.5 m cells, minimap and open grassland; preserve payload budgets | Headless create checks at both viewports |
| T-14 | Add unsaved-work confirmation to the custom create path | Headless second-create check |
| T-15 | Apply the Part 1 polish: table-order tie-break, tight-corner spacing, defensive paint copy, cap boundary | MIX-05, GEN-07, MOIST-10, CAP-03 |
| T-16 | Run the Part 1 console gate, Core and Save suites, and the headless builder suite at 1920x1080 and 1280x720 | Command receipts and handoff |
| T-17 | Publish the Part 2 implementation handoff and push the feature/review branches | Handoff file and full SHAs |

T-01 precedes source work. T-02 through T-08 are the Part 1 engine. T-09 through T-17 are the Part 2 wiring, UI, persistence and verification. `2D_Simulator_Strategic_Roadmap.md` is deliberately not edited here.

## Stop conditions

Any task that needs a file outside the four authorised prefixes, a change to an existing Wave 2 file or RNG salt, an edit to `ForestMaker`/`Saves`/`src/Ui`, a new dependency, or a Part 2 wiring decision stops and returns to the Manager.
