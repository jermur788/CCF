# Stem form portraits in the Tree panel

Ready for independent review on `feat/multi-2d-stem-form-portraits-20261229`. Local only.
Base `6adf559d19027d4b94a50011d332868b90317d20` · tested code `4cf1578ce2d3a266436247a80f10d84b0b86aba1`.

The Tree panel now uses the same stem key as the icon. Habitat Tree wins, then Crop Tree, then coarse, forked, cavity or sweep, then pruning, then woodland. Candidate shields alone leave the form visible. A straight, unspecified or missing form falls through to pruning or woodland. Dead and felled trees and unknown or unsupported species still have no portrait.

Only the illustration catalogue, portrait selector and four portrait checks changed. All 24 original drawings match the base byte for byte. All 24 new drawings match the approved SVGs for the six species. No changes to map drawing, simulation, saves, tutorial or CSS.

## Try it

Start Scenario One and pause the lesson under Learn. On the Stand Map, search for R1-99 (straight), R1-122 (coarse candidate) and R2-13 (forked) across the two racks. Mark R1-93 as Habitat and R1-11 as Crop. Remove each mark to see the form return. Advance one year and reopen Tree.

[Before, marked and unmarked at 1280 × 720](marks-1280.png) · [Straight, coarse candidate, forked and year-one sweep at 1920 × 1080](forms-1920.png) · [Full Stand Map with R2-13](stand-map.webp)

## Checks

- Base passed 29/29 portrait checks and 59/59 script files. Separate 1280 × 720 browser checks failed on the old long title and the Close button overhang. The mixed run stopped at the first title and the birch run had 20 failures. The checks now measure the short title and allow the button to extend into the grid gap.
- Release UI built with zero warnings or errors. All 63 modules were reachable without cycles. The final portrait test passed 32/32 and all 59 script files passed. Putting form before Crop caused three failures and removing form caused four. Both changes were reverted.
- Chromium at both sizes passed 32 Scenario One checks, 11 mixed woodland checks and 100 preset checks per size. The titles were legible. The portraits followed the stem icons and both marks took priority. The 246 starting trees had no cavity, so cavity coverage used fixtures and the contact sheet.
- Comparing the two original portrait modules with the new ones gave identical bounds for nine elements in nine selections and mark states at both sizes, after the readings settled.
- The script run resumed after a shell interruption. Two large preset runs lost WebGL. The full rerun passed after moving temporary files off a volume that hit its quota.
- No C# or project files changed, so the .NET test suites were skipped. Raw evidence is in the scratch folder `stem-form-portraits-2d-20261229`. Review, publication and integration remain pending.
