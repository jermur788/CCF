# Independent review: Stage 3 playtest checkpoints

Commit reviewed: `c3cbcb3394debfc092e3cf64c321198df71b1d79`, against base `75029daf285e7097cce0d6ee9ee969e3035092bb`. No file under review was changed.

Evidence: the builder's screenshots are in `~/ccf-scratch/stage3-checkpoints-20270101-evidence/`. Mine are in its `review/` folder (`supplied/` holds my rerun of the builder's driver). My scripts and logs are in `~/ccf-scratch/stage3-checkpoints-20270101-review/`.

## Commands and results

| Check | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (pinned SDK, frozen DLL hash confirmed) | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 63 modules, acyclic, 1 module script |
| `node --test tests/stage3-checkpoints/*.test.mjs` | 10 passed, 0 failed |
| `timeout 180s node tests/stage3-checkpoints/golden.mjs` | PASS, Year 8, 17.5 s |
| My field-by-field comparison of that run with the shipped checkpoint | Same size. Only the save time, checksum and random plan/execution IDs differ. Every woodland value matches |
| `timeout 180s node tests/stage3-checkpoints/drive.mjs` | Exit 0 at 1280 (35 s) and 1920 (37 s) |
| My browser scripts `a`, `b`, `c`, `d` (both sizes) and `e` | All pass. The only HTTP errors were the two refusals I provoked with a damaged and a missing file |
| My server script `apichk` (no browser) | Every refusal left the stand and files as expected |
| Deliberate break 1: My checkpoint shares the ordinary save folder | Caught by `checkpoint-api.test.mjs` |
| Deliberate break 2: a load does not reset the tutorial | Caught by `drive.mjs` |

My first golden run failed because my temporary path was too long for Chromium. My first script `a` skipped the Light Guide step that the lesson requires. Both were my setup errors and both passed once corrected.

### What my own scripts did

- **Starting points:** loaded the Agent stand from no progress, Stage 1 with unsaved marks, Stage 2 and a Scenario 2 woodland. From Stage 4, loaded Mine and then the Agent stand. All landed on Stage 3 step 1 with Stages 1 and 2 complete.
- **Stage 3 by the 2D route:** played from the Agent load through planting a sheltered beech, executing it, the four-year review and into Stage 4. The supplied driver also pins a spot and plants beech through the 3D bridge routes after both loads.
- **My checkpoint:** saved at Year 8 with an extra Habitat Tree, at Year 12 with a beech already planted, with an approved plan, and with no thinning at all. Each reloaded onto Stage 3 step 1. The Year 12 stand then reached the growing-period step, and the unthinned stand got past the first walk.
- **Interactions:** cancelled and accepted confirmations, repeat loads, page reload, an ordinary save also named `my-stage3`, an ordinary load, Restart Scenario 1, and a just-returned walk. An open walk covers the page with its own dialog. The server refuses checkpoint save and load while the 3D lease is held.
- **Files:** truncated, altered, empty and missing files, and a folder in the file's place. Restoring the backup works through the page.

### Existing failures, spot-checked against the base logs

- Same failure on both: old Continue driver (missing `STAGE_5`), Final Behaviour (43 of 44, same check), the three intro cases, and the one Node failure (`demo1-builder`).
- Save Continuity stops at the same wait after check 84 on both. The message differs: the base browser was closed during the wait, while the final run reached its own 45 s limit.
- The final logs also show Phase1.Save.Tests 155/155. I did not rerun these suites.

## Sign-off

| Item | Status |
| --- | --- |
| 1. Agent Stage 3 checkpoint, frozen and reloadable | VERIFIED (with screenshot): `agent-1280.png`, `agent-1920.png`, `review/a-agent-from-stage1-1280.png` |
| 2. My checkpoint in a separate slot, with clear status | VERIFIED (with screenshot): `empty-*.png`, `saved-*.png`, `review/b-both-saves-1920.png` |
| 3. Playtest Checkpoints control; either load opens Stage 3 | VERIFIED (with screenshot): `mine-*.png`, `review/b-mine-1920.png`, `review/a-planted-1280.png` |
| 4. Reusable Stages 1-2 golden path | VERIFIED (by test/inspection): it clicks through the real page and only uses the game's save API at the end |
| Agent checkpoint comes from real play | VERIFIED (by test/inspection): my own run reproduced every woodland value |
| Both loads land on Stage 3's opening card | VERIFIED (with screenshot): `review/a-mine-y12-1280.png`, `review/b-agent-from-s2-1920.png`, `review/e-agent-from-stage2-1280.png` |
| Saving or reloading Mine leaves the Agent checkpoint intact | VERIFIED (by test/inspection): it is embedded in the program, the server refuses to save to it, and it reloads identically after Mine is saved |
| No overlap, clipping, sideways scroll or page errors at both sizes | VERIFIED (with screenshot): all eight builder images, `review/d-unreadable-1280.png`, `review/d-unreadable-1920.png` |
| Tutorial card prose unchanged | VERIFIED (by test/inspection): no change under `tutorial/lessons/` |
| Real proof screenshots at both sizes | VERIFIED (with screenshot): eight builder images inspected, plus my own |
| Replacing asks first; a failed load changes nothing; saving needs Year 8 | VERIFIED (with screenshot): `review/a-confirm-1280.png`, `review/b-damaged-1920.png`, `review/a-stage1-1280.png` |
| No invented Then/Now readings | VERIFIED (by test/inspection) |
| No forestry maths in JS; no out-of-scope files | VERIFIED (by test/inspection) |
| No personal names or absolute host paths; wording; `Executed-By` on all six commits | VERIFIED (by test/inspection) |

## Findings

No blocking findings.

Notes, none needing another round:

1. **Technical message for a cut-off file.** Open Saved games, truncate My checkpoint file, then press Start at Stage 3 (My Saved Stand). The page says "malformed JSON… BytePositionInLine: 9000" instead of its plain "damaged" message, because `dialogs/saves.js` only recognises codes starting with `Save`. Nothing is changed. Reopening the dialog correctly shows "Unreadable".
2. **Backup not offered when the main file is missing.** Delete only `my-stage3.ccf2d.json` and keep its `.bak`. The page says "Not yet saved" and hides the restore button, although the server can restore it. The save process replaces the file in one step, so this needs someone to delete the file by hand.
3. **The golden path does not compare itself with the shipped checkpoint.** Without `--write` it proves Stages 1-2 still play, but it would pass if the engine's results drifted from the frozen stand. The checkpoint README calls it "the regression check". The stand matches today.
4. **One weak assertion.** `drive.mjs` hashes the repository's fixture file, which the server never touches, so that line cannot fail. The real protection is its comparison of the reloaded Agent stand, which can.
5. **Approved plans reopen as drafts.** A plan approved before saving Mine comes back needing approval again.

## Not tested

Unity, the real 3D walk, the Windows desktop app, a packaged build and the Windows file system. The 3D side was a stand-in using the real local bridge routes. A power cut during a save was represented by damaged files, not a real interruption.

APPROVED
