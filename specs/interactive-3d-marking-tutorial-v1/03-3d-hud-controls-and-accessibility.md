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
- **Line 2 — keys (always the same four, in this order):**
  `[C] Crop · [H] Habitat · [X] Fell · [Backspace/U] Clear · [E] Inspect · [Esc] Menu`
  - All chips are always visible in mark mode (no client-side rule filtering, spec 02 SST-3). The chip of the tree's current
    mark reads as its toggle, e.g. `[C] Remove Crop`.
  - Observe mode: line 2 shows only `[E] Inspect · [Esc] Menu` and line 1 ends with `View only`.
- **HB-1** Bar text updates only when its content changes (existing de-duplication, `RackWalkHud.cs:53-55`).
- **HB-2** Nothing aimed: `Rack 1 · 3 marks in your draft Work Plan` (mark mode) / `Rack 1 · View only`.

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
| Tab | Collapse or expand the objective card |
| Esc or F10 | Pause, controls, Return to Management |

Footer line: "Marks go straight into your draft Work Plan, staged — awaiting your approval in Management."
Observe-mode list keeps W A S D, Mouse, E, Esc (existing `ObserveControls`).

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
- **AX-3 Text scale.** HUD honours the existing compact rule (`UiKit.SetCompact`, `StandaloneSessionMenu.cs:85`) and adds a
  100 % / 125 % / 150 % text scale in the pause card (V1 SHOULD; default 100 %). At 1280×720 the objective card switches to its
  one-line form.
- **AX-4 Motion.** No flashing, no shake; settle animation ≤ 150 ms and skipped when "reduce motion" is chosen (future setting).
- **AX-5 Reticle.** Existing dot, plus a thin ring when a markable trunk is within range, so aim state is not colour-only.
- **AX-6 Key rebinding (New Input System).** Today marking keys are hard-coded `Keyboard.current.xKey` etc.
  (`RackStand.cs:255-256`). V1 SHOULD move them into an `InputActionAsset` action map `RackMarking` with actions
  `MarkCrop`, `MarkHabitat`, `MarkFell`, `ClearMark` (two bindings: Backspace, U), `Inspect`, `ToggleObjective`, so that a later
  settings screen can call `PerformInteractiveRebinding()` and store overrides as JSON (`SaveBindingOverridesAsJson`). The
  chips read their labels from the action's display string, so a rebound key shows correctly. The project already has
  `Assets/InputSystem_Actions.inputactions` (VERIFIED at `2e156ee5`); Lane C chooses between adding a map there or a new asset.
  Either is a serialized-asset change: single-writer in Lane C, `.meta` preserved.
- **AX-7 Screen reader.** Out of scope for the Unity walk in V1 (no platform screen-reader bridge in the Player). All 3D outcomes
  are also listed in the 2D receipt and Work Plan, which are accessible HTML (`multi.html` `#walk-changes`).

## 7. HUD acceptance checks (Lane C rendered review)

At 1920×1080 and 1280×720, in mark mode: objective card readable and collapsible; hover bar never overlaps the reticle; the
toast never covers the objective card; all three paint shapes identifiable in a grayscale screenshot; refused X on a Habitat Tree
shows the RT-2 text and leaves the white triangle intact.
