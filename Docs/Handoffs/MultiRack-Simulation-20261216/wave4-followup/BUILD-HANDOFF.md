# Wave 4 bounded follow-up

**Built, awaiting independent review. Not integrated.** All eight review items have code and passing evidence on the final code commit. One browser run was interrupted and later repeated. One narrow defect remains open, described under [Known defect](#known-defect).

| Revision | Git object |
| --- | --- |
| Feature branch | `feat/multi-2d-wave4-followup-20261216` |
| Base, `integration/2d-sim` | `927a5863589d37faa4ec0e7bf9e98c03d1811f65` |
| **Final code, 14 commits on the base** | `c48814652e03298fd9582cc4994e4eef1af9be2b` |

The commit holding this handoff changes only this file and the roadmap.

| Who | Did what |
| --- | --- |
| GPT-6.3 Astra (builder) | Wrote all the code and tests, and ran the builder runs below. Its provider connection failed twice, the second time before the documents were done |
| Coordinator | Ran the 16 browser runs the builder's matrix did not reach. Changed no code |
| Opus 5.5 (documents) | Wrote this handoff and the roadmap entry from the code and logs, and ran one small probe. Changed no code and repeated no test run |

Evidence is on the Files volume under `CCF/Verification/MultiRack-Wave4Followup-20261216/`, in `builder/`, `coordinator/` and `documents/`. The first two each have a `runs.tsv` with commit, start, exit and end, and a `drivers/` folder with the command, log and captures of every browser run. Log names below are relative to `builder/` unless stated.

The change touches the multi-area page, its tests and documents. It does not touch Unity, the simulation, the server, assets, packages or the save format.

## What changed

F-numbers are the findings in `../../MultiRack-Simulation-20261215/wave4-review-cleanup/REVIEW.md`. Page files are under `src/Ui/multi/`.

### F-01: quick Work Plan edits no longer cause refused reads

The page already sent edits one at a time. The refusals came from background reads, such as the plan projection and the pruning quote. They carried the old plan revision and could reach the server after the next edit.

The ordering is now controlled in `api.js`, with a small "page is idle" promise in `store.js`:

1. An edit marks the page busy at once, so a second edit cannot start.
2. Before it is sent, it waits for every earlier read to receive its response headers. The server has checked the read's revision by then. The reads still run side by side.
3. If reads are still waiting after **four seconds**, they are cancelled and the edit goes ahead. This works even if the browser ignores the cancellation.
4. A read asked for while the page is busy waits until the edit or whole queue has finished. It is then sent only if the woodland and plan revision are still the ones it was asked for, and commands are not locked. Otherwise it is dropped.
5. An edit is sent once, with its original revision, plan ID and execution key. It is never replayed.

This was chosen over a delay on the reads, which would only make the overlap rarer.

**Covered:** everything sent through `readOnlyPost`, plus competition, cell inspection, Scots pine detail and birch/alder detail. `readOnlyPost` carries the plan projection, pruning quote, tree history, Extend and Quick-Mark previews, candidates, the history timeline, the tutorial's history and competition reads, and now the background review preview. Tree detail and tree history had the same pattern and use the same mechanism.

**Limits:**

- **History drawer.** Opening a year reads `history/year` and `economy/history/year` directly through `jsonCall`. The server checks their revision, but they are not part of this ordering, so an overlapping edit could still refuse them. This is unchanged from the base and was not tested.
- **Save, Load and new woodland** also use `jsonCall` and do not wait for earlier reads.
- **Rack frame reads** (`GET stand`) are outside it too. The main frame read already discards a mismatched pair and tries again, up to three times.
- **Other tabs** are not coordinated. A request that has reached the server cannot be recalled.
- **A slow read** can hold an edit for up to four seconds.

**Evidence:** `reads.test.mjs` holds five reads and checks that the edit waits for all of them, then is sent once. A second case never answers a read and checks that the edit still completes. In the browser, `ordered-edits` holds the projection and quote, makes a second edit and releases them in reverse order. Every request returned 200, with two edits and one projection and one quote per revision.

### F-01: a lost click, found while testing (`c4881465`)

**How it was found.** On `5a7337fb`, `phase2b2b-ui` failed at 1280×720 with two other drivers running. It timed out waiting for "Re-applied LeaveAsDeadwood". The builder then added a check that holds two reads, presses a Work Plan button, and lets the reads finish before releasing it. On the `5a7337fb` page that failed with "read detached or moved the pressed disposition button" (`drivers/5a7337fb-pressed-probe.log`).

**Cause.** Each finished background read redraws the Work Plan, and the redraw replaced every pending-order button. If that happened between mouse down and mouse up, the browser had no button left to click. The probe proves this mechanism. That it also caused the `phase2b2b-ui` timeout is an inference, because that log records only the timeout.

**Fix.** `renderPlan` in `panels/work-plan.js` keeps the existing pending-order sections when the new ones are identical. Clicks are handled by the parent element, so kept buttons still work. The check is now the `click-across-repaint` step of the follow-up driver.

**Limit.** This protects the pending tree orders only. If any pending section really changes, all are replaced. The salvage and approved lists are still rebuilt on every redraw.

### F-02: the full-screen driver always exits

`tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs` waited for a reply to `Browser.close` that Chromium does not always send. It now fails outstanding calls when the socket closes and refuses to send on a closed one. It waits at most two seconds for `Browser.close`, then 800 ms for Chromium to exit, then kills the Chromium it started. The shared server wrapper already had an eight-second limit and is unchanged.

Chromium closed the socket without replying in four of the five ordinary runs on `c4881465`, and all five exited normally. With the close forced, a passing run exited 0 and a run with a deliberately broken gate exited 1.

One side effect: failing to delete the temporary browser profile now fails the run. It used to be ignored.

### F-03: Extend recovers by itself

In `panels/work-plan.js`, a reply for an older woodland state is dropped whether it was accepted or refused, and the latest state is read after the edit finishes. A newer source or rack choice also replaces an older reply. The player's rack choices survive, except racks that are no longer eligible. "Try again" appears only for a refusal of the current state, and that does not loop.

**Evidence:** `extend.test.mjs`, and the driver steps `latest-source`, `latest-racks`, `overtaken-refusal` and `current-refusal-no-loop`. Those steps cause exactly three deliberate 409 replies, and the driver fails on any other count.

### F-04: the Work Plan money check is back

`tests/ui-redesign/drive-ui-redesign.mjs` first checks the normal page, where Demo 1 hides money. It then changes one line of `store.js` in flight, in that browser page only, to enter Scenario 2. The product has no new switch. With money on it compares the visible cost, income, net, volume and minimum-fee note with the engine's quote. It repeats this after a disposition change, after removing an order and after approval, when the figures must stay frozen. With Money Off, all four figures must read "Not quoted" with no euro sign.

In these runs the minimum fee always applied. The "Minimum fee not applied" wording was not exercised.

### F-05 to F-08

| Item | Change | File |
| --- | --- | --- |
| F-05 | The mixed-forest slot must read "Different forest" and offer no Load | `tests/phase1-save-ui/drive.mjs` |
| F-06 | If a planting reply is replaced by a 503 size refusal, the order may already be committed. The queue now stops and locks until Re-read, and the competition target is kept. The earlier handoff's table has a row for this | `commands.js` |
| F-07 | F6 and Shift+F6 are left to the browser when neither side pane has anything to focus | `main.js` |
| F-08 | The Crop ring must be gold on at least 80% of sampled points, up from 70%. The runs measured 32 of 36 at 1920×1080 and 35 of 36 at 1280×720 | `tests/view25d-management-graphics/drive-mg.mjs` |

### Changes to existing tests

- **`wave4-cleanup.test.mjs`** lost about 118 lines because its fake server moved to `wave4-followup/competition-rig.mjs`, which both suites use. Three source-text checks were updated to match the new F6 and Extend code.
- **`ui-smoke-multiarea.sh`** now waits for the approval reads to finish before its two immediate Execute checks. The first check also confirms at the receipt that exactly one Execute was sent. The smoke test therefore no longer clicks Execute while those reads are running. The follow-up driver covers disposition edits during held reads, not Execute.

## Known defect

**A cancelled or dropped Work Plan projection can stay missing, even after Re-read.** The page remembers that the reading failed for that plan revision and does not ask again until the revision changes or the Work Plan is closed and reopened. The new ordering adds two ways to get there:

- the player makes an edit while a projection is being read, the projection is still unanswered four seconds later, and the server refuses the edit;
- a later planting order gets no reply and was not committed, after an earlier order in the same queue was.

The basal area figure is then unavailable. No order or saved data is affected. On `927a5863` the same probe shows the projection in both cases, so this is new behaviour. From the code, the pruning quote and tree history also keep a failed reading for the same revision. That was not probed.

The probe is module-level, not a browser run: `documents/probe-kept-read-failure.mjs`, with one log per commit beside it. It is reported for the reviewer and was not fixed, because this session could change documents only.

## Results on the final code (`c4881465`)

### Gates (builder)

| Gate | Result | Evidence |
| --- | --- | --- |
| Release and Debug builds | PASS, 0 warnings, 0 errors | `c4881465/build-*.log` |
| Module graph, default heap | PASS, 46 modules, acyclic, 1 module script | `c4881465/module-graph.log` |
| Opening contract | PASS, 145 checks | `c4881465/intro-contract.log` |
| Unit files | 72 of 72 exited 0 (68 existing, 4 new) | `c4881465/unit-summary.txt` |
| Multi-area smoke | PASS, 385 passed, 0 failed | `c4881465-smoke.log` |
| Reference DLL | Unchanged, SHA-256 starts `9a99f78131a3` | `c4881465/versions.log` |

### Browser drivers

"Checks" is the number of PASS lines per run. Every completed run exited 0 with no failed check.

| Driver | Size | Runs passed | Checks | Run by |
| --- | --- | --- | --- | --- |
| `wave4-followup` | 1920×1080 | 3 of 3 | 7 | Builder |
| `wave4-followup` | 1280×720 | 3 of 3 | 7 | Builder |
| `ui-redesign`, alone | 1920×1080 | 3 of 3 | 73 | Builder 2, coordinator 1 |
| `ui-redesign`, alone | 1280×720 | 3 of 4, 1 interrupted | 73 | Builder 1 and the interrupted run, coordinator 2 |
| `phase2b2b-ui`, alone | Both in each run | 5 of 5 | 32 + 32 | Coordinator |
| `phase2b2b-ui`, under load | Both in each run | 3 of 3 | 32 + 32 | Builder |
| `fullscreen-layout-ui` | Both in each run | 5 of 5 | 8 + 9 | Builder 3, coordinator 2 |
| `view25d-management-graphics` | 1920×1080 | 1 of 1 | 47 | Builder |
| `view25d-management-graphics` | 1280×720 | 1 of 1 | 46 | Builder |
| `map-first-lenses-ui` | Both in one run | 1 of 1 | 23 + 23 | Builder |
| `wave4-cleanup` | Both in one run | 1 of 1 | 6 + 6 | Coordinator |
| `wave4-stage1-fixes` | Both in one run | 1 of 1 | 9 + 9 | Coordinator |
| `phase2b2a-economy-ui` | Both in one run | 1 of 1 | 28 + 28 | Coordinator |
| `wave2a-panels` | Both in one run | 1 of 1 | 12 + 12 | Coordinator |
| `phase1-save-ui` | Mainly 1280×720 | 1 of 1 | 59 | Coordinator |
| `phase1-time-history-ui` | Mainly 1280×720 | 1 of 1 | 63 | Coordinator |

Where two numbers are given, 1920×1080 comes first.

- **`phase1-save-ui`** plays at 1280×720. At 1920×1080 it checks only that the Saved games dialog and the restored map fit.
- **`phase1-time-history-ui`** plays at 1280×720. At 1920×1080 it checks the page layout and the partial planting refusals.
- **`fullscreen-layout-ui`** runs its Demo 1 money-hiding gate (M1) at 1280×720 only.

**Load.** Each `phase2b2b-ui` load run had two other drivers beside it: full-screen, plus management graphics or lenses. Unit tests, a forced-close control or smoke also overlapped parts of them. The `wave4-followup` runs overlapped the Debug build, unit tests and forced-close controls. The coordinator's last eight runs went up to three at a time.

**Time from last gate to exit, `fullscreen-layout-ui`:** 0.968, 2.319, 0.470, 0.780 and 0.498 seconds.

## Failed and interrupted runs

| Run | Commit | What happened | Cause and action |
| --- | --- | --- | --- |
| `followup-1920x1080-1` | `421f6214` | Exit 1. The second projection was missing | Test fault. It sampled before the second edit was published. `896fd286` waits for the final revision |
| `896fd286-followup-1920x1080-1` | `896fd286` | Exit 1. Matched the word "refused" | Test fault. The word is in the permanent safeguard explanation. `68a65841` exempts that exact sentence and also rejects visible refusal codes |
| `68a65841-smoke` | `68a65841` | 384 passed, 1 failed (Z03) | A build running at the same time wrote 48 files in the lab. Later smoke runs had no build beside them |
| `2fa5eb0e-smoke` | `2fa5eb0e` | 383 passed, 2 failed (J16, J99) | The smoke test counted Execute requests while approval reads were still running, so Execute was correctly waiting. J99 only reports J16. `5a7337fb` changed the test as described above |
| `5a7337fb-phase2b2b-load-2` | `5a7337fb` | Exit 1. All 32 checks passed at 1920×1080, then it timed out at 1280×720 after 17 | Inferred to be the lost click, fixed in `c4881465` |
| `c4881465-redesign-1280x720-2` (builder) | `c4881465` | **Interrupted, not a pass** | Its process disappeared. The coordinator recorded 18:19:39 UTC. Cause unknown. The log stops at 18:19:23 after 24 passes and no failures, and `runs.tsv` has no row for it. The coordinator's full repeat passed |

No expected-409 limit was widened. After each fix, the affected series restarted on the new commit. Passing runs on the earlier commits are in `runs.tsv` and are not counted in the results above.

### Deliberate failures

| Run | Commit | Purpose | Result |
| --- | --- | --- | --- |
| `before-reads`, `before-extend`, `before-plant`, `before-focus` | `927a5863` | Show that the new unit tests fail on the base | All exited 1, with 5 of 5 cases failing |
| `drop-fail` | `de06e681` | Broken M1 gate plus a forced socket close | Exit 1, 1.237 s after the last gate |
| `5a7337fb-drop-fail` | `5a7337fb` | Same | Exit 1, 1.079 s |
| `c4881465-drop-fail` | `c4881465` | Same | Exit 1, 1.695 s |
| `5a7337fb-pressed-probe` | `5a7337fb` page with the new driver step | Show the lost click | Exit 1 |

The matching forced-close runs without the broken gate exited 0: 1.047 s on `de06e681`, 1.118 s on `5a7337fb` and 1.283 s on `c4881465`.

The early `after-*.log` files were recorded just before each item was committed, so `runs.tsv` labels them with the previous commit. Use `c4881465/units/` instead.

## Other drivers that send `Browser.close`

None of these was changed.

| File under `tests/` | Teardown |
| --- | --- |
| `view25d-assets/perf-view25d-assets.mjs` | **Waits without a limit.** It has the same hang risk F-02 had |
| `extend-treatment/edge-extend-treatment.mjs` | Two-second limit |
| `view25d-management-graphics/mg-cdp.mjs` | Two-second limit |
| `view25d-management-graphics/real-input-xdotool.mjs` | Two-second limit, in both places |
| `view25d-management-graphics/bidi-shim.mjs` | Translates the call to `browser.close`. It sets no limit itself |

`view25d-slice/drive-view25d-slice.mjs` and `view25d-assets/drive-view25d-assets.mjs` mention it only in a comment and stop Chromium with signals.

## Not tested

- Legacy browser drivers outside the table above were not run on this branch.
- History drawer reads overlapping an edit, and a click on Execute while approval reads are held.
- The four-second limit in a real browser. It is covered by unit test only.
- The 503 planting case in a real browser. It is covered by unit test only.
- Two tabs, other browsers, touch input and Windows.
- Unity. Nothing in this change uses it.

## Remaining risks

- The known defect above.
- A page on a slow connection can feel stuck for up to four seconds after an edit.
- A click can still be lost if the pending orders really change under the pointer, or on a list that is rebuilt on every redraw.

## Files

Page code: `api.js`, `commands.js`, `main.js`, `store.js`, `panels/time-history.js`, `panels/work-plan.js`.

Tests: the five existing files named above and `wave4-cleanup/wave4-cleanup.test.mjs`. New in `tests/wave4-followup/`: `drive-wave4-followup.mjs`, `competition-rig.mjs`, and `reads`, `extend`, `plant` and `focus` `.test.mjs`.

Documents: this file, the roadmap and one table row in the earlier `wave4-review-cleanup/BUILD-HANDOFF.md`.

## Reproduction

Run from `Tools/MultiRackSitkaP1Lab` on Linux. Use a fresh external output folder for each run. The browser drivers use Chromium with ANGLE GL. The two Playwright drivers use the existing runtime through `PLAYWRIGHT_MODULE`. Set `DOTNET` and `CHROMIUM` to the installed executables and `UI_DLL` to the absolute path of the Release UI DLL.

Finish both builds before starting smoke. Keep the entire lab unchanged until smoke exits. Z03 checks timestamps and sizes, including generated files. During the first smoke on `68a65841`, a concurrent build wrote 48 files in the two projects' bin and obj directories. Z03 failed, Z04 passed and the total was 384 passed and 1 failed. See `68a65841-smoke.log` and `smoke-overlap.log`.

```bash
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/intro-three-page/check-intro-contract.mjs
find tests -type f \( -name '*.test.mjs' -o -name 'test-*.mjs' \) | sort |
  while read -r file; do MG_UNITS_VERBOSE=1 node "$file" || exit 1; done
bash tests/ui-smoke-multiarea.sh "$OUT/smoke"
```

Browser drivers, with `SIZE` set to `1920x1080` or `1280x720`. Run `ui-redesign` alone. The complete matrix is in `builder/matrix.sh` in the evidence folder.

```bash
node tests/wave4-followup/drive-wave4-followup.mjs "$OUT/followup" "$SIZE"
node tests/ui-redesign/drive-ui-redesign.mjs --viewport "$SIZE" --out "$OUT/redesign"
node tests/view25d-management-graphics/drive-mg.mjs --viewport "$SIZE" --save-screenshots 1 --out "$OUT/mg"
node tests/phase2b2b-ui/drive-phase2b2b.mjs --out "$OUT/phase2b2b"
node tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs --out "$OUT/fullscreen"
```

## Repair 1

Review F-01 reproduced on `0cc7ff13`. The pending order handler called `run()` while busy, so it silently lost clicks. Code `0047f7a2c263502d0ca4c802097b17351d0d95c8` uses the proposed handler unchanged. Waiting clicks take turns after `whenIdle()`, recheck the woodland and control, then build the current fence. Removed or already selected actions are skipped. Approve and Execute still do not queue.

Logs and `runs.tsv` are under `CCF/Verification/MultiRack-Wave4Followup-20261216/repair-01/` on Files.

| Run | Result |
| --- | --- |
| `before-build.log`, `build-release.log` | Both Release builds passed with 0 warnings and 0 errors |
| `before-1280x720.log` | Expected failure, the only failed run. Only trees 1 and 2 of 4 were sent. The driver checks tree IDs in order at idle so the failure identifies the missing clicks directly |
| `after-1920x1080.log`, `after-1280x720.log` | Both full follow-up runs passed. Each sent trees 1–4 once in order at revisions 8–11, all HTTP 200. Double-clicking Remove sent one `pending/remove` at revision 12, HTTP 200, with no visible refusal |
| `extend.log`, `focus.log`, `plant.log`, `reads.log`, `wave4-cleanup.log` | Passed 1/1, 1/1, 1/1, 2/2 and 21/21 respectively |

The coordinator runs the full regression separately. Review findings F-02 through F-06 remain open follow-ups.

## Repair 2

Coordinator run `fullscreen-1` on `bf46f9ce` failed G5 at 1280×720 with zero competitor labels. Adding orders cleared the list while the new reading loaded. The driver sampled it after 500 ms, before the reply arrived.

Test commit `cec8adb5` waits for an idle page, the selected tree’s report and competitor rows with the loading message gone. A missing reading still times out after 30 seconds. G5 thresholds are unchanged.

With the competition reply delayed by 1.5 seconds, G5 failed with zero labels before the fix and passed with five after it at both 1920×1080 and 1280×720. The normal driver also passed with five at both sizes. See `before.log`, `after.log` and `real.log` under `CCF/Verification/MultiRack-Wave4Followup-20261216/repair-02/` on Files.
