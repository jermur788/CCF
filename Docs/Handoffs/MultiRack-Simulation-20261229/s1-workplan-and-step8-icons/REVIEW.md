# Independent review: Scenario 1 Work Plan (A2) and Stage 1 Step 8 icons

**Commit reviewed:** `704bc6c9012ffc740cbb3ca9bcc2ba0fea978fe8`. The base `6f9834c33ae393b27e1016665f3c3485dbff3838` is confirmed as its ancestor, five commits back.

Images are in `~/ccf-scratch/2d-workplan-step8-proof-20261229/`. Mine are in its `review/` folder. I drove the real page through clicks in headless Chromium at 1920x1080 and 1280x720. The only exceptions were the direct focus, key-press and scripted-click attempts on Execute.

## Item 1: Work Plan

| Requirement | Result |
|---|---|
| Live panel matches the A2 design | VERIFIED (with screenshot) `01-workplan-side-by-side-1080p.png`, `review/draft-1920.png`, `review/long-1920.png`. Same count strip, three basal-area tiles, order rows, prune card and button pair. The live tabs, help button, Compare and receipt are extra. |
| Summary metrics clearly at top | VERIFIED (with screenshot) `review/draft-1280.png`, `review/long-1280.png`. They stay fixed while the orders scroll. |
| Many orders easy to scan | VERIFIED (with screenshot) `review/long-1920.png`, `review/long-1280.png`. With 13 orders, 6 full rows show at 1080p and 4 at 720p. Only the list scrolls. |
| Clean spacing for Edit plan and Cancel approved plan | VERIFIED (with screenshot) `02-workplan-approved-720p.png`, `review/approved-1920.png`. Equal widths, 12 px apart, and 12 px above Execute at both sizes. |
| No clipped or overflowing buttons or text | VERIFIED (with screenshot) `review/draft-1280.png`, `review/approved-1280.png`, `review/executed-1280.png`. No sideways page or panel overflow in these Scenario 1 states. See F1 for a Money-on table. |
| Side-by-side reference and live proof | VERIFIED (with screenshot) `01-workplan-side-by-side-1080p.png` |
| Details, Remove, Approve, Edit plan, Cancel | VERIFIED (with screenshot) `review/details-1280.png`, `review/approved-1280.png`, `review/empty-1280.png`. Edit kept the same four order IDs. Cancel cleared the plan. |
| Execute runs once, with receipt and recovery graphic | VERIFIED (with screenshot) `review/executed-1280.png`, `review/receipt-1280.png`, `review/recovery-1280.png`. A double-click sent one request. Rack 1 went from 123 to 119 trees. |
| Execute cannot act on an unapproved plan | VERIFIED (with screenshot) `review/draft-1280.png`. Mouse click, focus with Enter and Space, and a scripted click sent nothing and changed nothing. It stayed disabled after changing tabs. |
| Money on: quote, felling choices and buttons usable at 1280x720 | VERIFIED (with screenshot) `review/money-draft-1280.png`, `review/money-details-1280.png`, `review/money-quote-1280.png`, `review/money-approved-1280.png`. Sell to Keep updated the net figure and survived Edit plan. See F1 and F2. |
| Tree, Rack, Extend and More still lay out properly | VERIFIED (with screenshot) `review/tab-tree-1280.png`, `review/tab-rack-1280.png`, `review/tab-extend-1280.png`, `review/more-1280.png` |

## Item 2: Stage 1 Step 8

| Requirement | Result |
|---|---|
| Straight and wavy stem icons inline | VERIFIED (with screenshot) `03-step8-icons-side-by-side-1080p.png`, `review/step8-1920.png` |
| Crown-height icons inline (up, circle, down) | VERIFIED (with screenshot) `review/step8-1920.png`, `04-step8-icons-720p.png` |
| Habitat shield, with the Crop shield beside it | VERIFIED (with screenshot) `review/step8-1280.png` |
| Concise plain-English explanations | VERIFIED (with screenshot) `review/step8-1280.png` |
| Mist & Ink card style | VERIFIED (with screenshot) `03-step8-icons-side-by-side-1080p.png` |
| All icons load and align | VERIFIED (with screenshot) `review/step8-1280.png`. All seven are 22x24 px and share a line within each row. They are drawn in the page, so there are no image files to fail. |
| Card not clipped at 1280x720 | VERIFIED (with screenshot) `04-step8-icons-720p.png`. The card ends at 489 px of 720, with Continue visible. |
| Works with a different tree or no tree selected | VERIFIED (with screenshot) `review/step8-none-1280.png`. All seven icons also stayed in place with R1-118 selected. |

## The two facts to verify

1. **A2 has no approved state: confirmed.** The mockup's Work Plan modes are draft, long and later, and the word "approved" does not appear in its source. The approved bar is a reasonable extension of the draft pair.
2. **No Scenario 2 tutorial step showed the icon list: confirmed, with one addition.** The icon key is used only in the Stage 1 lesson, and the source is as the coordinator described. Stage 1 itself once had a dedicated inline stem-icon callout, added in `9a3b8cf9f` and dropped from the lesson in `0fa08e261`. Its unused drawing function, `renderStemIcons`, is still in `tutorial/runner.js`. This does not affect the result.

## Are the proof images honest?

Yes. My own captures of Step 8 and the approved panel, at both sizes, showed no visible pixel differences from the builder's in the panel area. The 1080p draft differed only in the first row's symbol: the builder had another tree selected, which adds the competitor number. `02` and `04` are identical to the raw captures.

## Findings

No blocking findings.

**F1. Minor, introduced by this change: cramped approved-orders table with Money on.**
- To reproduce: start a custom woodland with Money on, fell a few trees, approve, then open "Approved felling orders" at 1280x720.
- The heading breaks as "Dispositio / n". The text in the "Sell & Extract", "Keep for Own Use" and "Contractor" labels runs onto their rounded borders. The label padding fell from about 8 px to 1 px, and the old layout used roomier cards.
- Images: `review/money-approved-open-1280.png`, compared with `review/base-money-approved-table-1280.png`.
- Why it does not block: every word is readable, the text boxes stay inside the labels, and nothing is cut off. It sits in a closed, read-only section. Scenario 1 has no money display, so it never appears there. The editable felling choices in the draft are clean. I recommend a small CSS fix before or soon after combining.

**F2. Minor: Money on leaves little room for orders at 1280x720.**
- The quote comes first and the prune card takes about 100 px even with no eligible trees. No order row is visible until you scroll.
- In the approved view the scroll area is 153 px, and the income and net cash tiles are cut by its lower edge until you scroll.
- Images: `review/money-draft-1280.png`, `review/money-approved-1280.png`. Everything is reachable and the buttons stay fixed. Shortening the prune text would help.

**Notes (optional)**
- Approve shows "Approve plan", but its accessible name starts "Approve whole…". Voice-control users who say the visible words may not match it.
- The receipt's "Felled and why" column was already narrow. It is now 82 px instead of 91 px at 1280.
- Several older messages still say to cancel the approved plan before editing, although Edit plan keeps the orders. This change did not add them.

## Code and boundary checks

- **Dropped functions:** none found. Every element ID in the old page still exists. Quick-Mark opened with its preview. The Scenario 2 rack cut opened its position list. A clear-undergrowth order could be added, switched to Landowner, approved, returned to draft and removed. Tutorial focus targets, warnings, planting and salvage code are still connected.
- **New forestry, cost or volume maths:** none. The panel counts marks and uses the existing basal-area reduction function.
- **Release build:** 0 warnings, 0 errors. **Module graph:** passed, 63 modules.
- **File boundary:** 10 files, all allowed. No Core, Assets, Packages or ProjectSettings changes.
- **`.p0ref/SitkaLab.Core.dll`:** SHA-256 matches the required value.
- **Personal names or absolute host paths added:** none found.
- **Driver:** its layout, spacing and order-ID checks are real comparisons that can fail.
- **Browser errors:** no console or page errors in the completed runs of this commit.
- The worktree is clean, and everything I started has been stopped.

## Not tested

- Planting, shelter, salvage and prune orders in the browser (no tree was eligible for pruning in my Money-on woodland). I checked these by reading the code.
- Staging a Quick-Mark, or confirming a rack cut.
- The missing-readings and after-load warnings, and a plan the player cannot afford.
- Year advance, recovery after several years, and later tutorial stages.
- The 97 Node tests and the builder's driver were not rerun, as instructed.
- Scenario 2 sweeps, full playthroughs, `selftest.sh`, `2d-gate.sh`, Save suites, Unity, Windows and other browsers.

INTEGRATION DECISION: Both requested items are present, match their references and work at both sizes, with no blocking findings; F1 is a small Money-on table fix I recommend but do not require before combining.
APPROVED
