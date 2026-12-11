# Settings Page Investigation (read-only)

**Packet:** `multi-2d-builder-svg-tree-preview-v1`, Requirement 2. **No code was changed for this investigation.**
**Read at:** base `0a051f7c` (`origin/integration/2d-sim`). All paths below are under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/` unless noted. Line numbers are at that base.

## 1. Summary for the owner

- **A Settings page already exists.** The Starting Menu has a **Settings & Controls** page with the colour scheme, a Keyboard shortcuts button and, outside Demo 1, Money On/Off. It ends with the line "Sound and display settings are coming later."
  - Markup: `multi.html:1227-1245`
  - Entry button: `multi.html:1219`
- **It is reachable during play.** The ☰ Menu button in the top-left status bar (`multi.html:513`) opens the Starting Menu (`main.js:3269` → `openStartMenu`, `main.js:1438`). From there, Settings & Controls is one click (`main.js:3273`, page switch `showStartPage` at `main.js:1432-1436`).
- **Recommendation: grow this page. Don't add a new one.** Add a **Display** group where the "coming later" note is now (`multi.html:1243`), and put the Stand Inspection spread there first. No new top-bar button, dialog, module or route is needed.
- **The spread default today is 1.65×, not 1.6×.**
  - Defined at `map/view25d/turntable.js:411`: `PATCH_BLOW_UP = { open: 1.65, true: 1, coreShare: 0.75 }`, with `DEFAULT_BLOW_UP` at `:412`.
  - Pinned by `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs:260` and `tests/crop-turntable/turntable.test.mjs:732`.
  - Whether to change the default to 1.6× is an owner decision (§6, D1).

## 2. What exists today

### 2.1 Top bar and menu

| Item | Where | Notes |
|---|---|---|
| ☰ Menu (status bar, top left) | `multi.html:513`; wired `main.js:3269` | Opens the Starting Menu over the woodland. It is the only general-purpose menu in the top bar. |
| Starting Menu (dialog section) | `multi.html:1202-1248` | Main page `#start-menu-main` (`:1205`) and Settings page `#start-menu-settings` (`:1227`). |
| Settings & Controls button | `multi.html:1219` | Subtitle: "Colour scheme, keys · sound and display later". |
| Settings page back button / Escape | `main.js:3274`; `main.js:2898` | Escape on the Settings page returns to the main page. |
| More menu (side panel) | `multi.html:726-727` | This is a views menu (Tree list, etc.), not settings. It is not a good home for preferences. |

### 2.2 Preferences that persist today

Every one of these is browser-only. None is written into a save.

| Preference | Storage key | Kind | Code |
|---|---|---|---|
| Colour scheme | `ccf-theme` | localStorage | `store.js:1071-1098`: `readStoredTheme` / `applyTheme` / `saveTheme` / `initThemeControl`. It guards against blocked storage and falls back to `mist-ink`. |
| Encyclopedia reading depth, seen topics | `ccf-encyclopedia-depth`, `ccf-encyclopedia-seen` | localStorage | `encyclopedia/panel.js:13-14`, `:35-40`, `:193` |
| Tutorial progress | `ccf.multi.tutorial.v1` | localStorage | `tutorial/persistence.js:12`, `:82-121` |
| Woodland Builder unlock | `ccf.multi.demo1.builder-unlock.v1` | localStorage | `store.js:1107-1121`, `main.js:1458-1462`, `tutorial/runner.js:1176-1178` |
| Tutorial dock minimised | `ccf.multi.tutorialDockCollapsed` | **sessionStorage** (this tab only) | `main.js:1745-1755` |

Key naming is mixed: the older keys use `ccf-…`, the newer ones `ccf.multi.….v1`. The house pattern for a new preference is the theme pattern in `store.js`: a pure read, validate and clamp step, a try/catch around storage, and a safe default when storage is blocked.

### 2.3 Display choices that do not persist today

| Choice | Where | Today |
|---|---|---|
| Stand Inspection spread (True 1.0× / Open 1.65×) | `map/view25d/turntable.js:3392` (HUD buttons); applied in `map/view25d/adapter.js:1484-1489`; initial value `adapter.js:1622` | Every inspection opens at `DEFAULT_BLOW_UP`. `main.js:224-231` calls `openCropInspection` **without** a `blowUp`, so the adapter default always applies. |
| Reduce crown opacity | `multi.html:593`; `adapter.js:321`, `:981` | Per session; reset on new view (`adapter.js:2138`, `:2339`). |
| Floor light, tag mode, Crop Top Wire | `adapter.js:1623-1625` (`DEFAULT_LIGHT_MODE`, `DEFAULT_TAG_MODE`, `topWire: true`) | Per inspection. |
| Ghost strength, view mode | `turntable.js:40`, `:104`; passed at `main.js:226-227` | Fixed defaults. |
| Reduced motion | `main.js:162-165` | Follows the OS `prefers-reduced-motion` setting only. There is no in-game override. |

### 2.4 Shortcuts

- The shortcut list is the `SHORTCUTS` table (`store.js:241`), and keys are mapped in `shortcutAction` (`store.js:300`).
- The shortcuts dialog opens from Settings (`main.js:3275` → `openShortcutsDialog`, `main.js:2834`) and from `?` (`main.js:2891`).
- No shortcut is rebindable. Rebinding is not recommended for the Settings page now.

## 3. How the spread works (why a range is safe)

- `blowUpEdgesOf(model, factor)` (`turntable.js:507-512`) sets the end of the core at `innerM = coreShare × radius / factor`. With the 9.5 m inspection radius, the **drawn** end of the core is always `coreShare × radius = 7.125 m`.
- `blownUpDistanceM` (`turntable.js:517-523`) then eases back linearly to the true radius.
- The mapping is continuous and increasing for **any** factor ≥ 1. Trees never swap places, and no geometry breaks anywhere in 1.2×–2.2×.
- **Visual trade-off (a risk, not a bug).** A larger factor squeezes more true distance into the outer ring between 7.125 m and 9.5 m drawn:

  | Factor | Core ends at (true) | True band squeezed into the 2.4 m drawn ring |
  |---|---|---|
  | 1.65× | 4.3 m | 5.2 m |
  | 2.2× | 3.2 m | 6.3 m |

  At high spreads the outer ring of neighbours will look crowded. Check this by eye at 2.2× before fixing the upper limit.
- This is presentation only (D-020): the spread never reaches Core, a save or the simulation.

## 4. Proposal

### 4.1 Where it lives

- Add **Display** as a group on the existing Settings & Controls page, replacing the "coming later" line (`multi.html:1243`).
- Keep the existing `.start-setting` / `.start-setting-row` styles (`multi.css:1779-1783`, `:2129-2134`), so little or no new CSS is needed.
- Update the button subtitle at `multi.html:1219` to "Colour scheme, keys, display".

### 4.2 The spread control

- **Control.**
  - A labelled range slider plus a live value readout ("Stand Inspection spread · 1.65×"), range 1.2×–2.2×, step 0.05.
  - A small **Reset** button returns it to the default.
  - Short help text: "How far the trees round a Crop Tree are drawn apart when you inspect it. Display only: the woodland itself never changes."
- **In the inspection.** The HUD keeps its two buttons, but **Open** uses the player's chosen value and shows it in its label (for example "Open 1.8×"). **True 1.0×** stays as the honest comparison. The HUD markup in `turntable.js:3392` needs a value parameter instead of the `PATCH_BLOW_UP.open` constant.
- **Flow.**
  1. `main.js` reads the preference and passes `blowUp` in the `openCropInspection` spec (`main.js:224`).
  2. The adapter already accepts any `spec.blowUp ≥ 1` (`adapter.js:1622`) and any HUD value ≥ 1 (`adapter.js:1485`).
- **Persistence.**
  - Use one versioned localStorage key for display preferences, `ccf.multi.display.v1`, holding JSON such as `{ "inspectSpread": 1.65 }`.
  - Read it through a pure store.js helper that parses, validates, clamps to the range and rounds to the step, falling back to the default on anything unreadable or when storage is blocked (the theme pattern).
  - Per browser, like the theme. Not in saves.
  - Leave `ccf-theme` where it is: moving it would reset every existing player's scheme for no gain.
- **Unchanged default.** If the owner keeps 1.65×, nothing changes for anyone who never opens Settings.

### 4.3 Future display and control options (same group, same key)

| Option | Source today | Notes |
|---|---|---|
| Reduce crown opacity by default | `adapter.js:981` | Boolean. |
| Floor light default (off / map / shafts) | `adapter.js:1623` | |
| Tree tags default (hover / all) | `adapter.js:1624` | |
| Crop Top Wire default | `adapter.js:1625` | |
| Reduce motion (follow system / always / never) | `main.js:162` | An accessibility win. |
| Encyclopedia reading depth | `encyclopedia/panel.js:13` | Already stored; it could be surfaced on this page and keep its existing key. |
| Sound | none yet | The page already promises it. |

Keep each option display-only. Anything that changes simulation inputs belongs in the Woodland Builder or Work Plan, never in Settings.

## 5. Files a future build would touch

| File | Change |
|---|---|
| `multi.html` | Display group markup in `#start-menu-settings`; subtitle at `:1219`; remove the "coming later" note at `:1243`. |
| `multi.css` | Possibly one rule for the range row. The existing `.start-setting*` classes may be enough. Theme tokens only. |
| `store.js` | Pure helpers: `DISPLAY_PREFS_KEY`, `readDisplayPrefs(storage)`, `saveDisplayPrefs(storage, prefs)`, `clampSpread(v)`, and `SPREAD_MIN / MAX / STEP` beside the theme block (`:1068-1098`). |
| `main.js` | Wire the control (beside `:3273-3275`); pass `blowUp` in `openCropInspection` (`:224`). |
| `map/view25d/turntable.js` | Parametrise the Open button value and label (`:3392`); optionally reword the comment at `:404-411`. |
| `map/view25d/adapter.js` | Comment at `:1474` ("1 \| 1.65") only. The logic already accepts any value ≥ 1. |
| Tests | New pure tests for read, clamp, fallback and blocked storage; static wiring checks. `tests/inspect-stand-clarity/…:260` and `tests/crop-turntable/turntable.test.mjs:732` change only if the default changes. |

- **No C#, no route, no new JS module.** A new module would need `MultiRoutes.cs` and `SitkaP1.Ui.csproj` entries, and the module-graph gate (`build/2d-gate/module-graph.mjs`) checks both.
- **Fence note for the packet that does this.** The work spans `map/view25d/**`, `main.js`, `store.js`, `multi.html` and `multi.css`. All of these are forbidden in the current packet, so it needs its own write fence.

## 6. Risks

- **Crowding at high spreads.** See §3. Pick the upper limit after an in-browser look at a dense Sitka stand at 2.2×.
- **Stale HUD label.** If the Open button keeps reading the constant, the label lies about the chosen value. Fix it at `turntable.js:3392`.
- **Live change during an inspection.** The Settings page is reached through the Starting Menu. Decide whether a change applies to an inspection that is already open; the adapter can already rebuild the layer (`adapter.js:1486-1490`).
- **Blocked or private storage.** The value must fall back to the default silently, following the theme pattern.
- **Tutorial copy.** No tutorial or encyclopedia text mentions "1.65" (grep of `src/Ui/multi`), so changing the default does not break copy. `INSPECT_STAND_NOTE` (`turntable.js:3397-3400`) says "Spread opens the trees…" without a number.
- **Pinned tests.** The two tests above pin 1.65. A default change must update them deliberately, not loosen them.

## 7. Open owner decisions

1. **D1 Default spread:** keep **1.65×** (current code) or change to **1.6×** (as described in the request)?
2. **D2 Range and step:** 1.2×–2.2× in 0.05 steps, or 0.1 steps? Should the slider also reach 1.0×, or does 1.0× stay only as the HUD's "True" button?
3. **D3 Scope of persistence:** per browser (recommended, like the colour scheme) or per save file?
4. **D4 Entry points:** the Settings page only (recommended), or also a small "spread…" link in the inspection bar that opens it?
5. **D5 Live apply:** should changing the spread while an inspection is open re-lay it at once, or apply from the next inspection?
6. **D6 First future options:** which of the §4.3 items should come next (suggested: Reduce motion, then crown-opacity default)?
