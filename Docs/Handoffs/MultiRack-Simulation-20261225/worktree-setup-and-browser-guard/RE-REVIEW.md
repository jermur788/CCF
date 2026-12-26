# Independent re-review of worktree setup and browser guard

- Reviewed feature SHA `8a1a632d662920bee98e22c4b671d4867f62244f`
- Previously reviewed SHA `293183b6560aa8e78ecc28f21160e7ebf3cba035`
- Base and context SHA `837a67863c6f4f61640952eb6cd8648adc689874`
- First review commit `4e3bc1a58b942b7005e9e05927b10406f4ae8b16`
- Independent reviewer OpenAI GPT-6.3-Astra, medium effort. G2 acceptance and G3 measurement integrity.

Paths below are relative to `Tools/MultiRackSitkaP1Lab` or this handoff folder. The review covers the repair and its consequences. B2 remains open.

## Prior blockers

**B1 resolved for the reported detached groups, by inspection.** `build/2d-gate/browser-guard.sh:69-124,128-176,352-355,393-430` and `tests/view25d-management-graphics/real-input-xdotool.mjs:447-448`. The detached Firefox launch spreads the parent environment. A unique inherited marker now survives both setsid and loss of the parent. The exact NUL-delimited match still finds the sleeper after timeout has been reaped. Normal exit, timeout and trapped interruption reach repeated TERM/KILL scans. Previously seen PID/start pairs, descendants and separate sessions cover helpers. The guard excludes its own session from session expansion, so starting it from a script or shared desktop session alone does not select siblings. Signals target individual PIDs after a start-time recheck. No targeting by port or browser name. The documented risks of early marker loss before discovery and PID reuse between check and signal remain. Linux execution is pending.

**B2 BLOCKING, unresolved.** `build/2d-gate/browser-guard.sh:199-232,272-282,308-327,417-428`, `build/2d-gate/browser-guard.mjs:27-41,52-54,76-85,94-108`, `HANDOFF.md:24,62-65,83-86,149-156`. Both renderer readings come from browsers the guard spawns. The second uses a fresh profile and a blank page. The guard samples selected flags on the actual GPU process but never requires its renderer. In Git Bash I fed the exact add_launch function two gl launches with identical environment and different profiles and debugging ports. It queued one replay, with only `--use-angle=gl` retained from the arguments.

This matters for `tests/startup-perf/measure.mjs:55,77,93-107`, which launches repeatedly and records the actual GPU. Trace a successful hardware replay followed by a matching launch whose page reports llvmpipe without a SwiftShader or disabled-GL switch. The second launch reuses the first result. The driver logs the GPU, the guard never examines that value, and a zero exit yields hardware confirmation. Even a single launch can diverge from its replay. The Fedora examples test explicit flags and a shared environment that also forces the replay into software. They cannot distinguish these outcomes. Require renderer evidence tied to each actual browser or refuse an observed unverifiable launch unless `--allow-software` is set. Test with hardware probes and a software result from the wrapped page alone.

**A2 resolved.** `build/setup-worktree.sh:84-86,115-123,141-176,184-187`. The staged DLL must match the pin and show no write bits after chmod. The hard link publishes that same inode last, followed by both checks again. An existing matching DLL is preserved. EXIT removes staging, including on trapped INT and TERM. A failed later link can leave already published companions in place, but cannot overwrite a competitor or publish an unchecked DLL.

**A3 resolved.** `build/setup-worktree.sh:212-229`. The exact extracted Bash condition accepted all seven patches 8.0.133 through 8.0.139 and rejected 8.0.132, 8.0.140, 8.0.199 and 10.0.100. The Fedora fallback caveat at `HANDOFF.md:125-127` is accurate.

The three earlier notes are resolved. At `build/setup-worktree.sh:128,152,165` option terminators protect dash-prefixed sources and ln without force refuses an existing target. At `build/2d-gate/browser-guard.sh:263-295` ordinary shell arguments containing the SwiftShader text no longer trigger the old blanket match.

## New findings

**BLOCKING for verification, false cleanup pass.** `HANDOFF.md:136-147` and `build/2d-gate/browser-guard.sh:374-379,394`. The Fedora interruption cases reuse the previous PID file and signal after ten seconds. If the host probe takes twelve seconds, TERM can produce the expected 143 before the command starts. The previous dead PID then prints “gone”. Even a missing file or ps error takes the success branch. The check can pass without exercising interruption of a detached child. Use a fresh file per case, wait with a bound for a live sleeper from that run before signalling, and fail on missing or invalid evidence. Verify exit status and disappearance separately. This is a defect in the proposed check, independent of the B1 code repair.

**NOTE on nested guards.** `build/2d-gate/browser-guard.sh:69,105-108,222-231,326` and `build/2d-gate/browser-guard.mjs:29-35`. An outer guard replaying an inner command's browser copies the inner run marker and resets only its own marker. The inner guard can then classify the outer replay as its child and terminate it during cleanup. Distinct markers protect independent sibling runs. I found no need for nesting in the reviewed drivers.

## Evidence and limits

Fetched origin and confirmed the requested tips, clean review checkout and repair delta. Read the feature blobs by SHA. Isolated Git Bash checks also observed exact marker matching with newline-delimited filenames, acceptance of the env signal option and preservation of an existing hard-link destination. No scratch files remain.

The direct CDP path at `tests/quick-mark/drive-quick-mark-smoke.mjs:113` and `tests/tutorial-flow-fix/harness.mjs:133-137`, and Playwright at `tests/walk-rack/drive-walk.mjs:20`, use graphics options retained by the replay. The normal profile and debugging port are stripped. The replay uses a pipe and private profile, but adds browser load to timed runs. Environment records sit under mktemp -d and ordinary cleanup removes that directory. The timeout covers the command. Queued probes can extend elapsed time, and late 124/137 codes remain ambiguous as disclosed.

No actual setup, browser, server, build, Unity or Linux process test ran. The builder's stub outcomes are reported evidence only. Live Linux execution was intentionally deferred to Fedora. The decision rests on the verification gaps above.

INTEGRATION DECISION: NEEDS CHANGES
