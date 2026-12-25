# Sub-Job 2B independent review of Repair 1

Reviewed `766b775eb1c6a4c0042269d0ceb3a5f4b7758813` against first review target `0cd14b8beb17c3081f74c23f5a04b133bebb9e0e`. Only the handoff and two screenshots changed after tested code `141cb93e6ca79fdb5e3250272916fbf1fdd4737a`. All 36 changed files since `374232c54519220694cef5a5a32677eb6c6ea45c` are within scope. All nine commits carry Executed-By. Git diff checks passed. I found no new simulation maths, inline style attributes, naming, path or racks terminology violations in the repair.

## Blocking findings

### B1 — Empty source fixed. A valid sample can still lead to disabled Apply

The original empty Rack 1 reproduction now works through Year 4. Back to the woodland and legacy progress on the Extend step both retain the manual route. Adding and removing a rival switches the card. Approval, reload while approved, Edit plan, execution and aging the sample by one year also switch the card as intended.

At both sizes, finish the halves empty as in `empty`, protect R2-13, retain R1-99 and queue its first rival R1-93. Open Extend. It offers one Crop Tree and one removal. Remove R1-93 from the plan, queue it again, retain R2-1 as a Crop Tree by hand and reopen Extend. Rack 2 is comparable but the preview now shows **0 Crop, 0 Habitat, 0 to fell**. Apply is disabled. The main card still says to apply. Approving Rack 1 and choosing Edit plan, or executing that plan within the year, gives the same result. Reproduced with current and legacy progress.

`runner.js` lines 1452–1453 test approval and presence of source felling. Neither establishes that the preview offers removals. When it offers none, put the manual Rack 2 felling route on the main card. No engine calculation is needed. This is separate from the accepted HTTP 409 for deliberately opening Extend with no source.

### B1 follow-up — Removing the last order strands the execution card

On the manual route queue a single Rack 2 removal. Once Review, Approve & Execute appears, select that tree, remove it from the Fell plan and open Work Plan. The card still instructs approval and execution with zero orders. Both controls are hidden and there is no recovery cue. This follows the card’s own advice to take out unwanted orders. Re-adding a Rack 2 order manually restores progress.

The one-way transition in `01-reading-releasing.js` lines 301–317 accepts a queued order but later requires an executed Rack 2 removal. Provide recovery instructions when that order disappears before execution. No loss of saved data observed.

### B2 — Off-screen fault fixed. Invisible Snapshot still passes

Replace only the injected stylesheet declaration in the browser route with `#pane-history { filter: opacity(0) !important; }`. The heading and chart retain layout and hit targets while the entire Results content disappears. At both sizes `snapshotOnScreen` and the heading cue returned true on opening and reopening. The rendered inspector was blank. This is a false pass in a required check, with no evidence of an invisible Snapshot in the unmodified app.

`tests/shared/on-screen.mjs` lines 15–24 check visibility, geometry and hit testing. Chromium’s visibility check misses this ancestor filter. Add a negative control for the transparent pane and verify rendered content or reject a fully transparent ancestor filter.

## Independent checks

- Release UI build with SDK 8.0.133 passed with 0 warnings and 0 errors. Pinned core SHA-256 matched before and after. Module graph passed with 55 reachable modules, no cycles and one module script. Node 22 pacing tests passed 21/21.
- Chromium and Playwright 1.66.1, GL, fresh servers, 180-second limit per run. Counts below are per size at 1280×720 and 1920×1080.
- Stock `empty` passed 41/41 with zero errors. Stock `few offscreen` passed 40 and failed exactly the four expected visibility checks. Normal Extend applied without inspection, the older History position migrated, and the guide reached History at Year 8.
- In-memory variations of `nearby` used the actual rival and the premarked Rack 2 described above. Legacy progress gave 37 passes and 3 failures. Current progress gave 36 passes and 3 failures. All three failures were the disabled Apply cases above. Both routes recovered manually with zero console, page or HTTP errors. The two initial legacy runs shared a console log destination, so I repeated the diagnostics with separate logs and checked the separate card records.
- With the transparent filter and a Year 0 remove/re-add of R2-2, all 41 original empty-route assertions passed, including Year 4 visibility, at both sizes. The probe logged zero pending orders and hidden Approve before re-adding. The separate Year 1 probe with R2-6 confirmed both buttons hidden.

## Notes and limits

Opening movement and Overhead, voluntary half completion, 5–7 m spacing, separate Habitat and Extend lessons and delayed History remain intact in the reviewed paths. I found no grading against a prescribed cut. The initial guided example still introduces one Crop Tree and a rival. Neither must be kept. After advancing an extra year during the sample probe, the first review at Year 5 still referred to Year 4. This is a wording note.

Legacy checks rewrote browser progress IDs on the live session. I did not repeat disk save qualification, the broad regression suites, the desktop or Windows app, real 3D walk, Unity, Core.Tests, Phase1Save.Tests, selftest or the full 2D gate. No integration performed.

INTEGRATION DECISION: NEEDS CHANGES
