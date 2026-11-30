# Natural Old-Age Tree Death and Smooth Late-Life Growth V1 — Part 2 Independent Review

```text
REVIEW RECORD
Task: MULTI-2D-SENESCENCE-P2-20261129
Reviewer: Codex GPT-6.1 Sol (fresh top-level read-only thread, provider codex_3)
Reviewer thread: t3-thread://v2/030a041c-34a1-4375-b3ab-fe0ff5333ea9/mcp:5c17aae7-1b90-4de6-b921-57fd86e9bf60
Original candidate: c1b952eda2716aef68d37814e18624a7810bf7f7 (NEEDS CHANGES)
Repaired candidate: 1db30d3f3e29545fd8f3e3c13ddbe9f58267c1e8 (APPROVE)
Base: 524a83d6 (origin/integration/2d-sim)
Feature branch: feat/multi-2d-senescence-late-growth-part2-v1
Review branch: review/multi-2d-senescence-late-growth-part2-v1
```

The reviewer is independent of the builder (`opencode-go/deepseek-v4.1-flash`) and worked read-only. It was asked to audit the packet and Part 1 spec, the live pipeline, determinism, save symmetry, six-species support and the UI wording, and not to edit, commit, push, merge or delete anything. The only permitted write was ignored build output.

## First review of `c1b952e` — NEEDS CHANGES

The reviewer found three P2 defects and one coverage gap:

1. **Late-life status hidden/mislabelled.** Late-life growth made `WithinGrowthDomain`/`WithinTeachingDomain` true, so the inspector showed “Inside the domain/teaching window” and suppressed the new late-life note (`ScotsPineReadout.cs`, `BirchAlderReadout.cs`, `inspector.js`).
2. **Annual report contradicted its death list.** `AnnualPipeline.cs` updated aggregate `After` and `Deaths`, but left each old-age victim alive in `report.Trees[].After`.
3. **Plain wording depended on the separate snag model.** `inspector.js` obtained cause labels only from `deadwoodLifecycle()`, so the supported `OldAgeV1` + deadwood-Disabled combination would display the raw `old-age` tag.
4. **Coverage gap.** `SEN-SAVE-02` did not call a save codec, so it did not itself establish six-species save-decode coverage.

The reviewer's builds passed with 0 warnings / 0 errors against the hash-pinned external `.p0ref`; it did not run the test executables, browser, Unity or broad gates.

## Repair `1db30d3`

| Finding | Repair |
| --- | --- |
| 1 | The view now carries an engine-computed `LateLifeContinuation` flag. The inspector and both lens summaries render `GrowthNote` when it is set, before the domain/window branch. `SEN-P2-07` asserts the flag. |
| 2 | Each victim's audit row `After` is replaced with the committed dead tree while its growth measurements are preserved. `SEN-P2-04` asserts the audit death and the stand/audit living-count agreement. |
| 3 | `MultiAreaUiModels` now carries Core's `DeathCauseLabels`; the inspector resolves from the session models first and only then from the deadwood lifecycle. `SEN-P2-04` asserts the model vocabulary. |
| 4 | `SEN-SAVE-03` captures a real Save v3 file, mutates its inner old-age record to Sitka spruce, Sessile oak and the payload `beech` id, reseals it and calls `SaveV3Codec.Decode`. `SEN-SAVE-01` covers real birch/alder old-age records; `SEN-SAVE-02` covers the six-species replay path used by the block restore. |

## Re-review of `1db30d3` — APPROVE

Verbatim final verdict:

> **APPROVE** — delta review of `c1b952e..1db30d3` found no remaining blocking findings or new defects.
>
> All three repairs are confirmed in code:
>
> - Late-life notes take precedence over “Inside the domain/window” in both tree inspectors and lens summaries: `inspector.js:287`.
> - Annual audit rows receive the committed dead tree in `After`; the other audit measurements remain intact: `AnnualPipeline.cs:301`.
> - Death wording resolves through model labels before the optional deadwood lifecycle. Those labels also survive compact UI projections: `inspector.js:98`.
>
> The coverage claims are accurate on inspection. `SEN-SAVE-03:123` captures real save bytes, mutates the three inner-payload species, reseals and calls `SaveV3Codec.Decode`. `SEN-P2-04:144` checks the victim’s audit death and stand/audit living-count agreement.

Reviewer-reported verification:

```sh
DOTNET_ROOT=/home/jer/.dotnet /home/jer/.dotnet/dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release -p:P1Root=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Senescence-P2-20261129/Tools/MultiRackSitkaP1Lab/
DOTNET_ROOT=/home/jer/.dotnet /home/jer/.dotnet/dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release -p:P1Root=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Senescence-P2-20261129/Tools/MultiRackSitkaP1Lab/
```

Both passed with **0 warnings, 0 errors**, including the pinned `.p0ref` hash check. `git diff --check c1b952e 1db30d3` passed and the reviewer's final Git status was clean.

The reviewer did **not** run the test executables, browser rendering, Unity or broad gates. Builder-run receipts remain the source for those results:

- Core tests: **355/355 passed, 0 failed**
- Save tests: **99/99 passed, 0 failed**
- Part 1 senescence gate: **42/42 passed, 0 failed**, digest `313e0f5a…e4bbb6` unchanged
- Frozen anchors: **9/9**, 0 drift
- UI host build: 0 warnings, 0 errors
- Touched JavaScript: `node --check` OK
- Browser render: **NOT RUN** (no Chromium in the environment)

## Scope and fence

The reviewed code changes are confined to `src/Core/MultiArea/**`, `src/Core/RngSalts.cs`, `src/Core/Saves/**`, `src/Ui/multi/**`, `tests/Core.Tests/**`, `tests/Phase1.Save.Tests/**` and this handoff folder. No `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/Phase1/**`, `src/Ui/wwwroot/**`, `Docs/Project/**`, roadmap, main branch or protected binary was changed. The review did not merge anything.

## Verdict for integration

**APPROVED FOR THE SINGLE INTEGRATOR ONLY**, on the exact reviewed code at `1db30d3f3e29545fd8f3e3c13ddbe9f58267c1e8`, after the integrator re-runs the combined-tree gates. This review does not merge the branch to `integration/2d-sim` or `main`.
