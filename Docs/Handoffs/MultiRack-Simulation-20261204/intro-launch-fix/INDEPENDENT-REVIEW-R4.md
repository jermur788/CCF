# Independent review 4 of the 2D introduction and tutorial launch

- Candidate `feat/multi-2d-intro-launch-fix-v1` at `0ff967bb7da6f0015add954e0b3f3e134960e45b`
- Prior candidate `43a817f890756174699abc9dfbe1d04f54b93a76`
- Base `origin/integration/2d-sim` at `9ece9c519ce26366177fac5e228fdc935ee5b018`
- Project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`
- Review branch starting point `585d5825b65bbc1193b21c49a83e855fa611d980`
- Live remote main at preflight `bdeb6a324acaf4129c10fb0846faac8b64974360`

## Verdicts

1. **Test-only delta — Pass.** The single commit after `43a817f8` modifies exactly `drive-tutorial-polish.mjs`, `BUILDER-HANDOFF.md` and `EVIDENCE.md`. The requested source diff is empty. The `Tools/MultiRackSitkaP1Lab/src` tree at both candidates is `d7d3c4e27403e3c3624706af436b3e029ef66c1c`. Both candidate diff ranges pass `git diff --check`.

2. **F1, cumulative startup audit — Closed.** Runtime, Log and Network events are enabled before load 1. `takeAudit()` is gone. Collection transfers events from the CDP queue into retained arrays. Length marks and slices report load 1, the reset and unload between loads, and load 2 without clearing the arrays. The final gate requires all cumulative categories to be empty. Slowboot adds all other HTTP 4xx responses to the existing 404/5xx and failed-load checks, and counts the 400/409 network console lines skipped by the shared error bucket. Main and recovery still assert the original three buckets, with their original criteria. An in-memory probe using the candidate helpers attributed a reset 409 and load 2 exception, CSP, 404 and 400 console events to their windows and retained all five in the failing cumulative audit. See `drive-tutorial-polish.mjs:191`, `:507`, `:568`, `:624` and `:678` at the candidate.

3. **F2, duplicate-create observation — Closed.** Both cases wait for the store recipe to have seed 20261130 and the view to have two racks, with a visible crown, a rendered tutorial step card and no busy state. The reset woodland has seed 20261131 and fails this predicate. Only after the starter is observed does the test take its initial POST count and start the clock. It samples at roughly 100 ms intervals and checks the endpoint after at least 2000 ms. Every sample must equal one, and the original final-count assertions still apply. The counter increases on the intercepted requests and is rearmed only between the two runs. See `drive-tutorial-polish.mjs:457`, `:468`, `:529`, `:618` and `:687`.

4. **Preservation of G5 — Pass.** I compared both paths against `43a817f8`. Load 1 still requires one held read, visible pending with zero POSTs, release and starter observation before the deadline, no further click, no retry or timeout-note frames, loading frames, and the final one-create Step 1 identity without a dialog or residual notices. The setup still requires the different seed and cleared tutorial state. Load 2 still checks the held read, pending, expiry at or after 30 seconds, the visible and usable retry, pending again with zero POSTs, and one create with the original identity, frame and notice predicates. Page 2's absence-of-overlay checks and the clean-audit requirements survive. The repair tightens the observation predicate and the audit. It leaves the assertions of the other phases intact. See `drive-tutorial-polish.mjs:486`, `:517`, `:541` and `:579`.

5. **Mutation credibility — Pass, with a limit on the F2 browser comparison.** Both archived unmodified drivers match their Git blobs byte for byte. The two F1 copies each add the same six-line document-start injection immediately before load 2. The Edge 158 log and JSON show the old driver passing with 0/0/0 and the repaired driver failing with 3 console/exception entries, 1 CSP entry and 1 HTTP 404. The first load and the between-load window stay clean. The F2 copy adds five lines and sends a second request 1531 ms into load 2's observation window. The log shows min/max 1/2 over 2075 ms. The final count also reached 2 and the extra request returned 400. This run demonstrates detection during the repaired window. It does not show the old driver passing, and an endpoint count taken at the repaired time would also fail. I separately ran a deterministic in-memory probe with the old and new predicates and the candidate window helper. With 600 ms between observing the reset woodland and observing the starter, a duplicate 1531 ms after the starter falls past the old endpoint, which sees 1. The repaired 2000 ms window sees 1/2 and fails. That comparison uses a stubbed clock and DOM. Archived evidence is under `repair3/mutant/` and `repair3/edge/r3-m1-old`, `r3-m1-new` and `r3-m2-new`. See candidate [EVIDENCE.md section 11](EVIDENCE.md#11-review-repair-3-test-only-base-head-43a817f8-product-code-unchanged-since-a57856f7--repair3).

6. **Whole-candidate product scope — Pass.** The 14 base-to-candidate paths are the previously reviewed product, test and handoff paths. The source tree is also identical to `6af9bae8`. I spot-checked the pre-read pending and expired dock and recovery (R1), G0's decoded 2560×1440 requirement (R2), the Page 2 SVG and CSS removal (Fix 2) and the direct Learn choice with painted-intro suppression (Fix 3). The static contract passed **127/127** using file reads and sizes from the exact candidate Git blobs, including the six pinned painting and font hashes. The checkout is the older review branch, so its checkout-based static result is outside this candidate verification. See [round 2](INDEPENDENT-REVIEW-R2.md) and [round 3](INDEPENDENT-REVIEW-R3.md).

7. **Handoff and evidence — Pass for repair 3, with one historical wording issue.** The documents retract the old coverage claim and say that repair 2 discarded the audit after the reset POST and again after load 2's introduction opened. They explain how the reset woodland could start the duplicate-create window early. The repair 3 section accurately reports the F2 mutation, including that the final count and 4xx audit also failed. The documents do not identify the owner by personal name. See candidate `BUILDER-HANDOFF.md:165`, `:237` and `EVIDENCE.md:234`.

## New finding

- **Nonblocking, historical test description.** Candidate `BUILDER-HANDOFF.md:179` and `EVIDENCE.md:225` retain the repair 2 phrase “still 1 after another 2 s.” The repair 2 driver sampled only after the wait (`43a817f8`, `drive-tutorial-polish.mjs:485` and `:491`). Repair 3 now actually samples at observation and through the window, as the repair 3 sections document.

## Evidence and limits

- The archived clean Edge 158 G5 runs pass at 1920×1080 and 1280×720. The in-time windows are 2073/2058 ms and the post-retry windows are 2070/2085 ms, all with min/max 1/1 and all five audit categories empty. The coordinator summaries show 60/60 normal, 12/12 timeout and retry with one POST, and 6/6 in-time with one POST. Those coordinator summaries lack an embedded commit SHA. Attribution comes from the task packet and the verified source identity.
- I inspected the browser logs and JSON and ran the static and in-memory checks above. I did not rebuild, launch Edge, rerun the browser mutants or run the long suites. The exact original player pop-up, a fresh-session timeout on the final two-load driver and the unreached trunk stages remain unverified here. The archived results retain the existing red G3 copy gate and the four smoke failures (298 passed, 4 failed).

## Integration decision

INTEGRATION DECISION: APPROVE

Repair 3 preserves the full startup audit and measures duplicate requests for at least two seconds after the starter appears. Both G5 paths retain their coverage, and the reviewed product code and scope are unchanged.
