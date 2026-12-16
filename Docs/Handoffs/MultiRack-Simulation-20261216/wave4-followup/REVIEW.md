# Independent review: Wave 4 bounded follow-up

**One change is needed before combining: F-01.** Seven of the eight review items are closed. The read and edit ordering works and I found no deadlock. But a click on a pending order is silently ignored while another edit is saving, and the new ordering lengthens that window when a read stalls. The scope says such an edit must never be silently dropped. The fix is about ten lines in one click handler.

| Revision | Git object |
| --- | --- |
| Reviewed head | `ad048312d788e091ef82d382a5a0af03961087bb` |
| Code under test | `c48814652e03298fd9582cc4994e4eef1af9be2b` |
| Base | `927a5863589d37faa4ec0e7bf9e98c03d1811f65` |

Reviewer: Anthropic, Claude Opus 5.5 (`claude-opus-5-5`). I wrote none of this code and changed no product code or tests.

## Acceptance criteria

| # | Criterion | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Guardrails | PASS | No forbidden path, `.cs` or save-format change. `multi.html` has 0 inline styles and 1 script. No names or host paths in added lines. `.p0ref` hash still starts `9a99f78131a3` |
| 2 | F-01 rapid edits | **FAIL** | No transient refusal in the ordered cases, and no flaky check in any first run. Clicks made while an edit saves are lost: finding F-01 |
| 3 | F-02 full-screen driver exit | PASS | 3 of 3 normal runs. Forced socket close and forced silence both exit 0 on pass and 1 on a failed check, within about 3 s, with no process or profile left by my runs |
| 4 | F-03 Extend | PASS | Follow-up driver 6 of 6. Screenshots show current Target Cards with no "Try again" after an overtaken refusal, and the message with "Try again" after a real one. Rack choices survive (unit test) |
| 5 | F-04 money check | PASS | Both sizes. Cost, income, net, volume and the fee note match the engine, and change after a disposition change and a removal. Money Off shows "Not quoted". Demo 1 still hides money. Screenshots viewed |
| 6 | F-05 to F-08 nits | PASS | Diff read for all four. New `plant` and `focus` tests fail on the base. Crop rings 32 of 36 and 35 of 36 against the restored 0.8 threshold |

## Findings

| ID | Severity | Before combining? | Summary |
| --- | --- | --- | --- |
| F-01 | Major | **Must fix** | A click on a pending order is silently dropped while another edit is saving |
| F-02 | Minor | Follow-up | A cancelled reading is remembered as failed, and Re-read does not bring it back (the handoff's known defect) |
| F-03 | Minor | Follow-up | `CURRENT_PLAN_READS` waits do nothing in the two Playwright drivers |
| F-04 | Minor, already on the base | Follow-up | Queue Spot Clear does not lock after an oversized reply |
| F-05 | Nit, already on the base | Follow-up | History year reads are outside the new ordering |
| F-06 | Nit, already on the base | Follow-up | Two other drivers have weak browser cleanup |

### F-01 (major, must fix): clicks are dropped while an edit saves

**Where:** `src/Ui/multi/main.js:4082`, the `#pending-areas` click handler. It calls `run()`, which returns without a message when `state.busy` is true (`src/Ui/multi/api.js:836`).

**What happens:** the player clicks Deadwood on one tree, then on another before the first is saved. The second click does nothing and shows no message. They can then approve and execute a plan with the wrong choice for that tree.

| Measurement | Candidate | Base |
| --- | --- | --- |
| Clicks 80 ms apart, no effect | 9 of 16 | 10 of 16 |
| Clicks 300 ms apart, no effect | 6 of 16 | 4 of 16 |
| Clicks 500 or 900 ms apart, no effect | 0 of 32 | 0 of 32 |
| Page busy per edit, small stand, median | 541 ms | 544 ms |
| Page busy per edit, 120 m five-rack stand, median | 2671 ms | 2580 ms |
| Module probe: three edits 300 ms apart during a stuck read | 1 sent | 3 sent |
| Browser: third click during a stalled read | lost | applied |

The ordinary loss is not new, and its rate is about the same as on the base. The last two rows are a regression: an edit waiting for a read now keeps the page busy for up to 4 s, so later clicks are dropped. On the large stand any click within roughly two to three seconds of an edit is exposed. That last point is inferred from the busy time; I did not count clicks there.

The scope says an edit made while a read is in flight "must be sent exactly once, with the current fence, and never silently dropped". The handoff does not list this limit.

**Smallest fix.** Add `whenIdle` to the `./store.js` import at `main.js:30`. Then make the handler `async` and insert this block before `const dispBtn`:

```js
    byId('pending-areas').addEventListener('click', async (event) => {
      const button = event.target.closest('button');
      // A click made while another edit is saving waits its turn. It is dropped only if the woodland changed
      // or the same control is no longer offered (for example a double-click on Remove).
      if (button && state.busy) {
        const session = state.view?.sessionId;
        const same = JSON.stringify(button.dataset);
        while (state.busy) await whenIdle();
        const now = [...byId('pending-areas').querySelectorAll('button')].find(b => JSON.stringify(b.dataset) === same);
        if (state.view?.sessionId !== session || !now || now.getAttribute('aria-pressed') === 'true') return;
      }
      const dispBtn = event.target.closest('[data-disposition-value]');
```

The rest of the handler stays as it is. Each command builds its fence when it is called, so a waiting click uses the current one. `run()` sets busy synchronously, so waiting clicks go out one at a time, in order. Do not make `run()` itself wait: its callers have already built their fence, and Approve and Execute must not queue.

I have not run this fix.

**Test that proves it.** Add this to `tests/wave4-followup/drive-wave4-followup.mjs` after `click-across-repaint`:

```js
    const sell = i => page.locator('[data-disposition-tree="' + trees[i] + '"][data-disposition-value="SellAndExtract"]');
    const edits = () => page.evaluate(path => probe.requests.filter(r => r.route === path), edit);
    const before = (await edits()).length;
    await hold([projection]);
    await sell(0).click();
    await held();
    for (const i of [1, 2, 3]) await sell(i).click();   // 1 waits for the read; 2 and 3 arrive while it waits
    assert.equal((await edits()).length, before + 1);
    await release(0);
    for (const i of [0, 1, 2, 3]) await page.waitForSelector(
      '[data-disposition-tree="' + trees[i] + '"][data-disposition-value="SellAndExtract"][aria-pressed="true"]');
    await page.waitForFunction(() => !probe.store.state.busy);
    const sent = (await edits()).slice(before);
    assert.deepEqual(sent.map(r => r.status), [200, 200, 200, 200]);
    assert.deepEqual(sent.map(r => r.rev - sent[0].rev), [0, 1, 2, 3]);
    await check('clicks-while-saving');
```

On `c4881465` it should time out waiting for tree 2. Also double-click one Remove button and confirm that one `pending/remove` is sent and no refusal appears. Then rerun the follow-up driver and `phase2b2b-ui` at both sizes, `ui-redesign` at both sizes, the smoke test and the unit files.

### F-02 (minor, follow-up): a cancelled reading stays missing after Re-read

**Where:** `panels/work-plan.js:209` (projection) and `:242` (pruning quote). `panels/inspector.js` caches tree history, Scots pine and birch or alder failures the same way (about lines 284, 388 and 448).

**Reproduced in Chromium at both sizes.** I stalled the projection and quote for 6 s and made an edit the server refused. The edit returned after 4.6 to 4.8 s. Both figures then stayed unavailable, including after Re-read. Closing and reopening the Work Plan restored the projection but **not the pruning quote**. The next accepted edit restored both. The base shows both readings in this case, so it is a regression.

**Why it does not block.** It needs a read slower than 4 s and an edit that leaves the revision unchanged. The slowest server read I measured was 718 ms, on the 120 m five-rack stand. It affects display only, and the panel says the figure is not current.

**Fix.** At the start of `rereadBody` in `commands.js:1340`, forget the failed marks:

```js
    state.planProjectionFailedKey = null;
    state.batchPruneQuote = null;
    state.treeHistory = null;
```

The pine and birch caches need the same. A cleaner later change is to treat a superseded or timed-out read as "not read" instead of failed. Test: repeat the stalled case, click Re-read, and expect both figures. I have not run this fix.

### F-03 (minor, follow-up): some test waits do nothing

**Where:** `tests/shared/direct-execute.mjs:27`, used through `page.waitForFunction(CURRENT_PLAN_READS)` in `ui-redesign` (10 places) and `wave4-followup` (2 places). Four of these are new in this change.

The predicate is async, and this Playwright version treats the returned promise as true without awaiting it. A direct check with `(async () => false)()` resolved at once. In my 1280x720 `ui-redesign` run, the `R4-c-money` step read the panel while it still said "Reading the server projection…".

**Effect:** no result in this review is invalid. The money figures come from the committed view, and the follow-up driver has a correct second wait. The waits before Approve and Execute in `ui-redesign` give no protection, so they could hide or cause a flake later. The tutorial drivers await the value properly.

**Fix:** poll with `page.evaluate(CURRENT_PLAN_READS)`, which does await, through one shared helper. `drive-ui-redesign.mjs` also passes async functions at lines 178, 188, 492, 936 and 1022.

### F-04 (minor, already on the base): Queue Spot Clear after an oversized reply

**Where:** `commands.js:217`. A 503 size refusal can replace the reply to an order that was saved. `run()` and the new `onPlantQueue` code lock the page until Re-read. `onSpotQueue` only shows the size message, so the player could queue the same order again. Use `lockCommands` with `mutationBudgetDetail('Queue Spot Clear')`, as `onPlantQueue` does. Found by reading, not run.

### F-05 (nit, already on the base): History year reads

**Where:** `panels/time-history.js:829`. An edit that overtakes a year read gives a 409 in the browser console. No error is shown, the page does not lock, and the base does the same.

### F-06 (nit, already on the base): cleanup in two other drivers

- `tests/phase2b2b-ui/drive-phase2b2b.mjs:609` can leave its browser profile in the temporary folder. One of my three runs did.
- `tests/view25d-assets/perf-view25d-assets.mjs:146` still waits on `Browser.close` with no limit. The handoff lists it.

## Scrutiny points

| Question | Answer |
| --- | --- |
| Can anything wait forever or deadlock? | Not found, by probe or by reading. Covered: a stuck read, headers without a body, a lock, a session change, nested busy, a failed edit, and ten reads at once |
| Can a read act on an old session? | No. After a new woodland, the waiting read is dropped and the new projection is current |
| Do any fenced reads bypass the ordering? | History year reads (F-05). A competition read waiting on Skip to Review can also get a 409, as on the base, with nothing shown to the player |
| Is repaint reuse safe? | Yes by reading: the kept sections hold only buttons, and clicks are handled by the parent |
| Is the new 503 lock right? | Yes. The order may have been saved, so the outcome is unknown |
| Were tests weakened? | No. The 125 lines moved to `competition-rig.mjs` unchanged apart from a new failure type, and the 13 queue cases remain |
| Do the smoke waits hide a product problem? | Not for Execute. Clicked twice while a read was held, it sent nothing until release, then one request and one event. It announced "Still waiting…" |
| Do the new tests fail on the base? | Yes, all four files, for the expected reasons |
| Is the mechanism larger than needed? | No |

## Commands and results

Run from `Tools/MultiRackSitkaP1Lab` with `NODE_OPTIONS=--no-warnings CCF_ANGLE=gl`, .NET 8.0.133, Node 26.15.0 and Chromium 156. At most three drivers ran at once, and `ui-redesign` ran alone.

| Check | Result |
| --- | --- |
| Release and Debug builds | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 46 modules, 1 module script |
| `node tests/intro-three-page/check-intro-contract.mjs` | 145 checks, 0 failed |
| Every `*.test.mjs` and `test-*.mjs` file | 72 of 72 exit 0 |
| `tests/ui-smoke-multiarea.sh` | 385 passed, 0 failed, **on the third start** |
| `git diff --check` | clean |

**The two earlier smoke starts failed because of my setup, not the product.** The first stopped because there was no Debug build. The second gave 380 passed and 10 failed, all "still running 15 s after SIGINT", because my launcher made its child processes ignore that signal.

### Browser drivers

Every run passed the first time with exit 0.

| Driver | 1920x1080 | 1280x720 | Checks |
| --- | --- | --- | --- |
| `wave4-followup` | 3 of 3 | 3 of 3 | 7 per run |
| `phase2b2b-ui` | 3 of 3 | 3 of 3 | 64 per run, both sizes together |
| `fullscreen-layout-ui` | 3 of 3 | 3 of 3 | 17 per run, both sizes together |
| `ui-redesign` | 1 of 1 | 1 of 1 | 73 per size |
| `view25d-management-graphics` | 1 of 1 | 1 of 1 | 47 and 46 |
| `wave4-cleanup` | 1 of 1 | 1 of 1 | 12, both sizes together |
| `wave4-stage1-fixes` | 1 of 1 | 1 of 1 | 18, both sizes together |

### Corrected measurement

My first burst probes used the faulty wait described in F-03 and overstated the loss at 500 ms. I fixed the probe and measured again on both builds. The F-01 click counts come from the corrected run.

## Not tested

- The proposed fixes for F-01, F-02 and F-04.
- Clicks on the salvage and approved lists during a redraw. By reading, those lists are still rebuilt on every redraw.
- Counted click loss on the large stand.
- The failed-reading cache for tree history, pine and birch in a browser.
- The other legacy drivers the builder ran. They were not in my required list.

Logs, commands, screenshots and probes are in `/media/jer/Files/CCF/Verification/MultiRack-Wave4Followup-20261216/reviewer/`. `runs.tsv` lists the builds, unit files, smoke and driver runs. The probe logs are in `probes/`.

INTEGRATION DECISION: NEEDS CHANGES
