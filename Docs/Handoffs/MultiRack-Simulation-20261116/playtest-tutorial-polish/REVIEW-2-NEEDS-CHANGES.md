# Independent re-review: Scenario 1 tutorial repair (B1, N1, N2)

- Commit reviewed: `071b8643c2a44260c961aa665761657b69659430`
- Previously reviewed: `ae9d01006174c1fa7984d70c1627d82038039668`
- Base: `4e9f838d7fa9c87baae062227ccb6517e4b80547`
- Result: **N1 and N2 are fixed. B1 is fixed on its original route, but the same fault remains on two other routes.** A one-line change closed both in my scratch copy.

## Blocking finding

### B1 (remaining part). "Start Stage 2" can still leave a candidate switch on

The new reset runs only when Stage 2 has no active step yet (`starting`, `tutorial/runner.js:349-351`). If Stage 2 is already on its first card, `review`, only the active rack is reset. The card still says both switches "start switched off" and that Tab steps through "your Crop Trees".

**Route 1: Stage 2 opened early from the Learn list.** Reproduced twice at 1280x720, once by hand and once with Extend Treatment. The steps below are the Extend run. It used only player controls.

1. Start Stage 1. In the Learn list, start Stage 2, then return to Stage 1.
2. Play Stage 1 normally, leaving Show Crop Candidates on in Rack 1. Use Extend Treatment, execute and skip to Year 4.
3. Press E to look at Rack 2, finish Stage 1 and click **Start Stage 2**.
4. Press Q for Rack 1. Show Crop Candidates is still on and its halos are showing.
5. Press Tab. It selects R1-55, then R1-57. Neither is a marked Crop Tree.

**Route 2: Pause and resume on the same card.** On `review`, pause the lesson. Turn on Show Crop Candidates in Rack 1, press E, then resume Stage 2 from the Learn list. Rack 1's switch is still on and Tab again selects R1-55 and R1-57. This is milder, because the player turned the switch on after Stage 2 began.

**Why I count it as blocking:** Route 1 breaks the repair's stated rule that starting Stage 2 leaves both switches off on every rack. The player presses the button named Start Stage 2 and gets a false card. Route 1 needs an early look at Stage 2, so it is less common than the original fault. Nobody gets stuck and no progress is lost. The base build did not make this false claim: its card told the player to check that both switches were off.

**Suggested fix, tried in a scratch copy:** also clear every rack when Stage 2 is still on its first step.

```js
const onFirstCard = starting || (!entry.completed && currentStep(lesson, entry) === lesson.steps[0]);
if (onFirstCard && lesson.lessonId === 's1-02-second-thinning') state.rackFilters.clear();
```

With this change, both routes showed both switches off on both racks, and Tab selected only marked Crop Trees. Later steps do not meet the condition, so by the code their switches should still be kept on resume. I did not confirm that part in the browser.

## What is fixed

**B1, other routes.** Switches were off on both racks, and Tab selected marked trees wherever I pressed it.

| Route into Stage 2 | Result |
|---|---|
| By-hand route from the first review, switches on in both racks | Fixed. Tab selected R1-1, R1-21, R1-25 and R1-49, all marked. |
| First start from the Learn list | Correct on the active rack, the only one with stored switches |
| Tutorial progress reset, then Stage 2 started, switches on in both racks | Correct |
| Page reload with `review` active, then Continue Scenario 1 | Correct |

Halos and switch buttons matched the active rack's setting in free play. Stage 3 still resets the active rack when it starts.

**N1. The Work Plan list stays put.** List position in pixels before and after:

| Action on the pruning card | Before | After | Cue |
|---|---|---|---|
| Remove a thinning order, first | 252 | 252 | Stays on the pruning button |
| Remove a thinning order, second | 142 | 142 | Stays on the pruning button |
| Remove a thinning order with nothing eligible | 142 | 142 | Stays on Continue |
| Remove an order while the eligibility request fails | 142 | 142 | Moves to Continue |

After the pruning button was used, and after the plan was approved, the cue moved to Continue. It was never left on a disabled button once the read finished. Only one highlight was visible in each check.

**N2. The History copy is true.**

- **Year 0, no Crop Tree:** Then vs. Now asks the player to mark one, and the card says "If you marked a Crop Tree".
- **Year 0, with a Crop Tree:** both readings are 20.4 cm.
- **Year 8, after two thinnings:** R1-1 went from 20.4 cm to 26.3 cm. The card and its help text point to the trunk change, the gold bands, basal area and Mean DBH.

Stage 3 still opens with a useful History check-in, as the owner asked. The History button is highlighted first, then Then vs. Now. I did not test Year 8 without a Stage 1 Crop Tree; the same conditional wording covers it.

## Note (not blocking)

- **N6. One remaining list jump.** After using Prune All Eligible Crop Trees, removing the first *pruning* order moved the list from 246 to 422 px. A tree had become eligible again, so the cue moved from Continue to the pruning button. The next removal did not move the list. This needs no extra repair round.

N3, N4 and N5 were left alone as agreed.

## What I ran

- SDK 8.0.133. Release build: 0 warnings, 0 errors. Module graph: pass, 48 modules.
- Whitespace check: clean. Only five files differ from the base, all in the tutorial folder. The repair touches two of them.
- Real Chromium at 1280x720 with fresh profiles: two sessions on the reviewed build, a third on an unmodified copy of that build, and one on the trial fix.
- Browser errors: one failed load, which I caused by blocking the eligibility request.
- My servers and browsers are stopped. The worktree is still at the reviewed commit with no tracked changes.

One run stalled before the end of Stage 1 because my script had removed too many of Rack 1's rival orders. Marking and executing another rival cleared it, as the first review's N5 describes.

## Not tested

- Scenario 1 Replay, which needs all five stages complete. It deletes the Stage 2 record, so by the code the full reset runs.
- Saved progress from older builds in the browser. A page load starts with no stored switches.
- Resuming a later Stage 2 step with a switch on in another rack. My attempts did not reach that state; the repair author reports it keeps each rack's choice.
- The 13 Node test files and the builder's journeys, already run on this exact commit.
- Stages 4 and 5, woodland save and load, other browsers and screen readers.
- Core.Tests, Phase1Save.Tests, the self-test and gate scripts, and Unity, as instructed.

## INTEGRATION DECISION

Extend the reset to cover Stage 2's first card, then repeat Routes 1 and 2. Nothing else needs to change.

NEEDS CHANGES
