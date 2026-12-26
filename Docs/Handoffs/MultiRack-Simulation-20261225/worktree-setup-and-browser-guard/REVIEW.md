# Independent review of worktree setup and browser guard

- Reviewed branch `feat/tooling-worktree-setup-and-browser-guard-20261225`
- Reviewed HEAD `293183b6560aa8e78ecc28f21160e7ebf3cba035`
- Base and context `837a67863c6f4f61640952eb6cd8648adc689874` on `origin/integration/2d-sim`
- Reviewer OpenAI GPT-6.3-Astra, medium effort, independent of implementation
- G2 acceptance and G3 measurement integrity. Paths below are relative to `Tools/MultiRackSitkaP1Lab` or the handoff folder.

## Findings

1. **BLOCKING B1 — Detached browsers escape cleanup.** `build/2d-gate/browser-guard.sh:71-86,96-99,135`, `tests/view25d-management-graphics/real-input-xdotool.mjs:447-448,462,468-478`. On Linux the guard signals only the group led by timeout. The driver's Firefox mode explicitly starts a detached group with ignored stdio. Terminating Node during the test bypasses its normal finally block and the group kill in browser.close(). Firefox can remain running. Playwright also launches a separate group (HANDOFF.md:129). Pipe closure is no guarantee of cleanup for a hung process. Verify with a disposable child that starts a detached sleeper, records its PID and exits. Check that the sleeper is gone on normal exit, timeout and interruption. Track or contain all owned groups without targeting browsers by name or port.

2. **BLOCKING B2 — Hardware approval can cover a software run.** `build/2d-gate/browser-guard.mjs:28-31,55-62,70-71`, `build/2d-gate/browser-guard.sh:118-129,135-145`. Only the separate probe supplies renderer data. After it exits, the guard samples one process group every half second for one literal flag. For example, on a hardware host wrap a Playwright script launching Chromium with SwiftShader options read from the script file. The detached browser is invisible to the group filter. The script can read a SwiftShader renderer and exit zero, and the guard returns zero. Even with direct CDP, a fallback to llvmpipe has no matching flag. The repository's Playwright driver at `tests/inspector-portraits/browser-check.mjs:201-202` can even use a different executable via BROWSER. Require renderer evidence from the actual browser or fail closed for an unverifiable browser launch. Retain the explicit software override.

3. **BLOCKING A2 — Installed DLL can be writable.** `build/setup-worktree.sh:150-157`, `HANDOFF.md:73`. With a 0644 source and umask 022, cp creates a 0644 staged file and mv retains that mode. The checksum passes while the owner can still overwrite the installed DLL. Remove write bits on the staged DLL before publishing it and verify its mode. Keep an existing matching DLL untouched.

4. **BLOCKING A3 — SDK range exceeds the packet.** `build/setup-worktree.sh:196-204`, `HANDOFF.md:31`. The extracted Bash condition accepted 8.0.140 and 8.0.199 as well as 8.0.133 and 8.0.139. It rejected 8.0.132 and 10.0.100. The wider latestPatch policy in global.json does not impose the packet's 8.0.13x ceiling. Restrict readiness to 8.0.133 through 8.0.139.

5. **NOTE — Publication can overwrite a concurrent arrival.** `build/setup-worktree.sh:129-135,156,168-169`. Pause after staging, create a destination file from another process, then resume. Plain mv -T replaces it despite the help's no-replacement promise. Use atomic no-replace publication and verify a competing file before accepting it. The ordinary single-writer path stages and checks the DLL before publishing it last.

6. **NOTE — A leading dash breaks an explicit relative source.** `build/setup-worktree.sh:126`. A valid file named `-f` passes the redirected hash check, then dirname interprets the name as an option. Git Bash reproduced the dirname error. Use `dirname -- "$source_dll"`. Prefixing the path with `./` also works.

7. **NOTE — A command argument can trigger a false refusal.** `build/2d-gate/browser-guard.sh:138-142`. On a hardware host wrap `bash -c 'echo --use-angle=swiftshader example && sleep 3'`. The timeout command line itself contains the matching text. The guard can reject a command that never launches a browser. Actual renderer evidence would also address this.

## Evidence and limits

Observed on Windows after fetching origin and confirming the clean checkout, feature tip and merge base. The four added files were inside the fence. Git reported LF blobs, executable shell modes, the required four builder trailers and a clean diff check. The private Node runtime imported the classifier directly. It identified SwiftShader, llvmpipe, Software Rasterizer and Microsoft Basic Render Driver as software, Intel UHD 630 as hardware and WebKit WebGL as unknown. Git Bash checks used isolated expressions only.

Static inspection covered worktree discovery, quoted paths, link checks, staging, checksum failures, dry-run control flow, SDK and Node selection, shared Chromium flags, CDP pipe handling, Playwright and direct launches, timeout bounds, signal traps and exit propagation. Dry run returns before installation and disables optional Git locks. No builder invocation, port-based process targeting or protected-listener modification was found. The timeout status heuristic can conflate a command's own late 124 or 137 with expiry as disclosed. Linux process, file mode and race traces above are reasoned, not runtime observations.

No setup invocation, real DLL copy, browser, server, build, Unity, Linux signal or pgrep test was run. HANDOFF.md:8,94-124 explicitly defers the real copy and Intel UHD 630 WebGL smoke to Fedora as intended. That deferral does not affect the verdict.

INTEGRATION DECISION: NEEDS CHANGES
