# Independent re-review of the 2D test tidy

Reviewed `aef72c2dec8031ac9c4fa88a936be6aa3f3d15f7` on 2026-12-27. The repair starts at `cf4f04c4771c2ffcd8b71eefcb785ebd9c35571a`. Only the build handoff changed after tested code `e947265b2f517dff037ed2068bcd945e275225a7`. From `946e48d0f` the branch changes only tests and handoff material. The detached review merge `304a7bbe3` differs from the reviewed tip only by the two prior review records. Lab paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## B1 resolved, product fault still visible

At `tests/encyclopedia/encyclopedia.test.mjs:124–147,202–207,363–367` the live Scenario 1 registry supplies the cards. The runner at `tutorial/runner.js:1172–1185` shows a truthy reason and prefers a mapping over a local topic. The 8, 3, 4 and 2 reasons match the [card decisions](../s1-2d-playtest-fixes2/IMPLEMENTATION-AND-VERIFICATION.md#card-decisions). The obsolete-key check uses the entire lesson registry.

Running `node tests/encyclopedia/encyclopedia.test.mjs` reaches the final assertion. I confirmed the exact [handoff lists](BUILD-HANDOFF.md#left-red-a-product-fault).

| Stage | Missing link | Obsolete key |
| --- | --- | --- |
| 1 | look-around, solo-one | stand-metrics, draft-review, historyOpen, overhead-scan, growthResponse |
| 2 | follow-up, review, execute | none |
| 3 | gap | regen-lens, chapter2-complete |
| 4 | structure, independent | none |

In scratch I removed the obsolete keys from `src/Ui/multi/encyclopedia/links.js` and supplied, in table order, sitka-spruce, stem-form-icons, stand-stability, average-dbh, extraction-racks, european-beech, sessile-oak and basal-area. All 31 checks passed. Replacing the gap mapping with local `whyTopic: 'ccf'` also passed. These choices exercise reachability only. The test leaves the eight editorial choices open.

- Removing each new mapping separately or restoring each obsolete one separately failed with just the affected key in all 15 runs.
- look-around → habitat-trees failed on timing, follow-up → harvesting-lens failed on Scenario 1 scope and independent → imaginary failed on existence.
- The ten other mappings in [the handoff](BUILD-HANDOFF.md#other-findings-not-failures) match two Stage 1, two Stage 3 and six Controls steps. Their reasons existed before `0a10119a2` and were deliberately removed. The only card lookup is inside the reason branch. Keeping or removing those ten mappings passed. I confirmed 12 unmapped Scenario 2 reasons. Neither observation establishes another required product change.

## Other repairs and verification

I ran all six changed files separately with Node through the shared test gate. Only encyclopedia failed. The following scratch changes failed at the intended assertions.

| File under tests | Result | Mutation |
| --- | --- | --- |
| map-welcome-intro/map-welcome.test.mjs | 5 passed, N1 resolved | Change the saved crop baseline year to 999 before deleting the flag at runner.js:1945. The cloned input preserves an independent expectation. |
| view25d-sitka-variations/test-fallback-fingerprint.mjs | 7 passed, N2 resolved | Stably sort rootGroup.children with mg- names first after geometry.js:9507. All five digests still pass, then preview order fails. Both frames check count and ordering. |
| playtest-fixes-20261217/playtest-fixes.test.mjs | 25 passed | Put Review Snapshot in the Stage 3 gap reason. I11 alone fails with the sibling launcher present. |
| playtest-ch1-ch2-fixes/fixes.test.mjs | Static contracts passed | Give inspect-gap a History spotlight. The two-entry list gains a third key. |
| wave4-cleanup/wave4-cleanup.test.mjs | 21 passed | Remove Execute from review-plant-plan instructions. F-03 fails. |

The three course-wide checks now traverse the registry. All six current execution checks are included, including the conditional decision cards. I found no comparable partial list in the other repaired files. The first review at `32463f12c` still supports the retired cards, live planting and fixture split, walk and camera expectations, fallback isolation, historical stand digests and intentional changes to marks. Its Release UI build and five Chromium runs at 1280 × 720 still apply to unchanged code. Diffing from `942b43925` confirmed no browser driver or shared helper changed.

## New findings

- **Note N3** — [BUILD-HANDOFF.md](BUILD-HANDOFF.md#other-findings-not-failures), lines 166–167. Only Stages 1 and 3 have guided rules. “Every page” means every page available in Scenario 1. Set scope to demo1 and call visibleTopicIds on guidedTopicIds for Stages 2 and 4. Both return 17 of 19 pages, including Stage 3 subjects. Harvesting and Habitat lens pages remain hidden. Whether to delay those subjects is open.
- **Note N4** — `tests/encyclopedia/encyclopedia.test.mjs:127–129`. In the passing scratch fix, add a second space before the opening brace at runner.js:1172. The source match fails despite unchanged behaviour. A future runner refactor could use a rendered card check. This does not constrain a mapping or local-topic repair.

## Verification limits

I checked the coordinator's completed coord3 summary ending in ALLDONE. It records 58/59 unit files passing (only encyclopedia failed) and 44/44 older 2.5D files passing. Wave 3 skipped the external originals check. I did not repeat the full sweeps, builds, module graph, Core, browsers, Unity, Windows or a desktop walk. I did not select pages for the owner, edit product or test files in the checkout, push or integrate into a delivery branch.

INTEGRATION DECISION: APPROVED
