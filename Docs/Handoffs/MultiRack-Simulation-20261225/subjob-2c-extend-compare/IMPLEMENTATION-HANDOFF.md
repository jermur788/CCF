# Sub-Job 2C: Extend Treatment inspection and Work Plan "Compare with proposed"

- Branch: `feat/multi-2d-extend-fix-workplan-compare-20261225`, from `7dfd1cb8a09c736432d94473a9557249ea02a5af`
- Tested code commit: `091dd31b926f43567090f513f4d46da15f512c4c`. The commit after it adds only this folder.
- Not pushed, not merged.
- **Independently reviewed, then repaired once.** The review asked for changes. See [Repair 1](#repair-1), whose tested code commit
  is `c9eb3e1e9b31c5d4c6c8f262d6cd65218dfda7e3`. Where the two differ, Repair 1 is right.

## In short

1. **Inspect R2-13 now shows something.** Before, it only slid the map a little. Now the tree's details open under the button, the
   map moves in on the tree, and a ring on the map carries its name.
2. **A rack with nothing to copy is explained.** Before, choosing Rack 2 as the source gave a refused request (HTTP 409), an almost
   empty panel and a bright Apply button that did nothing. Now the panel says why and what to do, and sends no request.
3. **The Work Plan has a "Compare with proposed" button.** Nothing proposed is shown until the player chooses it.
   "Hide comparison" puts it away again.

## What was wrong with Extend

Both faults were reproduced on the untouched base at 1280x720 and 1920x1080, with the same script that now passes.

| What the player did | What the base did | Cause |
|---|---|---|
| Chose **Inspect R2-13** | The map slid slightly at the same zoom. No name, no details. A second click changed nothing | `hooks.focusProposal` in `main.js` only panned the camera |
| Made **Rack 2** the source, or opened Extend with nothing to fell in Rack 1 | HTTP 409 and a console error. The reason was only in small text at the bottom | The page asked the engine for a copy that the engine always refuses when that rack has no felling this year |

**What stays uncertain:** the report does not say which of these the owner met. "Stuck" fits the first and "an error" fits the
second. Since Sub-Job 2B a new tutorial player protects a Rack 2 Habitat Tree first, so usually sees no Inspect button. Older saves
and play outside the tutorial still do.

A third fault turned up while testing the repair: when the woodland changed during an inspection, the panel jumped to its top and
the details went out of sight. They are now brought back into view.

## How Extend behaves now

- Inspect works in the angled view, Overhead and an orbited view, in and out of the tutorial, with the panel scrolled away or
  collapsed and reopened, and from single-rack focus. In a large woodland it loads the tree's rack first.
- Choosing it again brings the map back to the tree. **Close** removes the details and the ring.
- The source rack and the ticked racks stay as they were. Leaving Rack 2 out keeps the inspection open (changed in Repair 1).
- After an edit elsewhere the proposal is read again and the same tree stays open. In the tutorial, Apply does not lock again
  (checked once by hand at 1280x720; not in the driver).
- A refused `api/multi/competition` reading (409) in the middle changes none of this.
- After a reload or a loaded save the panel starts fresh, and Inspect works as before.

**When an Extend 409 can still happen:** when the page cannot tell whether the source rack has felling, because that rack's trees
are not loaded (large woodlands); and when the woodland changes while a request is on its way. The panel then shows the reason with
**Try again**, as before.

## How Compare behaves

- It shows a table by rack, "Your marks" beside "Proposed", and rings the proposed trees on the map.
- The proposal is the engine's own read-only Extend preview, copied from the first rack that has felling. The page works out no
  forestry figure. The text says it is one option, not the only right cut, and is not in the plan.
- With no felling anywhere it says so and sends no request.
- **Hidden** by default, after leaving and reopening the Work Plan, when a lesson starts, after a reload and after loading a save.
- **Stays open** when the active rack changes, because it covers every rack. It follows the plan if the plan changes.
- The player's own marks and orders always show, open or closed.

**Decision to confirm:** on the base, the Work Plan itself showed no proposal the player had not asked for. The one row that says
"Proposed" belongs to **Quick-Mark**, which is closed until chosen and hidden in the guided tutorial. Quick-Mark is unchanged, and
so is "Basal area before → after", which is the effect of the player's own orders.

## Tutorial wording: a suggestion, not changed here

The tutorial files are outside this job. No card is wrong, but `draft-review` ("Review your Rack 1 draft.") says "Compare the marks
you made in Rack 1 with the proposed removals". Beside a button called "Compare with proposed", a beginner could take that as an
instruction to press it. Suggested replacement for that sentence:

> Look through the trees you marked to keep in Rack 1 and the rivals you marked to fell.

## Files changed

Under `Tools/MultiRackSitkaP1Lab/`:

- `src/Ui/multi/panels/work-plan.js`: inspection card, the "nothing to copy" advice, the comparison
- `src/Ui/multi/main.js`: moves the map to the tree, ring and label, wiring
- `src/Ui/multi/store.js`, `multi.html`, `multi.css`: closed-by-default state, the button, styles
- `tests/extend-compare-20261225/`: new unit tests and browser driver
- `tests/s1-tutorial-pacing-20261225/drive-pacing.mjs`, `tests/wave4-followup/drive-wave4-followup.mjs`: see below

## Checks before the review, all on `091dd31b`

| Check | Result |
|---|---|
| Release build, SDK 8.0.133, full rebuild | 0 warnings, 0 errors |
| `build/2d-gate/module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag |
| New unit tests | 13 of 13 pass. On the base 12 fail; the other guards behaviour that should not change |
| All 48 unit files (47 existing, 1 new) | 211 tests: 210 pass, 0 fail, 1 skipped |
| New browser driver, 1280x720 and 1920x1080 | At each size: fault 7, guided 20, free 32, changes 17, many 12. All pass |
| Same driver, `fault` route, on the base | 2 pass, 5 fail at each size: the owner's fault |
| `drive-pacing.mjs`, both sizes | few 50, nothing 49, panel 38, dropped 51. All pass |
| `drive-pacing.mjs`, 1280x720 only | old 35, nearby 49, empty 47, later 49. All pass |
| `drive-wave4-followup.mjs`, both sizes | 10 of 10 pass |
| At 1280x720 | `drive-final-behaviour` 56, `drive-save-continuity` 86, `drive-flow-a` 2: all pass |
| `test-extend-preview-rings.mjs` | 21 assertions pass |

"Zero errors" covers console, page and HTTP errors. The `changes` route causes one competition 409 on purpose, counts it, and
expects nothing else.

### Drivers that do not pass

| Driver | On this branch | On the base |
|---|---|---|
| `wave2a-panels` | Rack selector button never appears | Same |
| `playtest-fixes-20261217` | 6 pass, 3 fail | Same three |
| `quick-mark-smoke` | Stops at varying points; furthest is "stageable preview" | Same |
| `wave1-controls-colours-workplan` | Start is unreliable; furthest is 16 passes, then tree MA-A-0075 | Same, using a scratch copy with two added pauses |
| `s2-playable-screen` | Stops in the opening pages, before any panel | Same |

## Tests changed, and why

- `drive-pacing.mjs`, route `panel`: expected exactly one 409 when Rack 2 is the source. It now expects no error at all.
- `drive-wave4-followup.mjs`: relied on that same 409 to test late and repeated refusals. It now takes Rack 2's trees off the page
  first, which is when the engine is still asked. Every assertion is unchanged.

## Not tested

- Windows, the desktop launcher, Unity, a real graphics card and a screen reader.
- Core.Tests, Phase1Save.Tests, `selftest.sh` and the full `2d-gate.sh`, as instructed.
- A save file made by an older release. Older saves were imitated by rewriting the saved lesson progress.
- Other drivers that open these panels but were not run: `b11-playtest-fixes`, `edge-extend-treatment`, `terrain-contours-ui`,
  `tutorial-s1-50yr`, `view25d-management-graphics`, `woodland-builder-*`, the pacing route `many`, and the drivers Sub-Job 2B
  already listed as failing on the base.

## Screenshots (1280x720)

| Before | After |
|---|---|
| ![Inspect before](screenshots/1-before-inspect.jpg) | ![Inspect after](screenshots/2-after-inspect.jpg) |
| ![Rack 2 as source, before](screenshots/3-before-source-rack-2.jpg) | ![Rack 2 as source, after](screenshots/4-after-source-rack-2.jpg) |

| Work Plan by default | Compare chosen |
|---|---|
| ![Work Plan](screenshots/5-work-plan-default.jpg) | ![Comparison open](screenshots/6-work-plan-compare-open.jpg) |

## Run it again

From `Tools/MultiRackSitkaP1Lab`, after the Release build and with `PLAYWRIGHT_MODULE` set:

```
node --test tests/extend-compare-20261225/extend-compare.test.mjs
node tests/extend-compare-20261225/drive-extend-compare.mjs <output dir> <1920|1280> <fault|guided|free|changes|many>
```

## Repair 1

Tested code commit: `c9eb3e1e9b31c5d4c6c8f262d6cd65218dfda7e3`. The commit after it changes only this folder.

### The fault

With Rack 2 unticked and nothing inspected yet, **Inspect R2-13** moved the map but showed no details and no ring. Ticking Rack 2
again then found Apply unlocked, although the player had been shown nothing.

The button and the details asked different questions. The button asked "does the panel suggest this tree?". The details and the ring
asked "is this tree in a ticked rack?". The click counted as a look either way.

### The fix

`extendInspection` in `work-plan.js` now asks the button's question, so the button, the details and the ring always agree. The
engine's first reading already covers every rack, ticked or not, so a player can look at a tree before deciding to tick its rack.
No new request and no new figure are needed. A click counts as a look only when the details are shown.

### Chosen behaviour

- **Rack not ticked:** Inspect works. The details add "Rack 2 is not ticked, so Apply leaves this tree out."
- **Unticking and ticking:** an open inspection stays open, so there is no hidden one to come back. A closed one stays closed.
- **Unticking and ticking without a look:** Apply still waits, and the tutorial card still asks for the look.
- **After a real look:** Apply stays unlocked while the panel stays open, even after Close. A new source, or leaving the tab, resets it.

### The other states

| State | Result |
|---|---|
| Rack unticked | **Was broken**, fixed |
| Click landing after the woodland changed, before the page is redrawn | **Was broken**: it moved the map and counted as a look. Now it does neither |
| Tree no longer suggested, Rack 1's felling removed, or the reading failed, and later suggested again | **Was broken**: the old inspection came back by itself. Now it is over |
| Being read again, or failed with Try again showing | Button and details both work |
| Woodland changed, not read yet | No button, no details, no ring |
| Another source rack | No button and no old ring. Back on Rack 1, the look is asked for again |
| Approved plan | Inspect works. Apply stays locked and says why |
| Rack not loaded, five-rack woodland, other Habitat Trees | Works, ticked or not |
| No stand view (no WebGL) | The details open and say "The map can't show it right now." |

The tutorial cards for "inspect first", "Rack 2 unticked", "other source" and "nothing offered" were checked and stay correct. No
tutorial file was changed.

**Also changed:** when the first rack with felling is not Rack 1, Compare now ends "To use it, open the Extend tab and set Source
sample to Rack 3."

![Inspect with Rack 2 unticked](screenshots/7-inspect-while-unticked.jpg)

### Checks, all on `c9eb3e1e`

| Check | Result |
|---|---|
| Release build, SDK 8.0.133, full rebuild | 0 warnings, 0 errors |
| Module graph | PASS: 55 modules, acyclic, 1 module script tag |
| Same 48 unit files | 218 tests: 217 pass, 0 fail, 1 skipped |
| Unit tests for this work | 20 of 20. On `63c9981a`, 6 of the 20 fail |

| Browser route | 1280x720 | 1920x1080 |
|---|---|---|
| `drive-extend-compare` fault | 7/7 | 7/7 |
| guided | 20/20 | 20/20 |
| free | 32/32 | 32/32 |
| changes | 17/17 | 17/17 |
| many | 15/15 | 15/15 |
| unticked (new) | 26/26 | 26/26 |
| nomap (new) | 4/4 | 4/4 |
| `drive-pacing` few | 50/50 | 50/50 |
| nothing | 49/49 | 49/49 |
| panel | 38/38 | 38/38 |
| dropped | 51/51 | 51/51 |
| old | 35/35 | not asked for |
| `drive-wave4-followup` | 10/10 | 10/10 |
| `unticked` on the reviewed build `63c9981a` | 8 pass, 8 fail | 9 pass, 7 fail |

On the reviewed build the `unticked` route stops early, because the details it needs to close never open.

No unexpected console, page or HTTP errors. `changes` causes one competition 409 on purpose and `wave4-followup` three Extend 409s.

### Tests changed

- Two of this job's own checks expected unticking to close the inspection. They now expect it to stay open.
- After the tick box is used, the driver scrolls back to the details before checking them, because using the box scrolls the panel.

### Not tested in Repair 1

- The click-before-redraw case, the "no longer suggested" case and the "being read again" case are covered by unit tests only.
- The drivers in "Drivers that do not pass", and the final-behaviour, save-continuity and flow-a drivers, were not run again.
- Everything under "Not tested" above still applies.
