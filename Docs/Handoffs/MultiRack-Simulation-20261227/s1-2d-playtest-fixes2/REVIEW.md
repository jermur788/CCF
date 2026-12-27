# Independent review: Scenario 1 map playtest fixes 2

- Commit reviewed: `c9028f4c1bff9a13de5683ee818f8b1a5342b848`
- Base: `e520b3b5e3d8844eaf56c75f8ec50ce4686693c8`
- Reviewer: Claude Opus 5.6, medium. Read-only for product and tests.

## Findings

No blocking findings. Requirements A to D are met and only allowed paths changed.

Notes (not blocking):

1. **Tab does nothing for about half a second after C.** Reproduce: Crop Candidates on, select a ringed tree, press C and then Tab at once. Expected: Tab moves on, or says it is waiting. Actual: the press is ignored silently while the mark is saved. In one timed run Tab worked again after 508 ms, and it then went to the right tree. The same busy check is in the base, so this change did not cause it.
2. **"Both overlays on" cannot be reached on screen.** The two switches turn each other off, as in the base. The Crop, Habitat, marked order works when both are forced on, but the shortcut list and handoff read as if a player can do this.
3. **"Stem" remains in three prompts in `03-timber-habitat.js`** (lines 82, 92 and 301; line 301 is a live Scenario 2 card, "wildlife stems"). It means a whole tree there, so "trunk" would be wrong. "Tree" would be plainer. The Scenario 1 and controls lessons have none.
4. **Twelve test files outside the author's list fail, 23 failures in all.** The same tests fail with the same messages on the base, so they are not regressions.

## What I ran

- Core DLL hash and SDK 8.0.133 confirmed. Release build 0 warnings, 0 errors. Module graph passed with 55 modules.
- The 18 listed node test files: 170 passed, 0 failed.
- The other 38 node test files: 94 passed, 23 failed, in 12 files. I reran those 12 on the base and compared them (note 4).
- My own Chromium drivers, with real keys and mouse and no page or console errors:

| Driver | 1280x720 | 1920x1080 |
| --- | --- | --- |
| Scenario 1, map-only route up to the applied Extend | 46 of 46 | 46 of 46 |
| Scenario 2, sloping ground, Tab and cards | 31 of 31 | 31 of 31 |

These covered:

- **Tab:** click a crown, C, then Tab. Full forward and backward cycles visited every ring once and no marked tree, within the guided half. Also starting from a marked tree, crop rings used up, then habitat rings, then marked trees, and nothing to visit. Tab still steps trees after a mouse click on a tick box or the card. Text field, dialog and F6 keep normal Tab.
- **Overhead:** O, T and the button after pans, after a zoom, with another tree selected, and from aims above and below sloping ground. The point on the old centre line stayed at the screen centre (0.0000 m miss, same zoom and heading) and rested on the hillside.
- **Tutorial:** Rack tab highlight, Q / E, Extend highlights for the tab, an unticked Rack 2 and Apply, then real Rack 2 orders. Progress saved without the new card reopened on Extend after a page reload.
- **Cards:** guidance open, "Why" collapsed or absent, no old button. I looked at the screenshots at both sizes. The ring wording matches the rings drawn.

Would the tests notice a break? I broke a disposable copy seven ways, and the author's tests failed each time:

- Focused browser driver: old Tab rule, Overhead back to the stand centre, forced inspection.
- Node tests: no save migration, last ring dropped, Habitat skipped, inspection gate back.

The changed and removed assertions match the requested behaviour.

My first driver runs had failures caused by my own script: wrong field names, text left in a field, and the introduction after a reload. I corrected those and reran. The counts above are the final runs.

## Not tested

- Real Unity, the desktop app or Windows. The live 3D card was judged from the author's screenshots and logs on this commit, which use a stand-in player.
- The long acts and browser routes were not rerun. The author's logs on this commit show them passing.
- O while inspecting a proposal: covered by the author's focused driver, which I ran only on broken copies. That check passed in the two runs that reached it. My own route offered no tree to inspect. The separate Stand Inspection is switched off in this build.
- `drive-replay.mjs` and `verify-legacy.mjs`: recordings are not on this computer.

INTEGRATION DECISION: APPROVED
