# Standing Deadwood (Snags) and Gradual Decay V1 — Tasks

- **Spec** `SPEC-multi-2d-standing-snags-decay-v1`
- **Status** APPROVED / IMPLEMENTING (Part 1)
- **Base** `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5`

## Part 1 — isolated engine (this branch)

| ID | Task | Output | Status |
| --- | --- | --- | --- |
| P1-T01 | Write spec quartet | `specs/multi-2d-standing-snags-decay-v1/{spec,plan,tasks}.md`, `checklists/requirements.md` | DONE |
| P1-T02 | Define contracts and factories | `DeadwoodContracts.cs` | DONE |
| P1-T03 | Define species group and snag-fall hazard | `DeadwoodHazard.cs` | DONE |
| P1-T04 | Define decay rates, stage boundaries and Stage 5 exit | `DeadwoodDecay.cs` | DONE |
| P1-T05 | Implement version-gated annual evaluator and keyed roll | `DeadwoodEngine.cs` | DONE |
| P1-T06 | Implement habitat readout | `DeadwoodReadout.cs` | DONE |
| P1-T07 | Build standalone offline test executable | `tests/Core/Deadwood/**` | DONE |
| P1-T08 | Run clean build and two-process digest gate | evidence in handoff | DONE |
| P1-T09 | Run file-boundary check against base | evidence in handoff | DONE |
| P1-T10 | Publish Part 1 implementation handoff | `Docs/Handoffs/.../standing-snags-decay/IMPLEMENTATION-HANDOFF-PART1.md` | DONE |
| P1-T11 | Independent review on a separate fresh thread | reviewer decision, no merge | TODO |

## Part 2 — deferred (not authorised here)

| ID | Task | Status |
| --- | --- | --- |
| P2-T01 | Register `SNAG-FALL-v1-` in `RngSalts.cs` and prove prefix freedom | DEFERRED |
| P2-T02 | Wire entry kinds from natural death, windthrow and retained felling into `AnnualPipeline.cs` | DEFERRED |
| P2-T03 | Persist one continuous record per stem in Version 3 saves; leave Version 2 Phase1 untouched | DEFERRED |
| P2-T04 | Surface standing/fallen, volume, large-diameter and stage-mix readouts in the Habitat lens | DEFERRED |
| P2-T05 | Confirm frozen baselines and legacy saves remain byte-identical while disabled | DEFERRED |
| P2-T06 | Fix the existing `NaturalProcesses` test project compile boundary | DEFERRED to integrator |
