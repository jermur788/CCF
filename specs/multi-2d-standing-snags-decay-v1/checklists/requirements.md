# Standing Deadwood (Snags) and Gradual Decay V1 — Requirements Checklist

- **Spec** `SPEC-multi-2d-standing-snags-decay-v1`
- **Status** APPROVED / IMPLEMENTING (Part 1)
- **Checked at base** `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5`

## Product intent

- [x] Natural (non-mechanical) deaths start as standing snags.
- [x] Windthrow and retained felling start as fallen deadwood.
- [x] One continuous record per dead stem across standing and fallen states.
- [x] Annual snag-fall chance is gentle and inside the locked 3–10%/yr band.
- [x] Thicker stems stand longer than thin stems.
- [x] Oak/conifers outlast birch/alder.
- [x] Standing decay is slow (~1%/yr) and ground-contact decay is faster.
- [x] Stages 0–4 track active coarse deadwood; Stage 5 exits to the forest floor.
- [x] The old permanent 12% floor is not carried over.
- [x] Player-facing labels are plain English with no calibration tags.

## Scope and fences

- [x] Part 1 is an isolated pure-.NET engine folder plus standalone offline tests and docs.
- [x] Version-gated OFF by default; disabled is a no-op with zero draws.
- [x] No edits to `AnnualPipeline.cs`, `RngSalts.cs`, saves, UI, `Stage4Records.cs`, existing species/natural-process modules or existing test suites.
- [x] No edits to Unity `Assets/`, 3D baselines, packages, ProjectSettings, solution file, roadmap or `Docs/Project/**`.
- [x] Stop before merging onto `integration/2d-sim` or `main`.
- [x] Pinned SDK 8.0.133 (never SDK 10).

## Functional coverage

- [x] FR-1 continuous single record and entry-kind posture mapping.
- [x] FR-2 diameter- and species-group-shaped annual snag-fall hazard.
- [x] FR-3 standing vs fallen decay, stage boundaries, Stage 5 completion and no 12% floor.
- [x] FR-4 deterministic order-independent keyed rolls and `Disabled` no-op.
- [x] FR-5 habitat readout and clean player wording.
- [x] FR-6 pure .NET 8 integration boundary with no existing-file edits.

## Verification coverage

- [x] AC-1 version gate and baseline preservation.
- [x] AC-2 snag-fall hazard shape and bounds.
- [x] AC-3 decay trajectory, sub-12% continuation and Stage 5 exit.
- [x] AC-4 single-record lifecycle and no double count.
- [x] AC-5 determinism, order independence and 64-bit roll spread.
- [x] AC-6 readout partitions and plain labels.
- [x] AC-7 clean build, two runs, identical pinned digest.
- [x] AC-8 file-boundary check against base.
- [x] AC-9 Part 2 explicitly deferred and documented.

## Open questions

None. Part 2 wiring choices (save schema, cause mapping, exact Habitat layout) belong to the Part 2 packet and are not decided here.
