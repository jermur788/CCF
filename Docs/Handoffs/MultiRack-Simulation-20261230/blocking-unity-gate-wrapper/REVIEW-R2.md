# Re-review: blocking Unity gate wrapper, repair round 1

- Commit reviewed: `0d224d19107eb148ee817c3bab5051708d453020`
- Previously reviewed: `7f05dee08ec3d9e0ed0996c3d43453b9e39bc7cc`
- Base: `e9d962cce3f665c04fa6e9370de4d1befa633bb8`
- Independent and read-only. Mock executables only, no Unity launch. Stored logs were read, not changed or copied.

## Findings

No blocking findings.

- **F1, fixed.** A mock run that prints the licensing and pre-warmer lines now returns 0 with `errors: 0` in all four modes. All 64 stored logs in the sample with Unity's success marker are accepted. Twelve of them replayed through the complete wrapper (6 compile, 6 EditMode) all returned 0 with `errors: 0`.
- **N1, fixed.** 2 passed plus 1 skipped returns 0 whether the top-level result is `Skipped` or `Passed`. `Skipped` with zero skips, zero passes, any failure, any inconclusive test, or a nested failed or inconclusive result returns 125.

### Notes, not blocking

- **R2-N1. Some generic failure text is no longer counted.** With exit 0 and a player file present, a log containing only `ld.lld: error: undefined symbol: foo`, `Fatal error: Unity.IL2CPP...` or `Player build result: Failed!` passes. The first two were caught by the old broad pattern. The last was not caught before either. Reproduction: a mock that writes one such line, writes the player file and exits 0 in `build` mode. No stored log showed this combination. A real failed build should also exit nonzero, leave no player, or print one of the recognised failure lines. Adding linker prefixes (`ld`, `ld.lld`, `lld`) beside `clang` would be a cheap later improvement.
- **R2-N2. Suffixed NUnit results.** A top-level result written as `Skipped:Ignored` is still refused. No stored result file had that form or any skipped test, so real relevance is unconfirmed. It fails safe.
- N2 to N5 from the first review are unchanged and now documented, as is the `-executeMethod` exclusion.

## Checks

| Check | Result |
|---|---|
| `bash -n`, both scripts | PASS |
| Self-test | PASS, 14 of 14 |
| `git diff --check` from base | PASS |
| File fence | PASS, 3 files before this report, all permitted |
| Mode 100755 by `git ls-tree`, both scripts | PASS |
| `Executed-By` trailers | PASS, 6 of 6 commits |
| Privacy scan, added lines and commit messages | PASS |
| Outcome probes with own mocks | 52 run. 41 of 42 with a set expectation matched. The other used a diagnostic code invented by the reviewer (`IL2CPP0001`), which the old pattern did not match either, so it is not a finding. The other 10 were exploratory (R2-N1, R2-N2) |
| Failure text caught with exit 0 | PASS. C#, analyzer and MSBuild codes, shader and compute shader errors, compilation and build failures, C++ and linker driver errors |
| XML evidence | PASS. Malformed, empty, bad totals, failed, inconclusive and zero-pass files all refused |
| Nonzero exits 1, 2 and 139 | PASS, passed through |
| Stored logs with the success marker | PASS, 64 of 64 accepted |
| Stored logs containing a C# error code | PASS, 13 of 13 rejected |
| Stored log with a failed player build and no C# error | PASS, 1 of 1 rejected |
| Stored NUnit files | PASS, 16 passing accepted, 4 failing rejected |
| Self-test against deliberate breaks | PASS, 4 of 4 noticed, 13 of 14 each time. Old `error:` pattern, old result rule, `Skipped` without a skip count, failure-summary pattern removed. Unbroken control 14 of 14 |
| Stale XML, timeout, lock, signals, live Editor, missing binary | PASS through the self-test. That code is unchanged since the first review |

The stored-log sample is partial. The search was bounded by depth and time, so it is not an inventory. The single log described in the handoff as having genuine shader errors was not in this sample. The same type of line was checked with a mock. A further 925 stored Editor logs had neither a success marker nor a C# error code. The parser accepts them, but their real outcome is unknown, so they are not counted as evidence.

Real Unity launches, live licensing and the built player remain unverified. All review processes and temporary files were removed.

INTEGRATION DECISION: APPROVED
