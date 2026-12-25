# Sub-Job 2B independent review

Reviewed `0cd14b8beb17c3081f74c23f5a04b133bebb9e0e` against `374232c54519220694cef5a5a32677eb6c6ea45c`. Only the handoff and six screenshots changed after `3292f85de7e76b7f36e1f643fbfa7fca791c2471`. All 33 changed files are in scope. All six commits carry the requested trailer key. The diff check passed. I found no new simulation calculations, inline style attributes or terminology violations.

## Blocking findings

### B1 — The guide sends players with an empty sample to a disabled action

In Stage 1, retain R1-99, queue its first rival and protect R1-122. On the first half card remove the habitat designation, unmark R1-99 and remove the rival from the Fell plan. Finish both halves empty. Pass the scan and draft cards and protect R2-13. Follow the main instruction at `01-reading-releasing.js` lines 279–283 and open Extend.

The card tells the player to apply the suggestions. The preview returns HTTP 409 with `ExtendTreatmentNoSourceTreatment`, Apply is disabled and the panel directs the player back to felling in Rack 1. This conflicts with the guide's explicit permission to leave it untouched. The manual route is buried in Show me how. I could proceed by returning to Tree and choosing Fell this tree on R2-20. The check needs a Rack 2 removal, so just adding retention marks will not work.

Put that manual route on the main card when there is no Rack 1 felling sample. Explain the required Rack 2 action before suggesting Extend. Exercise it through Year 4 in Chromium. This finding concerns the tutorial instruction, independent of the existing panel inspection rule.

### B2 — The required browser check passes with the entire first Snapshot off screen

In the 1280×720 few-tree driver, intercept stylesheet responses in the browser after the initial navigation and append `#pane-history { transform: translateY(-500vh) !important; }` before the Rack 1 reload. Leave the app files and test assertions unchanged. At Year 4 the heading was at y = −3434 px and the driver's own `snapshotShown()` returned false. The opening, spotlight and reopening checks all reported success.

In `drive-pacing.mjs` lines 324–343 the fallback accepts the selected pane alone. The spotlight checks a class, and reopening checks only the pane attribute. Poll the full visibility predicate both times and require a visible recovery chart or reading within the inspector. A pane that is selected while the player cannot see it must fail the check. The unmodified app displayed the Snapshot correctly.

## Notes

- With both racks free of Crop Trees after B1, finish the manual cut and start Stage 2. The review and competitor cards tell the player to use Tab on existing Crop Trees. Tab cannot supply one. The collapsed About this lesson text does explain that a tree can be marked now. Retaining R1-99 let me continue to Year 8. Bring this advice onto the card when the count is zero.
- At 1280×720 remove the first Crop Tree and habitat designation together. The recovery text and finder push the finish button below the visible card area. Scrolling reaches it. The ordinary first-half card fit.
- The initial guided example still requires retaining one tree and queuing a rival. Neither half requires keeping them. Stage 2 still requires two removals. I found no four-tree counter, single prescribed cut score or early History cue in the guided flow.

## Checks and limits

- Release UI build with SDK 8.0.133 passed with 0 warnings and 0 errors. The pinned core digest matched before and after. Module graph passed with 55 reachable modules, no cycles and one module script.
- Node 22 pacing tests passed 16/16, including migration of all 13 previous card positions and finished progress. The other 12 changed unit files had 61 passes, 0 failures and 1 skipped original-icon check.
- Chromium with Playwright 1.66.1, fresh servers, GL and a 180-second limit per run. At 1280×720 few passed 41/41, including a different Rack 2 Habitat Tree and reloads at Rack 1 and the retired History card. At 1920×1080 many passed 40/40 with ten Crop Trees and skipped rivals. Both reached History at Year 8 with zero console, page or HTTP errors. I reviewed the rendered card text and selected screenshots.
- At 1280×720 old passed 31/31 plus one restart check, 32/32 with zero errors. This included the previous first card, combined Extend card, inspection and restart through the two new cards.
- Two additional 1280×720 empty-sample runs each passed 20 checks and failed only the error check with one HTTP 409 and its console error, no page exception. Both included Back to the woodland and manual Rack 2 work through Year 8. An earlier probe stopped after two passes while looking for Remove inside collapsed orders. I repeated it using the Tree panel.
- Two browser-only layout fault injections at 1280×720 each passed 41/41. Moving the pane down by two viewport heights let scrolling recover the heading. Moving it up by five viewport heights reproduced B2.
- I did not repeat the broad legacy suites, test every partial save on disk, run the real 3D walk, Unity, Windows, Core.Tests, Phase1Save.Tests, selftest or the full 2D gate. Save probes used prior progress IDs on the live browser session. No claim of integration.

INTEGRATION DECISION: NEEDS CHANGES
