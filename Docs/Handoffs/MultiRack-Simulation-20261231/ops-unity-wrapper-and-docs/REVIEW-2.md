# Independent review 2: repaired Unity gate wrapper

Commit reviewed: `6fbb1903d9074491b9d3e5d6c4964c7e243b6af4`
Previously reviewed: `91f5fbe4c54b0f163d122a94d514e9e162056978`
Base: `76406e9ec7da8edaf12910ae91683c22186ccd91`

The earlier blocking finding is fixed. Healthy build and MFM logs now pass, and real failures in stored logs are still rejected. There are no blocking findings.

## Findings

### 1. NOTE: some exception shapes pass if the method also exits 0

In `method` mode, a mock Editor that wrote each line below on its own and exited 0 was accepted (`run-unity-gate.sh`, `method_failure`):

- A label before the exception with no colon or `FAIL`: `C369_COMMAND_ERROR System.InvalidOperationException: x`. This form and `MPR_PROBE_EXCEPTION System...` each occur in one stored log.
- `Gate threw: System.InvalidOperationException: x`. It is rejected when the usual `UnityEngine.Debug:LogError (object)` stack line follows.
- `Outer+InnerException: x`, ``FaultException`1: x``, a bare `Exception` with no message, and `Unhandled exception. System.Exception: x`.
- `Rethrow as TargetInvocationException: x` or ` ---> System.Exception: x` alone. A full trace is rejected through its first line.

This is not blocking:

- Unity's own `executeMethod ... threw exception.` line is caught.
- The project gates sampled exit nonzero on failure, and the wrapper passes that status through.
- The MPR run exited 2. The C369 tool was operator-driven and stated that its exit 0 was not an automatic PASS.
- The two labelled logs were the only accepted ones, among 1,933 distinct method logs, where the survey found a raised exception other than a handled bad-save message or a check's own text.

Optional improvement: also match a dotted `System.` or `UnityEngine.` exception name after a label, while still allowing the handled `Could not read save ...: System.ArgumentException: JSON parse error` line.

### 2. NOTE: some verdict wording still passes with exit 0

Accepted: `Stand map parity: FAIL`, `[FAIL] thing`, `FAIL, x`, `verdict=FAIL;`, `FOO_FAIL=reason`, `ld.lld: error: ...` and `Build Finished, Result: Failure.`. No accepted stored log contained an explicit `FAIL` verdict. An expected-marker option for other gates would close this more reliably than more wording.

### 3. NOTE: licensing trouble can reject a method log

Lines such as `[Licensing::Module] Error: 'com.unity.editor.headless' was not found.` count as errors. They were the only errors in 23 stored logs, none of which carried its own PASS line. No harm was seen.

## Checks and results

- Review HEAD differs from the reviewed commit only by `REVIEW.md`. The five changed files are in scope.
- **Stored logs through the unmodified wrapper**, with a mock Editor exiting 0. All 145 distinct logs found for the four known methods were replayed:

| Method | With PASS marker | Accepted | Without marker | Accepted |
|---|---|---|---|---|
| Linux build | 101 | 101 | 13 | 0 |
| Windows build | 17 | 17 | 1 | 0 |
| MFM compile check | 2 | 2 | 0 | 0 |
| MFM11 | 9 | 8 | 2 | 0 |

- The rejected MFM11 log is stored five times and holds a genuine raised `ArgumentOutOfRangeException`. Counting copies gives the claimed 8 of 13. The Windows search found one more log than the builder. The old classifier rejected all 129 marked logs.
- **Wider survey:** 2,000 distinct Unity logs were classified with the wrapper's own code. Four accepted logs recorded a nonzero exit in their text, which the wrapper would pass through. Three were invalid method names, which it also refuses before launch. The fourth was a test run.
- **Keyword pre-filter:** no difference from checking every line on a sample of 255 logs. By reading, every alternative needs one of the listed keywords. The only gap is irregular spacing inside `could not`.
- **Other modes:** the wrapper diff touches only `read_editor`. The shared error and warning patterns are unchanged. Old and new results matched on the same 255 logs with no method set.
- **Failure shapes:** 36 lines were tried. Namespaced and plain exceptions, thrown methods, missing class or method, aborted batch mode, compiler errors and `NAME: FAIL` or `NAME_FAIL` verdicts were all rejected.
- **Tests catch faults:** the new tests failed for the old classifier (11 cases) and for each of six single removals: exception match, uppercase FAIL, LogError/LogException, nonzero counts, and two pre-filter keywords. Removing the second process scan also failed its test.
- **Full mock suite:** 26 passed, 0 failed, in its own process namespace.
- Lines of up to one million characters were classified in under half a second.

## Unverified

- No real Unity ran. Real builds, play-mode runs and Unity's handling of a leftover lock are untested.
- Lock handling was not reviewed again beyond its changed test.
- Logs were found by file name and content under durable storage. One content search reached its time limit, so some logs may have been missed.

INTEGRATION DECISION: APPROVED
