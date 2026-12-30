# Independent review: 3D HUD, lens and second-half flow

- Commit reviewed: `c94eb540d79d2494064ea3b848d0504e5d81e7b1`
- Base: `2aebe7a085e80e7a7886cb313a3a17cec7c9df15`
- Player played: built from `e0ea9711550f91b902a619e9d327d594996676a9`. The only later change is the handoff document, so the player matches the reviewed code.

Paths starting `proof/` are in `~/ccf-scratch/playtest-hud-lens-s2flow-20261230/`. Paths starting `shots/` are my own, in `~/ccf-scratch/playtest-hud-lens-s2flow-20261230-review/`.

## Items

| Item | Status | Supplied proof (both sizes) | My own screenshots | What I saw |
|---|---|---|---|---|
| 1. Lens stays as the player set it when a Crop Tree is sprayed | VERIFIED (with screenshot) | `proof/01-crop-paint-lens-off-720p.png`, `proof/01-crop-paint-lens-off-1080p.png` | 720p: `shots/a-26-spray-lensoff.png`, `shots/a-27-spray-lenson.png`, `shots/a-20-own-crop-habitatlens.png`, `shots/c-11-cropcard.png`. 1080p: `shots/c-23-spray-off.png`, `shots/c-27-spray-on.png`, `shots/b-20-crop42-off.png` | Off stays Off with only that tree's rival rings. Crop Lens On stays On. Habitat Lens also stays. |
| 2. Real tablet portrait in the quick E card | VERIFIED (with screenshot) | `proof/02-e-inspect-portrait-side-by-side-720p.png`, `proof/02-e-inspect-portrait-side-by-side-1080p.png` | 720p: `shots/c-06-wrong-detail-card.png`, `shots/c-11-cropcard.png`. 1080p: `shots/c-21-card.png`, `shots/c-22-card-detail.png` | Same picture source as Tree Info. It changes with the mark. No clipping or overlap. Dead or unsupported trees show a tidy card with no picture. |
| 3. Slim top strip replaces the tall right-hand box | VERIFIED (with screenshot) | `proof/03-top-objectives-hud-strip-720p.png`, `proof/03-top-objectives-hud-strip-1080p.png` | 720p: `shots/c-04-wrong-mark.png`, `shots/b-02-detail-why-tablet.png`. 1080p: `shots/c-24-crop-detail.png`, `shots/c-25-tablet.png`, `shots/c-30-r1.png`, `shots/c-31-r2.png` | Clear of the reticle, E card, compass and tablet, including with O and M open. |
| 4. Second-half order: Tab, waypoint, walk, F, mark | VERIFIED (with screenshot) | `proof/04-second-half-tablet-waypoint-guidance-720p.png`, `proof/04-second-half-tablet-waypoint-guidance-1080p.png` | 720p: `shots/a-02-held.png`, `shots/a-05-expanded-inside.png`, `shots/a-09-inside-pin-31.png`, `shots/a-10-arrive.png`, `shots/a-11-lens-on.png`. 1080p: `shots/b-11-detail-why-tablet.png`, `shots/b-13-outside.png`, `shots/b-14-inside.png`, `shots/b-15-pinned.png` | Each prompt follows in order and stays visible with the tablet raised. Clicks outside the dashed half do not count. |
| 5. No early "return" cue; the finish is reachable; leaving is always possible | VERIFIED (with screenshot) | `proof/05-second-half-no-early-return-720p.png`, `proof/05-second-half-no-early-return-1080p.png` | 720p: `shots/a-22-one-one-one.png`, `shots/a-30-lastcrop-norival.png`, `shots/a-31-complete.png`, `shots/a-33-undo-rival.png`, `shots/a-01-esc-pause.png`. 1080p: `shots/b-21-111.png`, `shots/b-30-state.png`, `shots/b-31-undo.png` | 1 Crop, 1 rival and 1 Habitat stays in progress. The finish appears only when no suggested Crop Trees remain, each new Crop Tree has a marked rival (if one can be marked) and a Habitat Tree is kept. Undo withdraws it. |

## Is the tall right-hand Objectives panel removed?

**Yes, from both code and screen.**
- Code: the right-hand guide card, its old objectives list and their styles are gone. A search of the reviewed commit found no leftovers.
- Screen: it did not appear in any walk type or R mode I played, at either size. The O detail is a wide panel under the strip. It opens only on request.

## The rule as applied

- No proof for an item means automatic NEEDS CHANGES. All five items have proof at both sizes, and I saw each one myself in the real player.
- "Couldn't reproduce" means automatic UNCONFIRMED / STOP. That did not apply: every item was reproduced.

## Findings

No Blocking findings.

1. **Note: the follow-up walk hides its real instructions.** Reproduce: open the Year 4 follow-up walk. The strip shows only "[Esc] → Return to Stand Map". What to look at, and the marking rules, are intact but behind O, which starts closed; the old card started open. From the code, the walk straight after a thinning does the same. Recommended next fix: put the instruction in the strip. Evidence: `shots/b-40-follow.png`, `shots/b-41-follow-detail.png`.
2. **Note: literal square brackets** around Esc in that same strip. Evidence: `shots/b-40-follow.png`.
3. **Note: first-walk wording lags after a spray with the lens Off.** The strip says "Press F for Crop Lens. Click the blue trunk for rival rings" although the rings already show. First-walk wording was outside this change. Evidence: `shots/c-23-spray-off.png`.
4. **Note: strip and detail differ on a dead tree in the first walk.** Aim at a dead tree and open O: the detail says "You can't mark this tree", while the strip still says to paint. Spraying it is refused with "Standing dead. Choose a living tree." Evidence: `shots/c-08-dead-detail.png`, `shots/c-10-dead-spray.png`.
5. **Note: old notices can linger after quick marking.** "Crop Tree recorded in the draft" can still show after a later mark. This looks like existing queue behaviour. Evidence: `proof/raw/early-720p.png`, `proof/raw/full-1080p.png`.
6. **Note: map prompt on other tablet pages.** In the second half, Tree Info and Work Plan show "Open Map on the Field Tablet…" even after that step is done. The wording is in `shots/b-03-detail-why-inspect.png`; that it stays after the step comes from the code (`RackFieldVisit.cs:191`).
7. **Note: the quick E card exists only in the first walk.** In the second half, E opens Tree Info on the tablet. This is unchanged from the base.
8. **Note: a few objective-line branches are now reached only by tests or non-teaching walks.** Harmless tidying.

## Code read

- 17 files under `Assets/ForestPrototype/` plus the handoff, all in permitted paths.
- No invented forestry rule or quota. Suggestions and rival ranks come from the engine's snapshot.
- No required test was weakened. The tests check the lens in all three modes, the prompt order, and 1/1/1 staying unfinished.
- First-walk teaching prose is unchanged. No personal names or absolute home paths were added.

## What I ran

- All supplied proof images, opened at both sizes.
- My own routes in the real player, one player at a time, on a private copy of the server: first walk and second half at both sizes; follow-up and gap walks at 720p.
- Two complete second halves with different trees, plus undo, wrong marks, leaving and returning, clicks outside the area, and marking before ever raising the tablet (`shots/c-41-markfirst.png`).
- Player logs: 11 runs. Ten have no exceptions. The other has 42 repeats of one error (84 matching log lines), **caused by my test**: I altered the data to include an unsupported species, "wych-elm", which the existing Stand Map drawing code rejects. That code is not touched by this change. The map in `shots/c-12-card-tablet.png` is blank for the same reason and is not evidence about the map.

Corrections to my own evidence:
- `shots/c-01-dead-card.png` and `shots/c-02-dead-detail.png` show the unsupported-species tree, not a dead one. The dead tree is in `c-07` and `c-08`. Both trees came from altered display data.
- One of my scripts replayed old commands and overwrote two pictures. `shots/b-31-undo.png` was restored from my contact sheet, not captured again. `shots/b-55-gap-now.png` is not evidence. That player was then closed by my script rather than through its menu.

## Not tested

- EditMode (1036/1036) and PlayMode (5/5) were already reported passing. As briefed, I did not repeat them.
- Windows, real graphics-screen feel, other window sizes, and frame rate.
- The walk straight after a thinning (read in code only).
- Follow-up and gap walks at 1920x1080.
- The longest single warning, the follow-up walk's new Crop Tree note, was not triggered. The longest I saw at 720p fits in the strip with room to spare (`shots/c-12-card-tablet.png`).
- A dead tree or unsupported species in unaltered game data.

All processes I started are closed. The reviewed worktree is clean and still at the reviewed commit.

Executed-By: anthropic/claude-opus-5-6/medium

INTEGRATION DECISION: APPROVED
