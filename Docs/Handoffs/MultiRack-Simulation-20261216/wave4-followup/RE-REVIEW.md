# Independent re-review: Wave 4 follow-up repairs

**Both repairs work, and the previous must-fix finding F-01 is resolved.** Rapid Work Plan clicks are now kept, sent once each, in order, with the current fence.

The first repair also adds one new minor fault, R-01. A waiting Work Plan click can make a two-step action, such as Undo of several trees, lose its second step without a message. I do not consider it blocking. A two-line fix for the two cases I reproduced passed my tests and should go into the next pass.

| Revision | Git object |
| --- | --- |
| **Reviewed** | `7b398c97b344f7810d70dbb543a5dafb56831107` |
| Previous review commit (before the repairs) | `0cc7ff1376d0bd0a882e56d778509aee77a5746d` |
| Base of the whole follow-up | `927a5863589d37faa4ec0e7bf9e98c03d1811f65` |

Reviewer: Anthropic, Claude Opus 5.5 (`claude-opus-5-5`). I wrote none of this code and changed no product code or tests. The earlier `REVIEW.md` is unchanged.

## Verdict per audit item

| # | Item | Verdict |
| --- | --- | --- |
| 1 | Repair 1, rapid Work Plan clicks (`0047f7a2`) | **PASS**, with one minor regression (R-01) and two nits (R-02, R-03) |
| 2 | Repair 2, full-screen driver G5 wait (`cec8adb5`) | **PASS** |
| 3 | Four main items and four nits still intact | **PASS** |
| 4 | Scope | **PASS** |

### 1. Repair 1: clicks made while an edit is saving

I tested with my own probe, using real pointer clicks at both screen sizes. The same probe ran against a build of `0cc7ff13` for comparison.

| Case | Reviewed revision, both sizes | Before the repair |
| --- | --- | --- |
| 12 clicks with no gap | 12 sent, in order, all HTTP 200 | 1 sent |
| 12 clicks, 80 ms apart | 12 sent | 4 or 5 sent |
| 12 clicks, 300 ms apart | 12 sent | 7 sent at 1920x1080, 12 at 1280x720 |
| 6 clicks during a 2 s save | 6 sent | 1 sent |
| Different choices on the **same** tree, 5 sequences | The last choice always wins on the server and on screen | Only the first click applied (1280x720) |
| Double-click on a choice or on Remove | One request | One request |
| Click on a tree whose removal is waiting | Dropped, because the control is gone | Dropped |
| First edit refused because another client changed the plan | The next click goes out with the new revision and is accepted | Lost |
| First edit gets no reply, or a 503 | Page locks. Nothing more is sent. The alert says "Not sent" | Page locks, no word about the later clicks |
| Approve clicked while edits are saving | Not queued, not sent | Same |
| Approve clicked repeatedly during four waiting edits | Accepted only after all four edits. The approved plan holds all four choices | One edit, then Approve |
| Edit clicked while Approve is in flight | Dropped, because the plan is now locked | Same |
| Enter key on a second control while saving | Sent | Lost |

Revisions rose by exactly one per accepted edit in every sequence. After a burst, a refusal or a duplicate click, the basal area projection and the pruning quote were both current, with one read of each at the final revision.

**Execute** has its own handler and does not use the new waiting code (`commands.js:1202`). I confirmed that by reading and did not click it during a save. Execute cannot be reached while draft edits are waiting, because the plan is not yet approved.

By reading: waiting clicks keep their order because each one takes the busy state before the next can check it, with no gap in which Approve could get in. A lock is set before any waiting click wakes.

### 2. Repair 2: the G5 wait

The wait fixes a race in the test and does not hide a product fault. The G5 thresholds are unchanged. The wait needs an idle page, the report for the selected tree, at least one competitor row and no loading message.

I reproduced it with my own altered copies of the driver, kept outside the repository:

| Competition reply | Old driver | Repaired driver |
| --- | --- | --- |
| Delayed by 1.5 s | G5 fails at both sizes with 0 labels, exit 1 | G5 passes at both sizes with 5 labels, exit 0 |
| Broken (HTTP 500) | Not run | Fails at both sizes after the 30 s limit, exit 1 |

A slow reading, under 30 s, no longer fails G5. The old 500 ms pause was never a stated speed limit, so no agreed check was lost.

### 3. Earlier items

Only `main.js`, the full-screen driver and the follow-up driver differ between the previously reviewed code (`c4881465`) and this revision. Everything else is byte-identical.

| Item | Evidence at `7b398c97` |
| --- | --- |
| Work Plan ordering | `ordered-edits` and `click-across-repaint` pass at both sizes. `reads.test.mjs` 2 of 2 |
| Full-screen driver exit | Three runs back to back, exit 0, no process left. In my altered passing run it exited about 0.2 s after the last gate. Failing runs exit 1 and also leave nothing |
| Extend auto-refresh | Four driver steps pass at both sizes, with exactly three deliberate 409 replies |
| Money display | 73 of 73 at both sizes. Cost, income, net, volume and fee note match the engine, change after an edit, and stay frozen after approval. Money Off reads "Not quoted" |
| F-05 mixed-forest save check | Only "Different forest" with no Load is accepted (`phase1-save-ui/drive.mjs:608`). Read, not run |
| F-06 oversized planting reply | Locks until Re-read (`commands.js:126`). `plant.test.mjs` passes |
| F-07 F6 left to the browser | `main.js:1410`. `focus.test.mjs` and `browser-keeps-F6` pass |
| F-08 gold ring threshold | Back to 0.8 (`drive-mg.mjs:304`). Read, not run |

### 4. Scope

- Nothing changed under `src/Core`, `tests/Core.Tests`, `src/Ui/wwwroot`, `Assets`, `Packages`, `ProjectSettings` or `Docs/Project`.
- No `geometry.js`, C#, project file, HTML, CSS or binary change. No merge commits.
- The reference DLL still has SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- Unusual: see R-05.

## Findings

Line numbers are at `7b398c97`. Page files are under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

| ID | Severity | Blocking? | Summary |
| --- | --- | --- | --- |
| R-01 | Minor, **new with Repair 1** | No, fix next | A waiting click can silently cancel the second step of a two-step action |
| R-02 | Nit, new with Repair 1 | No | A refusal alert disappears when the next waiting edit succeeds |
| R-03 | Nit, new with Repair 1 | No | A click waiting across a Money mode switch is sent to the old session and refused |
| R-04 | Nit, already there | No | Remove in the windthrow salvage list still ignores clicks while saving |
| R-05 | Nit, documents | No | The earlier `REVIEW.md` contains an absolute mount path with a username |

### R-01 (minor): a waiting click can cancel the second step of a two-step action

**Where:** the wait at `main.js:4089`, together with `main.js:3552` (Undo of several trees) and `main.js:2884` (Remove Fell Mark & Set as Crop Tree).

**What happens:** these actions send one command, wait for it, then send another. A Work Plan click made during the first command now wakes first and takes the busy state. The second command then finds the page busy, and `run()` returns without a message (`api.js:836`).

| Reproduced at both sizes | Before the repair | Now |
| --- | --- | --- |
| Add two trees, press Z, click Deadwood on another tree while the first removal saves | Both trees taken out | **One tree stays pending to fell.** No message |
| Choose "Remove Fell Mark & Set as Crop Tree", then click Deadwood on another tree while it saves | Crop mark set | **Fell order removed, Crop mark never sent.** No message |

I delayed the first request by 0.4 or 0.6 s to hit the window reliably. In normal play the window is the save time of that first command. The earlier review measured about 0.5 s on a small woodland and 2.7 s on a large one.

**Why it does not block.** It needs two unrelated actions within that window. Nothing is cut, the Work Plan and the map show the true state, and the player can correct it before Approve. The fault it replaces lost 7 to 11 of 12 fast clicks in ordinary use.

**Fix, tested in a separate copy.** Wait for the page before the second step:

- In `applyUndoStep`, as the first line inside `for (const treeId of step.treeIds) {`.
- In `removeFellThenCrop`, directly before `const now = itemOf(areaId, treeId);`.

```js
while (state.busy) await whenIdle();
```

With these two lines my full probe passed 28 of 28 and the follow-up driver 9 of 9, both at 1280x720. By reading, `restorePendingFell` (`commands.js:767`) and the step before it at `main.js:3542` have the same gap and need the same wait. I did not test those. `restorePendingFell` at least tells the player what it could not put back. Add both reproduced cases to the follow-up driver.

### R-02 (nit): the refusal alert is replaced

If the first edit is refused and a waiting edit then succeeds, `run()` clears the refusal alert (`api.js:847`). The button still shows the true choice, and the refusal was announced. When the page locks with several clicks waiting, the final alert names only the last one as "Not sent".

### R-03 (nit): switching Money mode while a click waits

`onEconomyToggleConfirmed` (`commands.js:915`) releases busy before it shows the new woodland. A waiting click therefore still sees the old session and sends one command with the old fence. The server refused it, nothing changed, and the player saw "Refused". By reading, this also makes the page skip its own reset for the new session. The Money button is hidden in Demo 1, and I called the confirmed action directly instead of using the dialog. Other new-woodland and load actions also release early, but a dialog covers the Work Plan while they run. Fix: keep busy until the new frame is shown, as `run()` does.

### R-04 (nit): windthrow salvage list

`main.js:3912` calls `setSalvage` without the wait, so Remove there is still ignored while another edit saves. Found by reading. It is outside Repair 1's stated scope.

### R-05 (nit): private path in an existing document

The evidence line near the end of `REVIEW.md` gives an absolute mount path that includes a username. I left the file alone as instructed. It should be changed to "external evidence folder" in a separate documents pass.

## Deferred from the previous review

None is blocking, and the repairs do not make any of them worse. They remain for a separate pass.

| ID | Follow-up |
| --- | --- |
| F-02 | A cancelled reading is remembered as failed, and Re-read does not bring it back |
| F-03 | `CURRENT_PLAN_READS` waits do nothing in the two Playwright drivers |
| F-04 | Queue Spot Clear does not lock after an oversized reply |
| F-05 | History year reads are outside the new ordering |
| F-06 | Two other drivers have weak browser cleanup |

These F-numbers are from `REVIEW.md` in this folder, not the four nits in section 3.

## Commands and results

Run on Linux from `Tools/MultiRackSitkaP1Lab` with `NODE_OPTIONS=--no-warnings CCF_ANGLE=gl`, .NET SDK 8.0.134, Node 22.22.1, Playwright 1.66.0 and Chromium 160.0.8195.19. Earlier evidence used Chromium 156.

**Every required check passed on its first run, with no retries.**

| Check | Result |
| --- | --- |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs`, default heap | PASS, 46 modules, 1 module script |
| All `*.test.mjs` and `test-*.mjs` files | 72 of 72 exit 0. One case in `wave3.test.mjs` skips itself |
| `node tests/intro-three-page/check-intro-contract.mjs` | 145 checks, 0 failed |
| `drive-wave4-followup.mjs`, 1920x1080 and 1280x720 | 9 of 9 each, exit 0 |
| `drive-fullscreen-layout.mjs`, three runs back to back | 17 of 17 each, exit 0, 100 to 106 s, no process left |
| `drive-ui-redesign.mjs`, 1920x1080 and 1280x720, alone | 73 of 73 each, exit 0 |
| Console and page errors, horizontal overflow | None unexpected and no overflow, at both sizes, in the drivers and my probe |
| `git diff --check 927a5863 7b398c97` | clean |
| `.p0ref` hash | unchanged |

### Reviewer probes

Each size has 14 scenarios and 14 page checks.

| Build | 1920x1080 | 1280x720 |
| --- | --- | --- |
| Reviewed revision | 26 pass, 2 fail (both R-01) | 26 pass, 2 fail (both R-01) |
| Before the repairs | 16 pass, 12 fail | 18 pass, 10 fail |
| Reviewed revision plus the two-line fix | Not run | 28 pass |
| Reviewed revision, readings after queued edits | 6 pass | 6 pass |

The builder's new driver step, run against the build from before the repairs, fails as it should: only trees 1 and 2 of 4 were sent.

### Failed and repeated runs

| Run | What happened |
| --- | --- |
| First trial of my probe | Failed in every scenario from a mistake in the probe's fetch wrapper. Fixed and run again |
| First trial of the session case | The probe asked for the Money mode already in use, so no switch happened. Fixed and run again |
| First build of the comparison copy | Failed because I had copied only the lab folder. A full copy built cleanly |
| Comparison build at 1920x1080 | Two of the 12 failures are timeouts in my probe, one click and one screenshot, not product results. Other work was using the machine. I did not repeat them |

No failure was caused by the newer Chromium. My probe trials overlapped some of the unit files, but no browser driver.

## Not tested

- `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, the full `2d-gate.sh`, the smoke test, `pack-trees.py` and Unity.
- `phase1-save-ui`, `view25d-management-graphics`, `phase2b2b-ui` and the other drivers not listed above. F-05 and F-08 were checked by reading.
- A real large woodland. I used a 2 s delayed reply on a five-rack preset instead.
- Waiting clicks on executor, Prune, undergrowth and planting controls. They use the same handler.
- A real browser run of F-06, two open tabs, touch input, other browsers and Windows.

Logs, screenshots, probes and the comparison builds are in the external evidence folder for this re-review.

INTEGRATION DECISION: APPROVE WITH NITS
