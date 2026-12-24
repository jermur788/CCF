The setting survives reopening on Windows. Going back to the older launcher can erase tutorial progress and other settings on the next save. This blocks integration.

INTEGRATION DECISION: NEEDS CHANGES

Reviewed all five files from base `fdb5702bbb44ce74dc2ee677932dd3209c042ce0` through `46ef7f6a692f96fe1335c916ad049bd9f1081926`. Code ends at `04a75448f7a1c2c75f5981c27fb2b2016ecfe4a2`. Only Core/Preferences.cs, Tests/Program.cs, smoke.ps1 and the two handoff records changed. No forbidden paths, new player copy or absolute host paths in the diff. The smoke script allocates a loopback port inside each launch iteration.

## Older-launcher compatibility

**Blocking — the next older-launcher save destroys unrelated progress.** A compatibility guard is required. The base reader rejects the entire dictionary when any key is unknown. Its bootstrap then clears the old keys from local storage. The next storage mutation posts a replacement snapshot. This is a new way to lose valid data even though the strict reader already existed.

I built separate .NET 8 probes against both actual Core projects. Each used the same synthetic directory and a valid SessionAddress for Store. I ran each generated Bootstrap in Node with a Map-backed Storage implementation and captured the WebView message. Reproduce in a disposable directory as follows.

1. With base Store, write all seven original keys. Use Ink, brightness 100, contrast 110, both encyclopedia keys, builder unlock and a schemaVersion 1 guided tutorial with lesson 01-reading-releasing, stand-metrics completed and crop active. Put a synthetic oak.json sentinel under ccf-multi-2d-saves.
2. Open with new Load. All seven strings survive. Run new Bootstrap, set ccf-auto-fell-after-crop to off and pass the posted snapshot to new Store. Reopen with new Load. All eight strings survive.
3. Open with base Load. It returns zero entries. Check the original file bytes before saving. They still match. Run base Bootstrap and set ccf-view-brightness to 90. Pass the posted snapshot to base Store. The file and new Load now contain only `{"ccf-view-brightness":"90"}`. Tutorial progress, unlock, theme, contrast, encyclopedia data and the toggle are gone.
4. Repeat from step 1 with on. Same loss. The separate named save retained its bytes, modification time and directory entry throughout.

Both upgrade cases passed (2/2). Both downgrade preservation cases failed (0/2). Both reads left the file intact until a write (2/2). The named-save sentinel passed (1/1). Keep the shared file readable by already shipped launchers, for example by storing this one preference separately. Changing only the new reader cannot protect a player running the old binary. Add a downgrade round-trip test including an older writer.

## Other findings

**Note — damaged files.** For each version, try truncated JSON, an unknown key, null and numeric theme values, and a theme over 1 MiB. Store rejected each bad snapshot over good data. Placing each directly on disk produced an empty Load without changing the bytes. A valid theme save then replaced the damaged file. All 10/10 comparisons behaved as expected. Neither version recovers partial data from these files.

**Note — evidence and wording.** Compare the report and ledger's outstanding runs with the completed logs below. Both records predate the reruns. Searching the report for the loading quote also finds the historical author's surname. Remove that attribution from the report to follow the literal no-personal-names instruction. No owner identity is needed.

## Checks I ran

- Clean LF checkout copied to temporary storage, SDK 8.0.134, single-worker builds with shared compilation disabled. Both test builds and both Core probe builds had zero warnings and errors. Windows launcher tests passed 182/182. Replacing only Preferences.cs with base produced 46 passes then 1 expected failure at the new test, nonzero exit. The suite's blanket skip warning includes preferences even though this new check runs before the Linux gate.
- Guarded checkout smoke.ps1 against the supplied fixed win-x64 stage passed 3/3 modes (kill, close, return), 10 descendants observed per mode, zero left. GUARD PASS, 204 identical entries, job exit 0. External log `logs/review-8951777b-smoke.log`. No review processes remained.
- Node playtest-r3-20261223/unit.test.mjs passed 16/16, including default, off/on, odd and blocked storage, walk payload and progress migration. The checkbox reads and saves through store.js. The walk request reads that setting for capable servers. It changes no 2D marking action.

## Evidence I inspected without rerunning

- Desktop persistence 30 passed, 0 failed across three launches. Scenario 1 after reopening 25 passed, 0 failed across two launches. Both guards matched 204 entries. The drivers require checkbox and stored string together, so default-on with a missing key fails. They check exit, descendants and ports. Scenario waits for the briefing and checks Step 1 text. Screenshots show unchecked then checked after reopen, Ink retained, the welcome and Step 1.
- Edge opening at 1280x720 and 1920x1080 each passed 40/40. The driver checks actual stored values and controls after reload, tutorial transitions, errors and shutdown. Drivers count failed assertions and set nonzero exit. The 1920 screenshots were absent from the supplied shots folder.
- Prior launcher binaries passed 182/182 Windows checks. Three earlier smoke runs passed 9/9 modes with matching guards. Earlier desktop-onoff-1 and open-1280-repeat-1 each logged 18 passes and zero recorded failures without a final total. Desktop exited 13. Neither counts as a pass. Completed runs cover their interrupted paths. The incomplete logs alone do not establish the cause of the interruption.

## Limits

No fresh desktop publish, independent desktop settings or Edge run, real 3D walk, Unity, Linux-only suite, package or release archive test. Smoke used a stand-in player. Compatibility exercised real Core code with simulated browser storage and synthetic data, without opening a real woodland or testing power loss during file replacement. No owner data was used as test input.
