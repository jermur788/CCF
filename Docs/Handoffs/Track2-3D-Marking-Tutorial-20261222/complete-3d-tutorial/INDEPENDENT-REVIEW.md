# Independent Review — Track 2 Complete 3D Marking Tutorial

- **Reviewed SHA:** `374bb240c85a814dd98b31e87db0afe2fd79d1a7`
- **Base SHA:** `25c07d5652b60aafb583afa45c8f4cd0624fb875`
- **Review branch:** `review/unity-track2-complete-3d-marking-tutorial-20261222`
- **Reviewer:** Independent read-only cross-family review (`antigravity/gemini-4-neon/medium`)
- **Date:** 2026-12-22
- **Final Verdict:** `APPROVED`

## 1. Scope & Diff Audit

Compared `25c07d5652b60aafb583afa45c8f4cd0624fb875..374bb240c85a814dd98b31e87db0afe2fd79d1a7` (4 commits: `4e812d3d`, `1f400b68`, `27552d38`, `374bb240`; 11 files, +499 / -81 lines):

- `Assets/ForestPrototype/Bridge/`: `RackHudState.cs`, `RackInk.cs`, `RackSession.cs`, `RackStand.cs`, `RackTablet.cs`, `RackWalkHud.cs`, `Resources/WalkOverlays.uss`, `StandaloneSessionMenu.Bridge.cs` (8 files)
- `Assets/ForestPrototype/Editor/`: `RackHudTests.cs`, `RackSessionTests.cs` (2 files)
- `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/complete-3d-tutorial/IMPLEMENTATION.md` (1 file)

**Scope verdict:** PASS. Changes are strictly limited to Bridge display/interaction, Editor tests, and the designated handoff. Zero changes to ecological simulation math, species definitions, save schemas, Unity scenes/prefabs/assets, packages, or project settings.

## 2. Requirements Verification

| Area | Status | Verified details |
|---|---|---|
| Centered crisp reticle (observe & live, all HUD modes) | PASS | `RackDisplay.ShowReticle(bool free) => !Raised && !free`; `RackWalkHud` renders reticle in Field Frame, Minimal Sight, and Hidden whenever cursor is locked and tablet lowered. `RackInk.Reticle` draws centered double-outlined dot + ring + in-reach axis ticks; spray badge omitted in observe mode. |
| Immediate aimed stem measurements & eligibility | PASS | Field Frame bottom bar and Minimal Sight / Hidden sight chip display species, `Rack X · Tree Y`, DBH (`F1`), height (`F2` capped at `0.79` below `0.8 m`, `F1` at/above `0.8 m`), current mark, and eligibility (`Buffer`, `Standing dead`, `Too short`, `View only`, `Protected`, `Inspecting`, `In reach`). |
| Handshake (`observe` vs `rack`/`live-marking`), no silent downgrade | PASS | `RackSession` enforces `--ccf-walk-kind` validation (unknown/duplicate stops before connecting), requires server `mode == "mark"` and `walkKind == "rack"` at opening, after lock, in initial snapshot, and on stale-fence refresh. Missing kind, `--observe-only` override, server downgrade, or approved Work Plan sets a visible `ReadOnlyReason` in the top bar; observe mode shows calm top-bar badge and suppresses paint controls/proposals. |
| Live paint bar, spray/clear, undo, protected Habitat refusal, draft-only, Esc return | PASS | Paint bar offers `C` Crop (blue ring), `H` Habitat (white triangle), `X` Fell (orange slashes), `U / Backspace` Undo. Left-click sprays selected colour; right-click clears aimed mark. `RackSession.Undo()` proposes previous confirmed mark via the normal proposal path, clears local history on external snapshot change, and refuses cleanly while sending or when history is empty. `HabitatTreeRetained` displays protection refusal without altering confirmed mark. Draft-only messaging and `Esc` -> `Return to Management` verified. |
| Left tablet (`T`), walking active, strictly no spray/clear, aim/look restore | PASS | `T` raises/lowers left-hand read-only tablet in both modes, saves/restores `walkYaw`/`walkPitch`, keeps `WASD` + Shift walking active via `WalkWithTablet`, updates `IN YOUR SIGHTS` raycast during movement, and blocks paint/clear/undo (`RackGestures.CanSpray` + command guard). |
| Tablet holds (`G`), per-hold sizes (`B`/button), HUD (`R`), Inspect (`E`), Cursor (`Tab`) | PASS | `G` cycles Portrait 90°, Straight on, Angled towards, Angled away; `B` / button toggles and remembers size per hold (`expanded[4]`); `R` cycles Field Frame / Minimal Sight / Hidden; `E` opens/closes `Tree Inspector` when locked; `Tab` frees/recaptures cursor when tablet is lowered. |
| Tablet map seam, Tree Inspector map pick, Work Plan, Guide, no occlusion | PASS | `RackTablet` uses existing complete-rack summary interface (two racks vs whole plantation when all racks available, else `"Whole view unavailable"`). Clicking a neighbouring rack tree enters `MAP PICK` without moving aim and offers `Return to aim`. `Draft Work Plan · Rack X` reflects occupied rack counts. Guide moves to right side (`guide-raised`) when tablet is raised with no occlusion at 720p or 1080p. |
| Collapsible guide card (Phase A & Phase B), live checkmarks, subtle amber rings | PASS | Phase A progresses `Explore` -> `Inspect` -> `Return` in order. Phase B tracks server net progress (`Crop 1`, `Competitors 2`, `Habitat 1` -> `Review`), rewinds on mark removal/undo, offers `Crop tree tips` illustrated notes, and folds via `Hide` / `Show guide` (hiding gold `guide-next` border when collapsed). Subtle amber base rings prefer supplied `candidate`/`rivalsOf` or nearby eligible stems, dim on mark (`0.8` -> `0.23`), and hide when collapsed, inspecting, raised, or observe-only. |

## 3. Evidence & Independent Runtime Verification

### Existing qualification evidence audited
- Inspected `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/complete-3d-tutorial/IMPLEMENTATION.md` and evidence under `~/CCF-qualification/complete-3d-tutorial-20261222`.
- Verified `commit.txt` matches `374bb240c85a814dd98b31e87db0afe2fd79d1a7`, `sha256sum -c sources.sha256` passes for all 10 changed C#/USS files, and `sha256sum -c linux-player.sha256` passes for the supplied Linux Player.
- Confirmed `nunit.log` and `gates.log` report 49/49 NUnit tests passing, 0 compiler errors, and 0 changed-script warnings.
- Visually inspected builder contact sheets and captures at both 1280×720 and 1920×1080 (`observe720`, `observe1080`, `mark720`, `mark1080`, `short720/refusal.png`, `extended720/extent.png`).

### Independent Linux Player verification
Executed the supplied Linux Player (`~/CCF-qualification/complete-3d-tutorial-20261222/linux-player/CCF.x86_64`) on a private `kwin_wayland` + `Xwayland` session under `flock -n /tmp/ccf-unity.lock` in an isolated temporary directory (`/tmp/ccf-review-run`, cleaned up after capture inspection), using ephemeral loopback ports outside protected ports and leaving prior evidence untouched:

1. **`rev-mark720` (1280×720, `--ccf-walk-kind=live-marking`, live mode):**
   - Verified `--ccf-walk-kind=live-marking` launch spelling end-to-end.
   - Pressed `U` on clean start: displayed `"No change to undo in this walk."`, 0 proposals sent.
   - Opened `Crop tree tips` via `Tab` + click, verified illustrated Field Notes card, returned to guide via `Guide` button.
   - Marked Crop (`MA-A-0068`), two competitors (`MA-A-0099`, `MA-A-0122`), and Habitat (`MA-A-0093`) -> 3 green ticks and `Review` step.
   - Attempted `X` on protected Habitat -> `HabitatTreeRetained` refusal, mark intact.
   - Pressed `U` -> confirmed `ClearMark` on `MA-A-0093`, guide rewound cleanly from `Review` to `Retain one Habitat tree`, Habitat tick removed (`0/1`), `H` button re-highlighted, amber ring brightened on unmarked stem while marked competitor ring stayed dimmed.
   - Re-marked Habitat, raised tablet (`T`), verified `C`/`H`/`X`/`U`/right-click sent 0 proposals while raised, walked with `W`, lowered tablet (`T`), exited via `Esc` -> `Return to Management` (`rc=0`, 7 proposals total, 1 unlock, cursor released, 0 exceptions).
2. **`rev-obs1080` (1920×1080, `--ccf-walk-kind=observe`, observe mode):**
   - Verified calm observe top bar, crisp centered reticle across Field Frame, Minimal Sight (`R`), and Hidden (`R`), and immediate aimed stem sight chip (`Sitka spruce · Rack 1 · Tree 68`, DBH/Height, `No mark · View only`).
   - Verified Phase A guide progression (`Walk and look around` -> `Inspect a tree` -> `Tree Inspector` on `E` -> `Ready to mark?`).
   - Raised tablet (`T`), switched to Straight on (`G`), clicked Rack 2 neighbour on map (`MAP PICK / Rack 2 · Tree 68`), clicked `Return to aim` restoring Rack 1 Tree 68, lowered tablet, exited via `Esc` -> `Return to Management` (`rc=0`, 0 proposals, 1 unlock, cursor released, 0 exceptions).
3. **`rev-downgrade720` (1280×720, `--ccf-walk-kind=rack`, server returning `mode: observe`):**
   - Verified no silent downgrade: top-right displayed `"Management did not authorise live marking"`, paint bar suppressed, 0 proposals sent on `C`/`H`/`X`/left/right/`U`, clean `Esc` -> `Return to Management` exit (`rc=0`, 1 unlock, cursor released, 0 exceptions).

## 4. Findings

### Blockers
None.

### Optional / Non-Blocking Notes

1. **LOW (Optional UX note) — Guide card remains visible in `Hidden` HUD mode until folded**
   - **Reviewed SHA:** `374bb240c85a814dd98b31e87db0afe2fd79d1a7`
   - **Location:** `Assets/ForestPrototype/Bridge/RackWalkHud.cs` (`Guide(in RackHudState s)`)
   - **Reproduction:** In either observe or live walk, press `R` twice to enter `Hidden` HUD mode. The bottom bar, right-side map, and key-hint chips hide while the centered reticle and aimed sight chip stay visible; the top-left guide card also remains expanded unless collapsed via `Tab` -> `Hide`.
   - **Assessment:** Non-blocking. The guide card sits top-left away from the reticle and aimed stem chip and is collapsible on demand. Worth checking during owner playtest whether `Hidden` should leave the guide card as-is or auto-fold it.

2. **INFO (Disclosed scope / limitations)**
   - **Reviewed SHA:** `374bb240c85a814dd98b31e87db0afe2fd79d1a7`
   - Live qualification and independent probes used the synthetic loopback fixture (two racks, plus four-rack synthetic extended probe) on Linux (Intel UHD Graphics 630 Vulkan, software audio fallback) with XTest input. Live Management web-app round trip, physical keyboard/mouse, save/load, non-16:9 aspect ratios, audio, and Windows builds were not exercised and remain outside this task's scope.

## 5. Final Verdict

APPROVED
