# Blocking Unity gate

Mock verification only. **This has not been run against a real Unity Editor.** No Unity, .NET or browser run was required. The base is `e9d962cce3f665c04fa6e9370de4d1befa633bb8`.

## Usage

Each example is an independent foreground invocation from the repository root. Supply the authorised project, Editor executable and a durable evidence directory on Files. The coordinator still owns the machine-wide Unity lock and lane checks.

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

- On the restored scripts, `test-run-unity-gate.sh` passed 12 of 12 test groups. It uses isolated scratch executables and checks command arguments, evidence, status propagation, lock refusal and process cleanup. Each deliberate regression produced 11 passes and one failure. These were accepting a timeout as success, bypassing UnityLockfile and accepting stale XML.
- Requires Linux 5.3+, Bash and Python 3.10+ standard library with visible procfs. No packages added. ShellCheck was unavailable.
- The wrapper locks the project directory inode. It refuses any existing UnityLockfile, including a possible crash remnant, and never removes it. Another launcher can still race the process scan. Cancellation targets only the new process group. Descendants that create a separate session can escape that group.
- Log counts are matching lines. Player exceptions are informational. Tests require NUnit test-run totals and at least one pass. Real Editor output, licensing, graphics, exFAT behaviour and the resulting player remain unverified.

Command references are the [Unity Test Framework](https://docs.unity3d.com/Packages/com.unity.test-framework@1.4/manual/reference-command-line.html) and [Editor command line](https://docs.unity3d.com/6000.0/Documentation/Manual/EditorCommandLineArguments.html).
