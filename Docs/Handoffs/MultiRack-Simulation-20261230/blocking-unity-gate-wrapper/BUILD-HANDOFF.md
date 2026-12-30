# Blocking Unity gate

**This has not been run against a real Unity Editor.** Verification used mock processes and read-only analysis of stored Editor logs. The base is `e9d962cce3f665c04fa6e9370de4d1befa633bb8`.

## Usage

Only the four modes below are supported. The wrapper refuses `-executeMethod`, so existing project gates that use it remain outside coverage. Each example is an independent foreground invocation from the repository root. Supply the authorised project, Editor executable and a durable evidence directory on Files. The coordinator still owns the machine-wide Unity lock and lane checks.

```bash
gate=Tools/MultiRackSitkaP1Lab/build/ops/run-unity-gate.sh
options=(--project "$PROJECT" --unity-bin "$EDITOR_BIN" --artifacts "$EVIDENCE")
"$gate" editmode "${options[@]}" --nographics -- -testFilter Smoke
"$gate" playmode "${options[@]}" --player-log "$PLAYER_LOG"
"$gate" compile "${options[@]}" --nographics
"$gate" build "${options[@]}" --timeout 1800
```

Add `--dry-run` to preview a command without writing artifacts. Each actual run gets a new directory with `Editor.log`, plus `results.xml` for tests or `Player.x86_64` and its build data for Linux. A supplied Player log is read in place. No licence files are collected. Keep credentials out of extra arguments.

The last line is JSON. Check `reason` and `unity_exit` for overlapping codes. Exit 0 means pass or dry run, 2 means invalid usage or Unity test failure, 124 means timeout, 125 means blocked launch, supervision failure or invalid evidence. HUP, INT and TERM return 129, 130 and 143. Other nonzero Editor exits propagate. The default 900-second deadline allows another 5 seconds for TERM before KILL. Both intervals are configurable.

## Evidence and limits

- A bounded, read-only sample of stored project logs contained 151 Unity success markers in separate logs. The parser accepted 150 with zero errors. All 150 had the licensing message and 110 also had the pre-warmer message. The remaining log had two genuine shader compilation errors for an unrecognized sampler and correctly failed despite the shutdown marker. All 155 sampled logs containing `error CS####` failed.
- The expanded mock suite passed 14 of 14 groups. Before repair the two new groups failed. Restoring only the broad `Error:` match produced 13 passes and one failure in the startup test. Earlier checks also caught deliberate regressions in timeout handling, lock refusal and stale XML rejection.
- Requires Linux 5.3+, Bash and Python 3.10+ standard library with visible procfs. No packages added. ShellCheck was unavailable.
- The wrapper locks the project directory inode. It refuses any existing UnityLockfile, including a possible crash remnant, and never removes it. Another launcher can still race the process scan. Cancellation targets only the new process group. Descendants that create a separate session can escape that group.
- Log counts are matching lines. Player exceptions are informational. The JSON includes `skipped`. A mixed NUnit run marked `Skipped` needs at least one pass and one skip, with no failures or inconclusive tests. Live licensing, graphics, exFAT behaviour and the resulting player remain unverified.

## Known review limitations

- **N2** — Workers can survive when the Editor exits on its own. Group cleanup runs on timeout or interruption.
- **N3** — A zero exit with only a batch abort or licence failure message can still pass a compile check.
- **N4** — Overlapping safeguards masked three deliberate changes in review. The suite did not independently detect removal of the executable check, TERM sent only to the leader, or ignoring the failed count when the result already said `Failed`.
- **N5** — Concurrent self-tests can mistake another suite's mock for a live Editor. Run one suite per PID namespace at a time.

Command references are the [Unity Test Framework](https://docs.unity3d.com/Packages/com.unity.test-framework@1.4/manual/reference-command-line.html) and [Editor command line](https://docs.unity3d.com/6000.0/Documentation/Manual/EditorCommandLineArguments.html).
