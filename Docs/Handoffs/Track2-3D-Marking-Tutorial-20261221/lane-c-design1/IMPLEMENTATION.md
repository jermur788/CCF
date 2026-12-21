# Lane C implementation · Field Frame and Crop Tree Field Notes

**2026-12-21 · Implemented on feature branch. Native qualification blocked.** The first review returned NEEDS CHANGES. The single authorised repair pass is ready for independent delta review. No integration, acceptance, Windows package or PR.

Branch `feat/unity-track2-lane-c-marking-ui-design1-20261221` started clean at `ef96a2c73bba1230242a4f276edf7cad7eee3cf7`, the species and stumps tip containing the earlier paint work. Repaired code tip `8b939a36fc3610469bbc0b19adb29bd6100b7665`. The final handoff commit changes only this file. The owner selected the single builder route `codex/gpt-6.3-astra/high` at standard speed. This was the available, authorised implementation route with local compilation and test access. No delegation. Context included the base project instructions, live coordination fetched from origin/main at `bdeb6a32`, specs 01–04 and owner decisions at `074ee59f`, the bridge at `96d86a90` and launcher at `b9b740f8`.

## What changed

- The rack session reads the opening walk, takes the lease, immediately rereads the walking registration and checks rack and walk identity before requesting scenery. Empty, cancelled or replaced registrations unwind through unlock. Intro, missing kind, observe flags, server observe mode and approved plans disable marking. The opening copy describes returning later.
- One live proposal travels at a time. The latest queued intent per tree survives. A timeout retry uses the same ID and body. A stale plan fence triggers a same-session snapshot check before retry. The server supplies marks and objective progress. As directed for this build, no speculative bark or draft update occurs. An accepted response changes paint and the occupied map. A refusal preserves them and gives a short explanation. The bridge never approves or executes work.
- The eight allowed Sitka form names come from `sitkaVisualForm` when present. Only omission uses the older designation and ID choice. An invalid supplied value stops loading. The existing broadleaf models, stump species path and bark fitting remain in place. Shared bark surfaces warm during loading. Changing a mark never rebuilds the tree.
- The UI Toolkit view uses `IRackHudView`, readonly `RackHudState` and command events. The view draws Field Frame, a three-step illustrated Crop Tree lesson and the single north-up rack map. It uses the project serif font and vector drawing. There are no new packages, external images, scene edits, save changes or shared input asset changes. The design reference manifest matched the supplied digest, and all 239 entries verified.
- Mark-mode objectives show server net progress against 1 Crop, 1 Habitat and 2 competitors. The separate draft tally includes existing eligible rack marks. Field Notes appear with a marking objective. E inspection takes the left slot and Esc hides the HUD. Try again restarts guidance without editing a tree. Right-click to remove a confirmed mark. Habitat designations are session-only. This build uses New Input System device input and compact sizing. Optional rebinding and adjustable text scale from the earlier draft remain deferred.
- `IRackMapSummaryProvider` separates display from aim. The fallback assumes equal full-length rectangular racks only when the occupied polygon and stand dimensions match that layout. Only whole rectangles within the supplied 25 m are browsable. Scenario 1 has two 20 × 40 m racks. Other layouts retain the occupied rack. A complete neighbour has its own display legend. Its buffer stems never enter the occupied draft, objectives or proposal set. Previous and Next affect the displayed rack alone. Only the occupied map shows the player cone.
- The pinned bridge supplies no all-racks summary. Beyond 25 m a bridge addition is required. The optional reader assumes a proposed `rackSummaries[]` with `index`, `complete: true`, `bounds` and `trees` using the snapshot position, species, life and mark fields. This shape was checked with synthetic data only.

## One bounded repair pass

Reviewed source `5f3203723a3322b52c1d9d712f750891f1a5ab82`, report `dd23b9c29d8f00fb19163cb5b37c6ac7143a3d87`. The worktree and remote matched at repair start. The report and routing ledger are unchanged.

- **B-1 remains blocking.** No feature Library, Player, captures or logs were present. The repair preflight found 5,095 MiB available RAM, 0 MiB free swap and 42 GiB free disk. The previous bounded startup failed at a 3.2 GiB peak. With essentially the same headroom the builder did not repeat the failed launch. See `repair-01/before.txt`. Native requirements below remain open, including the compact Complete state.
- **B-2 reproduced and repaired in b30b4129.** Enter with a Crop, Habitat or Pending Fell mark made in Management. Aim at it and then at an unmarked tree. Repeat after Try again. All six earlier cases jumped to Check or Correct and stayed locked to the existing tree. All six now remain on Recognise and follow the new tree. Existing paint, badges and draft counts remain visible. Only an accepted gesture pins lesson feedback to the tree named in the reply. A refreshed snapshot updates paint without granting credit. Clearing the example removes credit. Retry resets guidance without issuing any edit. See `repair-01/lesson.txt`.
- **B-3 reproduced and repaired in 8b939a36.** The reviewed diff contained zero test files. The two new NUnit fixtures and their metadata are in `Assets/ForestPrototype/Editor/`, excluded from Player builds by folder. Editor-only internal access lets the existing Editor assembly test the same code as the walk. The session tests supply synthetic command arguments and an in-memory HTTP handler. Production uses the process arguments and the original loopback handler. No assembly definitions or dependencies changed.
- **MR-N4 inspection choice.** While E inspection is open, neither the inspected nor the aimed tree receives a marking or clearing gesture. The E transition itself consumes the gesture. Close inspection before marking. The spec owner can carry this choice into SP-6 and SP-10 through the normal update route.

## Verification and limits

Evidence is in `Downloads/CCF-LaneC-20261221/` relative to the desktop home. From the feature root run the following with the separate clean base checkout and its generated references available.

```sh
evidence="$HOME/Downloads/CCF-LaneC-20261221/repair-01"
bash "$evidence/reproduce.sh"
bash "$evidence/verify.sh"
git diff --name-only ef96a2c7..5f320372 | grep -Ei 'test|/Editor/' || echo "No tests in reviewed diff"
git diff --check ef96a2c7..HEAD
git diff --name-only ef96a2c7..HEAD
```

The reproduction compiles the lesson class from the reviewed revision and HEAD with each revision’s aim arguments. The verification script uses Unity 6000.6.0f1 bundled Roslyn, the base response files and references read-only, temporary output outside the checkout, and bundled Mono. It compiles both source versions independently. `Checks.cs` and `mock.py` exercise the implementation with an ephemeral loopback server and synthetic requests. The server shuts down after the run. `contrast.py` checks the specified palette. See `repair-01/verification.txt` for individual results. Original evidence remains in the parent directory.

| Gate | Result at code tip |
|---|---|
| Offline game and Editor compilation | 0 errors. Identical sorted warning lists against ef96a2c7, 266 distinct game and 6 Editor warnings. The coordinator's 212-warning Editor log used a different collection method. |
| Committed NUnit cases under Mono | 25 discovered, 25 passed, zero skipped. The installed NUnit runner loaded the compiled Editor assembly and required exactly 25 passes. This tests the lesson, HUD contract, input guards, form precedence, map coverage, post-lock race, restrictions, replay, refresh and authoritative responses. Unity Test Runner discovery itself remains pending. |
| Offline unit and loopback checks | 91 passed. Includes lesson pages, wrong mark, retry, clear, immutable state, guarded clicks, form selection, complete and clipped map fixtures, mode guards, ineligible targets, timeout replay, stale fence, queue order, protected refusal, cancellation, WalkChanged, shutdown and unlock. |
| Palette | 14 text/background pairs passed 4.5:1. Lowest calculated ratio 8.63:1. No rendered measurement. |
| Editor startup | Blocked on the unchanged detached base. The first launch was deliberately stopped when Flatpak escaped its parent limit. A second launch under a verified temporary 3350 MiB limit with no swap was killed inside that scope. The journal reported oom-kill and 3.2 GiB peak. See `preflight.txt` and `bounded.txt`. |
| Runtime | No feature Library, Unity import, EditMode run, Linux Player, rendered captures, physical input test, Player.log, fallback counts or frame-time measurement. No disposable probe was staged. No saves used. |

Desktop only, Fedora 45 Wayland, Core i5-8500, Intel UHD 630, 15 GiB RAM, 8 GiB swap full, about 42 GiB disk free, URP 17.6.0. No laptop measurements or comparison to ec6d41e4. Offline checks cannot establish runtime performance, visual fidelity or native UI event ordering.

## Native checks still required

On a machine with headroom, after the process and disk checks in step 1, use this EditMode command from the clean feature root. Keep the results outside Git. Require both fixtures and 25 passing cases in the result XML. A successful process exit alone does not establish discovery.

```sh
set -o pipefail
results="$HOME/Downloads/CCF-LaneC-20261221/repair-01/editmode.xml"
flock -n /tmp/ccf-unity.lock flatpak run --command="$HOME/Unity/Hub/Editor/6000.6.0f1/Editor/Unity" com.unity.UnityHub \
  -batchmode -nographics -job-worker-count 1 -importWorkerCount 1 -projectPath "$PWD" -buildTarget StandaloneLinux64 \
  -runTests -testPlatform EditMode -testFilter 'RackHudTests;RackSessionTests' -testResults "$results" -logFile - 2>&1 | \
  awk '/error CS[0-9]+/{print "Compiler error"} /warning CS[0-9]+/{print "Compiler warning"}'
```

1. On a machine with headroom, verify disk, Editor and Player processes and the shared Unity lock before each launch. Use an isolated clean checkout with its own Library. Compile for StandaloneLinux64, run EditMode checks, then build only a Linux development Player. Use a disposable Management session and keep saves out of the run.
2. Launch from a registered rack walk with the loopback capability URL, zero-based rack and `--ccf-walk-kind=rack`. Repeat with `--observe-only` and with `--ccf-walk-kind=intro`. Expect zero marking controls, lessons and proposal requests in the latter modes. Cancel between registration and lock. Expect immediate unlock, a brief notice, free cursor and exit.
3. At 1920 × 1080 and 1280 × 720 in sun and shadow, capture the centered reticle, both bands, all three Field Notes pages, Why, collapse, E inspection and Esc pause. At 1280 × 720 explicitly reach Complete with the return hint and draft totals visible. Check wrapping, contrast, the 5 m scale, full legend and arrow box. Tab releases the cursor and pauses looking. Tab or a deliberate woodland click recaptures without paint. Click every control and confirm no tree request. Browse Rack 1 to Rack 2 and back. Verify the cone appears only on the occupied rack and the physical target never moves.
4. Confirm existing marks at entry. Aim within 4 m. C, H and X act immediately and select colour. Repeat the key to clear. Away from a tree the same key puts the colour away. Left-click applies the selected colour, right-click or U or Backspace clears. Check the blue ring near 2 m, white triangles near 1.5 m and orange diagonals near 2 m. Check protected Habitat and Crop refusals, dead, unknown, short and buffer targets. Try a wrong lesson mark, clear it, mark Crop and retry. Confirm map, bark, draft and net progress agree and other trees remain untouched.
5. On the actual Scenario 1 v2 snapshot check Rack 1 trees 99 (straight), 93 and 122 (Wolf) and Rack 2 tree 13 (Forked) through mark and clear. Offline fixtures exercise form precedence only. Check mixed Sitka, oak and beech and all six stump variants with `CCF_BRIDGE_STUMPS` and zero unexpected fallback. Inspect Player.log for exceptions. Measure median and worst frame times over 20 marking gestures and compare with ec6d41e4 on identical hardware if available.
6. Esc then Return to Management, F10 and window close must unlock, free the cursor, exit and leave confirmed draft changes in Management. Repeat against the real bridge. Windows CCFSimulator.exe, Edge and Unity end-to-end testing awaits native staging.
