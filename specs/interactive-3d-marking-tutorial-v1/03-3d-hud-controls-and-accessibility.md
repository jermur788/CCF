# 03 — 3D HUD, Controls and Accessibility

- **Spec ID:** SPEC-interactive-3d-marking-tutorial-V1 (part 3 of 4)
- **Status:** DRAFT
- **Created / updated:** 2026-12-19
- **Context commit:** `300d6796`; Unity reference `2e156ee5` (`Assets/ForestPrototype/Bridge/RackWalkHud.cs`, `RackStand.cs`,
  `Resources/WalkOverlays.uss`, `UI/StandaloneSessionMenu*.cs`)
- **Evidence:** Audit §3 (`Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/00-LIVE-CODEBASE-AUDIT.md`)
- **Prototype:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/preview/index.html` shows every element below (mock).

Design rule: **calm and minimal**. The forest is the interface. At most three HUD regions are ever visible: the objective card
(top-left, only during an active tutorial objective), the notice/toast line, and the two-line hover bar (bottom centre). The
existing inspection card (E) shares the top-left slot and collapses the objective card while open.

## 1. In-Stand Tutorial Objective Card

- **OC-1** Shown only when the walk snapshot carries an `objective` (spec 02 §3.3) and only in mark mode. Never in the intro walk
  or in free play.
- **OC-2** Layout (expanded):
  ```
  ┌ STAGE 1 · OBJECTIVE ─────────────── [–] ┐
  │ Mark Rack 1 at Eye Level                │
  │ ● Crop Trees marked: 1/1  ✓             │
  │ ● Habitat Trees: 0/1                    │
  │ ● Competitors marked: 1/2               │
  └─────────────────────────────────────────┘
  ```
  Compact one-line form (also used at 1280×720 when space is short):
  `Crop Trees marked: 1/1 · Habitat Trees: 0/1 · Competitors marked: 1/2`.
- **OC-3** Numbers come only from the server's `progress` (spec 02 SST-4). A target already met shows `✓`; the card never shows
  "1 of 1" twice or a number above target as an error (more is fine: "3/2 ✓").
- **OC-4** When `progress.complete` is true the card adds a highlighted final line: **`Esc → Return to Management`**, and the
  title gains "· Done". It does not auto-close the walk.
- **OC-5** Collapsible with `Tab` (when no text field has focus) or the `[–]` chip; collapsed state shows a single chip
  `Objective 2/3`. State persists for the walk only.
- **OC-6** No timer, score, grade or "right answer" (matches the tutorial rule that no step grades one right cut,
  `01-reading-releasing.js:13-14`).

## 2. Two-line hover bar (enhanced)

Existing structure kept (`RackWalkHud.Bar`, `RackWalkHud.cs:51-77`). Content changes:

- **Line 1 — identity + observable traits + current mark:**
  `Sitka spruce · Rack 1 · Tree 14 — Straight bole · Class A · Dominant   [■ Crop Tree]`
  - Traits come from snapshot `form` (spec 02 §4); words reuse the Tree tab vocabulary (`panels/inspector.js:243-247`).
  - Badge shows the **engine** mark; while a press is unconfirmed: `Crop Tree · Staged` with an open (outline) badge; after
    confirmation a filled badge. Approved Fell keeps "Approved Fell".
- **Line 2 — spray chip, keys, mouse buttons (always in this order):**
  `[○ Spray: Crop (blue)] · [C] Crop · [H] Habitat · [X] Fell · [Backspace/U] Clear · [E] Inspect · [Esc] Menu · [Left-click] Spray Crop · [Right-click] Clear`
  - All chips are always visible in mark mode (no client-side rule filtering, spec 02 SST-3). The chip of the tree's current
    mark reads as its toggle, e.g. `[C] Remove Crop`.
  - The **spray chip** comes first and shows the colour in hand as words plus a shape: `○ Spray: Crop (blue)`,
    `△ Spray: Habitat (white)`, `// Spray: Fell (orange)`, or `Spray: none` (§2.1, AX-2). With no colour the left-click chip
    reads `[Left-click] Pick C, H or X to spray`. The mouse chips are labels, not buttons.
  - At 1280×720 line 2 may wrap to a second row; the toast then moves up so the bar never covers it (§7).
  - Observe mode: line 2 shows only `[E] Inspect · [Esc] Menu` (no spray chip, no mouse chips) and line 1 ends with `View only`.
- **HB-1** Bar text updates only when its content changes (existing de-duplication, `RackWalkHud.cs:53-55`).
- **HB-2** Nothing aimed: `Rack 1 · 3 marks in your draft Work Plan` (mark mode) / `Rack 1 · View only`.
- **HB-3** A short neutral **hint** may end line 1 for about 1.8 s (`Already marked Crop.`, `No mark to clear.`,
  `Spray can put away.`). Hints are not refusals: engine refusals keep the amber toast (§4).

## 2.1 Spray can and mouse marking (owner decision, 2026-12-19)

Owner decision, quoted: "use left-click spray and right-click clear, add it". It applies to the mark-mode rack walk. The keys
keep working exactly as before, and every rule stays in the C# engine. Mouse buttons send the **same** single-item proposals as
the keys (spec 02 §3.5); no wire field or refusal code is added.

**Choosing the colour**

- **SP-1** C, H and X choose the spray colour: Crop (blue), Habitat (white) or Fell (orange). The colour is shown in the spray
  chip (§2).
- **SP-2** C, H or X **with a tree aimed** still marks that tree at once, with today's toggle (spec 02 §3.5), and also sets the
  spray colour to that key's colour, even when the engine refuses the press. Backspace and U never change the colour.
- **SP-3** C, H or X **with no tree aimed** only chooses the colour. Pressing the key of the colour already in hand with no tree
  aimed **puts the can away** (`Spray: none`, hint `Spray can put away.`). **DEFAULT — the owner may change this.** Today these
  keys do nothing without a target (`RackStand.cs:257` needs `selected != null` at `2e156ee5`), so nothing existing is lost.
- **SP-4** Esc, F10 and the pause card **never drop the can silently**: the colour stays in hand, and the pause card says so
  (`Spray: Crop (blue) — still in your hand. After Resume, the first click only takes the mouse.`).
- **SP-5** The can belongs to one walk. Each walk starts with `Spray: none`; Return to Management ends it. Nothing is saved
  (spec 02 SST-5). **DEFAULT — the owner may change this.**

**Left-click: spray**

- **SP-6** With a colour in hand, left-click on the aimed trunk sends that colour's mark (`CropTree`, `HabitatTree` or
  `PendingFell`) as one proposal: staged paint, then confirmed or refused, exactly as a key press (spec 02 §3.2).
- **SP-7** A left-click **never removes or toggles** a mark. It never sends `ClearMark`.
  - Spraying the colour the tree already shows (staged or confirmed, `RackStand.Current`, `RackStand.cs:214-218`) sends
    nothing and shows the hint `Already marked Crop.` (or Habitat / Fell). This is input mapping, not a forestry rule: the
    engine would refuse the duplicate anyway (`CropAlreadyMarked`, `HabitatAlreadyMarked`, `WorkDuplicateTreeId`; Audit §1.4
    table).
  - Spraying a **different** colour on a marked tree sends the new mark and follows the existing engine rules unchanged (Audit
    §1.4 table; VERIFIED at `300d6796` in `Core/MultiArea/MultiAreaContinuation.Commands.Crop.cs:19-31`,
    `.Commands.Habitat.cs:25-40` and `.Commands.Fell.cs:24-31`). Crop → Habitat and Habitat → Crop are accepted in one publish: `MarkHabitat` clears
    Crop and `MarkCrop` clears Habitat. Crop or Habitat → Fell is refused (`CropTreeRetained`, `HabitatTreeRetained`). Fell →
    Crop or Habitat is refused (`CropAlreadyPlannedForFell`, `HabitatAlreadyPlannedForFell`). A refusal shows the same §4
    toast as the key. No clear-then-mark step is added: where the engine needs the old mark cleared first, its toast says so
    and the player right-clicks (or presses Backspace/U), then sprays again.
- **SP-8** A Habitat Tree refuses Fell by click with the same toast as X (`HabitatTreeRetained`, §4), and the white triangle
  stays.
- **SP-9** With **no colour** chosen, left-click keeps today's meaning. In the bridge rack walk at `2e156ee5` that is **take the
  mouse only**. `ForestPlayer` captures on a left press (`ForestPlayer.cs:240-255`), but its click-to-inspect path is never
  reached in a bridge walk, because `Update` returns before `UpdateTreeInspection` when `RackSession.Requested`
  (`ForestPlayer.cs:374`, `RackSession.cs:16`). The walk's inspection card opens with E only (`RackStand.cs:248`). V1 adds no
  click-to-inspect; that would be a separate owner decision.

**Right-click: clear**

- **SP-10** Right-click on the aimed trunk sends `ClearMark`: the same request as Backspace or U (engine priority Crop →
  Habitat → Pending Fell, spec 02 §3.5). It does not depend on the colour in hand.
- **SP-11** Right-click on an **unmarked** tree sends nothing and shows at most the hint `No mark to clear.`, not the amber
  toast. (Backspace and U keep today's behaviour: they send, and the engine's `NothingToClear` toast answers.)
- **SP-12** Right-click with **no tree aimed** does nothing.
- **SP-13** Right-click with the mouse **free** does nothing, and it does not capture the mouse. Only a left press captures
  (`ForestPlayer.cs:240`).
- **SP-14** The 2D map is unchanged. There, right-click on the selected tree is a context-aware Crop or Habitat mark and never
  Fell (`Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:3200-3207` at `300d6796`). The 3D walk deliberately differs, and uses
  right-click for clear. In 3D the colour is already in hand, so a second "mark" button would duplicate left-click. Clearing
  is the action a player needs next to spraying, and it never adds a mark the player did not choose.

**Which clicks may spray or clear**

- **SP-15** **The capture click never sprays or clears.** A mouse mark is read only when the cursor is locked **in this frame
  and in the previous frame**, and the application has focus. This mirrors the rack-entrance spray
  (`ForestTreeMarkingManager.RackEntrances.cs:90-93`: `locked && sprayLockedLastFrame && Application.isFocused`). So the press
  that takes the mouse back after Start Walking, Resume, alt-tab or a notice only captures.
- **SP-16** Clicks while the pause card, the controls overlay, the welcome card, the opening screen or a bridge notice owns the
  pointer never spray. The walk HUD is read only while no menu is open: `RackStand.UpdateHud` runs only when
  `bridge.Ready && !bridge.Closing && !startupScreen && !IsOpen` (`StandaloneSessionMenu.Bridge.cs:61-62`). The open pause
  card forces the cursor free (`StandaloneSessionMenu.cs:86`), so SP-15 also blocks the click that closes it. A HUD button can
  only be clicked with a free cursor, so it can never spray. Lane C MUST confirm that the cursor is free while the welcome card
  is up (`StandaloneSessionMenu.Welcome.cs:46`).
- **SP-17** No conflict with existing mouse users in the walk (VERIFIED at `2e156ee5`). The rack tool's right-click
  (`Racks/RackTool.cs:113`) cannot run, because `RackTool.Update` returns at `:67` when `WalkTheStand.Active`, which is always
  true in a Player (`WalkTheStand.cs`). The rack-entrance spray is unavailable in walk-the-stand mode
  (`ForestTreeMarkingManager.RackEntrances.cs:85`), so `RackSprayEquipped` is false and the inspect suppression at
  `ForestPlayer.cs:259-261` does not come into play. **`ForestPlayer.cs` needs no change:** mouse marking lives in
  `RackStand.UpdateHud` beside the key handling (`RackStand.cs:246-264`).

**Observe-only and approved walks**

- **SP-18** In observe mode (intro walk, `--observe-only`, snapshot `observeOnly`) and in an approved-plan "View only" walk, no
  colour can be chosen: C, H and X do nothing, as today (`RackStand.Press` returns null, `RackStand.cs:226`). There is no spray
  chip and no mouse chip. Left-click only captures the mouse, and right-click does nothing.

**Sound**

- **SP-19** A mouse spray fires the same optional hook as a key (`OnSprayConfirmed`, PF-4). There is no audio in V1.

## 3. Paint feedback

- **PF-1** Shapes and placement follow the source mapping (Audit §3.4): blue ring 2 m, white triangle 1.5 m (3/4 sides),
  orange slashes 2 m (≈45° on typical stems).
- **PF-2** Staged (unconfirmed) paint: same mesh, 55 % opacity, no spray grain. Confirmed: full opacity with grain. The
  difference must also be in the badge text ("Staged"), never colour alone.
- **PF-3** On confirmation a 150 ms "settle" (opacity ramp) — no particle burst, no camera shake.
- **PF-4** Optional future hook `OnSprayConfirmed(markKind, worldPosition)` for a spray sound; **no audio in V1** (no audio
  asset or mixer change).
- **PF-5** Pre-warm bark readback for every form during the loading bar to avoid first-press hitches (Audit §3.6).

## 4. Refusal toast

- **RT-1** A refused press shows a toast above the hover bar for 3.5 s (existing `Notice` slot, `RackWalkHud.cs:79-83`),
  neutral dark panel, amber left rule, no sound, no shake. Paint reverts to the previous confirmed mark.
- **RT-2** Text = a player sentence mapped from the engine `code`, falling back to the server `reason`:

| Engine code | Toast text |
|---|---|
| `HabitatTreeRetained` | Habitat Trees are protected from felling. Remove the white triangle first if you really mean to fell it. |
| `CropTreeRetained` | This is a Crop Tree. Remove the blue ring first if you want to fell it. |
| `HabitatAlreadyPlannedForFell` / `CropAlreadyPlannedForFell` | This tree is marked to fell. Clear the orange slashes first. |
| `HabitatAlreadyPlannedForPrune` | This tree has a pruning order. Remove it in the Work Plan first. |
| `WorkDuplicateTreeId` | This tree already has a pending Fell or Prune order. |
| `WorkTreeNotLive` / `UnknownTreeId` | Only living trees in this woodland can be marked. |
| `WorkPlanAlreadyApproved` | Your Work Plan is approved. Cancel it in Management to change marks. |
| `NothingToClear` | This tree has no mark to clear. |
| `WalkObserveOnly` | This walk is for looking only. |
| `UnityBridgeLeaseInvalid` / `WalkChanged` | Management ended this walk. Your confirmed marks are in the Work Plan. |

- **RT-3** Toasts never stack; a newer one replaces the older.

## 5. Esc pause and controls overlay (updated)

Pause card (existing `PauseCard`, `StandaloneSessionMenu.Walk.cs:206-219`): **Resume**, **Controls**, **Return to Management**
(rack) / **Continue to Management** (intro). Controls list for a mark-mode rack walk (replaces `RackControls`,
`StandaloneSessionMenu.Bridge.cs:102-109`):

| Key | Action |
|---|---|
| W A S D | Walk. Hold Shift to run, Space to jump |
| Mouse | Look around |
| E | Inspect the tree you are looking at. E again closes the card |
| C | Retain as Crop Tree (blue ring). C again removes it |
| H | Designate as Habitat Tree (white triangle). H again removes it |
| X | Mark to fell (orange slashes). X again removes it |
| Backspace or U | Clear any mark |
| C, H or X | Also picks the spray colour. With no tree aimed it only picks the colour; the same key again puts the can away |
| Left-click | Spray the chosen colour on the tree you are looking at. It never removes a mark |
| Right-click | Clear the mark of the tree you are looking at |
| Tab | Collapse or expand the objective card |
| Esc or F10 | Pause, controls, Return to Management |

Footer line: "Marks go straight into your draft Work Plan, staged — awaiting your approval in Management."
Pause card line (mark mode, §2.1 SP-4): `Spray: Crop (blue) — still in your hand. After Resume, the first click only takes the
mouse.` (or `Spray: none. …`).
Observe-mode list keeps W A S D, Mouse, E, Esc (existing `ObserveControls`); it gets no mouse-marking rows (SP-18).

`U` is currently read by the legacy walker as "uproot" but forced off in walk-the-stand mode (`ForestPlayer.cs:266-269`), so
binding it to Clear in the rack walk has no conflict (VERIFIED code; Lane C must re-check after rebase).

`Tab` is also read by legacy Scenario One screens (`ScenarioOneManager.cs:586-591`, `ScenarioOneUiRoot.cs:363` at `2e156ee5`),
which walk-the-stand mode does not open (`WalkTheStand.cs:1-2`). Lane C MUST confirm no live Tab handler in the rack walk before
using it for the objective card; if one exists, use the `[–]` chip plus a free key chosen in Lane C and update §1 and §5.

## 6. Accessibility

- **AX-1 Contrast.** HUD text ≥ 4.5:1 against its panel (WCAG 2.x AA for normal text); panels at ≥ 85 % opacity dark
  (#101814-ish) so text never sits directly on foliage. Key chips ≥ 3:1 border contrast.
- **AX-2 Colour-blind-safe marks.** Every mark is distinguishable **by shape and position** without colour: ring (horizontal
  band, 2 m), triangle outline (1.5 m), diagonal slashes (2 m). Badges always carry words. Blue vs orange is also the safest
  common pair for deuteranopia/protanopia (INFERRED from general colour-vision guidance; verify in Lane C with a simulator).
  The spray chip (§2.1) also names the colour in words and carries the matching shape icon (`○`, `△`, `//`), never colour
  alone.
- **AX-3 Text scale.** HUD honours the existing compact rule (`UiKit.SetCompact`, `StandaloneSessionMenu.cs:85`) and adds a
  100 % / 125 % / 150 % text scale in the pause card (V1 SHOULD; default 100 %). At 1280×720 the objective card switches to its
  one-line form.
- **AX-4 Motion.** No flashing, no shake; settle animation ≤ 150 ms and skipped when "reduce motion" is chosen (future setting).
- **AX-5 Reticle.** Existing dot, plus a thin ring when a markable trunk is within range, so aim state is not colour-only.
- **AX-6 Key rebinding (New Input System).** Today marking keys are hard-coded `Keyboard.current.xKey` etc.
  (`RackStand.cs:255-256`). V1 SHOULD move them into an `InputActionAsset` action map `RackMarking` with actions
  `MarkCrop`, `MarkHabitat`, `MarkFell`, `ClearMark` (two bindings: Backspace, U), `SprayMark` (`<Mouse>/leftButton`),
  `ClearAimedMark` (`<Mouse>/rightButton`; kept apart from `ClearMark` because it sends nothing on an unmarked tree, SP-11),
  `Inspect`, `ToggleObjective`, so that a later settings screen can call `PerformInteractiveRebinding()` and store overrides as
  JSON (`SaveBindingOverridesAsJson`). The mouse buttons are rebindable through the New Input System like the keys. The
  chips read their labels from the action's display string, so a rebound key or button shows correctly. The capture press
  stays `ForestPlayer`'s left button (`ForestPlayer.cs:240`, unchanged); SP-15 applies whatever `SprayMark` is bound to. The
  project already has `Assets/InputSystem_Actions.inputactions` (VERIFIED at `2e156ee5`); Lane C chooses between adding a map
  there or a new asset. Either is a serialized-asset change: single-writer in Lane C, `.meta` preserved.
- **AX-6a Keyboard-only marking.** No marking action needs a mouse button. C, H and X mark the aimed tree, and Backspace or U
  clears it, exactly as before.
- **AX-7 Screen reader.** Out of scope for the Unity walk in V1 (no platform screen-reader bridge in the Player). All 3D outcomes
  are also listed in the 2D receipt and Work Plan, which are accessible HTML (`multi.html` `#walk-changes`).

## 7. HUD acceptance checks (Lane C rendered review)

At 1920×1080 and 1280×720, in mark mode: objective card readable and collapsible; hover bar never overlaps the reticle; the
toast never covers the objective card; all three paint shapes identifiable in a grayscale screenshot; refused X on a Habitat Tree
shows the RT-2 text and leaves the white triangle intact.

Mouse marking (§2.1), at both resolutions:
- the spray chip reads `Spray: none` at the start, and the colour plus its shape after C, H or X;
- left-click sprays each colour;
- a same-colour left-click is a no-op with its hint;
- right-click clears the mark;
- a Fell left-click on a Habitat Tree shows the RT-2 toast and keeps the triangle;
- the capture click after Start Walking and after Resume never sprays;
- a click while paused sprays nothing;
- right-click on empty ground or on an unmarked tree sends nothing;
- an observe-only walk has no spray chip, and its clicks never mark;
- when line 2 wraps at 1280×720, the hover bar never covers the toast.
