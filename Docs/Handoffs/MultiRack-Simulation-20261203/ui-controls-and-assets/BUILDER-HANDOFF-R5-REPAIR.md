# Builder handoff: R5 repair of the R4 findings

- **Branch:** `feat/multi-2d-ui-controls-and-floor-assets-v1`
- **Repair base:** `672143f1ccfb50bb464a02f57f48e9ca2f153029`, the commit R4 reviewed
- **Review answered:** `INDEPENDENT-REVIEW-R4.md` on `review/multi-2d-ui-controls-and-floor-assets-v1-r4` (R4-1, R4-2, R4-3)
- **Commits:**
  - `c598bf18`: R4-3 snap completion (`map/view25d/adapter.js`)
  - `dab7b4e0`: R4-1 and R4-2 (`api.js`, `commands.js`, `panels/fell-draft.js`)
  - `bb8faa2b`: regression tests (`tests/view25d-management-graphics/drive-ui-controls.mjs`)
  - This handoff is the commit after them.
- **Status:** built and gated by the builder (Claude Opus 5.5). Not independently reviewed. Not merged. Unity was not run.

## R4-1: recovery could erase a concurrent Crop designation

**Diagnosis.** `restoreHabitatAfterFailedFell` checked the woodland identity and then sent `habitat/mark`. It used the newest fence it knew, but it never looked at the tree's own designation in that state. The engine's Habitat mark removes any Crop mark atomically. So a second client's Crop mark made after the unmark was silently erased.

**Change (`commands.js`).**
- `authoritativeTreeState()` takes the tree's state from **one** authoritative view of the confirmed woodland:
  - First choice: a read-only `GET api/multi/view`, used only if it passes the frame schema and its session/source identity matches. It is published only for a direct frame with at most two areas. Multi-lane stands keep publishing from lane reads, as `rereadBody` does.
  - Fallback: the Fell refusal reply's own view and fence (`addSequence` now records `result.replyPayload`).
  - Otherwise: `null`, meaning the state is unavailable.
- `habitatRestoreDecision()` refuses to send the mark in these cases, each with its own honest notice:
  - **Crop Tree:** "Another change designated … as a Crop Tree … kept untouched … Habitat Tree designation was not restored … Check the Work Plan."
  - A pending or approved Fell.
  - A pending or approved Prune.
  - Already a Habitat Tree.
  - No longer living.
- When the mark is sent, it carries **that same view's fence**. A write after the check is therefore refused as stale.
- If the state is unavailable, nothing is sent. Commands lock with an uncertain-outcome notice that asks for a re-read.
- `habitatFellOutcome` gains `conflict` and `stateSource` (`view` / `reply`) so tests can see which path ran.

## R4-2: a post-commit 503 was treated as a known failure

**Diagnosis.** The host runs a command before it applies the response size limit (`MultiApi.Commands.cs` → `WriteBoundedBytesAsync`). So `503 MultiViewPayloadBudgetExceeded` can replace the reply of a command that committed. Before this repair:
- `addSequence` recorded the 503 as `result.guard`, a known refusal, and the Habitat flow then sent a restore.
- `run()` showed the read-only "last good view is kept" message and left the page unlocked.

**Changes.**
- **`api.js` `run()`:** a 503 on a mutation now locks commands. The new `mutationBudgetDetail(what)` text says the command may already have been applied. The read-only budget alert is no longer shown for mutations. There are two new options:
  - `onUnconfirmed(kind)`: called after the lock for both 503 and lost replies.
  - `unconfirmedNote`: extra text added to the lock notice.
- **`fell-draft.js` `addSequence`:** a 503 becomes `result.unconfirmed = { budget: true, … }`, not `result.guard`. It locks with the budget text unless `options.deferBudgetLock` is set, in which case the caller must settle the outcome.
- **`commands.js`, Habitat-to-Fell flow, covering all three mutations:**
  - **Unmark 503:** the `run()` lock applies, no Fell is sent, and `habitatFellOutcome.unmarkCode = 'MultiViewPayloadBudgetExceeded'` is recorded.
  - **Fell 503:** `settleFellAfterBudgetReply()` reads the state with `authoritativeTreeState()`, with no reply fallback because a 503 carries no view.
    - **Fell pending and Habitat absent:** reported as added ("a fresh read … confirms"). The batch result is converted to confirmed and nothing is restored.
    - **Otherwise:** handled by `applyHabitatRestore()`, which runs the R4-1 checks. A restore happens only if the read shows no Fell, no Crop, no Prune and no Habitat mark.
    - **Unreadable:** commands lock with "the Fell may or may not have been added … not restored … check the Work Plan".
  - **Compensating mark 503:** treated as an unknown outcome and locked, like a lost reply. It is no longer reported as "could not be restored".
- **Unchanged:** a lost transport reply on the Fell still locks without a re-sync. That path was approved in R4, and I kept this change bounded.

## R4-3: UC-11c at 1920x1080

**Diagnosis.**
- `snapOverhead` reached its end state (final polar, `animating = false`, restored `minPolarAngle`) **only** from a `requestAnimationFrame` step whose timestamp was at least 420 ms after the start.
- Each step calls `setPolar` → `controls.update()` → a synchronous draw. On SwiftShader at 1920x1080 one frame can take a large share of the 420 ms animation or more, so the last step can land well after the deadline.
- The driver sampled at fixed sleeps, so it could catch the camera mid-tilt. R4's 88.96° overhead and 38.21° return polar are both late-easing values.

**Change (`adapter.js`).**
- A completion timer (`snapTimer`, `setTimeout` at `SNAP_DURATION_MS`) runs `finish()`, which applies the final polar, clears `animating`, restores the polar limit and keeps the hover hold.
- The frame loop also calls `finish()` once `t >= 1`, and whichever path runs first cancels the other.
- `cancelSnap()` clears both. It runs on a new snap and on unmount, and unmount also clears `snapInfo.animating`.
- Hover-hold behaviour is unchanged: the pill follows the held crown while the snap animates and stays on it afterwards, and a real pointer move releases it.

**Test change (`drive-ui-controls.mjs`).** UC-11 and UC-11c now press T and wait, with a 5 s bound, until `snap.snaps` has advanced and `snap.animating === false`. Only then do they sample. None of the angle assertions were relaxed:
- overhead ≥ 89.9°
- return polar 40° ± 0.5°
- same tree, target and rings, and no re-read

Snap completion is now also asserted. The UC-11c probe snaps that pick the test pixel use the same wait.

## New regression cases

| UC | Interleaving | Proves |
|---|---|---|
| **UC-07h** (R4-1) | The page's unmark is real. Every later `api/multi/stand` read returns 504. On the page's Fell, a second client marks the **same** tree Crop with the Fell's (post-unmark) fence (HTTP 200, revision +1). The Fell is refused `PlayerPlanStateStale`. | Requests are exactly `habitat/unmark → pending/add`, with **no `habitat/mark`**. The engine shows Crop = true, Habitat = false and no pending Fell. Outcome: `conflict: 'Crop'`, `markCode: 'NotSent'`, `stateSource: 'view'`, not locked. The notice mentions the Crop Tree, "was not restored" and "Check the Work Plan", and never says "restored in this woodland" or "made no other change". |
| **UC-07h2** (R4-1) | As UC-07h, but the page's `GET api/multi/view` also returns 504. | Same results, with `stateSource: 'reply'`: the refusal reply's own view detected the Crop mark. |
| **UC-07i** (R4-2) | The page's unmark and Fell reach the real engine. The Fell commits (HTTP 200, ~455 kB), then its reply is replaced at the browser boundary with the host's envelope `503 {"code":"MultiViewPayloadBudgetExceeded","bytes","budget"}`. | No `habitat/mark`. The committed Fell stays pending and Habitat stays absent. Outcome: `fellQueued: true`, `confirmedByReread: true`. The batch result is confirmed, not a guard refusal. The alert reads "Added to the Fell Plan … payload budget … confirms". No alert or batch text matches "Fell order not queued", "did not add the Fell", "no Fell order", "Fell was not added", "last good view is kept" or "could not be restored". |
| **UC-07i2** (R4-2) | As UC-07i, but every `stand`/`view` read after the unmark returns 504. | No `habitat/mark`. The Fell stays pending. Commands are locked, with `fellQueued: null` and `batch.unconfirmed.budget`. The notice says "may or may not have been added", names the Work Plan and says commands wait for a re-read. It contains none of the false "no Fell" phrases. |

UC-07, UC-07b, UC-07b-T4, UC-07c, UC-07d, UC-07e, UC-07f and UC-07g are unchanged and still pass. UC-07g now restores using the fresh `GET api/multi/view` fence.

## Gates (run from `Tools/MultiRackSitkaP1Lab`, worktree `/media/jer/Files/CCF/Operations/CCF-2D-UI-R5-20261204`)

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | PASS, 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` (the browser runner refuses to start without it) | PASS, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, acyclic, all reachable |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | PASS, 118 assertions |
| Browser controls, `VIEWPORTS="1920x1080 1280x720" SKIP_MG_DRIVE=1 SKIP_SELECTION=1 bash tests/view25d-management-graphics/run-mg-linux.sh …/controls-both` | **OVERALL PASS 73/0**: UI controls 34/0 at 1920x1080 and 34/0 at 1280x720 |
| Second run, `VIEWPORTS="1920x1080" …/controls-1920-run2` | **OVERALL PASS 39/0**: UI controls 34/0 |

The environment was `CHROME=/home/jer/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome`, Node 26.14.0 (vite-plus) and `DOTNET=/usr/bin/dotnet`, using the supplied `.p0ref` without rebuilding it.

UC-11/11c samples (driver telemetry: milliseconds from the key press to `animating === false`, including the driver's 200 ms post-key pause and 100 ms polling):

| Run | UC-11 overhead / return | UC-11c overhead elevation / return polar |
|---|---|---|
| 1920 run 1 | 89.99° / 40°, snaps 511 / 515 ms | 89.99° / 40°, return 513 ms |
| 1920 run 2 | 89.99° / 40°, snaps 514 / 525 ms | 89.99° / 40°, return 512 ms |
| 1280 | 89.99° / 40°, snaps 516 / 516 ms | 89.99° / 40°, return 514 ms |

UC-13 reported 0 failed, 404 or external requests, 0 console errors and 0 CSP violations at every viewport and in both runs.

Skipped as instructed: Core.Tests, Corridors.Tests, Phase1.Save.Tests, `build/2d-gate/selftest.sh`, the full solution gate and Unity.

## Evidence (outside the repository)

`/media/jer/Files/CCF/Verification/CCF-2D-UI-R5-20261204/`
- `controls-both.log`, `controls-both/` (incl. `selection/ui-controls-{1920x1080,1280x720}.json`)
- `controls-1920-run2.log`, `controls-1920-run2/`

## Residual risks and not verified

- **R4-3 was not reproduced before the fix in this environment.** I did not rerun the unfixed adapter on chromium-1223 here; R4 used chromium-1255. The fix is supported by the diagnosis and by three green 1920/1280 samples that wait for documented completion. It was not demonstrated as a before/after flip.
- **The new UC-07h/h2/i/i2 cases were not run against the unfixed UI** (`672143f1`) to show them failing there. R4's independent probes describe that failing behaviour.
- **A 503 on the unmark and a 503 on the compensating mark have no dedicated browser regression case.** Both now take the unknown-outcome lock path, which was checked by code reading only.
- **Other mutation paths still treat a mutation 503 as a known failure and show the read-only budget alert.** They are outside this task's scope and should get the same treatment:
  - `commands.js` queue steps and Spot Clear
  - Money mode
  - `time-history.js` skip
  - New woodland (`dialogs/woodland.js`, `tutorial/runner.js`)
  - the save dialogs
- **The `GET api/multi/view` used for the recovery check is a full view.** On a very large stand it could itself return 503. The recovery then falls back to the refusal reply, or locks if there is none. That is safe, but the player then has to re-read.
- **A lost transport reply on the Fell still only locks**, with no re-sync attempt (unchanged from R4).

## Path fence

The R4→R5 diff touches only:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/{api.js, commands.js, panels/fell-draft.js, map/view25d/adapter.js}`
- `Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs`
- this handoff

There are no C# changes. Nothing changed under `src/Core`, `src/Ui/*.cs`, `Assets`, `Packages`, `ProjectSettings` or `Docs/Project`. Nothing was merged.
