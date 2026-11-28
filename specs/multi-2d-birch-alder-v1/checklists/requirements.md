# Downy Birch and Common Alder V1 Requirements Checklist

- **Spec ID** `SPEC-multi-2d-birch-alder-v1`
- **Spec status** APPROVED / IMPLEMENTED (Part 1 and Part 2 on isolated branches)
- **Checklist owner** Overall Manager
- **Implementation under test** `feat/multi-2d-birch-alder-engine-v1` (Part 1) and `feat/multi-2d-birch-alder-part2-v1` (Part 2)
- **Date** 2026-11-28 (Part 2 update)

## Part 1 worker evidence

| Requirement | Acceptance check | Evidence |
| --- | --- | --- |
| FR-1 | Neutral identity, table agreement, separate modifiers, bog caution, no duplicated foundation type | AC-1, SITE-01 |
| FR-2 | Standard 0.64 ha layout, y-midpoint split, intact five lanes, inclusive bounds, bad input refused | AC-2, ZONE-01/02 |
| FR-3 | Birch card reuse, pioneer-then-moderate growth, strong crowding, bounded domain | AC-3, BIRCH-01, BIRCH-GROWTH-01/02 |
| FR-3 | Birch local seed, bright opening, low competition, 3–5 year schedule | AC-3, BIRCH-REGEN-01/02 |
| FR-4 | Alder card reuse, fast-then-slow growth, bounded domain | AC-4, ALDER-01, ALDER-GROWTH-01/02 |
| FR-4 | Alder local seed, moisture gate, exposed mineral ground, bog refused | AC-4, ALDER-REGEN-01/02 |
| FR-4 | Heart-rot onset, rising risk, determinism, no pre-50 downgrade | AC-4, ROT-01/02 |
| FR-5 | EUR 42/t bulk, card densities, EUR 0.95 sapling, quality-stem flag and buyer note, alder downgrade | AC-5, TIMBER-01/02/03, ROT-03 |
| FR-6 | Standalone console gate, fenced source additions, cross-process digest | AC-6, DET-01 and worker handoff |
| D-059 | Evidence classes and provisional parameters documented | Spec evidence table and public evidence tags |
| Save and write-back | Part 1 is a pure computation API | Source and file-fence inspection |

## Part 2 worker evidence

| Requirement | Acceptance check | Evidence |
| --- | --- | --- |
| FR-1 | Reuse only: no moisture vocabulary, table row or card copied; NeutralLegacy bit-exact | BA2-02, existing 9 anchors unchanged |
| FR-2 | Wet Valley & Slope two-zone layout, y-midpoint in the slope, five intact lanes | BA2-03, BA2-07 (browser) |
| FR-3 | Birch growth and local regeneration inside the annual loop | BA2-05, BA2-06 |
| FR-4 | Alder growth, moisture/mineral gates, bog refusal, heart-rot downgrade | BA2-06, BA2-07 |
| FR-5 | EUR 42/t bulk, card densities, EUR 0.95 sapling, quality-stem note, downgrade as firewood/pulp | BA2-07, BA2-08, BA2-UI-13/16 |
| FR-6 | Downy birch wired before Common alder; Version 3 block; Version 2 untouched | BA2-S1..S5, `src/Core/Phase1/**` byte-identical |
| Player surface | Five lenses, planting controls and map sprites with no fourth column | BA2-UI-04..BA2-UI-24 at 1920x1080 and 1280x720 |

## Remaining acceptance

- [ ] Independent reviewer checks Part 1 conformance, calibration wording and determinism (review branch exists, verdict pending).
- [ ] Independent reviewer checks Part 2 conformance against the AC-7 element list and the worker's gate receipts.
- [x] Part 2 AC-7 implemented on the isolated `feat/multi-2d-birch-alder-part2-v1` branch: Downy birch first, then Common alder.
- [ ] The single integrator combines the approved branches one at a time; this worker merges nothing.

## Verdict

- **Spec conformance:** NOT VERIFIED (worker self-check only)
- **Implementation correctness:** NOT VERIFIED (worker self-check only)

