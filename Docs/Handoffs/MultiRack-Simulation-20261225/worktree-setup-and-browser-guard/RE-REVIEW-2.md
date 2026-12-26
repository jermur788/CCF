# Final independent review of the browser guard repair

- Reviewed `29effceeef43f59991629c64f52a266c11114d87`
- Previous `8a1a632d662920bee98e22c4b671d4867f62244f`
- Feature base `837a67863c6f4f61640952eb6cd8648adc689874`
- Prior reports at `524e7fcbbb24d43e4b5f555b550911bbc91d5326`
- Independent reviewer OpenAI GPT-6.3 Astra, medium effort

Both owner instructions are satisfied. No blocking findings. References below use the reviewed commit, relative to this handoff directory or `Tools/MultiRackSitkaP1Lab/build`.

## 1. Graphics evidence and accepted limit — satisfied

`2d-gate/browser-guard.sh:1-3,15-35,45-49,194-196,329-338,393-400,426-440`, `2d-gate/browser-guard.mjs:1-9,93-109` and `HANDOFF.md:70-103,284-291` distinguish the initial host probe before the command from matching probes during or after it. The renderer line identifies the guard as the launcher. Refusals distinguish observed flags from a software or unreadable match. Success counts observed setups and explicitly disclaims reading the wrapped browser's renderer. The override and no-browser paths give no matching hardware verdict.

The match uses a fresh profile and blank page. Sampling can miss a short launch or fallback, and a repeated setup can behave differently. Section 4 records owner acceptance and the separate `tests/**` renderer reporting follow-up after Fedora's performance pass. The build README is absent at this commit and outside the creation permission.

## 2. Interruption evidence — satisfied

`HANDOFF.md:146,196-238`. Each case starts with a distinct cleared path in a fresh directory. On Linux, `setsid -f` forks before executing Bash. The single quotes defer expansion to that Bash, whose own PID is written by the only writer. The path is its literal argument zero for the command string and remains a separate process argument during the loop. The check splits NULs and matches the entire path literally. Missing, empty, malformed, dead or unrelated PIDs cannot establish readiness through the normal writer. The 60-second bound or early guard death without evidence records failure even if teardown returns the expected code.

GNU env resets ignored signals before executing the background guard at the captured PID. Only after readiness does the test send the requested interruption. It waits for the guard and checks 0, 124, 130, 143 or 129 independently of disappearance. A surviving loop still carries the path and fails before rescue KILL. The later process search also checks for leftovers. The 600-iteration loop outlasts the normal and timeout cases. See `2d-gate/browser-guard.sh:65-74,364-367,405-423`.

## Findings

- **NOTE** — `HANDOFF.md:197-205,213-218,231-232`. The path alone is not unique to the detached Bash. Inject the live wrapper Bash PID during its wait and its argument list also contains the path. This would weaken a synthetic foreign-PID test. The supplied wrapper never writes that PID, and the fresh directory and single writer exclude this substitution in ordinary runs. Matching the sleeper command string too would strengthen the helper.
- **NOTE** — `HANDOFF.md:175` and `setup-worktree.sh:86,152-159`. A 0600 source yields 0400 after removing write bits. The script requires exactly 0444 and can report a false failure for a valid read-only copy. Check for no write bits while retaining the checksum check.
- **NOTE** — `HANDOFF.md:247-248` and `2d-gate/browser-guard.sh:285-290,331`. The expected text matches a software replay. If Chromium instead exposes a fallback flag before that verdict, the guard can correctly return 2 with a graphics-process message. In that case the intended environment-only replay path remains untested. Keep the distinction when interpreting Fedora results.

## Evidence and limits

Observed directly by comparing the specified commits and reading the exact blobs and earlier reports. The guard delta changes help, comments and diagnostic strings only. Detection, tracking, cleanup and exit handling are unchanged. Checked the setup and browser assertions against their emitting branches. In Git Bash the documented sed pipeline against the reviewed blob extracted 131 lines from the shebang through the final PASS print, with all five cases. No execution of the extracted script.

Linux process, signal and browser behavior above is reasoned from the scripts. No live Fedora, browser, build or driver run. The builder's stub results were not independently reproduced. Approval covers this narrow repair only.

INTEGRATION DECISION: APPROVED
