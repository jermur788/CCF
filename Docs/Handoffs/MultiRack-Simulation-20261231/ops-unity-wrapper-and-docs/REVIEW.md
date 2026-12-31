# Independent review: Unity gate wrapper and documentation

Commit reviewed: `91f5fbe4c54b0f163d122a94d514e9e162056978`
Base: `76406e9ec7da8edaf12910ae91683c22186ccd91`

The lock handling, validation and documents are sound. The new `method` mode rejects the logs that real, successful project builds produce, so its main purpose does not work yet.

## Findings

### 1. BLOCKING: `method` mode fails every healthy S1B build log tested

`run-unity-gate.sh:328-333` counts any word ending in `Exception`, and any line starting with `Failed`, `Error` or similar, as an Editor error. Real Unity 6 logs contain such lines on success.

Stored logs that carry the builder's own PASS marker and no `error CS` line were replayed through the unmodified wrapper by a mock Editor that exits 0:

| Method | Logs | `method` mode | Same logs in `build` mode |
|---|---|---|---|
| `LinuxPlayerBuilder.Build` | 37 | 37 exit 125 | 37 exit 0 |
| `WindowsCandidateBuilder.Build` | 3 | 3 exit 125 | 3 exit 0 |

The reason is always `Editor log contains errors`. Harmless lines responsible:

- 39 of the 40 build logs: the build report's package listing, for example `0.1 kb 0.0% Packages/com.unity.visualscripting/Runtime/VisualScripting.Core/Graphs/GraphPointerException.cs`.
- The other build log: only a licensing startup line whose text had been redacted in storage. The unredacted form is already allowed, so this one log is not evidence of a defect.
- All 3 stored MFM/MFM11 PASS logs, and 126 of the 240 recent method logs sampled: optional graphics lines such as `[vulkan] Failed to load device function vkCmdDebugMarkerBeginEXT`. One of the 3 MFM logs has no other kind of match. The other 2 also contain a real `ArgumentOutOfRangeException`, which the existing MFM runner would reject too.
- Some graphical logs: stack frames with a `System.Exception&` parameter type.

Effect: the README's own example method would run a full build and then report failure. "Existing project Unity gates can run through this wrapper" is not met. The mock suite misses it because its healthy logs hold none of these lines.

Reproduce: make a mock Editor that writes these two lines to its `-logFile` and exits 0, then run `method -executeMethod LinuxPlayerBuilder.Build`. Expected 0, actual 125.

```
0.1 kb	 0.0% Packages/com.unity.visualscripting/Runtime/VisualScripting.Core/Graphs/GraphPointerException.cs
S1B_LINUX_BUILD_PASS sample
```

For MFM, use `MfmUnityCompileCheck.Begin` with the Vulkan line above followed by `MFM_UNITY_PASS checks=2`.

Suggested repair: match a raised exception (`SomeException:` at the start of a message) instead of any mention, exempt the optional Vulkan function lines, and keep the real failure cases already tested. Add mock logs with the package listing, Vulkan and `System.Exception&` lines for all four known methods and one generic method. Replay stored PASS logs before resubmitting.

### 2. NOTE: some failure wording passes for methods without a known marker

With exit 0, `StandMapParity: FAIL`, `GATE RESULT: FAIL`, `Result FAIL` and `checks=3 failures=2` all pass. Conversely `Failed: 0` and `error count = 0` are rejected. The project gates sampled exit nonzero on failure, which the wrapper passes through, so this needs a method that hides its own failure. An optional expected-marker argument would cover other gates.

### 3. NOTE: the second process scan has no test

Removing `check_editor` from `verify_lock` leaves the seven lock, method and live-Editor tests passing. The lease recheck and path identity check are tested and remain as protection.

### 4. NOTE: the mock suite cannot run beside itself

Its bare mock Editor is correctly seen as an unknown live Editor by any other copy. Three copies started together failed unrelated tests. They were reliable in separate process namespaces. Worth one line in the README.

### 5. NOTE: other Unity actions are not reserved

`-createProject`, `-importPackage` and `-buildWindows64Player` are accepted after `--`. The base commit did the same, and a caller must type them deliberately.

## What was run

- HEAD and base confirmed. Five files changed, all within permission. Executable modes kept.
- `bash -n` on both scripts and `git diff --check`: pass.
- Supplied suite: 24 passed, 0 failed in 23 s.
- Own mock probes, all as intended:
  - Lock held by a read, write or `fcntl` handle, or only by a memory map: blocked, even with `--allow-stale-lock`.
  - Idle lock: blocked by default, allowed with the flag. A dry run left its timestamps unchanged and did not launch.
  - Unreadable or read-only lock: blocked.
  - Live Editor on this project (absolute or relative path), with no project, or with a missing project path: blocked. An Editor on another project and a zombie process did not block.
  - Method that never exits: 124. Method exit 1: 1. Unresolved method: 125.
  - Reserved flags in mixed case, quoted, spaced or with attached values: rejected.
- Deliberate faults, seven relevant tests each, in separate process namespaces: unmodified copy 7 of 7 pass; lease removed, caught; marker check removed, caught; second process scan removed, not caught (finding 3).
- Real gate callers and C# methods on `origin/integration/unity-3d`: names, markers, batch-mode choice and graphics needs match the wrapper.
- Documents: `334cfe6a6` is the hand merge and is on `origin/integration/unity-3d`. No stale "held" wording remains in the roadmap. The three-line banner is accurate and its link resolves. No personal names, account handles or absolute host paths were added.

## Unverified

- No real Unity ran. Actual builds, play-mode runs and Unity's response to a leftover lock are untested.
- Lease support on the exFAT drive used for Unity worktrees was not tested, as that drive was not mounted here. If leases are unavailable there, the wrapper blocks instead of launching.
- `hidepid` and permission limits were checked only through the supplied simulated tests.

INTEGRATION DECISION: NEEDS CHANGES
