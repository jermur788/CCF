# Wave 1 independent review record

## Provenance ledger

| Role | Assigned route | Executed model | Work |
|---|---|---|---|
| Builder and live runner | `codex/gpt-6.3-astra/high` | `gpt-6.3-astra` at high effort | [Implementation and qualification](IMPLEMENTATION.md) |
| Independent reviewer | `antigravity/gemini-4-neon/medium` | `gemini-4-neon-medium` | Source, evidence, rendered captures and private Linux Player replay |
| Report recorder | `codex/gpt-6.3-astra/high` | `gpt-6.3-astra` at high effort | Documentation only |

The coordinator supplied the following independent report. The builder recorded it verbatim on `review/unity-track2-playtest-polish-and-canister-20261222`. The verdict applies to the reviewed feature commit on `feat/unity-track2-playtest-polish-and-canister-20261222`.

---

### Wave 1 Independent Review Report

- **Reviewed commit (HEAD):** `b921fe96c7349f41f3c00aef965a39574fd0af62`
- **Diff base:** `3a7bdcbbd2357e872b54ce928e9185207ba04c66`
- **Branch state:** Clean working tree, `git diff --check` clean, no modifications made to repository or evidence.

---

### Checks Performed

1. **Scope & Diff Audit (`3a7bdcbbd2357e872b54ce928e9185207ba04c66..b921fe96c7349f41f3c00aef965a39574fd0af62`)**
   - Verified all 14 changed files lie strictly within `Assets/ForestPrototype/Bridge/**`, `Assets/ForestPrototype/Editor/**`, and `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261222/wave1-playtest-canister/IMPLEMENTATION.md`.
   - Verified display/interaction-only scope: zero engine/simulation math, no audio additions, no scene/prefab/package/project-setting changes, and `Assets/ForestPrototype/Bridge/RackTabletBody.cs` (tablet outer shell) is untouched.

2. **Code & Requirements Review**
   - **Launcher registration & observe-only handling (`Assets/ForestPrototype/Bridge/RackSession.cs`, `Assets/ForestPrototype/Editor/RackSessionTests.cs`):** Verified `--ccf-tutorial-stage=pocket` and `--ccf-tutorial-stage=replicate` both enable live marking and guided teaching when Management authorises a live rack (`mode == "mark"`, `walkKind == "rack"`, `observeOnly != true`, `workPlanApproved != true`). Legacy CLI hints (`--observe-only`, `--ccf-walk-kind=intro`, `--ccf-walk-kind=observe`, or omitted walk kind) no longer self-restrict the client when the server registration is live, while server-side restrictions (`mode != "mark"`, `walkKind != "rack"`, `walk.observeOnly`, `snapshot.observeOnly`, `workPlanApproved`) still enforce read-only mode and block all proposals. `IMPLEMENTATION.md` accurately documents the boundary with the out-of-scope 2D service (`MultiApi.UnityBridge.Live.cs` on `origin/integration/2d-sim`).
   - **Equip/stow & spray/clear controls (`Assets/ForestPrototype/Bridge/RackHudState.cs`, `Assets/ForestPrototype/Bridge/RackStand.cs`, `Assets/ForestPrototype/Editor/RackHudTests.cs`):** Verified `C` (Crop blue), `H` (Habitat white), and `X` (Fell orange) only equip/raise via `RackGestures.Equip` and stow to empty when pressed again; key presses never send paint proposals. Left-click sprays the aimed trunk when equipped; right-click clears.
   - **First-person spray canister & tablet interaction (`Assets/ForestPrototype/Bridge/RackCanister.cs`, `Assets/ForestPrototype/Bridge/RackWalkHud.cs`, `Assets/ForestPrototype/Bridge/Resources/WalkOverlays.uss`):** Verified vector-drawn gloved hand holding the matching spray can (blue/white/orange with matching mark symbol) in the lower-right foreground when equipped, automatically hidden when stowed or when the left tablet is raised, and spraying/clearing disabled while the tablet is raised (`RackGestures.CanSpray(..., display.Raised)`).
   - **Candidate rings (`Assets/ForestPrototype/Bridge/RackStand.cs`):** Verified Habitat rings use green `#58b77c` (`Color32(88, 183, 124, a)`) and Crop/Competitor rings use amber `#f5d57a` (`Color32(245, 213, 122, a)`), dimming smoothly as progress advances (`220` -> `170`) and dimming further on marked trees (`60`).
   - **Right minimap (`Assets/ForestPrototype/Bridge/RackInk.cs`, `Assets/ForestPrototype/Bridge/RackMaps.cs`):** Verified species-distinct miniature crowns (pointed Sitka spruce, lobed Sessile oak, rounded European beech) scaled from real `crownRadiusM` (with a 1.5 panel-unit floor) with soft drop shadows on a shaded rack background, and crisp mark symbols rendered atop all backing discs so adjacent symbols remain legible.
   - **Tablet Work Plan tab & beginner copy (`Assets/ForestPrototype/Bridge/RackTablet.cs`, `Assets/ForestPrototype/Bridge/RackWalkHud.cs`, `Assets/ForestPrototype/Bridge/StandaloneSessionMenu.Bridge.cs`):** Verified live read-only `Work Plan` tab displaying staged draft marks paginated 5 per page alongside `Inspect` (with no edit path), removal of the redundant `T` map prompt, and beginner-friendly copy explaining Crop Tree, Competitor, Habitat Tree, and why marking records choices without cutting across both `pocket` and `replicate` stages.

3. **Evidence Integrity & Visual Inspection**
   - Verified `sources.sha256` (against the worktree), `evidence.sha256`, and `linux-player.sha256` all pass `sha256sum -c`.
   - Verified `import-warnings.diff`, `export-warnings.diff`, `Assembly-CSharp-warnings.diff`, and `Assembly-CSharp-Editor-warnings.diff` are all 0 bytes, and `nunit.log` reports 56/56 Mono NUnit tests passed.
   - Visually inspected rendered screenshots from `pocket1080` (`blue.png`, `stowed.png`, `white.png`, `orange.png`, `rings.png`, `stage1.png`), `replicate1080` (`earlier.png`, `portrait.png`, `plan.png`, `nextPage.png`, `stage4.png`), and `pocket720` (`blue.png`). Confirmed clean canister outlines without spikes, non-overlapping 720p/1080p layouts, distinct species crowns and crisp marks on the minimap, green vs. amber dimmed ground rings, unchanged tablet outer shell, and paginated 7-mark read-only Work Plan in `replicate`.

4. **Private Disposable Linux Player Replay**
   - Ran an isolated disposable replay of `~/CCF-qualification/day-sprint-20261222/wave1-linux-player/CCF.x86_64` in a fresh temporary directory under `/tmp` on an ephemeral loopback port (`58904`, avoiding reserved ports `33767`, `43649`, `46593`, `34567`), with isolated XDG paths and private KWin/Xwayland.
   - Passed `--observe-only --ccf-walk-kind=intro --ccf-tutorial-stage=pocket` against a live `mode=mark, walkKind=rack, observeOnly=false` registration to verify legacy CLI hints do not block live spray.
   - Confirmed: `C` equip -> `C` stow -> left-click while stowed -> `H` -> `X` -> `C` produced `0` proposals; left-click sprayed `MA-A-0068` (`CropTree`, accepted, blue ring rendered on trunk, minimap/draft/guide updated); raising tablet (`T`) hid the canister, released the cursor, and blocked `C`/`H`/`X`/`U`/`BackSpace`/left/right (`0` additional proposals); lowering tablet (`T`) and right-clicking cleared the mark (`ClearMark`, accepted); clean exit (`exit 0`, cursor released, 1 `POST unlock`, 0 exceptions). Temporary directory removed and no background processes remain.

---

### Findings

- **Blockers / High / Medium / Low:** None.

### Optional Notes (Non-Blocking)

1. **Replicate arrival orientation (`Assets/ForestPrototype/Bridge/RackMaps.cs:35`, `Assets/ForestPrototype/Bridge/RackStand.cs:66-70`):** `ForwardSign` chooses an arrival bearing facing away from whichever Z-half of the rack holds more existing draft marks (defaulting north on a tie). This is a pure display heuristic with no movement or marking restriction and is accurately documented in `IMPLEMENTATION.md`.
2. **Tablet tab/page state persistence (`Assets/ForestPrototype/Bridge/RackTablet.cs:14-15,75`):** `Hide()` clears `picked` but retains `showPlan` and `page` across tablet toggles during the same walk, which is convenient for repeated Work Plan checks while keeping `Inspect` one click away.

---

### Limitations

- Did not re-run Unity Editor import, Mono NUnit, or Linux export (verified existing tip checksums, logs, and zero-byte warning diffs instead, per review instructions).
- Did not test end-to-end against the separate 2D Management service/launcher (`origin/integration/2d-sim`), which is outside Wave 1 scope; live bridge behaviour was verified via the ephemeral loopback fixture.

APPROVED
