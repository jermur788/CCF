# Task 5 review: Stage 3 ground-square tools

- Commit reviewed: `5bf874567891918cfea55ef4b743212ff73bfed4`
- Base: `85d60543b00bdb034235b2e2ce0a83d3966e4d73`
- Method: full diff read, then real mouse and keyboard in headless Chromium on fresh local servers, compared with the local API. The Stage 3 start came from the game's own playtest checkpoint button. No player state was injected.

## Results

| Item | Result | Evidence |
|---|---|---|
| Both Release builds, SDK 8.0.133 | PASS | 0 warnings, 0 errors each |
| `module-graph.mjs` | PASS | 64 modules, acyclic |
| `golden.mjs` | PASS | Year 8, 18.9 s |
| `stage3-two-beech.mjs` 1280 | PASS | 0 console or page errors |
| `square-ground.mjs`, `square-walk.mjs` 1280 | PASS | Both exit 0 |
| New drivers fail on the base UI | PASS | Base UI rebuilt: ground fails on the missing opening text, walk fails on the missing `#square-actions`. Candidate restored and rebuilt afterwards |
| Scope | PASS | Product edits only in `src/Ui`; test edits only in `tests/stage3-checkpoints`. No engine or Save v3 change. The one-line C# and csproj edits only serve `square-tools.js`. Only Stage 3 card text changed |
| No maths or thresholds in JS | PASS | Values come from `api/multi/cell`; bands from the existing `lightWord`; guidance text is the existing wording split by species |
| 1. Opening text and optional felling | PASS | Driver fells two trees before planting. My run felled one mid-lesson, in the same plan as the first beech, and still reached `advance-regen` |
| 2. Popup values against API | PASS | Up to 6 squares in each rack at Year 8, after Execute and in Year 9, at 1280 and 1920: name, band, light, bramble, bracken and browse all match |
| 2. Popup placement | PASS | Same squares: inside the window, clear of the right panel and tutorial card, pointer square never covered |
| 2. Clicks with popup open | PASS | A click on a square underneath the popup planted in that square |
| 2. Late replies | PASS | First reply held 1.5 s, for right-click and hover: only the second square was shown. Changing mode dropped the pending popup |
| 2. Fast sweep | PASS | 192 moves, 0 requests; one request after stopping. 40 squares at 200 ms each, 0 requests |
| 2. Drag, zoom, overhead, lens, pane, year | PASS | Drag, wheel, fit, overhead, lens, pane and year changes close it. Right-drag never opens the action card |
| 2. Esc order | PASS | First press closes the popup, second leaves Plant |
| 2. Crowns in the way, outside the rack, touch | PASS | Crowns do not block the reading; nothing opens outside; a touch tap still previews planting |
| 3. Right-click and Shift+F10 | PASS | Names the right square in both racks; buttons side by side; focus lands on the first enabled button; Esc returns to the map |
| 3. Shortcut safety | PASS | Does nothing in the Encyclopedia search box or under a dialog. No existing Stand Map key uses it |
| 3. Occupied square | PASS | Engine refusal shown in plain words, nothing queued |
| 3. Approved plan | PASS | Plant disabled, Pin available, plan stays approved |
| 3. No desktop host | PASS | Plant here completes the lesson entirely on the Stand Map |
| 4. Clear controls, same rack after a walk | PASS | Pin (7, 8), inspected (7, 4): each control names its square and changes only that one (driver, through API) |
| 4. Clear controls, different racks after a walk | PASS | Pin in Rack 1, inspected square in Rack 2, at both sizes. API shows one clear order, in the named Rack 2 square. Clearing the pin left orders unchanged |
| 4. No pin | PASS | Clear pin hidden |
| 4. Shelter | PASS | None, Pending and Approved shown per planned sapling; add and remove work before approval; no buttons after approval. Living-tree and expired text match the engine's expiry year (17) |
| 5. One highlight at a time | PASS | Exactly one: Work Plan, then Approve, then Execute. Leaving the plan pane leads back to Work Plan |
| Stage 3 end to end | PASS | Two beech, four single-year advances, `inspect-young-trees` in Year 12, same year and step after reload |
| Scenario 2, 3 and Woodland Builder | PASS by reading | New tools, markers and shelter wording are gated on the Scenario 1 woodland; not played |

## Findings

No blocking findings.

Notes:

1. **NOTE: keyboard zoom leaves the popup open.** Plant, right-click a square, press `+`. The map zooms (the square moved about 23 px) but the popup stays. It still names the correct square. Wheel, drag and arrow keys do close it.
2. **NOTE: Shift+F10 works when the inspected square is off screen.** Inspect a square, drag the map until it is out of view, press Shift+F10. The card opens at the left with no marker in sight. Its title and actions are still correct.
3. **NOTE: the action card covers neighbouring squares.** They need Esc or a click elsewhere first. This is normal for a card with buttons.
4. **NOTE: no reason is given beside the disabled Plant button on an approved plan.** The right panel explains the lock.
5. **NOTE: Shift+F10 is missing from the "Mouse and keyboard controls" list.** It is shown in the map status line.
6. **NOTE: test coverage.** The new drivers do not delay a reply, so they would not catch the loss of the late-reply guard. They also do not cover a pin and inspected square in different racks. Both work in my runs.

My first scripts had mistakes, which I corrected: a right-click aimed under the open card, wrong routes to a text box and the felling box, and an undeclared variable. One right-click probe at the exact map centre (640, 360) got no popup; 2 px away it worked, and a grid of other points had no misses. It appears to lie exactly on the line between the racks. My occupied-square script ends non-zero because the session helper counts the expected 409 refusal as a console error.

## Unverified

- A real Unity walk. The desktop receiver was a stand-in; registration and proposals used the real local endpoints.
- Scenario 2, 3 and Woodland Builder in play.
- Physical touch hardware and screen readers.
- The required drivers at 1920, which I did not rerun. My own scripts covered popup values, actions and clear controls at that size.

APPROVED
