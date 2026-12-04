# HANDOFF RESULT — Scenario 2, Part 2: Screen Picker & Defaults

| Field | Value |
|---|---|
| Task | Expose `working-mixed-forest-v1` ("Scenario 2 — Working Mixed Forest") on the New Woodland dialog and launch it from the UI |
| Coordinator | DeepSeek V4.1 Flash (read-only coordination, worktree setup, verification) |
| Builder | `claudeAgent` / `claude-sonnet-5-5`, effort `medium` (T3 executed identity confirmed) |
| Reviewer | `codex_3` / `gpt-6.2-sol`, effort `medium` (different model family from the only commit author) |
| Repository | `https://github.com/jermur788/CCF` |
| Base | `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`) |
| Feature branch | `feat/multi-2d-scenario2-screen-picker-v1` (worktree `CCF-Multi-2D-Scenario2-ScreenPicker-20261204`) |
| Reviewed candidate | `90f6ad1aa8db6316f20007bbab64c39683b74a43` |
| Review branches | `review/multi-2d-scenario2-screen-picker-v1` (first review `14f84433`), `review/multi-2d-scenario2-screen-picker-v1-r2` (re-review `7b2a408d`) |
| Final decision | **G2 APPROVE** (re-review `7b2a408d`), no merge performed |
| Integration state | **READY FOR REVIEW-COMPLETE / NOT INTEGRATED.** `integration/2d-sim` untouched |

This is the GitHub-tracked handoff. Routing ledger: `routing-ledger.jsonl` in this folder.

## What changed

`Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/woodland.js` (only production file):

1. A client-side "Scenario 2 — Working Mixed Forest" card after the four server presets, with the task packet's
   verbatim title and description.
2. On selection: economy, standing deadwood and jay on; nearby oak off; storm off; site moisture locked with a
   truthful "Dry Ridge 25 % / Moist Slope 75 %" note. The five switches are snapshotted on entry and restored on
   exit, so Scenario 2 defaults never leak into another preset's create body.
3. Nearby oak is unchecked **and disabled** only while Scenario 2 is selected; every other choice keeps the
   existing jay rule.
4. A static preview box (title, description, engine note, existing `FOREST_MAKER_DISCLOSURE`). It sends no preview
   request and renders synchronously on selection, invalidating any in-flight preview so a stale refusal cannot
   replace it or disable Create.
5. Create uses the existing endpoint with `choice:"preset"` + `presetId:"working-mixed-forest-v1"`, the five
   switches, the current fence and explicit `recipe:null` / `builder:null`; no `siteMoisture`, no JS forestry maths.
   A 3-area response takes the existing 3+-rack frame path.

Tests added: `Tools/MultiRackSitkaP1Lab/tests/woodland-picker/scenario2-picker.test.mjs` (fake DOM, production
modules, 13 checks) and `.../run-scenario2-picker-edge.sh` (real Release server, exact UI payload, 3 racks).

Why a client-side card: `ForestMakerPresets.All` deliberately omits the preset and the options endpoint has no
preset-id preview route, while the packet forbids `src/Core/**`. Creation is still resolved server-side by
`FindByPresetId`, which already knew the preset; background browse pressure 0.25 comes from the engine preset.

## Verification (coordinator re-ran every gate; not taken from the builder)

| Gate | Command | Result |
|---|---|---|
| Release build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers` | PASS, 0 warnings, 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, acyclic |
| Picker test | `node tests/woodland-picker/scenario2-picker.test.mjs` | PASS, `checks=13 failed=0` |
| Server edge | `bash tests/woodland-picker/run-scenario2-picker-edge.sh` | PASS, 200, `MA-A,MA-B,MA-C`, 240/240/240 trees, `mad-fm-working-mixed-forest-v1` |
| Mutation | repaired test against pre-repair `woodland.js` | `checks=13 failed=4` (F1, F1 re-entry, F2, F3) |
| Fence | `git diff --name-status 610d9296...90f6ad1a` | only `woodland.js`, the two picker tests and `BUILDER-RESULT.md` |

Excluded by the packet and **NOT TESTED**: Core/Corridors suites, 2.5D suites, `selftest.sh`, full
`build/2d-gate.sh`, Unity.

## Review history

1. First independent review `14f84433` (`codex_3/gpt-6.2-sol`): gates PASS, decision **NEEDS CHANGES** with four
   blocking findings — switch-default leakage into other presets, nearby oak left enabled, a pre-render window in
   which a stale refusal disabled Create, and an unbounded wait in the edge harness.
2. One bounded repair by the same writer: `90f6ad1a`.
3. Focused re-review `7b2a408d` (`codex_3/gpt-6.2-sol`, fresh context): F1–F4 all **FIXED**; it forced the
   harness shutdown failure with `SIGSTOP` and removed only the sequence increment to confirm F3 is
   behaviour-bearing. Decision **APPROVE**.

Clarification returns: **1**, avoidable **1** (reviewer could not find the untracked `TASK-PACKET.md`; answered
with a read-only path and hash). Recorded in `routing-ledger.jsonl`; the improvement (commit coordinator docs
before creating a review checkout) is proposed, not yet adopted.

## Decisions the owner may want to revisit

- **Nearby oak is locked for Scenario 2.** This follows the packet literally and matches the preset's canonical
  `NearbyOakWoodland: false`, but it removes the control for this one scenario. Re-enabling it would need a packet
  change and a matching engine option.
- **Numeric text on the card is packet-supplied display copy** (60×80 m, 0.48 ha, the species shares). No UI code
  computes it; changing the preset geometry later would need this copy updated in the same change.

## Residual risk / not verified

- No rendered browser: layout, CSS and real keyboard/focus behaviour were never observed. The DOM stand-in has no
  layout engine.
- The unsaved-progress discard confirmation was not exercised for this card; it is shared existing code.
- The card shows no stem or cell counts, because the server exposes no preview route for a preset id.

## Next authorised action

An integrator/owner may now decide integration of `90f6ad1a` into `integration/2d-sim`. Nothing was merged or
pushed to `integration/2d-sim`; the branches are pushed for review and archival. Do not treat this change as
integrated until that merge decision is made.
