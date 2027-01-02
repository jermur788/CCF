# Task 4 re-review: walk cue repair

- **Commit reviewed:** `57627b6108b00fd7c1d61a849122acee68e894eb`
- **Repair range:** `facec128c..57627b610`. Task base: `29f7d329f837831611c798597a4053ebc5ed1faa`
- **Reviewer:** independent, read-only. Product and test files were not changed.
- **Method:** read the repair, then played the page in headless Chromium with real clicks at 1280x720 and 1920x1080. A stand-in for the desktop transport was used with the real local bridge. Failures were made at the network or transport edge. Only the "old stored progress" case edited browser storage.

## Result

No blocking findings. F1 is fixed: the walk step kept its cue after a failed launch and reload, and after Restart. N1 is also fixed. The new checks fail on the first version and on four deliberately broken builds.

## Checks

"Both" means 1280 and 1920.

| Item | Result | Evidence |
|---|---|---|
| Release builds (solution, then UI project) | PASS | 0 warnings and 0 errors each |
| `module-graph.mjs` | PASS | 63 modules, acyclic |
| `golden.mjs` | PASS | 20 s |
| `stage3-two-beech.mjs` at 1280 | PASS | 36 s, 0 page errors |
| `button-cues.mjs` at 1280, `retry` and `course` | PASS | 30 s and 46 s |
| Failed launch, then reload (F1, case A), both | PASS | Pulse before and after the reload |
| Restart after a returned walk (F1, case B), both | PASS | Record cleared, pulse again |
| Replay after finishing the scenario, both | PASS | Record cleared, pulse again |
| Desktop transport throws; walk cancelled; walk expired, both | PASS | Pulse stays, nothing recorded |
| Bridge refuses the walk, at `walk-mark` and `plant-beech` | PASS | Builder's test, which I ran at 1280 |
| Returned walk, both | PASS | Recorded. The walk cue goes and Overlays is the only cue |
| Automatic opening walk live across a reload, then returned, both | PASS | Not recorded. `walk-mark` still pulses |
| Manual walk live across a reload, then returned, both | PASS | Recorded once at `walk-mark`. See R1 for the planting step |
| "Used" is set only by a confirmed manual return | PASS | One place sets it. It needs a matching walk ID, rack, mode, session, year and stage, and not the automatic opening |
| Stored `walkCueUsed: true`, both | PASS | Steady cue |
| Stored progress without the field, or with a wrong value, both | PASS | Pulse |
| Older save loaded before the walk, both | PASS | Pulse |
| Older save loaded after the walk, both | PASS | The second half locks again and the walk button has a steady cue. Walking again works |
| Later walk steps: `follow-up`, `plant-beech`, `closing`, both | PASS | Steady after a return, and steady after a failed launch |
| `follow-up` failed launch, then reload, both | PASS | Steady cue |
| No stuck cue after `follow-up`, `plant-beech` and `closing`, both | PASS | No walk cue on the next step |
| `plant-beech` with an approved plan, both | PASS | Edit plan is the only cue. The walk cue returns after Edit plan |
| Escape at the walk step, both | PASS | Cue hides, and returns after a reload |
| Walk dialog open, both | PASS | No cue behind the dialog |
| Reduced motion, both | PASS | Steady outline, no animation |
| No desktop host, 1280 | PASS | Walk button never cued. Overlays is the one cue, before and after a reload |
| Declining pruning with Escape (N1), both | PASS | Approve is cued, then Execute. The Work Plan tab is cued from the Tree tab. Edit plan leads back to Approve |
| Never two competing cues | PASS | At most one visible cue at every state sampled |
| Edit bounds | PASS | Only `src/Ui/multi` and `tests` changed. No lesson, engine, fixture or save file changed |
| Frozen Stage 1 and 2 wording | PASS | No lesson text changed. The one new sentence is on the Stage 3 planting card |

### Can the new checks miss a broken cue?

Each build below ran the builder's current `button-cues.mjs` at 1280. All failed, as they should.

| Build | Route | Where it failed |
|---|---|---|
| First version, `facec128c` | `retry` | Timed out waiting for a cue at the walk step |
| First version, `facec128c` | `course` | Opening walk: cue still on behind the dialog |
| Automatic opening counts as used | `course` | No pulse at `walk-mark` |
| Restart does not clear the record | `retry` | No pulse after Restart |
| No cue once used | `course` | No cue at `follow-up` |
| Pulse never becomes steady | `course` | Still pulsing at `follow-up` |

## Findings

No blocking findings.

### R1: NOTE. A planting walk interrupted by a reload is not recorded as used

**Reproduction:** at `plant-beech`, start a walk, reload while it is live, then return without planting.

The reload drops the pin, so the lesson goes back to `pin-beech`. The returned walk no longer matches the step and is not recorded. The next planting walk pulses again instead of being steady. One correct cue shows throughout, so the only effect is an extra pulse. If the player already had a returned walk, nothing changes.

### R2: NOTE. Retrying the opening walk by hand uses up the pulse

**Reproduction:** cancel the automatic opening walk, press Walk This Rack in 3D on the "look around" card, and return.

This is a confirmed manual return, so it is recorded as the rule says. At `walk-mark` the player then gets the steady cue, not the pulse. After cancelling the opening walk, that first card has no walk cue, so this player may never see the pulse in that run.

### R3: NOTE. No visible cue at `review-plant-plan`

After the second beech is queued from the map, no control is highlighted. The first version, `facec128c`, does the same, so the repair did not cause it. I did not run the task base for this case.

### R4: NOTE. Coverage left to a later pass

`button-cues.mjs` does not cover a walk live across a reload, an expired walk, Replay, loading an older save, or a failed `follow-up` or `closing` launch. All passed in my own scripts, apart from the R1 detail.

## Not verified

- The real desktop app and a real Unity walk.
- An actual bridge lease timeout. The expired state was made by changing the bridge's reply.
- Walks that return with marks or planting orders. Mine returned without changes.
- Scenario 2, Scenario 3 and Woodland Builder.
- `button-cues.mjs` and `stage3-two-beech.mjs` at 1920, and the node suites: builder's evidence only.
- "Work on the Stand Map" disappearing after a failed launch and reload was accepted as pre-existing and not re-examined.

APPROVED
