# Independent review of Round 3 core gameplay and Field Tablet

Reviewed `b459d893ff0a53a486326a182292c5ec12e2e879` against `5ad54f2b0ee4b6bca8e065a76cd1f3366a353893`. The last code commit was `7ded0e089a2c30dae0228ed865fa7dc20ae6f6d2`. The final commit added handoff material only. Review was read-only apart from this report. Source references below are relative to `Assets/ForestPrototype/Bridge` unless stated otherwise.

## BLOCKING — A late candidate refresh can erase Undo history

`RackSession.cs:500–531, 550–554, 573` and `RackSession.cs:386–393`. Reproduced in L05 against the real host with reply timing controlled by a local relay. Every accepted mark now starts a refresh, including Habitat. During that read, Sending is false and Propose can start another Deliver. The older Deliver then clears the newer request's currentId in its finally block.

1. Mark Tree 42 as Habitat. Hold the resulting rack snapshot reply. Right-click to clear the mark. Once the server accepts the clear, release the older snapshot and delay the clear reply by 1.15 seconds.
2. Press U about 350 ms after releasing the snapshot. A second ClearMark goes out with the old revision. The server returns 409 PlayerPlanStateStale. Reconciliation clears history before the successful clear reply reaches the player.
3. Press U again after both replies settle. The HUD says “No change to undo in this walk.” Tree 42 remains unmarked on the host.

Expected the first U to ask the player to wait and the next U to restore Habitat. Keep one owner of the in-flight edit and its completion state across refreshes. Add a controlled out-of-order reply test that checks proposal count, Undo and final server state. Evidence in `task1-review/order.log` and `runs/order/after-undo.png`.

## BLOCKING — Routine hints can immediately replace a confirmation

`RackNotices.cs:48–64`, `RackStand.cs:520,545,608` and `../Editor/RackNoticeTests.cs:67–71`. With H equipped, click an unmarked trunk twice about a third of a second apart. The first mark succeeded. “Already marked Habitat.” replaced the confirmation well inside its reading time. The test explicitly expects an ordinary hint to replace a newly posted confirmation immediately. This also happens with an aim hint after a successful spray.

Queue ordinary hints through the minimum reading interval. Reserve immediate interruption for a refusal or error. Test a rapid second click and check the visible message across frames. Evidence in `runs/order/double-click.png` and the single Habitat proposal at 38.094 seconds in `order.log`.

## BLOCKING — The guide sends the player back to an unusable Crop Candidate

`RackHalf.cs:114–121`, `RackStand.cs:300–301`, `RackRingPlan.cs:65–68` and `RackCoach.cs:185–194`. In the starter woodland, protect Trees 45, 39, 35, 29 and 46 as Habitat. Orient with the tablet and mark Tree 42 as Crop. The guide correctly says it has no competitor to mark. Clear it as instructed. The guide now counts 12 candidates instead of 13, yet the amber crown ring returns around Tree 42. The host still sends crop=true. Following that ring repeats the same dead end. The instruction to continue until no amber rings remain disagrees with the guide's own eligibility check.

Use the same eligible IDs for the half's Crop rings, tablet and checklist. Verify that clearing the unusable Crop Tree removes its suggestion until a rival becomes available. Evidence in `runs/order/no-rival.png` and `runs/order/after-no-rival.png`.

## NOTE — Competitor instructions assume a usable row

`RackWalkHud.cs:373–376`. Open the competitor card on Tree 42 in the protected setup above. The marking footer unconditionally tells the player to spray a listed trunk, even when every row is protected or there are no rows. Show that instruction only when a row is open. This follows from source inspection. I tested the protected setup with the guide visible.

## NOTE — The radius fallback is narrower than documented

`RackStand.cs:346–351,365–371` and `BUILD-HANDOFF.md:25`. A missing or non-finite crown radius fails snapshot validation before Footprint runs. A living tree with zero radius also fails. The current host supplies a numeric radius. Clarify the handoff so the helper's fallback is distinguished from accepted snapshot input. I did not inject malformed trees.

## Verification and limits

- Read the diff, changed tests, metadata, handoff, screenshots and commit messages. Checked file scope, GUID uniqueness and whitespace. No new hand, scene, prefab, package, settings, save-format or forestry calculation changes found. Player wording uses racks. No personal names or absolute home or media paths found in the changes or messages.
- Compared the bridge preference and rivals code, tutorial half check and 2.5D marker definitions on `origin/integration/2d-sim` at `8efd819e0`. The relevant files matched the supplied host revision. The map requires four fresh paired second-half trees, the first half, existing pairings and lesson Habitat mark intact, living Crop Trees and an unapproved plan. The main guide continues beyond four.
- Ran L05 with a private copy of the real host at 1280×720 and 1920×1080. Raised and rotated the tablet, walked, marked Tree 42, clicked it, matched ranks 1–5 to Trees 45, 39, 35, 29 and 46, marked 45 to fell, closed the card and looked down the half. The tablet key, crowns, bounds, marks, ranks and ordinary confirmation were legible at both sizes. Distant candidate rings remained visible. False kept the blue can. Omitted registration preferences produced true in the snapshot and equipped Fell without X. Missing snapshot field behaviour was checked in source and builder tests.
- Ran the additional 720p ordering and protected-tree walk described above. All three player runs exited 0 with one unlock each and zero exceptions. Logs included stripped post-processing shader warnings. Evidence and adapted scripts are in `Unity3D-R3-20261224/task1-review` under verification storage.
- Inspected the builder's final NUnit XML (243 passed), full-walk logs and map-check harness. Both full walks showed rejection through three pairs and acceptance at four, five and six. Relied on builder evidence for the build, Editor suite, mutants, full completion, look-only and returning walks and frame comparisons. I did not rerun those gates, test Windows or controllers, or investigate the earlier native launch crash.

## INTEGRATION DECISION
NEEDS CHANGES

## Delta re-review of Repair 1

Reviewed `96409696ec371e6ea5a377e2884f2f344c51b387` against `b459d893ff0a53a486326a182292c5ec12e2e879`. The final decision below supersedes the first review’s decision. All three original sequences passed within a single walk. One blocker remains when returning to the same step.

### BLOCKING — Returning to the unchanged half brings back an unusable Crop Candidate

`RackSession.cs:71–74, 411–428`, `RackHalf.cs:98–112, 179–216` and `RackStand.cs:170, 749–761`. The walk remembers its starting marks across launches. It forgets the engine’s ranked lists for cleared trees. The opening snapshot ranks only current Crop Trees, so the shared suggestion list treats the cleared tree as eligible again.

1. In the starter woodland, finish the first half and protect Trees 45, 39, 35, 29 and 46 as Habitat. Orient with the tablet in the second half, mark Tree 42 as Crop, wait for the guide to say it has no competitor to mark, then right-click to clear it. The checklist shows 0/12 and the amber ring disappears.
2. Return with F10. Reopen the same step with the same player preferences and no intervening edits. Orient again and walk to Tree 42. The checklist now shows 0/13 and the amber ring is back. The host reported the same session and plan revision 16 on both sides of the return. All five competitors were still protected.
3. Follow the ring. The guide again says Tree 42 has no competitor to mark. Clearing it restores 0/12. The second ranking contained the same five IDs in the same order.

Expected Tree 42 to stay out of the suggestions on this unchanged step until a competitor becomes usable. Verify both the unchanged return and the return after freeing Tree 45. This affects guidance and repeats a dead end. The marks themselves survived. Evidence in `logs/same.log`, `runs/same1/cleared.png`, `runs/same2/before.png` and `runs/same2/blocked.png`.

### Checks and limits

- Ran the complete Unity 6000.6.0f1 EditMode suite from an empty Library at the exact reviewed SHA. **255 passed out of 255**, no skips or inconclusive results. The controlled tests covered refreshes overlapping Undo, new and refused marks, stale-fence recovery, closing and preservation of the reason for ending a walk.
- Ran the supplied L06 Linux player at 1280×720 against a private copy of the real host, once through the delayed-reply relay and twice for the same-step return above. All three exited 0 with one unlock each and zero exceptions. The stripped post-processing shader warnings remained. Evidence and adapted scripts are under `Unity3D-R3-20261224/task1-rereview` in verification storage.
- In `logs/order.log`, the older snapshot arrived while the accepted clear reply was held for 1.15 seconds. U during the delay sent nothing. U after the reply restored Habitat on the host. Three proposals, no 409. Later, a real HabitatTreeRetained refusal interrupted the confirmation, left the tree protected and let U undo the preceding Habitat mark.
- The rapid second click left the confirmation visible before the hint. Looking away discarded the waiting hint. Checked the screenshots and the frame-by-frame notice tests. With auto-switch false the blue can stayed. Omitting registration preferences produced true on the host and the orange can appeared. The suite also exercised true, false and absent snapshot fields.
- In one walk, the guide, floor and tablet shared the filtered list. Clearing Tree 42 left 12 suggestions despite the engine candidate flag. Freeing Tree 45 restored 13 and the ring. The protected card omitted the spray instruction and still offered a way back. The revised radius explanation agrees with snapshot validation and the footprint helper. Both original notes are closed.
- Compared the Woodland Map check with the host source and reran its release-link and progress functions on copies of the builder’s two full-walk datasets. With the other conditions intact, zero through three new pairs failed and four through six passed. Removing the lesson Habitat Tree, a required first-half tree or all Fell orders, or setting approval, each failed. Checked continuation past four and active-half ring coverage in source, tests and builder evidence.
- Checked all commits from `5ad54f2b0ee4b6bca8e065a76cd1f3366a353893`. Only Assets and this handoff folder changed. The last commit after `794db42e69be6c7a9f377ba70901d86fb83780c5` changed only handoff material. No scene, prefab, settings, package, save-format, first-person hand or forestry calculation changes found. No personal names or absolute home or media paths found in changed content or commit messages. Whitespace checks passed.
- Relied on the supplied build, mutant results and full-half and wider-resolution walks. I did not rebuild the player, repeat the performance or look-only runs, inject malformed radii, test Windows or controllers, or investigate the earlier native crash.

## INTEGRATION DECISION
NEEDS CHANGES
