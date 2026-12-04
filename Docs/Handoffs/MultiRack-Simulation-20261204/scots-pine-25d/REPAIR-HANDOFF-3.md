# Repair 3 handoff — driver-only fix of R3 findings 1 and 2

| Field | Value |
|---|---|
| Task | `mrk-multi-2d-scots-pine-25d-v1` |
| Branch / parent | `feat/multi-2d-scots-pine-25d-v1`, parent `1574a28d3e79cc401fb36d9037182124eb2b7b16` |
| Author | `claudeAgent / claude-sonnet-5-5 / medium` |
| Code fence | One file: `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs` |
| Source of findings | `INDEPENDENT-REVIEW-R3.md` findings 1 and 2 |

Status: candidate for the independent R4 review. Not pushed, not merged. The Edge/CDP suite is NOT TESTED.

## Finding 1 — E08 verdict propagation

Cause: `pineGatePassed` latched after the first gate. A later hard-gate failure (second gate inside `runPinePhase`, E10 abort, post-remount check) only logged, so E08 still passed.

Changes in the mixed-preset caller:

- New `pineGateFailure` (initially `null`). It records the first failing stage.
  - The initial-gate `catch` sets `'initial gate: <message>'`.
  - The `runPinePhase` `catch` sets `'pine phase: <message>'`. The message names the stage: second gate, `E10 failed`, `pine leak cycle N remount`, or E13 or E14.
- E08 now also requires `pineGateFailure === null`. Its message prints `hard precondition NOT met, failed stage = ...` when set.
- `runPinePhase` now throws after the E14 check if the final gate has problems. A failed final gate therefore reaches the caller and E08. The E14 `check` and its message are unchanged.
- The existing per-failure `check(false, ...)` messages are unchanged. The valid case is unchanged.

## Finding 2 — E13 warm-up comparability

Cause: the baseline was taken after E12 had drawn LOD0, LOD1 and LOD2, so those geometries were already registered. Remount samples were taken at the fit view with fresh registration.

Change: a `warmThenSample(label)` helper in `runPinePhase`. In the page it:

1. sets the fit camera,
2. draws each forced LOD with `forceAssetLod(0)`, `forceAssetLod(1)` and `forceAssetLod(2)`,
3. calls `forceAssetLod(null)`,
4. sets the fit camera again,

and then takes the existing `sample()`. It is used for the pre-orbit baseline and after every remount, after `waitPineAssetsReady`.

- The post-orbit samples (still in 2.5D) are unchanged and take no warm-up.
- The E13 pass criteria are unchanged.

## Targeted probe (outside the repository)

Files:

- `/media/jer/Files/CCF/Operations/CCF-Multi-2D-ScotsPine25d-Repair3-Probe-20261204/probe.mjs` is the probe.
- `driver-old.mjs` in the same directory is `git show 1574a28d:` of the driver, used as a negative control.

The probe extracts the real driver helper source and the real mixed-preset caller block into a `vm` context, as R3 probe G does. It uses mocked CDP and diagnostics.

- Part (a) runs the caller block in four modes: invalid initial gate, invalid second gate, invalid second remount, and valid.
- Part (b) models lazy renderer registration. Forced LODs and the fit view register geometries, and a remount clears the registry then re-registers the fit view. The `leak` mode adds one geometry per orbit azimuth.

Command (from the worktree root):

```bash
node /media/jer/Files/CCF/Operations/CCF-Multi-2D-ScotsPine25d-Repair3-Probe-20261204/probe.mjs \
  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs . new
```

Observed output, new driver (exit 0, all assertions hold):

```
(a) initial-invalid          FAIL ... E08 ... (hard precondition NOT met, failed stage = initial gate: ...
(a) second-gate-invalid      FAIL ... E08 ... (hard precondition NOT met, failed stage = pine phase: ... pine assets: Scots pine supplied-asset precondition failed [...
(a) second-remount-invalid   FAIL ... E08 ... (hard precondition NOT met, failed stage = pine phase: pine leak cycle 1 remount: ... precondition failed [...
(a) valid                    PASS ... E08 ... (hard precondition met; asset, asset:scots-pine:Crown); ...
(b) stable  PASS geometries=[20,20,20,20,20,20,20]
(b) leak    FAIL geometries=[20,24,20,24,20,24,20]
PROBE DONE new
```

Negative control, the same probe on the 1574a28d driver (`... driver-old.mjs . old`):

```
(a) second-gate-invalid      PASS ... E08 (hard precondition met ...)   <- R3 finding 1 reproduced
(a) second-remount-invalid   PASS ... E08 (hard precondition met ...)   <- R3 finding 1 reproduced
(b) stable  FAIL geometries=[20,20,6,6,6,6,6]                           <- R3 finding 2 reproduced (shape of R3 probe H)
```

## Verification

- `node --check Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs`: exit 0.
- `git diff --name-only 1574a28d..HEAD` lists only the driver and this handoff directory (see the commit).
- `git diff --check` is clean.
- Zero diff outside the fence, including all of `Tools/MultiRackSitkaP1Lab/src/**`, every other test file, `build/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**` and `Docs/Project/**`.

## NOT TESTED

- The Edge/CDP suite on both viewports (E08 and E10–E14). There is no Windows Node or Edge here.
- Actual WebGL `memory.geometries` values. The probe uses a renderer model only.
- `test-scots-pine-driver-guard.mjs` (U07) and U01–U06, per the owner's diet. U07 extracts driver source and counts camera calls. The new warm-up adds `setCamera` calls inside `runPinePhase`. If U07 asserts exact camera-call counts, it may need an update. U07 is outside this repair's fence, so that is for the reviewer or orchestrator to decide.
- The .NET build and the mutation matrix.
