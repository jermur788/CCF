# Independent re-review R2: planting spot light engine

Reviewer: GPT-6.1 Sol / OpenAI, high reasoning effort. Fresh R2 review thread, independent of the Claude implementation thread; no implementation work or subagents. Source was read-only. The first review and BUILD-HANDOFF.md were treated as claims to recheck, not verification evidence.

- Feature branch: `feat/multi-2d-planting-spot-light-engine-v1`
- Reviewed feature HEAD: `690ed3b2e5a75005c490ff8434f8165d0eadfe06`
- Review branch: `review/multi-2d-planting-spot-light-engine-v1`
- Review-branch HEAD at inspection: `3d3efa74dbb69682ca17a64732db20019ffe34ed`
- Base: `17025bd3cf5bebcba1926284553d74c98d58a9aa`
- Context commit: `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`
- Date: 2026-12-11

The assigned worktree started clean on the requested branch and HEAD. The two external review briefs, AGENTS.md, workflow review gates/decision format, current milestone and relevant teaching/handoff instructions were read. Context/instruction files inspected here match the locked context commit. A read-only fetch of live main's coordination file succeeded; it contains no matching planting-light entry. The explicit worktree/branch and single-document ownership in the review packet govern this task. No other work was present or changed.

## Independent build, tests and scope checks

Commands ran at the review repository root, or inside `Tools/MultiRackSitkaP1Lab` for dotnet commands. `$HOME/.dotnet/dotnet --version` returned `8.0.134`.

| Command / check | Observed result |
|---|---|
| `git status --short`, `git branch --show-current`, `git rev-parse HEAD` | Clean; requested review branch; `3d3efa74dbb69682ca17a64732db20019ffe34ed`. |
| `git diff 690ed3b2e5a75005c490ff8434f8165d0eadfe06..HEAD --name-status` | Only `A Docs/Handoffs/MultiRack-Simulation-20261210/planting-spot-light-engine/INDEPENDENT-REVIEW.md`. Source/tests match repaired feature HEAD exactly. |
| `git diff 50cba4287021dd1c1ab63d92045103d093ffcd37..690ed3b2e5a75005c490ff8434f8165d0eadfe06` | Inspected; exactly BUILD-HANDOFF.md, PlantingSpotLightAnalyzer.cs and PlantingSpotLightTests.cs. Production save code untouched. |
| `git diff 17025bd3cf5bebcba1926284553d74c98d58a9aa..HEAD` plus name/stat/fence inspection | Six paths before this report: the five feature paths and the first review document. All within Core, Core.Tests or the specified handoff folder; no forbidden paths. |
| `git diff --check 17025bd3cf5bebcba1926284553d74c98d58a9aa..HEAD` | Exit 0; no output, checked again after verification. |
| `sha256sum .p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`; matches, rechecked after verification. |
| Added-text and feature-commit-message owner-name token scans, plus manual text inspection | Zero token hits; no personal name found in the changes. Player-facing guidance, notes and refusal prose use rack wording. |
| `$HOME/.dotnet/dotnet build MultiRackSitkaP1Lab.sln -c Release` | Exit 0; build succeeded, **0 warnings, 0 errors**. |
| `$HOME/.dotnet/dotnet test tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release` | Exit 0; restore up to date; no test counts. This console project has no test adapter. Actual execution is below. |

The actual test command was `$HOME/.dotnet/dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll`. Six sequential runs were launched with differing sub-second delays to vary timing; there were no retries of a failed full run.

| Run | UTC start | Launch delay | Exit | Verbatim count line |
|---|---|---|---|---|
| 1 | 01:08:37.626622677 | 0.07 s | 0 | `436/436 passed, 0 failed` |
| 2 | 01:09:26.380701677 | 0.23 s | 0 | `436/436 passed, 0 failed` |
| 3 | 01:10:19.557970968 | 0.41 s | 0 | `436/436 passed, 0 failed` |
| 4 | 01:11:08.743477677 | 0.59 s | 0 | `436/436 passed, 0 failed` |
| 5 | 01:11:55.923012284 | 0.77 s | 0 | `436/436 passed, 0 failed` |
| 6 | 01:12:51.079365497 | 0.93 s | 0 | `436/436 passed, 0 failed` |

Each full run passed all 423 existing tests and all 13 PSL tests. PSL-08's differing-timestamp assertion passed in every run. Observed feature evidence includes 383 bit-identical light-field cells (8 with cross-rack shade); all three PSL-02 cases returning 59, 63 and 16 cells (first spans racks A 42 / B 17); and PSL-06 preview versus executed Fell at the same spot, both 0.2638, with all 59 patch preview cells matching the real field bit for bit. All four readiness flags were observed for both broadleaf species.

Temporary build/count evidence: `/tmp/psl-r2-build.log`, `/tmp/psl-r2-dotnet-test.log`, `/tmp/psl-r2-tests-1.log` through `/tmp/psl-r2-tests-6.log`. These are local supporting logs, not committed artifacts; the results are recorded here durably.

## Save-comparison stress and negative mutations

A scratch project at `/tmp/psl-r2-probe-20261211/Probe.csproj` compiled copied test sources against the freshly built review Core DLL and pinned P0 DLL. It used the real test bodies and helpers, with a scratch entry point selecting tests; nothing was copied back into the worktree and production code was never mutated.

`$HOME/.dotnet/dotnet /tmp/psl-r2-probe-20261211/bin/Release/net8.0/SitkaP1.Core.Tests.dll 12 save` ran PSL-08 and PSL-13 twelve times each, with delays `(repetition * 137) % 997` milliseconds. Result: exit 0, **`PROBE 24/24 passed, 0 failed`**. Every PSL-08 iteration passed the actual timestamp-rollover assertion. An independent fixture probe also confirmed **12/12** intended mixed-session preview inspections succeed, so the equality test is not passing without inspections.

Three separate scratch-only mutations were built and executed. Their failures were expected evidence, not failures of the reviewed tree:

| Scratch mutation / selected test | Observed failure | Count / exit |
|---|---|---|
| Insert a real fenced Fell immediately before PSL-08's second capture / PSL-08 | `assertion failed: canonical save bytes (fixed header) identical before and after` | `PROBE 0/1 passed, 1 failed`; exit 1 |
| Make CanonicalSave return an empty byte array for every state / PSL-13 | `assertion failed: a real Fell changes the canonical save bytes` | `PROBE 0/1 passed, 1 failed`; exit 1 |
| Return the original timestamped raw bytes from CanonicalSave / PSL-08 | `assertion failed: canonical save bytes (fixed header) identical before and after` | `PROBE 0/1 passed, 1 failed`; exit 1 |

Mutation command: `python3 /tmp/psl-r2-mutations.py`; it rebuilt the scratch project and ran the selected test for each mutation, asserted the expected exit and failure text, then restored and rebuilt the original scratch test source. Its final SHA-256 comparison confirmed that restored file matches the unchanged review test source. Logs are `/tmp/psl-r2-mutation-{state-change,empty-comparison,raw-clock-comparison}.log` and corresponding build logs.

## Prior findings

| Finding | Status | Independently checked evidence |
|---|---|---|
| **PSL-R01, major** | **RESOLVED** | PSL-08 at `tests/Core.Tests/PlantingSpotLightTests.cs:252` retains equality. CanonicalSave at `:443` captures the real save, checks schema, fully decodes, requires exact decode/encode byte equality, and re-encodes with only `Header.SavedUtc` replaced. `Phase1SaveCodec.Decode` verifies canonical bytes, checksum and state consistency (`src/Core/Phase1/Phase1SaveCodec.cs:37`); Encode validates state and computes the checksum anew. Other header fields and the entire state remain compared. The wait at `PlantingSpotLightTests.cs:454` polls for departure from the captured UTC second, sleeping 10 ms and checking a 1.5 s UTC deadline; `:275` asserts the captured stamps actually differ. It waits for a different second, not for matching timestamps. Six full passes, 12 additional boundary iterations and the raw-byte mutant demonstrate the former failure case. PSL-13 at `:279` proves unchanged captures equal and a real Mark/Approve/Execute Fell changes the compared save; the empty-comparison mutant is caught. Production save code and validation are unchanged. The handoff corrects its earlier unconditional raw-byte claim. |
| **PSL-R02, minor** | **RESOLVED** | `src/Core/MultiArea/PlantingSpotLightAnalyzer.cs:344` and `:346` format `species.PromotionHeightM` using invariant culture. The value comes from the existing species records, not another runtime constant. PSL-12 at `tests/Core.Tests/PlantingSpotLightTests.cs:374` checks current and preview text against the previous 3.5 m sentences for both existing species. All runs pass. |
| **PSL-R03, minor** | **RESOLVED** | PSL-02 at `tests/Core.Tests/PlantingSpotLightTests.cs:72` requires each declared point to inspect successfully; `:76` requires nonempty expected cells; `:89` requires every case to run. The old silent skip is gone. All three observed cell-count lines occur in each full run. |

## Whole-feature review and independent probes

The only modification of existing production math extracts the two identical per-tree expressions into `CanopyLightEvaluator.ShadeAt` (`src/Core/CanopyLightEvaluator.cs:221`). Kernel and ContributorsAt both call it. Float multiplication, subtraction, square-root cast, clamps and final `1 - clamp01(1 - gap)` preserve their operation order. `CrownModel.Woodland` continues to use `AnnualTree.IsLiving` and ordinal TreeId order; dead stems and separate fallen-deadwood records do not shade. Cross-rack shading uses the same connected woodland without inventing neighbors outside its perimeter.

The analyzer reuses LightIndexAt for current/preview light, patch light and each tree-removal marginal. Preview removes selected living IDs without changing records. Marginal is explicitly the gain from removing that tree alone from the current stand, independent of other preview removals. Influence ranking is descending, with ordinal TreeId ties. Spot containment and patch membership use the existing strict planting rule and preserve custom-simple-polygon markers. The patch keeps the evaluator's 2.5 m world lattice and float centers. Result records contain immutable scalar values and returned collections are read-only.

`$HOME/.dotnet/dotnet /tmp/psl-r2-probe-20261211/bin/Release/net8.0/SitkaP1.Core.Tests.dll independent` independently observed:

- Original pre-refactor arithmetic oracle: **10,000/10,000 bit-identical** cases, deterministic varied coordinates, crown radii, heights, tree counts and dead stems.
- NaN, both infinities and both extreme finite doubles in either spot coordinate: **10/10 clean refusals** on a valid stand.
- Five returned collection types report read-only: preview IDs, shading trees, patch, species guidance and notes.
- A marked concave custom rack accepted its interior and refused its notch; **43 patch cells** matched the existing evaluator bit for bit.
- On the generated 244-tree stand at `(12.7, 20.2)`, radius **50 m**, the patch contained **225 cells**. After five warm-ups, 20 queries took **153.31 ms**, mean **7.67 ms**. This is a bounded local observation, not large-stand performance qualification. Cost still scales with woodland size and contributing-tree marginals.

Guidance calls the existing Phase2Juvenile LightResponse/LightSurvival functions and reads the species growth and promotion fields (`src/Core/MultiArea/Phase2Models.cs:97`, `:130`, `:152`; `Phase2Rules.cs:68`, `:75`, `:134`). It introduces no biological calibration. Growth/readiness language is labelled as modelled guidance, never planting permission or player grading. The UI light-word bands are deliberately copied with a source citation; no other existing Core band table was found. This is acceptable in the engine-only fence. Sharing that presentation contract is a future UI integration consideration; it is not a new biological threshold or a required fix for this gate.

## Requirement disposition

| Requirement from the review brief | Result | Evidence |
|---|---|---|
| 1. One authoritative light kernel, exact preservation, living-foliage predicate, cross-rack hybrid rule, TreeId ties | **PASS** | Complete extraction diff; unchanged existing parity tests in all six runs; 10,000-case independent oracle; PSL-01/03/05. |
| 2. Immutable result and specified spot/tree/preview/marginal/patch/guidance output | **PASS** | Complete analyzer review, read-only collection checks, PSL-01/02/03/04/05/06/09/10/11/12; concave rack and radius-50 probes. Default radius 12 m and 2.5 m cells retained. |
| 3. Strictly read-only; no schema, RNG, Work Plan, baseline or existing-output drift | **PASS** | No state-writing path in analyzer; production save/schema files and baselines unchanged; pinned P0 hash matches. PSL-06 byte/view/cache checks, PSL-07 ten-year fingerprint, repaired PSL-08 and effective PSL-13; all 423 existing tests pass six times. |
| 4. Player-facing rack wording; no owner personal name in changes | **PASS** | Added-text/commit inspection and token scan; manual refusal/notes/guidance inspection; PSL-12. Existing internal identifiers use engine terminology. |
| 5. File fence and protected paths | **PASS** | Five feature paths only; review HEAD adds only the original review. This reviewer adds exactly this R2 document. No UI, assets, packages, project settings, canonical project docs, reference DLL or frozen baseline edits. |
| 6. Required observable tests, real fixtures and repeatability | **PASS** | Six full runs each 436/436; all PSL scenarios exercised. Neighboring-rack tree is physically across the border; preview matches a real fenced Fell on a twin; empty canopy exactly 1; refusals and determinism pass. Additional stress and all three negative mutations behave as expected. |
| Repaired measurement retains state/checksum strictness and exercises clock boundary | **PASS** | Full production decode and exact round trip, only timestamp replaced, distinct captured stamps, effective state-change and weakened-comparison mutations. No baseline, production validation or existing expected value was waived. |

No new findings were identified; there are no `PSL-R2-xx` findings to report.

## Decision

```text
INTEGRATION DECISION: APPROVED
Status: APPROVED
Gate: G2 ACCEPTANCE — engine-only source and offline behavior review
Reviewed branch: feat/multi-2d-planting-spot-light-engine-v1
Reviewed HEAD: 690ed3b2e5a75005c490ff8434f8165d0eadfe06
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- Required build succeeded with 0 warnings and 0 errors.
- All six independent Core console runs passed 436/436, 0 failed.
- PSL-R01/R02/R03 are resolved, with effective clock-boundary stress and negative mutations.
- Whole-feature math, preview, output, read-only, wording and file-fence checks passed.
Required fixes / remaining gates:
- No required fixes for this engine-only G2 gate.
- G4 integration and post-integration verification remain the integrator's responsibility.
- UI wiring and browser/player qualification belong to the separately scoped next part.
Integration target: Manager-controlled integration only; no integration performed.
Integrated HEAD: not integrated
Post-integration verification: NOT TESTED
```

The repaired test comparison also received G3 measurement-integrity scrutiny in this review because its harness changed: state and checksum validation, real-boundary coverage and negative controls passed. No protected reference, expected hash, biological threshold or production-save-validation waiver was accepted. This G2 approval does not imply integration or final Manager acceptance.

## Not tested / operational limits

Browser/Playwright/Node/UI tests, selftest.sh, 2d-gate.sh, the separate Phase1.Save.Tests project and Unity were intentionally **NOT TESTED**, as instructed. No rendered/player or post-integration qualification is claimed. Arbitrary malformed stand graphs/tree dimensions outside the engine's validated input contract and exhaustive large-stand profiling were **NOT TESTED**; the finite-coordinate and radius-50 checks above were actually run.

Dashboard ingestion and publication synchronization were **NOT TESTED** and remain a Manager operational follow-up. This packet authorizes only this review document and its review-branch publication, not coordination/canonical/dashboard edits. The first review was preserved. No merge, force push, or main/integration push was performed.
