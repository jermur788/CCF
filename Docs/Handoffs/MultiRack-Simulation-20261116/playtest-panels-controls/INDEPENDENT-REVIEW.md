# Independent review: Playtest Fixes Lane B, Panels & Controls Polish

**Commit reviewed:** `1fb9e0fce31ea36474f06221b6940991083889c9` (last code commit `a007fbaa83920ba12f448288a40c1ef0c7f7afdd`), against base `4e9f838d7fa9c87baae062227ccb6517e4b80547`.

**Result:** no blocking findings. Two small scroll defects and some wording notes are listed below.

## What was exercised

I read the whole source diff, plus the engine code behind the new wording (undergrowth loss, planted sapling year step, shelter dates, Extend targets). I built the commit (Release, 0 warnings, 0 errors) and drove the real page in headless Chrome at 1280x720 and 1920x1080, using my own check scripts. The server was the real Release build behind the builder's small Windows host, which I read first. Saves and the browser profile were in a temporary folder.

WebGL draw calls were suppressed throughout, so the map background was blank. Page layout, selection, keyboard handling and engine requests were real.

| Area | Done for real | Injected |
|---|---|---|
| Tab scroll | Seven rapid Tabs, alternating Tab and Shift+Tab 40 ms apart, from the bottom of the panel, mouse wheel straight after Tab, Tab then a list selection, 29 Crop candidates, a five-rack woodland, Stand Inspection | 900 ms network delay with a wheel scroll and overlapping Tabs during loading; each read blocked in turn |
| Advance cue | Guided `advance1` step: Show me how, open and close by mouse, Enter, Space, Escape and outside click, 12 fast toggles, a real queued fell blocking Skip to Review and its removal, Skip to Review through its dialog to Year 4; Controls lesson `advance-history` completed with one year | Tutorial progress was seeded to reach those steps |
| Sapling card | 14 planted saplings over 12 engine years; add, remove, approve and execute a shelter with the page's own buttons; unassessed, active, unsheltered, pending, approved, plan locked, and deaths from low light, ground competition and browsing; dead saplings with an expired shelter | Living with an expired shelter, expired plus pending, promoted, Scots pine and alder |
| Extend card | 50-tree sample with the safeguard trimming two removals; a target with a warning; four targets at once; a truly ineligible rack (325 against 1575 stems/ha) | None relied on |
| Rest of page | Empty Tree tab, Rack, Work Plan, Trees, Inspect Cell, Plant, Spot Clear and Learn compared with the base commit's six files served into the same session: styles and sizes of all visible elements outside the changed sections | Base files substituted in the browser |

## What held up

- Scroll stayed at the chosen offset in every case that moved to another tree from the open Tree tab. The base page went to 0 in the same test. A user's wheel scroll always won, and selecting from the list still started at the top.
- Exactly one cue was shown at each step. It sat on the arrow, moved to Skip to Review when the menu opened, and fell back to Advance Year while a queued fell blocked the skip. The new observer made no changes during 3 idle seconds and a small fixed number per open or close, so it does not loop.
- The buttons are 8 px apart, with a light border on the hovered one only.
- The sapling card matched the engine record for all 14 saplings at Years 1, 3, 9 and 12. Nothing overflowed or wrapped, and no raw readouts remain.
- Extend keeps the ineligible explanation, reasons, warning and safeguard count. The last card clears the footer by 12 px at 720p.
- Growth history appears once, directly below the three measurements, and is visible without scrolling at both sizes.
- Outside the changed sections, the only differences from base were the wider Advance group and the re-ordered Tree card. There were no content security policy violations and no page errors, apart from refusals caused by my own direct requests.
- Only the six permitted source files and the handoff changed. No personal name, host path or inline style attribute was added.

## Findings

### Blocking

None.

### Not blocking

1. **Tab still moves the panel when the rack has only one marked Crop Tree.** Mark one Crop Tree in a rack, keep it selected with candidate switches off, scroll the Tree tab down, press Tab. The same tree is reselected, but the offset fell from 568 to 156 at 1080p and from 400 to 341 at 720p. Cause: the growth history is already loaded and the old competitor reading is still held, so `renderAll` in `main.js` drops the remembered offset before `refreshCompetition` clears that reading and shortens the panel. There is no other tree to cycle to and nothing is lost, so this does not break the requirement. Suggested fix: do not drop the remembered offset until the competitor read started by this selection has finished.
2. **The offset is only partly kept when Tab is pressed with the Tree tab hidden.** At 1080p, scroll the Tree tab to 250, then open Rack or fold the panel, focus the map and press Tab. The Tree tab returns at 153.
3. **An old shelter's date can sit under the new status.** With an expired shelter, the box reads "Unsheltered" or "Pending", then "Installed Year 1". The "Expired Shelter Year 9" row below explains it, but the date would be clearer inside that row.
4. **Ground competition bands do not fit birch, alder or Scots pine.** The bands assume the 0 to 0.35 loss chance used for oak and beech. For the other three species the engine stores raw undergrowth cover from 0 to 1, which only kills below 1 m height at 0.70 or more. A 2.4 m Scots pine at 0.45 therefore reads "High" while at no risk. The current scope does not offer these species for planting, so fix this before they are enabled.
5. **A sapling killed by ground competition can show "Ground competition: Low".** Both are true, because a small yearly chance came up, but a player may find it contradictory. The "establishment" cause of death, used only by those same three species, shows no reason.
6. **Lesson text no longer matches the card.** The Stage 3 lesson tells the player to check when the sapling was last browsed; the card no longer gives the year. Lesson files were outside this lane.
7. **Existing tests pin old wording.** `tests/playtest-ch1-ch2-fixes/fixes.test.mjs` refers to the old sapling card, as the builder reported. I did not run it.
8. **Brief movement at 1080p.** The panel can show a shorter offset for a moment while a tree loads (about 153, then 200).

### Already present before this change

- After opening the Advance menu by keyboard, the arrow keys do not move to Skip to Review and Tab goes to the map. Base behaves the same.
- A warning on the Extend card reads "basal-rack safeguard", because the page replaces the word "area" in engine text.

## Not verified

- Core.Tests, Phase1Save.Tests, selftest, the full 2D gate, Unity, and the stock Linux launcher (excluded by instruction or unavailable).
- Normal map drawing, save and load, and browsers other than Chrome.
- Tutorial steps other than `advance1` and `advance-history` in play. The other step names were checked by reading; `advance-and-review` belongs to a parked lesson.
- A living sapling reaching shelter expiry or promotion through real years; those cards used injected records.
- The coordinator's module graph, whitespace and reference-file results, which I did not repeat.

INTEGRATION DECISION: APPROVED
