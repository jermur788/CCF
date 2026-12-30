# Review: blocking Unity gate wrapper

- Commit reviewed: `7f05dee08ec3d9e0ed0996c3d43453b9e39bc7cc`
- Base: `e9d962cce3f665c04fa6e9370de4d1befa633bb8`
- Independent, read-only review. Mock executables only. No Unity launch. Existing Unity logs were read, not changed.

## Findings

### F1. BLOCKING: healthy Unity runs on the project's machine are reported as failures

`run-unity-gate.sh:206`, `read_editor()`. The pattern `\berror\s*:` counts any line containing `error:` as an error, and any error forces exit 125.
Healthy batchmode runs here print harmless lines of that kind:

    [Licensing::Module] Error: Access token is unavailable; failed to update
    VBCSCompilerPreWarmer: ERROR: Couldn't pre-warm as failed to write stub code temporary file (...)

Evidence from existing stored project logs:

- 57 logs in the sample end with Unity's own success marker. The wrapper's parser rejects **57 of 57**. All 57 have the licensing line and 52 also have the pre-warmer line. No other line in them matches.
- Replaying three of these logs through the complete wrapper, with a mock that exits 0, gave exit 125 all six times (compile and EditMode, the latter with a passing XML). Each reported `errors: 2` and `Editor log contains errors`.

Effect: on this evidence the gate cannot pass a normal real run, in any mode, and its compile error count is wrong. This breaks the main requirement. It fails safe, but an always-red gate is unusable.

Smallest reproduction: a mock Unity that writes the licensing line above to `-logFile` and exits 0. Run `compile`. Expected 0, actual 125 with `errors: 1`.

Suggested repair: remove the bare `\berror\s*:` alternative and keep the others (`error CS####`, compilation failed, compiler errors). On the same logs, the remaining alternatives hit 0 of the 57 successful logs and still hit all 10 logs containing `error CS`. Add both harmless lines to the self-test's passing log, so a passing run must show `errors: 0`. The self-test's current sample log has neither, which is why it missed this.

### Notes, not blocking

- **N1. Ignored tests.** A run whose top-level result is `Skipped`, with 2 passed, 1 skipped and Unity exit 0, returns 125. NUnit may use that result when a test is marked `[Ignore]`. No stored result file examined had skipped tests, so this is unconfirmed for real Unity. Worth checking during the repair. The same counts with result `Passed` return 0.
- **N2. Leftovers after Unity exits by itself.** The process group is stopped only on timeout or interrupt. With a mock leader that exited 0, two descendants remained. After a crash, a surviving Unity worker could make the next run refuse.
- **N3. Failure text with exit 0.** Compile mode passes if Unity exits 0 with text such as `Aborting batchmode due to failure` or `No valid Unity Editor license found`. Stored licence failures exited nonzero, so this pairing is not expected in practice.
- **N4. Self-test sensitivity.** Three of 19 deliberate breaks were not noticed. All are backed up by other code: removing the executable check (launch still fails, 125), sending TERM only to the leader (KILL still clears the group), and ignoring the `failed` count (the `Failed` result still rejects).
- **N5. Parallel self-tests.** Two self-tests running at once on one machine can fail each other, because each sees the other's mock `Unity` as a live Editor. Run one at a time or in separate PID namespaces.

## Checks

| Check | Result |
|---|---|
| `bash -n`, both scripts | PASS |
| Self-test | PASS, 12 of 12 (one run) |
| `git diff --check` | PASS |
| File fence | PASS, 3 files, all permitted |
| Mode 100755, both scripts | PASS |
| `Executed-By` trailers | PASS, 4 of 4 commits |
| Privacy scan, added lines and commit messages | PASS |
| Real successful logs accepted | **FAIL, 0 of 57** |
| Real NUnit files in the log sample | PASS, 10 passing accepted, 1 failing rejected |
| Outcome probes (17) | F1 reproduced. N1, N2 and N3 behaviour seen. `error CS`, inconclusive, nested failure, bad count, exit 2, licence exit 1 and crash (139) all correctly nonzero |
| INT, TERM, HUP sent twice, with TERM-ignoring child and grandchild | PASS, 130, 143, 129, no survivors |
| Editor already on the same project | PASS, refused |
| Timeout beside an Editor on another project | PASS, 124, other Editor's 3 processes untouched |
| Empty and dangling UnityLockfile | PASS, refused and kept |
| Four wrappers racing on one project | PASS, one launched, three refused |
| Missing binary, and none on PATH | PASS, 125 |
| Deliberate breaks, isolated PID namespaces | 16 of 19 noticed (N4). Unbroken control passed |

The log sample was selected by file name and size, not a full inventory. ShellCheck was not available. Real Unity launches, licensing and the built player remain unverified. All review processes and temporary files were removed.

INTEGRATION DECISION: NEEDS CHANGES
