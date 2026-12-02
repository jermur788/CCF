# 2D UI redesign mockup — 2 December 2026 (Lane E)

This is a design mockup for sign-off. It is not production code. `index.html` is one self-contained
page: all the CSS, SVG artwork and plain JavaScript are inside the file. It makes no network
requests and uses no fonts, images or libraries. To open it, double-click `index.html` (it works
from `file://`). The page targets 1920×1080 and 1280×720.

Nothing in the page talks to the simulator. Buttons change only what the page shows. Reloading
the page resets everything.

## The three tabs

1. **Work Plan** — the Work Plan as a large centred overlay on top of a dimmed, blurred woodland
   map. The map does not respond to clicks. The overlay has:
   - six **Work Plan Quote** cells, ending with the projected basal area;
   - the 14 marked trees in two rack cards side by side, with an action pill on every row;
   - a bottom commitment bar that stays visible.
2. **History** — four hand-drawn SVG charts covering Year 0 → 16 (basal area, average DBH, living
   stems and seedlings, cumulative timber and deadwood), with the thinning years (Y4, Y9, Y14)
   marked. Clicking a year opens a single-year view built from small charts. The **Then vs. Now**
   toggle shows a visual card for crop tree R1-52 (Beech).
3. **Deadwood Icons** — a sample canopy strip with gold crop-tree rings, plus five candidate
   deadwood icon styles (A–E) drawn side by side. Each option has a standing snag, a fallen log and
   a felled stump. **Today** shows the current icons for comparison.

## Design decisions and why

- **The product's own tokens.** The colours are copied exactly from the live `multi.css` `:root`.
  Gold appears only for crop trees and for retained selection (`Keep for Own Use`). Pale blue means
  approved, amber means pending or draft, and pale grey or tan means deadwood or stumps.
- **Pills differ by shape, not only colour.** `Sell & Extract` is a solid blue capsule.
  `Keep for Own Use` is a gold-outlined rounded rectangle. `Leave as Deadwood` has a dashed pale-grey
  border. Every pill also carries its text label, and the active pill shows a tick.
- **Two-step commitment gate.** `Approve Work Plan` and `Execute Work Plan` are separate buttons.
  Execute stays disabled until the plan is approved. It then opens a confirmation dialog, and
  confirming leads to an `Executed` receipt. Editing an approved plan withdraws the approval, so
  Execute can never run on a plan that changed after approval.
- **The minimum fee is easy to see.** The contractor-cost cell shows €2,500, the struck-through
  calculated figure €1,880, and a "minimum fee applied" badge. The commitment bar repeats the
  `€2,500 minimum contractor harvest floor`.
- **Overlay width.** About 82% of the viewport, capped at 1440 px. At 1280 px wide it grows to
  about 91% so that all 14 rows fit with no scrolling and no cut-off text. If a smaller screen
  forces scrolling, only the tree list scrolls; the summary and the commitment bar stay put.
- **History opens on the whole-scenario view.** When you open a single year without picking one
  (the "Open latest work year" button), it shows **Year 14**, the latest year with work.
- **Icons are judged at true map scale.** 1 px ≈ 0.1 m at 100%. Zoom changes the sample's SVG
  `viewBox`, not the page layout, so labels stay sharp and the layout never jumps. Every option card
  shows the same canopy excerpt at the same scale and states its drawn footprint.

## Deliberately not built

- No engine calls, no saving, no ecology changes, no real map interaction.
- Year-view cash and retained figures for Y4 and Y14 are plausible mock values, kept consistent
  with the timber steps in the chart data (about €114/m³ net). The Y9 figures come from the brief.
- When you change a pill or remove a tree, the quote is recalculated with simple mock rates that
  were back-solved from the brief's numbers. These are not the simulator's pricing rules.
- The Then vs. Now basal-area line is a sketch between the two given values, not real yearly data.

## Controls

- **Tabs:** click a tab, or focus the tab strip and use ← / → / Home / End.
- **Work Plan:** click a pill to change a tree's action. **×** removes a tree and **Restore**
  brings it back. **Approve Work Plan** enables **Execute Work Plan**, which opens the confirmation
  dialog (**Go back** or **Execute Work Plan (mock)**). **Cancel approved plan** returns the plan to
  draft. **Reset mockup** appears after execution. The close button (top right) hides the overlay;
  **Reopen Work Plan** brings it back.
- **History:** click a year button (Y0–Y16) or any chart column to open that year. In the year view,
  use **← Back to whole scenario** or the previous/next year buttons. The **Then vs. Now** toggle
  shows the crop-tree card.
- **Deadwood Icons:** **Sample zoom 60% / 100% / 150%** rescales the canopy samples. **Today / A–E**
  (or an option's name button) chooses which icons appear on the large canopy strip.
- Everything is a real `<button>` and works with Tab / Enter / Space.

## File fence

This task adds exactly two files: `Docs/Mockups/2d-ui-redesign-20261202/index.html` and this
`README.md`. No other tracked file was added, edited, moved or deleted.
