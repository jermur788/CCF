# TASK PACKET — UI Redesign Slice 3: Overlays menu, Map Key, More tab and Ground/Plant panel polish

Status: AUTHORISED FOR ONE-SHOT BUILD + LINUX CHROMIUM QUALIFICATION + FRESH INDEPENDENT REVIEW.
Branch: `feat/multi-2d-ui-redesign-slice3-v1`, cut from `origin/integration/2d-sim`
`a1513604a3ce745e170a92b56af809d651d7779f`.
Review branch: `review/multi-2d-ui-redesign-slice3-v1` (docs only), cut from the same base.
Protected: `origin/main` must remain `bdeb6a324acaf4129c10fb0846faac8b64974360`. No merge, no PR, no tag.

## Platform substitution (recorded, owner-approved)

The dispatch names a Windows desktop and real Microsoft Edge. This session is the Linux host `jer-laptop`:
no Microsoft Edge binary, no linked Windows environment, Device hub disabled. The owner approved proceeding on
this host with Chromium. Consequences, which must be stated plainly in the implementation handoff:

- UI qualification is run with **Chromium** at 1920x1080 and 1280x720.
- **Real Windows Microsoft Edge is NOT TESTED** and must never be reported as PASS.
- Screenshots and logs go to `/home/jer/.ccf-orch/evidence/ui-redesign-slice3-20261205/`.

## Scope

Presentation only. No forestry, spacing, timber, financial or simulation arithmetic may move into JavaScript.
`Tools/MultiRackSitkaP1Lab/src/Core/**` is untouched. Preserve every server refusal message and the safe Work Plan
staging `Mark -> Quote -> Approve -> Execute`.

1. **Floating Overlays menu** from the bottom lens bar's Overlays button.
   - Rounded floating popover (14 px corners, Mist & Ink ~97% surface, light blur) anchored above the bottom bar,
     never overlapping the right-hand panel.
   - Ground overlays: Light Guide, Undergrowth, Natural Seedlings, Soil Moisture — only those available to the current
     stand/lens state.
   - Scouting/view toggles: Show Crop Candidates, Show Habitat Candidates, the `< Prev | Next >` candidate stepper when
     active, and the Single-Rack / Adjacent-Racks view toggle.
   - A subtle active-count dot/badge on the Overlays button when any overlay is active.
   - Dismiss on `Esc`, outside click, and re-clicking Overlays.
2. **Floating contextual Map Key** from the bottom lens bar's Map Key button.
   - Compact floating rounded legend above the bottom bar, defaulting to symbols relevant to the active lens
     (Crop Tree gold ring, competitor numbers, pending/approved marks, species crowns, undergrowth/seedlings/shelters
     in Regeneration), with a one-click **Show all symbols** toggle.
   - Readable across Mist & Ink, Ink, Charcoal and Spruce. `Esc` / outside click dismissal.
3. **Right-hand panel More tab polish** for all four sections: Navigator, Trees, Results, Details.
   - Slice 2 400 px / 320 px floating rounded panel aesthetic, segmented sub-tab strip, Newsreader headings,
     Figtree body/controls, consistent spacing.
   - No leftover legacy dark-blue hardcoded surfaces when Mist & Ink is active.
   - Preserve Navigator cycling, visible-vs-whole-woodland count scope, and plain-English wording.
4. **Ground Inspector, Plant and Spot Clear panel polish** (Inspect Cell 2.5 m readout, Plant species selector,
   8-year shelter toggle, ~1 m2 spot-clear toggle, queue-to-Work-Plan action, Spot Clear), matching Slice 2 card
   hierarchy and fixed-foot button styling. Preserve server refusals and Work Plan staging.
5. **Utility controls and shortcuts**
   - Money On/Off toggle reachable where the current mode supports it.
   - Keyboard Shortcuts (`?`) reachable from Settings & Controls; the `?` hotkey opens the shortcuts card directly,
     guarded against text inputs and dialogs, dismissed with `Esc`.
   - **Inspect Real Woodland** reachable from the Starting Menu (under New Woodland or the footer) without breaking
     Starting Menu geometry at 1920x1080 or 1280x720.

Design authority: `Docs/Handoffs/MultiRack-Simulation-20261205/ui-blend-design/DESIGN-HANDOFF.md` and the Slice 2
token system (`mist-ink`, `ink`, `dark-graphite`/Charcoal, `spruce-forest`).

## Hard constraints

- CSP `style-src 'self'`: **zero** inline `style="..."` attributes in served HTML; dynamic values via CSSOM
  `style.setProperty(...)` only where the existing code already does this.
- Exactly **one** `<script>` tag in `multi.html`.
- Keep the Slice 2 locked lens visibility rule: Scenario 1 Chapter 1 = Woodland + Trees; Chapter 2 adds Regeneration;
  Free Play / Show all controls = all five lenses.
- No new module, route, package or dependency. If (and only if) a new JS/CSS module under `src/Ui/multi/` outside
  `view25d/` is added, update `src/Ui/MultiRoutes.cs` and/or `SitkaP1.Ui.csproj`; otherwise leave them unchanged.
- LF only; `git diff --check` clean.

## File fence

Writable:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` except `src/Ui/multi/map/view25d/**`
- `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs`, `SitkaP1.Ui.csproj` (only if a new module is added)
- `Tools/MultiRackSitkaP1Lab/tests/**` except `tests/view25d-slice/**`
- `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice3/**`

Forbidden (zero edits): `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, all frozen baselines,
`Tools/MultiRackSitkaP1Lab/src/Core/**`, `Tools/MultiRackSitkaP1Lab/src/Ui/wwwroot/**`,
`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/**`, `Tools/MultiRackSitkaP1Lab/tests/view25d-slice/**`.

## Required gates

Pinned .NET 8 SDK `8.0.133` (`global.json`), `.p0ref` SHA-256
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

1. `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` — 0 warnings, 0 errors.
2. `node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` — PASS (acyclic, all reachable, 1 script tag).
3. `tests/theme/**`, `tests/intro-three-page/check-intro-contract.mjs`, `tests/tutorial-planting/chapter2.test.mjs` — PASS.
4. Chromium qualification at 1920x1080 and 1280x720: Overlays open/toggle/badge/`Esc`/outside-click; Map Key
   contextual vs show-all in Mist & Ink and Ink; More tab four sections readable with no legacy dark-card clash in
   Mist & Ink; Ground/Plant/Spot Clear in Chapter 2 / Regeneration; `?` shortcuts modal; zero horizontal overflow;
   zero console/CSP/404/5xx errors; zero inline `style=` attributes in served HTML.
5. File fence and cleanliness; no stray server/browser processes; protected ports 33767, 43649, 46593 untouched.

Explicitly skipped: legacy Edge/Playwright suites, Core.Tests, Phase1.Save.Tests, Corridors, `tests/view25d-slice/**`,
`2d-gate.sh`, `selftest.sh`, Unity.

## Deliverables

- Product and test changes within the fence, committed on `feat/multi-2d-ui-redesign-slice3-v1`.
- `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice3/IMPLEMENTATION-HANDOFF.md` with: verdict, what
  changed, measured geometry, verbatim gate results, exact Chromium check results, files changed, NOT TESTED
  (including real Windows Edge), and how to re-run.
- No personal name in commits, comments, UI copy or docs.
