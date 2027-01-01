# Independent review: walk Tree Inspector, Option 1

Commit reviewed: `5e1b44383a7a8941772a822bbc9ed22fa5148486`. Code and player commit: `4cb88cd4df315262f668b41d7ed584b3c80ebce7`. Base: `d7f817e8199acbc26d2c869c7eefb59caadf557e`.

Paths: `EV` is `~/ccf-scratch/tree-inspector-option1-20270101-evidence`. `RV` is `~/ccf-scratch/tree-inspector-option1-review-20270101`.

## Sign-off

| # | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Three tiles match the reference; Assessment tile; no Competitors | VERIFIED | Builder cards enlarged beside reference renders: `RV/crops/b720.png`, `RV/crops/b1080.png`. Not assessed: `RV/runs/r720-3/compositor.png`. Standing dead: `RV/runs/e720-1/compositor.png`. No Competitors in any still, and two EditMode tests assert their absence. |
| 2 | Long crown words on one line; tiles widened before type shrunk | VERIFIED | Subdominant: `RV/runs/r720-1/compositor.png`, `RV/runs/w1080-1/compositor.png`. Co-dominant: `EV/hud720-2/inspector.png`, `EV/proof1080-2/compositor.png`. The type is 16.5 units, the owner's reference size (`style.css` line 94). Extra text width comes from smaller tile padding. |
| 3 | Paired traits on two lines, display only; single traits intact | VERIFIED | `RV/runs/r720-2/compositor.png`, `RV/runs/v1080-1/compositor.png`. The split is one switch in `RackWalkHud.cs`. The engine source on both 2D branches defines five single notes and no pair, so the pair was injected. See note N1. |
| 4 | Clear of the can at 720p; crisp at 1080p | VERIFIED | My measurements are below. The tightest case is 61 px at 720p. |
| 5 | Reference left, Unity right, at both sizes | VERIFIED | `EV/01-side-by-side-option1-vs-unity-1080p.png` (3840 x 1080) and `EV/02-side-by-side-option1-vs-unity-720p.png` (2560 x 720), both viewed. |
| 6 | Compile, warnings, tests, Player.log | VERIFIED | `EV/logs/final`: 0 errors; `base.norm` and `final.norm` are identical (272 warning lines each). EditMode 466/466 and PlayMode 20/20, no skips, recorded commit `4cb88cd4`. 0 exceptions in the builder's 19 Player logs and my 9. Test assessment below. |
| 7 | One unified Linux player; LoadingFix intact | VERIFIED | `build-identity.json` names `4cb88cd4`. I re-hashed all 187 files in each of the two packages against its own manifest, with no mismatch. The loading-screen commits are ancestors of the code commit. The player contains the opening title picture, the spade code and the map-pin strings. Spade and pin behaviour was not replayed. |
| 8 | Scope, privacy, wording, trailers | VERIFIED | Five files changed: four under `Assets/ForestPrototype`, plus the handoff. No names or absolute home paths in the added lines. All three commits have Executed-By. No tutorial wording changed. |

## Clearance measured by the reviewer

Measured from the stills with my own script: first row below the card to first orange row of the can.

| Case | Size | Card bottom | Can top | Gap |
|---|---|---:|---:|---:|
| Tree 68, Subdominant, one trait | 720p | 297 | 370 | 73 |
| Wrapped planted-tree name, two traits | 720p | 309 | 370 | 61 |
| Not assessed | 720p | 271 | 370 | 99 |
| Standing dead | 720p | 271 | 370 | 99 |
| Tree 68, Subdominant, one trait | 1080p | 447 | 556 | 109 |
| Wrapped planted-tree name, two traits | 1080p | 465 | 556 | 91 |

The same method on the builder's six source stills agrees with the handoff table to within about 2 px.

## Would the tests catch a break?

- On the tests-only commit all nine targeted EditMode cases and the inspector PlayMode case failed (`EV/logs/red`).
- The PlayMode test measures real text against the real tile at both scales, so clipping, overflow or an unsplit pair fails it. It also checks that the two rows line up and limits the card's bottom edge.
- EditMode covers each single note, both spellings of the pair, not assessed and standing dead.
- Existing guards ran and passed, including `OpeningPictureStaysAboveTheFirstWalkHud`, `SprayRequiresTwoLockedFramesAndAnUnobstructedWalk` and `ThePaintGoesOnWithTheInspectorOpenButNotUnderATabletOrMenu`.

## Findings

No blocking findings. Notes only:

- **N1, low.** `Traits` recognises only “Coarse branching and forked stem/trunk”. Any other pair would stay one unwrapped string and could overflow. The engine cannot send a pair today. If it gains pairs, extend this switch. To reproduce, inject `defectNote` “Minor sweep and trunk cavity”. This was read from the code, not run.
- **N2, low.** The PlayMode limit assumes the can starts at y = 372. The live can starts at 370, so the test would allow a 58 px gap. The actual tightest gap is 61 px.
- **N3, low.** The Assessment tile has text tests but no rendered fit test. Both forms fit in my live stills.
- **N4, existing.** Three RackStand tests fail on the base with fresh preferences. They pass with the private preference `CCF.RackWalk.AutoCompetitors=0`, which the final 466/466 run used. This change did not cause that.

## Method and limits

- I launched the exported player in private nested displays with isolated sessions, using a copy of the builder's rig. The not assessed, standing dead and wrapped-name states were injected by a loopback relay into the rack snapshot. They are display checks, not generated forestry.
- The wrapped case used “Rack 1 · Tree P123456789”. “Rack 12” could not be shown live because the fixture walk is in Rack 1. The exact “Rack 12 · Tree P12345” heading is covered by PlayMode. Both wrap to two lines.
- For the standing-dead still every tree was made dead, and the view was turned until a trunk was hit.
- Discarded runs: `r720-4` and `d720-1` did not open a dead tree. `w1080-2` repeated an earlier frame, so `v1080-1` replaces it. One 1080p wrapper attempt stalled before launching the player. Its cause was not investigated.
- Not verified: a repeat of compile or the test suites, the full EditMode suite, a physical desktop, the launcher, save/load, performance, other window shapes and Windows.

APPROVED
