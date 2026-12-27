# Scenario 1 guided rack walks · Final independent re-review

27 December 2026 · Claude Opus 5.6, medium effort, standard speed. Read-only review after the one permitted repair round. This report is the only change.

| Item | Revision |
| --- | --- |
| Reviewed feature | `0b593efa1bad94b7a1b53d323be8d53e7303617d` on `feat/unity-3d-s1-unified-and-fixes-20261227` (matched the pushed branch before and after testing) |
| Previously reviewed | `bd002db7863b2cd8234872c5615024d215810777`, NEEDS CHANGES in `45073074a5a2866fcee3984d55a2c7f1a33da27e` |
| Approved tablet base | `7f4ba6da4e75179eeb675ddecd1739698b107ebd` |
| Project context | `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e` |
| Locked script and 2D journey | `e520b3b5e3d8844eaf56c75f8ec50ce4686693c8` |
| Player exercised | Linux L98, build identity matches the full feature SHA |

This review covers the five repair commits, the four earlier findings and regressions the repair could cause. It isn't a second full audit. The first report's results for the rest of the journey stand.

## Verdict in brief

The blocker is fixed. F2, F3 and F4 are also resolved. I found two low-severity Lens behaviours in uncommon situations. Neither breaks a requirement or changes data.

## Earlier findings

| Finding | Result | What I saw |
| --- | --- | --- |
| F1 · Lens stays locked after focusing another trunk | **Fixed** | E on R1-83 released R1-99 at 172° and 173°. A click with no can did the same from a newly acquired lock. Confirmed at 1280×720 and 1920×1080. |
| F2 · Footer said approval cuts trees | **Fixed** | The footer reads “Draft · Approve locks the plan. Only Execute cuts.” It fits beside the open Inspector with Why expanded at both sizes. Two longer guide texts carry the same correction. |
| F3 · New Year 4 Crop Tree offered rivals that can't be marked | **Fixed** | The guide, Inspector, ranked list and refusal all say its list is for comparison. The refusal holds with the orange can in hand. |
| F4 · Rings vanished without fading out | **Fixed** | A held group fades from full at 4.5 m to nothing at 5.6 m. The white habitat cue doesn't fade with it. |

### F1 in detail: what the Lens now does

- **Passing over a trunk while circling** keeps the group.
- **E on an unrelated trunk** releases it, with or without a can in hand. So does a **left-click with no can**. I established a new lock before each click, which the first review's probe did not do.
- **The old Crop Tree still ahead** doesn't bring its preview straight back. R1-68, 33° from R1-65, showed this for E and for a click. Aiming at the Crop Tree's trunk restores the group. So does turning away and facing it again.
- **Aiming at or clicking another marked Crop Tree** switches to that tree, in both directions.
- **Walking beyond 5.6 m or pressing F** clears the group.
- **E or a click on a ranked rival keeps the group.** R1-57, a rival of R1-65, stayed in the comparison and could still be marked.
- **Look-only walks** release in the same way and write nothing.

**The ranked-rival choice.** The owner's phrase “another trunk” has no exception. Read literally, inspecting a rival would clear the rings. I accept the exception. The same sentence says the lock exists “while circling to inspect the crown”, and the lesson asks the player to compare that crown with its rivals before choosing one. Clearing the numbered rings on the first rival inspected would defeat this. The first review allowed it on the same grounds. It remains an interpretation, so the owner should know the behaviour is deliberate.

### F3 in detail

R1-90 was added at Year 4. Its rival R1-94 belongs to no earlier crown. With the Fell can confirmed in hand, the click was refused and the draft revision did not change. The first review pressed X after the can had been equipped automatically, which put it away, so that attempt proved nothing. Earlier Crop Trees stayed protected, two of their rivals were accepted and a third refused, and the player's own addition could be cleared. The shared-rival case is covered by code reading and the new EditMode test. I did not drive it in the player.

### F4 in detail

| Distance from the held Crop Tree, 720p | 4.43 m | 4.76 m | 4.98 m | 5.21 m | 5.45 m | 5.57 m |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Opacity sent to the rings | 1.00 | 0.86 | 0.59 | 0.28 | 0.05 | 0.00 |

1080p follows the same curve. A facing preview fades out by 5 m, by code and test. The quarter-second fade-in now restarts only when the group changes, not after each mark. With the group at 0.71 opacity, the white ring round R1-122 stayed solid. It also stayed when the group was gone.

A release by E or click is immediate. That is a deliberate action, and the script allows “fade or release”.

## Remaining issues

Neither blocks integration.

### N1 · Low · Painting an unrelated trunk keeps the old group

**Steps.** Mark R1-99 as a Crop Tree, press F and aim at it. Press X, then left-click R1-106, which is not one of its rivals.

**Result.** R1-106 is marked to fell and R1-99's rings stay. E on R1-106 then releases them.

A click with a can in hand paints. The handoff limits release to E or an empty-handed click. Keeping the comparison while painting is reasonable, and the walker can clear it with E, F or distance. The owner may prefer that painting an unrelated trunk also releases it.

### N2 · Low · With two marked Crop Trees ahead, a release shows the other group

**Steps.** Mark R1-99 and R1-109, which stand 3.85 m apart. Stand where both are ahead and within 5 m, and lock R1-99. Aim at R1-106 and press E. Close the Inspector and press E again.

**Result.** R1-99's group clears and R1-109's preview appears. The second inspection brings R1-99 back. Each inspection swaps the two.

One group shows at a time, as required, and the new one belongs to a marked tree the player is facing. The lesson's 5–7 m spacing makes this layout uncommon. The cause is that `RackLensFocus` remembers only the last dismissed tree.

## Regression and scope

- The 16 changed files are under `Assets/ForestPrototype/` or are the named handoff. There are no scene, prefab, asset, material, package, setting, engine, `.p0ref` or 2D changes. The branch as a whole also stays within `Assets/` and the handoff.
- The one shader edit moves the fade so it can skip the white cue.
- The repair adds no forestry rule, answer grading, clearfelling, legacy input or quality change. The new Year 4 text explains the existing limit and leaves it unchanged.
- `git diff --check` is clean. All five commits carry the execution trailer.

## What was exercised and what was relied on

**Exercised here on L98.** Eleven walks on a private display against the real 2D baseline Release server. All returned, unlocked and exited normally with no exceptions.

| Runs | Size | Walks | Checks passed | Captures |
| --- | --- | ---: | ---: | ---: |
| Supplied `focus`, `rules`, `nearby` | 1280×720 | 3 | 38 of 38 | 40 |
| Supplied `focus`, `rules` | 1920×1080 | 2 | 16 of 16 | 21 |
| Reviewer's own cases | 1280×720 | 6 | 23 of 23 | 14 |

One of my six walks found no position showing R1-99's rings with the white cue, because the trees are 12.3 m apart. I repeated it with a Crop Tree marked nearer R1-122. N1 and N2 were recorded as behaviour, not counted as passes.

**Relied on after inspection.** The exact-SHA gate records show 785 EditMode and 4 PlayMode passes, a 187-file build with no compiler or shader errors, 20 standard player returns and 84 targeted checks. All 288 evidence checksums verified. The coordinator's paired runs with the approved 2D page record 204 checks and 100 captures over all six walks at both sizes. Their checksum list verified.

**Limitations.** No Windows or WebView2 check. My own cases ran at 720p only. I did not rerun the test suites, rebuild or repeat the paired runs. The 1,096 compiler warning records and the four known stripped post-processing warnings per launch remain. No frame-rate claim is made for other hardware.

**Evidence.** Both folders are under `Verification/s1-unified-20261227` in the external Files CCF store.

- `3d/0b593efa1bad94b7a1b53d323be8d53e7303617d` holds the supplied runs, in `opus-final-a` and the `opus-final-b-` folders. See `focus-other-inspected.png`, `focus-other-clicked.png` and `rules-new-crop-rival.png`.
- `review-3d-final` holds my probe, JSON records, captures and `SHA256SUMS`. See `cans-can-click.png` for N1, `both-both.png` for N2 and `white-far.png` for the fade beside the white cue.

To repeat N1 and N2 from a clean checkout of the feature commit, with an unused tag:

```bash
root=$(dirname "$(realpath "$(git rev-parse --git-common-dir)")")
r="$root/Verification/s1-unified-20261227/review-3d-final"
bash "$r/queue" "$r/display" 1280x720 recheck cans both
```

INTEGRATION DECISION: APPROVED
