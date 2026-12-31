# Unity gate wrapper and documentation

The blocking wrapper now accepts one dotted method name in `method` mode. This example previews the Linux builder command without starting Unity.

```bash
Tools/MultiRackSitkaP1Lab/build/ops/run-unity-gate.sh method -executeMethod LinuxPlayerBuilder.Build --project . --artifacts "$EVIDENCE_DIR" --nographics --dry-run -- -job-worker-count 2 -desiredWorkerCount 1
```

Set `EVIDENCE_DIR` to the approved evidence directory. Put extra arguments after `--`. The four S1B and MFM methods exit Unity themselves and must log their own PASS marker. MFM needs the runner’s private display and runs without batch mode. Keep the existing runners for staging, environment setup, drivers, output checks and cleanup. For other methods, success requires exit zero and a fresh, nonblank Editor log without detected errors. Use `--quit-after-method` only for synchronous methods that leave Unity running.

A leftover `Temp/UnityLockfile` blocks launch by default. After confirming the Editor is closed, `--allow-stale-lock` permits an idle file only if the process scan and an exclusive Linux file lease succeed. The lease detects open handles even when descriptor lists are private. The wrapper rechecks before launch and leaves the file in place so Unity can arbitrate any last race. Unsupported leases or uncertain ownership block launch.

The roadmap records the hand wiring merged in `334cfe6a6`. The workflow banner points to the current rules.

Both scripts passed Bash syntax checks. All 24 mock tests passed and caught 15 deliberate faults in scratch copies. Diff, privacy, file scope and executable mode checks passed. No real Unity ran. Actual builds, play-mode runs and Unity’s handling of a leftover lock remain unverified.
