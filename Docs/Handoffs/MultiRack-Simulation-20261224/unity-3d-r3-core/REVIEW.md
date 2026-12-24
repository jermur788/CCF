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
