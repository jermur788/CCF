# Independent review: Extend Treatment on second and later thinnings

- Commit reviewed: `840a2df6c1cf5b3261f4af329ece776b2b719bc9` (HEAD confirmed before starting)
- Base: `4e9f838d7fa9c87baae062227ccb6517e4b80547` (three commits)
- Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## Result in short

The feature does what was asked. On later thinnings, comparable target racks now get removals around their standing Crop Trees. First-thinning proposals are the same as on the base. Nothing is approved or felled automatically, and hand-made marks are kept. I found no blocking problem and three notes, none of them caused by this change.

## What I ran and saw

All live checks used the built Release program on system-assigned ports, with throwaway save folders.

| Check | Result |
|---|---|
| Read the full diff, engine, session adapter, API and page code | Eligibility, cap and pattern logic are in `src/Core/**`. The only UI-side change is wording and passing one flag. |
| First thinning, base against head: same random actions on four stands (Scenario 1 Replica, 2-rack practice, 3-rack mixed, 5-rack Sitka), four seeds each, with hand marks, pending cuts and same-year fells | 64 of 64 preview and Accept records identical, including order, reasons and totals |
| Three thinnings in a row (Years 0, 5, 10) on the same four stands: 2 competitors per Crop Tree, 1.33, 0.5, heavy, releases plus general thinning, and general thinning only | Target racks received removals at Years 5 and 10 in every case |
| Repeat preview on a later thinning while the cuts were pending, approved and felled | Zero extra removals every time |
| Random multi-year run: 40 woodlands, 160 previews, 226 later-thinning targets | No violations |
| Source first / target later, and source later / target never felled | Both correct, with the right reason text on the staged orders |
| Target partly cut by hand this year | Proposal dropped from 9 to 6 trees for 3 hand cuts; identical whether those cuts were pending or felled |
| Very heavy sample (61% of basal area) | Target stopped at 40%, 28 removals trimmed, and the repeat preview said the limit was reached |
| Dead Crop Trees (10 of 12 died over 30 years) | Never used as release centres |
| Save and load in the middle of a later thinning | Same proposal afterwards; a preview key from before the load was refused, and so was accepting twice |
| Two older saves (schema 2 and 3) | Both load, and both give the same preview result on base and head. The schema 3 save was also played on to a second thinning, which worked. |
| On screen in Chromium (2-rack and 5-rack stands), with real clicks on Extend and Apply | 2-rack: crosses drawn around Rack 2's existing Crop Trees, Apply staged 4 Pending Fells, plan not approved. 5-rack: the one previously felled target got 6 removals. The repeat preview explained itself on both. No page errors; the only console error was the expected refusal when the sample had no cuts yet. |
| Scope, whitespace and privacy | Only seven files changed, all under this tool. No protected path, save schema or tutorial file touched. No personal names or host paths in the added lines or commit messages. |

The random run checked that no proposed tree was dead, marked, already ordered or in an extraction rack; that the 40% cap held; that no mark was lost; that nothing was approved or felled automatically; and that repeat previews did not pile on.

### Do the new tests catch breakage?

Yes. I broke the code nine ways in a disposable copy. Every break was caught by the Core tests or the live API suite:

- Core tests caught eight: same-year fells counted as history; history from any rack; history never set; no credit for same-year release cuts; no credit for general cuts; wrong nearest Crop Tree; cap ignoring existing cuts; all protection removed.
- The ninth removed only the second protection filter (`src/Core/MultiArea/Extrapolation/ProposalGenerator.cs`, the `candidates = neighbours.Where(...)` line). Core tests still passed, but the API suite failed on "repeat preview explains why no more cuts are needed".

## Findings

### BLOCKING

None.

### NOTE 1: a rack that has never been felled can still show zero removals with no reason

- Where: `src/Core/MultiArea/Extrapolation/ProposalGenerator.cs:62`, `src/Ui/MultiApi.ExtendTreatment.cs:342` and `:350`.
- Reproduce: on the Scenario 1 Replica, mark a sample in Rack 1, choose Extend and Apply, then advance five years without executing the plan (agree to cancel the work). Mark new cuts in Rack 1 and open Extend.
- Result: Rack 2 is "Comparable" with "0 Crop Trees, 0 Habitat Trees, 0 trees to fell". Its Crop Trees are still marked, but they are not released, and the rack card gives no reason.
- The same happens if the player marks enough Crop Trees by hand in an unfelled target. A similar blank result appears when the sample's Crop Trees are oak or beech and the target is pure Sitka.
- Why it is not blocking: the base does the same, and it follows coordinator decision 1 and the "first thinning unchanged" requirement. The player can still mark the cuts by hand.
- Suggestion: a later task could add a plain reason for this case, or decide that existing Crop Trees should also be released on a first thinning.

### NOTE 2: "40% basal-rack safeguard" on screen

- Where: `src/Ui/multi/store.js:744` (`rackText`) changes "area" to "rack" in the hyphenated phrase "basal-area" from `src/Core/MultiArea/Extrapolation/ComparabilityRules.cs:35`.
- Reproduce: apply an extension, then open Extend again in the same year and read the bullet on the target card.
- This wording bug is in code the change did not touch.

### NOTE 3: the existing browser driver is out of date

- Where: `tests/extend-treatment/edge-extend-treatment.mjs` clicks `#extend-open`, which no longer exists in `src/Ui/multi/multi.html`.
- I used my own browser script instead. This also predates the change.

## Coordinator decisions

I found no harm to the player from decisions 2, 3 or 4. Decision 1 is safe, but it leaves the gap described in Note 1.

## Not tested

- The suites already shown passing on this commit were not repeated in full. The extrapolation and Quick-Mark Core tests were re-run as the control for the breakage checks (29 of 29 passed).
- Damaged save files and crash recovery: the save code and format are unchanged.
- Storm damage and salvage in a live game, and Money mode. The storm exclusion was checked by reading the code and through the new Core test only.
- Microsoft Edge, Firefox and phone-sized screens.
- Unity: this change does not touch it.

## INTEGRATION DECISION

APPROVED
