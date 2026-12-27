# Scenario 1 guided rack walks · Phase 4B independent review

27 December 2026 · Claude Opus 5.6, medium effort, standard speed. Read-only review. This report is the only change.

| Item | Revision |
| --- | --- |
| Reviewed feature | `bd002db7863b2cd8234872c5615024d215810777` on `feat/unity-3d-s1-unified-and-fixes-20261227` (matched the pushed branch before review) |
| Approved tablet base | `7f4ba6da4e75179eeb675ddecd1739698b107ebd` (an ancestor, 12 commits earlier) |
| Project context | `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e` |
| Locked script and 2D journey | `e520b3b5e3d8844eaf56c75f8ec50ce4686693c8` |
| Player exercised | Linux L97, build identity matches the full feature SHA |

## Verdict in brief

One blocker. Choosing another trunk does not clear the Field Lens group. The brief requires that explicitly, the handoff says it works, and it fails every time in the player at both sizes. The rest of the journey held up in what I exercised and inspected. The repair is small and fits the one permitted round.

## Findings

### F1 · Blocker · The Lens group stays locked after the player focuses another trunk

**Requirement.** “Clicking/aiming soft-locks its rings while circling to inspect the crown, and clears them automatically when walking away or focusing another trunk.” The locked script says “Fade or release on leaving, changing focus or turning the tool off.” The handoff says “Move beyond 5.6 m, change focus or switch off to clear it.”

**Steps.** Open `s1-follow-up` at Year 4 in Rack 1. Press F and aim at R1-99. Within reach of both trees, turn to R1-83, which is unmarked, is not a suggestion and is not one of R1-99’s ranked rivals. Press E. Then close the Inspector and left-click R1-83 with no can equipped.

**Expected.** Inspecting or clicking R1-83 releases R1-99’s group.

**Actual.** The Inspector shows R1-83 while the Lens still holds R1-99 and its rings stay enabled. The click changes nothing either.

| Check | 1280×720 | 1920×1080 |
| --- | --- | --- |
| Angle between R1-99 and R1-83 from the walker | 172.1° | 173.4° |
| Crosshair passes over R1-83, group kept | yes, correct | yes, correct |
| E on R1-83 | R1-99 still held | R1-99 still held |
| Left-click on R1-83 | R1-99 still held | R1-99 still held |
| Control: F off and on at the same heading | no group | no group |
| Walking beyond the release distance | clears | clears |

The control matters. At that heading there is no ordinary facing preview of R1-99, so only the stale lock keeps the group. This also settles the coordinator’s R1-65 to R1-54 case, where both trees were close and a preview could have been the explanation.

**Cause.** In `Assets/ForestPrototype/Bridge/RackLensFocus.cs`, `held` changes only when another *marked Crop Tree* is aimed at, or on distance, loss of the mark or switching off. `UpdateRings` in `RackStand.cs` offers only marked Crop Trees as aimed, and never reports an inspection or click on any other trunk.

**Why it blocks.** It is a named behaviour of the main tool in this work. The rings then describe a different tree from the open Inspector, often behind the player. The existing tests did not catch it. `LockSwitchesAndCannotSurviveTurningOffOrLosingTheMark` covers only a switch between two marked trees, and the PlayMode focus test covers only departure.

**Acceptance for the repair**

- E, or a click, on a trunk outside the held group releases the lock. It stays released at that heading unless the player faces or aims at a marked Crop Tree again.
- A crosshair that merely passes over trunks while circling does not release it.
- Inspecting or marking a ranked rival of the held tree may keep the group, because that comparison is the purpose of the lock. R1-65 to its rival R1-61 in the coordinator’s 1080p run is therefore acceptable.
- Another marked Crop Tree still takes over.
- Add tests for the unrelated trunk and the passing crosshair, and one player check at each size.

### F2 · Moderate · The guide footer says approval cuts trees

On marking walks the footer reads “Draft only · Nothing is cut until the plan is approved” (`RackWalkHud.GuideHint`). The locked script says Approve locks the plan and Execute carries it out: “Nothing is cut until you execute it.” The line predates this branch, but it is on screen for nearly the whole lesson and contradicts the next map step. It changes no data, so it does not block alone. Correct it in the same round, for example “Draft only · Nothing is cut until you execute the plan”.

### F3 · Low to moderate · A newly added Year 4 Crop Tree shows rivals that cannot be marked

After adding R1-90, its ranked rival R1-94 was refused. By reading the code, the Lens and the competitor list offer that tree’s rivals like any other, and the refusal says to use F near an *earlier* Crop Tree. The restriction itself is defensible, since the visit is about existing crowns and the map can still release the new tree. The invitation and the refusal disagree. Explain the limit or allow the same one or two rivals. Not a blocker.

### F4 · Low · Rings fade in but do not fade out

`_Visibility` rises over about a quarter of a second when a group appears. Nothing attenuates with distance, and beyond 5.6 m from the Crop Tree the group is removed at once. The locked script allows “fade or release”, distant rings do not remain, and already marked Crop Trees draw no blue floor ring, so the requirement is met. A short fade-out would be polish. The fade also restarts after each mark, by code reading.

## Other questions put to this review

- **Earlier marks on re-entry.** The baseline is stored under the session, rack, objective and engine source. The accepted repeat visit refuses a second addition at both sizes, and I confirmed that the one addition can be cleared. A new engine source, such as executed work, starts a new baseline, as the handoff discloses. The record guides the player and never reaches the simulation. No defect found.
- **Follow-up limits.** Right-click left R1-99 marked. Two of its rivals were accepted and a third refused. A visit with no changes returned cleanly in the accepted evidence.
- **Visit identity.** Guides resolve from the objective, rack, year and mode. Mismatches and unregistered walks fall back to a free walk with no guide. The 2D side sends the same IDs, racks and modes.

## Requirements against evidence

| Requirement | Result | Basis |
| --- | --- | --- |
| Opening, R1-99, one real rival, R1-122 white ring, two own choices without extra quota | Pass | Code and accepted captures. Mistaken Fell mark on R1-99 and its recovery exercised |
| Independent second half, no answer key | Pass | Code, tests and accepted captures |
| Rack 2 look after execution, Year 8 gap on either rack, closing walk, no writes | Pass | Code, tests, accepted captures and coordinator runs |
| Year 4 follow-up | Pass, with F3 | Exercised |
| Spacing 5–7 m and 10–12 m | Pass | Code and captures |
| Only Why collapses, Show me how stays visible | Pass | Exercised |
| Guide beside Inspector and competitor list, clear of the toolbar | Pass | Exercised at 720p with Why open and five rivals. Relied on accepted captures and the PlayMode layout test for 1080p |
| Tablet walking, full screen, live tabs, map view preserved | Pass | Accepted captures and route assertions |
| Esc lowers the tablet, the next Esc pauses | Pass | Exercised |
| F shown, L a quiet alias | Pass | Exercised |
| Quiet floor, one nearby group, lock while circling | Pass | Exercised |
| Lock clears on walking away | Pass | Exercised at both sizes |
| **Lock clears on focusing another trunk** | **Fail, F1** | Exercised at both sizes |
| Moss at the soil line, subtle amber suggestions | Pass | Captures and code |
| Scope and protected content | Pass | Diff inspected |

**Scope.** The 38 changed files are all under `Assets/` or are the named handoff. There are no scene, prefab, asset, package, project setting, toolchain, `.p0ref` or .NET changes, and no Compact30, Legacy40, Enlarged80 or Reference Future v1 changes. I found no legacy input, new quality tier, engine rule, clearfelling or answer grading. `git diff --check` is clean and every commit has its execution trailer.

## What was exercised and what was relied on

**Exercised here.** Four disposable walks in the exact L97 player on a private display against the prebuilt 2D baseline Release server: focus at both sizes, and follow-up rules and mistake recovery at 1280×720. All four exited normally, returned and unlocked, with no exceptions. Of 21 recorded checks, 16 passed. Four failures are F1, two per size, and one is F3.

**Relied on after inspection.** The exact-SHA gate records: 779 EditMode and 3 PlayMode cases passed, a 187-file build with no compiler or shader errors, 20 player returns and 148 captures. I viewed a sample of the 720p captures, and the coordinator’s paired logs, whose two checksum lists verified. I did not rerun the test suites or rebuild.

**Limitations.** No Windows check, no Editor session and no new paired run with the 2D page. The 549 compiler warning records and the four known stripped post-processing warnings per launch were not investigated. No frame-rate claim is made for other hardware.

**Evidence.** `Verification/s1-unified-20261227/review-3d` in the external Files CCF store holds the probe, logs, JSON records, captures and `SHA256SUMS`. See `focus-01`, `focus-02`, `rules-01` and `recover-01`. The most useful pictures are `focus-other-inspected.png` and `focus-control-no-hold.png`. To repeat the F1 case from a clean checkout of the feature commit, with an unused tag:

```bash
root=$(dirname "$(realpath "$(git rev-parse --git-common-dir)")")
ev="$root/Verification/s1-unified-20261227"
bash -c 'exec 9>>/tmp/ccf-unity.lock; flock -w 420 9 || exit 9; exec bash "$@"' -- \
    "$ev/review-3d/display" 1280x720 focus-recheck focus
```

The probe selects its build by the checked-out commit, so a repaired commit needs its own matching player build.

INTEGRATION DECISION: NEEDS CHANGES
