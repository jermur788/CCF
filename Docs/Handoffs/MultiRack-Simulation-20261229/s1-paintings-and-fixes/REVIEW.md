# Independent review: Scenario 1 paintings and tutorial fixes

- Commit reviewed: `0027a106761f22471704ec98d3c0e6a79668f98c`. Base `c472525601fa5b7574502e3212bf3abab3916dc0`. Both confirmed; five commits, the last one docs only.
- Reviewer: Claude Opus 5.6 (`claude-opus-5-6`). My effort setting is not visible to me, so I can't state it. Read-only, no subagents.
- Lab paths are relative to `Tools/MultiRackSitkaP1Lab`.
- Builder's screenshots: `~/ccf-scratch/2d-s1-paintings-proof-20261229/`. My own: `~/ccf-scratch/rv-s1p/shots/`.

## The owner's four items

| Item | Result | Evidence |
|---|---|---|
| 1. Three warm paintings live in the introduction | **VERIFIED (with screenshot)** `intro-1.png`, `intro-2.png`, `intro-3.png` | The committed, fetched and displayed bytes match the approved files by SHA-256 on all three pages. HTTP 200, 2560×1440, no CSP or console errors, no clipped text or buttons at 1920×1080. My rerun gave three byte-identical screenshots. |
| 2. Competitors step, Stand Map wording, no dead T key | **VERIFIED (with screenshot)** `stage1-competitors.png`, `stage1-shields.png`, `stage1-step7.png` | Step 8 of 15, directly before "Finish the first half of Rack 1". Step 7 reads "Find your marks on the Stand Map." A search of `src` finds no "World Map". No Stage 2 prompt mentions T. |
| 3. Audit of the R1-124 pocket | **VERIFIED (with screenshot)** `rack1-pocket.png` | Not a boundary or gap-fill bug. The table is correct for all 15 trees. **But the pocket fits neither of the owner's two named cases. See N1: the owner needs to decide.** |
| 4. Light guidance after a refused planting square | **VERIFIED (with screenshot)** `stage3-refusal.png` | A real `PlantTooCloseToAdult` refusal at Year 8. The card shows "no room" and then the full light guide. The code uses the same branch for `PlantSpacingTooClose`; I did not trigger that one. |

## Item 3: my own judgement

**It is the rules working as designed.** `CropCandidateSpacing` offers a tree in one of three ways:

- it passes the 22.80 cm base cut;
- it, or a weaker tree beside it, has no Crop Tree or suggestion within 7 m;
- it sits in a run of eight or more unrepresented stems along the rack.

R1-124 is 22.20 cm, always had cover within 7 m in the builder's states, and its run has five stems. The accepted coverage tests fix the 5.5 m lock and the 7 m cover distance.

I also played 7,188 woodland states over 780 random Stage 1 plays. They varied the first Crop Tree, the Habitat Tree, 0 to 2 rivals felled per Crop Tree, and the order of up to 14 further Crop Trees.

| Check across those states | Count |
|---|---:|
| A pocket tree left more than 7 m from any mark or suggestion | 0 |
| A pocket tree covered only by a tree in Rack 2 | 0 |
| A pocket tree covered only by a tree in the shaded second half | 0 |
| R1-124 suggested | 23 |
| No suggestion ring left in the pocket | 1,351 |
| Of those, an eligible, unlocked tree with no stronger neighbour was still there | 913 |

So neither the half-stand boundary nor the rack boundary hides anything here.

**How it falls outside the owner's two cases.** The owner named "a bug" or "every tree is disqualified or inside a marked tree's 5.5 m lock". Neither is true. R1-124 is a sound Class A co-dominant tree, outside every lock. It is not offered only because another mark or suggestion is within 7 m.

The builder's table stops while R1-110 and R1-121 still show rings. The likelier match for "no suggestion at all" comes after the player marks both. I measured that state (Crops 99, 15, 4, 121 and 110; Habitat 122; Fell 93):

| Trees (R1) | Reason with no ring left |
|---|---|
| 110, 121 | already Crop Trees |
| 104 | locked by 99 (5.14 m) |
| 108, 112, 113, 118, 119, 123 | locked by 110 (2.32, 4.91, 5.27, 3.03, 2.41, 4.72 m) |
| 114, 116, 125 | locked by 121 (2.60, 3.39, 2.90 m) |
| 109 | suppressed |
| 122 | Habitat Tree |
| **124** | **eligible and unlocked; 5.83 m from 121, 6.14 m from 110, 8.91 m from 99. Silent only because 121 is within 7 m** |

R1-124 is therefore the one exception. Its spacing also sits inside the tutorial's own "roughly 5–7 m between Crop Trees" advice. The player can still select and mark it by hand.

## Findings

No BLOCKING findings.

**N1. NOTE, owner decision needed. R1-124 is a third case, and the handoff does not say so plainly.**
Reproduce: in Stage 1 mark R1-99, R1-121 and R1-110 as Crop Trees with Show Crop Candidates on. No ring remains in the pocket, yet R1-124 is unlocked. The handoff calls this "expected coverage" and does not test this state. The owner can:
- keep the rule (what is built now); or
- ask for eligible trees 5.5 to 7 m from a mark to be offered too. That changes accepted Core calibration across every stand and could push thinning above the 15–20% target, so it needs its own task.

**N2. NOTE, low. The stem icon gets the thinnest explanation.** The card says only "The trunk shows stem shape." It does not say that a straight line means a straight trunk and a wavy one a bend. The icons picture the shape, and hovering gives the full meaning. A few more words would help.

**N3. NOTE, low. Step 7's overview can be cut short.** Choosing Overhead completes Step 7, as it did before this change. If the Tree panel is not open on a Rack 1 Crop Tree, Step 8 then moves the camera to one. Compare `stage1-step7.png` with `stage1-competitors.png`.

**N4. NOTE, already there. `tests/intro-three-page/check-intro-contract.mjs` fails 14 old wording checks.** The base commit fails the same 14. The new painting size and hash checks pass.

**N5. NOTE, low. A few lily pads sit behind the small white captions on the introduction pages.** Everything is still readable.

## Other checks

- **Icon meanings match the live code** (`src/Ui/multi/map/map-key.js`). The triangle or circle compares the rival's height with the selected tree's, with a 1 m band. Gold C shields cover Crop Candidates and Crop Trees; green H shields cover both Habitat kinds.
- **Old saves.** I put pre-change progress into the page's own storage and reloaded.

| Saved at | Resumed at |
|---|---|
| Step 7 | Step 7, then the new card, then the first half |
| First half of Rack 1 | same step |
| Second-half card (`walk-mark`) | same step |
| Rack 2 Habitat | same step |

  Nothing jumped backwards and no required step was skipped. An already finished Stage 1 stays finished (covered by the unit test).
- **No Crop Tree marked:** the step leaves the selection alone and Continue works. With no tree selected at all, there would be no list to look at; I read that in the code and did not run it.
- **Different tree selected, or panel closed:** the step opens a Crop Tree once. After that it left alone my own selection, a mark and unmark, a switch to the Rack tab, a closed panel and Escape.
- **Image loading:** the three files total about 11.4 MB. Each fetch took 389 to 416 ms locally, all in parallel. The title page's loading bar counts them, and a failed image does not stop the introduction.
- **The 20 existing test files:** real assertions are kept. Changes are the new step ID, 14 to 15 steps, the new hashes and the versioned image address. The migration test now covers two more resume points.
- **Permitted files only:** nothing in Assets, Packages, ProjectSettings or `.p0ref`, and no Core source changes.
- No personal names or absolute host paths in the diff or commit messages. `Executed-By` is on all five commits. No "corridor" wording was added.

## What I ran

All on a scratch copy of the commit, headless:

- Release build: 0 warnings, 0 errors. Module graph: 63 modules, pass.
- The builder's Chromium script, with only its output folder changed: pass, all eight screenshots.
- `--s1-pocket`: 1/1, output matches the handoff table.
- My own mark-set probe and four browser runs for the step and old-save checks.
- Nine of the changed Node test files: all pass. The tenth is N4.

## What I did not run

- The other ten changed test files, which are browser drivers. I read their changes only.
- The full Core suite. No Core source changed.
- The desktop 3D walk return into the new step, and any window size other than 1920×1080.
- Scenario 2, full playthroughs, `selftest.sh`, the full `2d-gate.sh`, Save suites and Unity, as directed.

My servers and browsers are stopped and the checkout is clean.

## INTEGRATION DECISION

All four items are met with visual proof, and nothing found harms the player or their data. N1 should go to the owner with this result, because R1-124 is a rule choice only the owner can make.

APPROVED
