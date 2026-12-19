# Track 2 — Independent Review: mouse controls (left-click spray, right-click clear)

- **Role:** Independent Reviewer. This thread did not write or review this work before.
- **Reviewer model:** Claude Opus 5.5, effort high, fast mode, fresh thread. This is the same model family as the author; the
  owner allowed that.
- **Branch:** `docs/track2-3d-marking-tutorial-spec-20261219`.
- **Commit reviewed:** `b66af39a2f48c2783091af8f8f7b6c1426bf7302`. After `git fetch origin --prune` the remote tip matched it,
  both at the start and before this review was written.
- **Delta:** `4f82414bf11b47b28fd03372000dc9916beb03d3..b66af39a`. That is 4 commits: `75c3e1a8`, `a7f6ada6`, `2ab59f96` and
  `b66af39a`. `4f82414b` had been approved earlier.
- **Code references (read with `git show`, not run):**
  - Unity: `2e156ee5284b1648f7b2367db50982796901be38`;
  - 2D/engine: `300d6796ea990a0dd991292db33662d88b618711`.
- **Date:** 2026-12-19. Nothing was merged.

## Owner decision under review

Quoted: "use left-click spray and right-click clear, add it".

What it means in the 3D rack walk:
- C, H and X choose the spray colour, and they still mark an aimed tree directly.
- Left-click sprays the chosen colour on the aimed tree.
- Right-click clears the aimed tree's mark.
- Backspace and U still clear.

Rules that must still hold:
- Habitat Trees still refuse Fell.
- Marks are staged only and never approved automatically.
- All rules stay in the C# engine, and no wire field is added.
- The capture click never sprays. Pause and HUD clicks never spray. Observe-only walks have no spray.
- The 2D right-click is unchanged.

**Verdict on the decision:** implemented as stated, in the specs (03 §2.1 SP-1…SP-19, 02 §3.5, 01, 04) and in the prototype.

## Method

1. Read the following:
   - `MOUSE-CONTROLS-HANDOFF.md` and `RE-REVIEW.md`;
   - the full spec diff `4f82414b..b66af39a` (01, 02, 03, 04);
   - the full `preview/index.html` diff.
2. Checked every code citation in the delta with `git show <commit>:<path>` at `2e156ee5` (Unity) and `300d6796` (engine, 2D).
   Also searched with `git grep` for every `leftButton` and `rightButton` user under `Assets/**/*.cs` at `2e156ee5`.
3. Ran the committed harness and the original 59-check harness in headless Microsoft Edge. Each run used `--headless=new
   --disable-gpu --allow-file-access-from-files --virtual-time-budget` and a throwaway `--user-data-dir` in a temp folder
   outside the repository.
4. Wrote my own harness, kept outside the repository. It loads an exact copy of `index.html` from `b66af39a` and acts only
   through events:
   - real `MouseEvent`s go to whatever `document.elementFromPoint` returns at a hit-tested trunk point or empty-ground point:
     `mousedown`/`mouseup`/`click` with button 0, and `mousedown`/`mouseup`/`contextmenu` with button 2;
   - `KeyboardEvent`s go to the document;
   - visible buttons are clicked at their centre, through elementFromPoint.

   The storyboard API was used only to **read** state, never to act. The harness ran Flow A and Flow B, each at 1920×1080
   (iframe 1920×1080) and at 1280×720 (iframe 1280×720 with the page's 1280×720 toggle).
5. Took 9 headless screenshots, kept outside the repository: refusal, pause, Controls, walk end and Work Plan, at both sizes. I
   looked at each one.
6. Checked the fence and privacy with `git diff --name-only`, `git log` and `grep`.

These were synthetic events in headless Chromium, **not a physical mouse**. No Unity, dotnet or desktop app was run.

## Findings

**No BLOCKING findings.**

### NOTE MR-N1 — Flow A, 7 Work Plan rows: the return receipt covers the Approve button (existing layout, not a regression)

My Flow A run adds one more mark than the committed suite, so the plan has 7 rows: Trees 3, 5, 14, 16, 19, 22 and 7. After
Return to Management, `elementFromPoint` at the centre of **Approve** hits a receipt `LI` (`.receipt`), not the button. This
happens at 1920×1080 and at 1280×720. The plan panel also scrolls: `scrollHeight 877 > clientHeight 818` at 1080.

A pointer click there approves nothing, so no safety rule breaks, but the click gives no reaction. After **Dismiss** on the
receipt and scrolling the plan panel, Approve can be reached. It shows "Nothing was approved", and every mark is unchanged.

**It was there before this delta.** The same 7 rows on the `4f82414b` page, set up through its API as a layout control, give
the same hit (`LI Rack 1 · Tree 22 · Habitat Tree`). The delta does not touch `.plan`, `.receipt`, `renderPlan` or
`renderReceipt`. This extends RE-REVIEW RR-N1/RR-N2.

*Reproduce:* Flow A, at either size.
1. Walk This Rack in 3D → Start Walking.
2. By mouse, add Crop on 14, Habitat on 16, Fell on 19, Habitat on 22 (through Crop) and Crop on 7.
3. Esc → Return to Management.
4. Hover Approve.

### NOTE MR-N2 — SP-17 lists only two other mouse users; three more exist, and none conflicts

At `2e156ee5` these also read `leftButton.wasPressedThisFrame` as "interact" while the cursor is locked:
- `ForestBuildable.cs:84`;
- `ForestSawPit.cs:77`;
- `ForestWoodStorage.cs:80`.

Each acts only when the **nearest** camera ray hit is its own collider (for example `ForestBuildable.cs:58-78`).
`RackStand.UpdateHud` sprays only when its nearest ray hit is a stem (`RackStand.cs:243-245`). So one click cannot do both. The
"no conflict" conclusion holds. Lane C could add these three to its post-rebase check of other mouse handlers.

### NOTE MR-N3 — The capture rule depends on how often the flag is updated

SP-15 copies `sprayLockedLastFrame` from `RackEntrances.cs:90-93`. But `RackStand.UpdateHud` does not run while a menu is
open (`StandaloneSessionMenu.Bridge.cs:61`). So the "locked last frame" flag can still say `true` from before the pause.

It is safe at `2e156ee5`:
- `Close()` does not lock the cursor again (`StandaloneSessionMenu.cs:108-115`);
- while the menu is open, `:86` forces the cursor free.

So the first frame after Resume reads "unlocked" and resets the flag. Lane C should update the flag on **every** `UpdateHud`
call, before any early return. It should re-check SP-15 if Resume or the welcome card ever starts locking the cursor itself.
The spec already makes Lane C confirm the welcome card case (SP-16).

### NOTE MR-N4 — Spec 03 does not say which tree a click acts on while the inspection card is open

Today keys act on `inspection ?? target` (`RackStand.cs:254`). So with the E card open, C, H and X mark the **inspected**
tree, even when the dot is on another tree. SP-6 and SP-10 say a click acts on "the aimed trunk". This is unspecified rather
than contradictory. Lane C should pick one target for the case and state it.

### NOTE MR-N5 — Small wording gaps

- Spec 01's "Show me how" says "the key you pressed last is your spray colour". That is close, but it is not quite SP-2 or
  SP-3: Backspace and U do not change the colour, and pressing the same key with no tree aimed puts the can away.
- The prototype shows a hint, "Mouse taken. Click again to spray.", that is not among HB-3's examples. HB-3 says "may", so
  this is allowed.

### NOTE MR-N6 — Prototype only: a spray click keeps the mock aim on that trunk

This comes from the mock's earlier click-to-lock aim (`buildTree` click handler). After a left-click spray on Tree 7, hovering
Tree 19 leaves the aim on Tree 7 (`locked=true`). A key pressed next then acts on Tree 7. A click on empty ground, or on another
trunk, moves the aim. The game aims with the centre dot, so this does not apply there.

## Code claims checked

| Claim (delta) | Result |
|---|---|
| `ForestPlayer.cs:240-255`: with the cursor free, a left press captures the mouse; it does not capture over a HUD button | **True** (`:240`, `:245-249`) |
| `ForestPlayer.cs:257-261`: a left press is interact unless `RackSprayEquipped` | **True** |
| `ForestPlayer.cs:374`: `Update` returns before `UpdateTreeInspection` when `RackSession.Requested`, so in a bridge walk a left-click only captures | **True**. `RackSession.cs:16` is true when `--ccf-bridge-url` is passed |
| `RackStand.cs:248`: E is the walk's inspection; `:255-257`: keys need a target; `:224-231`: `Press`, the toggle, and null in observe-only or approved walks | **True** |
| `RackStand.UpdateHud` (`:240-264`) is the right place for mouse handling; it runs only when `bridge.Ready && !Closing && !startupScreen && !IsOpen` (`StandaloneSessionMenu.Bridge.cs:61-62`); an open menu forces the cursor free (`StandaloneSessionMenu.cs:86`) | **True** |
| `Racks/RackTool.cs:67` returns when `WalkTheStand.Active`, so its right-click at `:113` cannot run in the walk; `Active` is always true in a Player | **True**: `WalkTheStand.cs:21-22` is `#else Active => true` |
| `RackEntrances.cs:85`: unavailable when `WalkTheStand.Active`; `:90-93`: `locked && sprayLockedLastFrame && Application.isFocused` | **True** |
| `ForestPlayer.cs` does not need to be in the Lane C fence | **True**. It stays in the Forbidden list. The new stop rule (spec 04 §Lane C) is sound. See MR-N2 for the three other users |
| The engine already swaps Crop ↔ Habitat in one step for C and H | **True** at `300d6796`. `MarkCrop` removes Habitat in the same publish (`Commands.Crop.cs:24-31`); `MarkHabitat` removes Crop (`Commands.Habitat.cs:33-39`). The 3D bridge routes `CropTree` and `HabitatTree` straight to them (`MultiApi.UnityBridge.cs:373-376`, "Replaced … with …") |
| Fell refusals: `CropAlreadyPlannedForFell`, `HabitatAlreadyPlannedForFell`, `CropTreeRetained`, `HabitatTreeRetained`, `WorkDuplicateTreeId`, `CropAlreadyMarked`, `HabitatAlreadyMarked` | **True**. Every cited line holds the stated code |
| ClearMark priority is Crop → Habitat → Pending Fell, else `NothingToClear` (`UnityBridge.cs:379-382`) | **True** |
| 2D right-click (`main.js:3200-3207`) is a context-aware Crop or Habitat mark, never Fell; it is unchanged | **True**. `Tools/**` is not in the delta |

Nothing in the delta is wrong or overstated in a way that would mislead an implementer. MR-N2 covers the one incomplete list.

## Spec consistency

- **No new wire field, route or refusal code.** Spec 02 §3.5 maps a click onto the same single-item `proposals`
  (`CropTree`, `HabitatTree`, `PendingFell` or `ClearMark`), with one `requestId` per click. No other part of spec 02 changed.
  The same-colour no-op (SP-7) and the right-click on an unmarked tree (SP-11) are input mapping on the shown mark. The engine
  would refuse both cases anyway. Neither is a forestry rule moved into Unity.
- **Specs 01, 02, 03 and 04 agree with each other.** Spec 03 §2 line 2, §5, AX-2, AX-6 and §7 match SP-1…SP-19. Spec 04 matches
  them in three places:
  - the Lane C work items;
  - the Lane C physical-mouse gates 1-9;
  - Windows playthrough step 1 (observe-only: no spray chip, left-click only captures, right-click does nothing) and step 8a.

  Step 8a leaves the colour in hand where its next line expects it. Where it presses X with nothing aimed, the colour in hand
  is Fell, so the can is put away, as SP-3 says.
- **Lane C fence.** The allowed list did not change. The pause-card spray line and the controls rows are in `PauseCard`
  (`StandaloneSessionMenu.Walk.cs`, allowed). The mouse handling goes in `RackStand.cs`, which is allowed. The new actions go
  in the input-actions asset (allowed, single-writer). `ForestPlayer.cs` stays forbidden. The lanes do not overlap.
- **Windows playthrough coverage:**
  - left-click spray: 8a;
  - right-click clear: 8a;
  - the capture click never sprays: 8a after Resume, and the Lane C gate 6 also covers Start Walking and alt-tab;
  - observe-only has no spray: step 1, and gate 8;
  - the pause card owns the pointer: 8a, and gate 7.

  All are present.

## Checks and results

| Check | Result |
|---|---|
| Committed `smoke-harness.html` at `b66af39a`, from its committed location | **223 PASS, 0 FAIL, ERRORS: none** (matches the claim) |
| Original 59-check harness (from `4f82414b`) beside the `b66af39a` page | **59 PASS, 0 FAIL, ERRORS: none** |
| My harness, Flow A, 1920×1080 | 84 PASS, 1 FAIL (MR-N1: the first Approve click hits the receipt; after Dismiss and scroll it passes), ERRORS: none |
| My harness, Flow A, 1280×720 | 84 PASS, 1 FAIL (MR-N1, same), ERRORS: none |
| My harness, Flow B, 1920×1080 | 82 PASS, 0 FAIL, ERRORS: none |
| My harness, Flow B, 1280×720 | 82 PASS, 0 FAIL, ERRORS: none |
| Layout control: old page `4f82414b`, Flow A, 7 rows | Approve's centre hits the receipt `LI` too, so MR-N1 was there before this delta |

What my harness checked, in every flow and at every size (all PASS except MR-N1):
- **Welcome card:** C picks no colour. No trunk point can be reached through the card. A click under the card marks and
  captures nothing.
- **Spray chip:** reads `Spray: none` at the start, and the left-click chip says "Pick C, H or X to spray".
- **Capture click:** the first click after Start Walking only captures, and nothing is marked.
- **No colour:** a left-click with no colour in hand marks nothing and stages nothing.
- **Right-click:**
  - on empty ground it changes nothing, and the context menu is suppressed (`contextmenu` default prevented);
  - on an unmarked trunk it sends nothing, the context menu is suppressed, and the hint reads "No mark to clear.".
- **Choosing colours with nothing aimed:** C, H and X each pick their colour, with icon and words (`○Spray: Crop (blue)`,
  `△Spray: Habitat (white)`, `//Spray: Fell (orange)`), and mark nothing.
- **Spraying each colour by left-click:** Crop on 14 (paint drawn), Habitat on 16, Fell on 19 and on 11.
- **Same colour again:** a no-op that keeps the mark, shows the hint "Already marked Crop." and no toast.
- **Habitat Tree:** Fell by click is refused with the "Habitat Trees are protected…" toast, and the triangle is kept. The toast
  box sits fully above the hover bar box, at both sizes.
- **Other refusals by click:** Crop → Fell is refused (Crop kept). Fell → Crop is refused (Fell kept), with its toast.
- **Swaps by click:** Crop → Habitat on 22 by click is one accepted request.
- **Clearing by right-click:** a right-click clears 11. A second right-click gives the hint and sends nothing.
- **Pause card:**
  - Esc frees the mouse, and the card says "Spray: Crop (blue) — still in your hand…";
  - the trunk point under the card hits the card;
  - left, left and right clicks there mark nothing, and C while paused changes nothing.
- **Controls overlay:** lists Left-click and Right-click, and a click while it is open marks nothing.
- **After Resume (by pointer):** the colour is kept. The first click only captures. The next click sprays Crop on 7.
- **Keyboard-only route:**
  - aimed X toggles Fell off and on, and sets the spray to Fell;
  - aimed C marks Crop, and U clears it;
  - Backspace on an unmarked tree leaves it unmarked; Backspace clears; Backspace never changes the colour.
- **Putting the can away:** the same key with nothing aimed puts the can away, with the hint "Spray can put away.". A click
  then marks nothing.
- **Return to Management by pointer:** the tutorial advances (`walk-review` in A, `b-review` in B) and the Work Plan opens. It
  lists **exactly** the engine marks, every row reads "staged — awaiting your approval", and the top bar says "not approved".
- **Approve:** approves nothing, and every mark is unchanged.
- **Context menu in Management:** **not** suppressed (`contextmenu` not prevented on the map). The listener is on `#scrWalk`
  and checks `state.screen === 'walk'`, so it is suppressed only in the walk screen.
- **B-1 fix:** `[hidden] { display: none !important; }` is still at `index.html:11`, and the hidden welcome and pause cards have
  computed `display: none`.

**Screenshots, looked at:**
- The refusal at 1920×1080 and 1280×720: the toast sits above the bar, which wraps to 3 rows at 720. The spray chip reads
  `// Spray: Fell (orange)` with its orange outline. The Habitat Tree keeps its triangle.
- The pause card at 1280×720: the spray line is visible.
- Controls at 1280×720 (Flow B): the Left-click and Right-click rows are present.
- The walk end at 1280×720: `Spray: none`, the hint "Spray can put away.", and the left-click chip "Pick C, H or X to spray".
- The Work Plan at 1920×1080: 7 staged rows and "Work Plan: draft (not approved)". The receipt overlaps the Approve row
  (MR-N1).

**Fence and privacy:**
- `git diff --name-only 4f82414b b66af39a` lists 7 files, all under `specs/interactive-3d-marking-tutorial-v1/**` or
  `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/**`.
- `git diff --name-only 300d6796 b66af39a` lists 12 files, all under the same two roots.
- The earlier files are unchanged in the delta: `00-LIVE-CODEBASE-AUDIT.md`, `AUTHOR-HANDOFF.md`, `INDEPENDENT-REVIEW.md`,
  `REPAIR-HANDOFF.md` and `RE-REVIEW.md`.
- The four commits have author `CCF Agent <agent@ccf.invalid>`. Their messages hold no personal names, usernames, emails,
  hosts or account paths, and neither do the added lines.
- `index.html` has no external network reference: there is no `src`, `href`, `fetch`, `XMLHttpRequest`, `WebSocket` or
  `@import`. Its only `http://` string is the SVG namespace constant.

## Not verified

- No Unity Editor or Player, no physical mouse, and no headed browser. Real Windows right-click event order was not observed.
- Observe-only walks were not demonstrated: the prototype has none. The spec covers them in Windows playthrough step 1 and
  Lane C gate 8.
- Engine and Unity behaviour were read from code at the cited commits, not run.

INTEGRATION DECISION: APPROVE
