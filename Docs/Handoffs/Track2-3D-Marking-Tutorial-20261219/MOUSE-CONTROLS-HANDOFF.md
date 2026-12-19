# Track 2 — Mouse Controls Handoff: left-click spray, right-click clear (3D rack walk)

- **Role:** Author (docs and prototype only), Claude Opus 5.5.
- **Branch:** `docs/track2-3d-marking-tutorial-spec-20261219`. **Start:** `4f82414bf11b47b28fd03372000dc9916beb03d3`, the
  approved re-review tip. It matched the remote tip after `git fetch origin --prune`.
- **Code read (not run):** Unity at `2e156ee5284b1648f7b2367db50982796901be38`; 2D/engine at
  `300d6796ea990a0dd991292db33662d88b618711`.
- **Date:** 2026-12-19. Nothing was merged.

## Owner decision

Quoted: "use left-click spray and right-click clear, add it".

What was proposed to the owner and accepted, in the 3D rack walk:
- C, H and X choose the spray colour: Crop (blue), Habitat (white) or Fell (orange). The hover bar shows the choice, for
  example "Spray: Crop (blue)".
- **Left-click** sprays the chosen colour on the aimed tree.
- **Right-click** clears the aimed tree's mark.
- The keys keep working directly. C, H or X on an aimed tree still marks it at once and also sets the spray colour.
  Backspace and U still clear.
- With no colour chosen, left-click keeps its current meaning.
- Unchanged rules:
  - a Habitat Tree refuses Fell, with the same toast;
  - marks are only staged and are never approved automatically;
  - every rule stays in the C# engine.

## What changed, where

| Commit | Files | What |
|---|---|---|
| `75c3e1a8` | `preview/index.html`, `preview/smoke-harness.html` | Prototype mouse marking and four mouse-event suites in the harness |
| `a7f6ada6` | same two | Fix found by screenshot: at 1280×720 the wrapped hover bar covered the refusal toast. The toast now sits above the bar. A colour change also clears a stale hint. One more harness check per suite |
| `2ab59f96` | specs 01, 02, 03, 04 | The rules below |
| this commit | `MOUSE-CONTROLS-HANDOFF.md` | This file |

### Specs

- **Spec 03 §2.1 (new, SP-1…SP-19).** The full rules:
  - **Choosing a colour:** C, H or X chooses it. With a tree aimed, the key also marks the tree at once, using the existing
    toggle.
  - **Putting the can away:** with no tree aimed, a key only chooses the colour, and the colour already in hand puts the
    can away.
  - **Pause:** Esc and pause keep the can and say so on the pause card.
  - **Left-click:** sends the chosen mark. It never sends `ClearMark` and never toggles. Spraying the colour a tree already
    has sends nothing and shows the hint "Already marked Crop." Spraying a different colour follows the existing engine
    rules: Crop ↔ Habitat is a one-publish swap; Crop or Habitat → Fell and Fell → Crop or Habitat are refused with the
    existing toasts. No clear-then-mark rule was invented.
  - **Right-click:** sends `ClearMark`. On an unmarked tree it sends nothing ("No mark to clear." hint). With no tree aimed,
    or with the mouse free, it does nothing.
  - **Capture click:** never sprays.
  - **Menus and cards:** the pause card, controls, welcome card, opening screen and notices own the pointer.
  - **Observe-only and approved walks:** no colour can be chosen.
  - **2D map:** its right-click is unchanged. 3D deliberately differs, and spec 03 says why.

  Also changed in spec 03:
  - §2: line 2 of the hover bar (spray chip with text and a shape, mouse-button chips) and hint line HB-3;
  - §5: controls table rows and the pause-card spray line;
  - AX-2: the colour is never shown by colour alone;
  - AX-6: new actions `SprayMark` (`<Mouse>/leftButton`) and `ClearAimedMark` (`<Mouse>/rightButton`), rebindable through the
    New Input System;
  - AX-6a: keyboard-only marking;
  - §7: mouse acceptance checks.
- **Spec 02 §3.5.** One bullet: mouse input sends the same single-item `proposals` requests, with one `requestId` per click.
  It adds no wire field, route or refusal code.
- **Spec 01 step 8 "Show me how".** It now mentions "aim and left-click" and right-click as well as the keys.
- **Spec 04.**
  - Lane C: `ForestPlayer.cs` **stays forbidden**, with the reason and a stop rule.
  - Lane C work items and Unity gates: physical-mouse checks.
  - Windows playthrough: step 1 adds mouse checks for the observe-only intro walk; new step 8a covers mouse marking.

### Code facts the specs rely on (checked with `git show <commit>:<path>`)

- `ForestPlayer.cs:240-255` (`2e156ee5`): with the cursor free, a left press captures the mouse (`SetCursor(true)`).
  `:257-261`: a left press otherwise counts as interact, except when `RackSprayEquipped`. `:374`: `Update` returns before
  `UpdateTreeInspection` when `RackSession.Requested`, which is true in a bridge walk (`Bridge/RackSession.cs:16`). So in
  the rack walk a left-click today **only takes the mouse**; it does not inspect. Inspection is E in
  `RackStand.UpdateHud` (`RackStand.cs:248`). The brief described left-click as "take the mouse / inspect, like E"; in a
  bridge walk only the first half is true. Spec 03 SP-9 records this and keeps the verified behaviour.
- `ForestTreeMarkingManager.RackEntrances.cs:85-93`: the rack-entrance spray is unavailable when `WalkTheStand.Active`.
  When it is available, it sprays only when `locked && sprayLockedLastFrame && Application.isFocused`. SP-15 copies that
  rule.
- `Racks/RackTool.cs:67` returns when `WalkTheStand.Active`, so its right-click (`:113`) cannot run in the walk.
  `WalkTheStand.Active` is always true in a Player (`WalkTheStand.cs`). **No conflict.**
- `StandaloneSessionMenu.Bridge.cs:61-62`: `RackStand.UpdateHud` runs only when no menu is open and the bridge is ready.
  `StandaloneSessionMenu.cs:86`: an open menu forces the cursor free. Both support SP-16.
- `RackStand.cs:224-231` (`Press`, toggle, observe-only returns null) and `:255-257` (keys need a target today).
- Engine (`300d6796`):
  - `MultiAreaContinuation.Commands.Crop.cs:19-31`: Fell refused; `CropAlreadyMarked`; Crop clears Habitat.
  - `.Commands.Habitat.cs:25-40`: Fell refused; `HabitatAlreadyMarked`; Habitat clears Crop.
  - `.Commands.Fell.cs:24-31`: `WorkDuplicateTreeId`, `CropTreeRetained`, `HabitatTreeRetained`.
- 2D (`300d6796`): `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:3200-3207`. Right-click on the selected tree is a
  context-aware Crop or Habitat mark, never Fell. It is unchanged.

### Prototype (`preview/index.html`)

- In the walk:
  - C, H and X set the spray colour. With a tree aimed, they still mark it as before.
  - Left-click on a trunk sprays the chosen colour.
  - Right-click on a trunk clears it.
  - The browser context menu is suppressed only inside the walk screen.
- The first click after Start Walking or Resume stands for the game's capture click and never sprays. Opening the pause card
  frees the "mouse".
- The hover bar shows `○ Spray: Crop (blue)` (text and icon), plus the `[Left-click]` and `[Right-click]` chips.
- The pause card says the can is still in hand.
- These carry the new text: the Controls overlay, the welcome card, the "Show me how" copy, the on-screen help and the mock
  banner.
- Keys and clicks go through the same `propose()` path.
- `[hidden] { display: none !important; }` is kept.

## Harness results

Each run used headless Microsoft Edge with `--headless=new --disable-gpu --allow-file-access-from-files
--virtual-time-budget=20000 --dump-dom` and a throwaway `--user-data-dir` in a temp folder, deleted afterwards.

| Run | Result |
|---|---|
| Original 59-check harness on the changed page, before the new suites were added | 59 PASS, 0 FAIL, ERRORS: none |
| New harness, first version, on the `75c3e1a8` page | 219 PASS, 0 FAIL, ERRORS: none |
| **Negative control:** new harness next to the old page (`4f82414b`), copied outside the repo | 120 PASS, **99 FAIL**, ERRORS: none. All 59 original checks pass; the mouse checks fail (no spray chip, no capture, nothing marked by click, context menu not suppressed) |
| Final harness, from its committed location on the final commit | **223 PASS, 0 FAIL, ERRORS: none** |

**The new checks (4 suites × 41 checks).** The suites cover Flow A and Flow B, each at 1920×1080 (iframe 1920×1080) and at
1280×720 (iframe 1280×720, page 1280×720). Every mouse action dispatches real `MouseEvent`s
(`mousedown`/`mouseup`/`click` with button 0; `mousedown`/`mouseup`/`contextmenu` with button 2). They go to the element
that `document.elementFromPoint` returns at a visible trunk point, or at a hit-tested empty-ground point. They are never sent
to a chosen element, and the storyboard API is never used. The suites cover:
- "Spray: none" at start;
- the capture click marks nothing;
- with no colour, a click does not mark;
- right-click on empty ground does nothing, and the context menu is suppressed in the walk;
- C, H and X with no tree aimed pick colours (text and icon);
- clicks spray Crop on two trees, then Habitat and Fell;
- the same colour again is a no-op with its hint;
- Fell by click on a Habitat Tree is refused with the same toast, and the triangle is kept;
- the toast is drawn above the hover bar;
- right-click clears a mark;
- right-click on an unmarked tree sends nothing (hint);
- the pause card owns the pointer, and a click over a tree sprays nothing;
- the pause card shows the can still in hand;
- Resume by pointer keeps the colour, and the first click after it only captures;
- the next click sprays;
- the same key with no tree aimed puts the can away, and a click then marks nothing;
- Return by pointer advances the tutorial (`walk-review` / `b-review`);
- the Work Plan lists **exactly** the staged marks, every row is "staged", and the top bar shows "not approved". Flow A:
  Trees 3, 5, 14, 7, 19, 22. Flow B: Trees 14, 7, 19, 22;
- Approve by pointer approves nothing;
- the context menu is not suppressed in Management.

These are **synthetic events in a headless browser, not a physical mouse.**

**Screenshots** (headless Edge `--screenshot`) are kept outside the repository; no binaries are committed. They show the
walk, the refusal, the pause card and Controls, each at 1920×1080 and 1280×720. I looked at every one:
- the spray chip reads clearly with its icon;
- the mouse chips wrap to a second row at 1280×720;
- the pause card shows the spray line;
- the Controls table lists Left-click and Right-click.

The first refusal capture at 1280×720 showed the toast under the wrapped bar. It was fixed in `a7f6ada6`, and the re-shot
captures at both sizes show it above the bar.

## Defaults the owner may change

1. **Putting the can away:** press the key of the colour in hand with no tree aimed (SP-3). Alternatives include a dedicated
   key, or the can going away after each spray.
2. **One can per walk:** each walk starts with `Spray: none`, and returning to Management drops the can (SP-5).
3. **Left-click with no colour only takes the mouse.** This is today's verified behaviour in the bridge walk (SP-9).
   Making it inspect like E would be a separate, small `RackStand` change. It is not in V1.
4. **Right-click on an unmarked tree sends nothing** and shows a neutral hint. U and Backspace still send, and the engine's
   "no mark to clear" toast answers them (SP-11).
5. **Right-click with the mouse free does nothing** and does not capture (SP-13).
6. **Crop ↔ Habitat by spray is a swap.** Spraying Habitat on a Crop Tree, or the reverse, changes the mark in one step,
   because the engine already does that for the H and C keys (`Commands.Crop.cs`, `Commands.Habitat.cs`). If the owner reads
   "never flips a mark" as forbidding this, the alternative is to send nothing and hint "Right-click to clear first". That
   would be a UI rule on top of the engine, not an engine change.

## Not verified

- No Unity, Blender, dotnet, repository test suite or desktop launcher was run. Every Unity and engine statement comes from
  reading code at the cited commits, not from running it.
- Lane C must confirm in Unity:
  - that the cursor is free while the welcome card is up (SP-16);
  - that the rack walk has no other mouse handler after a rebase.
- Only headless Edge (Chromium) was used, with synthetic events. No physical mouse, no Firefox or Safari, and no headed browser
  were used. Real right-click ordering (`contextmenu` after `mouseup` on Windows) was not observed physically.
- The prototype has no observe-only walk, so the observe-only rules (SP-18) are specified but not demonstrated. The Windows
  playthrough step 1 covers them.
- The cosmetic notes RR-N1 and RR-N2 from the re-review (Work Plan panel overlap) are unchanged.
