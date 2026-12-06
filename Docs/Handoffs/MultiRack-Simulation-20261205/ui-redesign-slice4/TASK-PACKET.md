# TASK PACKET — UI Redesign Slice 4: Side-by-Side In-Game Encyclopedia (one-shot build)

Reconstructed by the implementation worker from the coordinator's brief of 6 December 2026, so the scope, fence, gates and
acceptance criteria travel with the branch. Where this file and the brief differ, the brief governs.

## 1. Repository, branch, base

| Item | Value |
|---|---|
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Redesign-Slice4-20261206` |
| Branch | `feat/multi-2d-ui-redesign-slice4-v1` |
| Base | `origin/integration/2d-sim` at `f2a9ae23a79cfcddc544115c535ec16850f696c4` (clean at start) |
| Project | `Tools/MultiRackSitkaP1Lab` (.NET 8 + plain ES-module web UI served at `/multi`) |
| Protected | `origin/main` stays `bdeb6a324acaf4129c10fb0846faac8b64974360`. No merge, PR, tag, rebase, force-push, history rewrite or push. No edit of any other worktree. No personal name anywhere. |

Environment facts given: `bash -lc` for PATH; dotnet 8.0.134; the hash-pinned P0 reference
`.p0ref/SitkaLab.Core.dll` (SHA-256 `9a99f781…34b3`) must not be rebuilt or modified; no Linux Chromium, so browser checks use
headless Windows Microsoft Edge over raw CDP driven by Windows node; clean up only the PIDs started; protected ports
:33767, :43649 and :46593 untouched; the server runs on a scratch fixture copy with isolated XDG directories.

## 2. Design authority

`Docs/Handoffs/MultiRack-Simulation-20261205/ui-blend-design/DESIGN-HANDOFF.md` §3.7 (Encyclopedia), §3.1 (geometry), §3.10
(type and colour roles), §4 (scheme tokens), §6 (code facts), §7. Slice 2 and Slice 3 handoffs define the token system and
review conventions (Mist & Ink, Ink, Charcoal `dark-graphite`, Spruce `spruce-forest`; Newsreader + Figtree; rounded floating
panels).

## 3. Deliverables

1. **Read-only engine fact-check** (before writing technical copy) of three behaviours the design left "to be confirmed":
   regeneration and basal-area / canopy-light ranges; height-to-diameter (H/D) slenderness thresholds (the mock-up guessed 80
   and 100); and how the top-5 competitors are ranked. Record file:line citations and real constants in `FACT-CHECK.md`, and
   say plainly where the engine does not implement what the mock-up asserted. Level 2/3 copy uses only those behaviours: zero
   invented thresholds. `src/Core/**` is not edited.
2. **Side-by-side encyclopedia panel** replacing the Slice 2 placeholder notices (`#encyclopedia-notice`,
   `#start-encyclopedia-note`, `showEncyclopediaNotice()`, the species link's notice):
   - takes the place of the right-hand panel while open: 800 × 992 at 1920 × 1080 (list 268, article 530) and 640 × 648 at
     1280 × 720 (list 196, article 442); 22 px (18 px) corners; 16 px (12 px) gap to the window edge; map visible and live;
   - two independently scrolling panes; no page-wide horizontal scroll at either size; focus moves into the panel on open,
     Tab stays inside, Esc and a close button return focus to the exact trigger; the close button is worded for where the
     player came from ("Back to Step 6" / "Back to the woodland");
   - ways in: Starting Menu tile `#start-encyclopedia`; top-right bar `#encyclopedia-open`; tutorial "Why does this matter?"
     deep link (opens the matching topic, ideally quoting the lesson's reason); the pinned explanation popover
     (`#explain-popover`) "More about this" where a topic matches; the Tree panel species link (that species page). Behaviour
     with the encyclopedia closed is preserved;
   - left pane: live search on title and keywords (case-insensitive, compact input; global hotkeys 1–5, ?, [ ] etc.
     suppressed while typing); categories Map Lenses / Tree Species / Measurements & Reading the Stand / Silviculture & Work
     Plans; subtle "New" badge on newly unlocked entries in guided play, cleared once viewed; quiet "Show all topics" at the
     foot during guided scenarios;
   - right pane: Newsreader title, category badge, segmented Everyday (L1) / Practical (L2) / Technical (L3) switch; depth
     persisted globally in `localStorage` key `ccf-encyclopedia-depth`, outside woodland saves, with a graceful fallback when
     storage throws; related-topic links jump inside the reading pane.
3. **Progressive discovery** from existing read-only tutorial/session state (no new engine field, no save mutation):
   Chapter 1 start opens at least Woodland lens, Trees lens, Extraction Racks, Sitka spruce, Crop Trees, Crown Thinning &
   Competition, Average DBH, Basal Area and Work Plans; Stand Stability & Wind as the relevant steps are reached. Chapter 2 adds
   Regeneration lens, Sessile oak, European beech, Planting/Shelters and Habitat Trees. "Show all topics" reveals everything
   without changing tutorial progress. Free Play, "Just Show Me the Controls", "start without guidance" and the Starting Menu
   show every topic with no "New" badges.
4. **Data-driven content** in plain ES data module(s) under `src/Ui/multi/encyclopedia/**` (no DOM, no engine logic):
   a page for each lens (Woodland, Trees, Regeneration, Harvesting, Habitat) and the 13 Scenario 1 topics (CCF; Extraction
   Racks; Sitka Spruce; Sessile Oak; European Beech; Crop Trees; Crown Thinning & Competition; Average Diameter (DBH); Basal
   Area; Stand Stability & Wind; Habitat Trees & Deadwood; Planting, Undergrowth & Tree Shelters; Work Plans (Mark → Quote →
   Approve → Execute)). Every entry has three non-empty depths (Everyday 2–3 plain sentences; Practical ranges, trade-offs and
   what to watch; Technical grounded in verified engine facts); UK English; consistent with the tutorial and pinned
   explanations; no fake citations, no "to be confirmed" markers, no raw calibration tags. Tutorial steps and EXPLANATIONS map
   to topic ids in one data-driven mapping.

## 4. Hard constraints

- Presentation and content only: no forestry, spacing, timber or financial arithmetic in JavaScript; every number already
  shown still comes from the server; `src/Core/**` read-only.
- CSP `style-src 'self'`: zero inline `style="…"` in served HTML; dynamic values only through CSSOM where existing code does
  so. Verified by grep and `document.querySelectorAll('[style]')`.
- Exactly one `<script>` in `multi.html`. New JS modules: plain ES modules, LF, no BOM, static named imports only, each with
  one `EmbeddedResource` in `src/Ui/SitkaP1.Ui.csproj` and one route tuple in `src/Ui/MultiRoutes.cs`. No bundler, package or
  dependency.
- Guardrail 7: no `GAMEPLAY CALIBRATION`, `ENGINE READOUT`, "Modelled light · not calibrated PAR", "Hegyi Competition Index
  (CI)", "Hegyi CI", "Part 2 slot(s)", `StormModel`, raw stop codes (`WorkPlanOpen`, `StandCannotAdvance`) or raw provenance
  tokens in player-facing text. The crowding score may be described in plain English.
- Keep the Slice 2/3 locked lens rule, all tutorial highlight ids and the tutorial's simplified layout.
- LF only; `git diff --check` clean.

## 5. File fence

Writable only: `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**` except `src/Ui/multi/map/view25d/**`;
`src/Ui/MultiRoutes.cs` and `src/Ui/SitkaP1.Ui.csproj` (only to register the new modules); `tests/**` except
`tests/view25d-slice/**`; `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice4/**`.
Forbidden: `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, frozen baselines, `src/Core/**`,
`src/Ui/wwwroot/**`, `src/Ui/multi/map/view25d/**`, `tests/view25d-slice/**`, any other worktree.

## 6. Required gates (verbatim output recorded)

From `Tools/MultiRackSitkaP1Lab`, with `DOTNET_ROOT=/home/jer/.dotnet` and node on PATH:

1. `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` → 0 warnings, 0 errors.
2. `node build/2d-gate/module-graph.mjs` → PASS (acyclic, all reachable, exactly 1 script tag).
3. `node tests/theme/theme.test.mjs` → PASS; `node tests/intro-three-page/check-intro-contract.mjs` → 0 failed;
   `node tests/tutorial-planting/chapter2.test.mjs` → PASS.
4. New `tests/encyclopedia/encyclopedia.test.mjs` (plain Node ESM importing the data modules): 5 lens pages and 13 topics;
   non-empty L1/L2/L3; valid categories; no Guardrail 7 strings; related ids resolve; unlock rules give the required guided
   and free-play sets.
5. `git diff --check` clean; file-fence audit.

## 7. Browser qualification (mandatory, both sizes)

Release build of the committed HEAD, headless Microsoft Edge at 1920 × 1080 and 1280 × 720, real input. Screenshots to
`~/.ccf-orch/evidence/ui-redesign-slice4-20261206/screenshots/<size>-<case>.png`, logs to `…/logs/`, harness to `…/scripts/`.
Checks: open from the Starting Menu tile, the top bar, a tutorial deep link, the pinned explanation link and the species link;
the depth switch changes the text and persists after reload; live search by title and keyword, with "1", "2", "?" typed into
the search box not switching lenses or opening shortcuts; Chapter 1 lists only unlocked topics, "New" appears and clears, "Show
all topics" reveals all (including Harvesting and Habitat lenses) without changing tutorial progress; Chapter 2 unlocks its five
topics; Free Play and Just Show Me the Controls show everything without badges; related links jump in the pane; legibility in
Mist & Ink, Ink, Charcoal and Spruce at 1920 (Mist & Ink and one dark scheme at 1280); Esc and close return focus to the exact
trigger; Tab stays inside; both panes scroll internally; `document.scrollWidth` equals the viewport width; zero console errors,
CSP violations, 404/5xx and inline style attributes. State the Edge version.

## 8. Documents

`TASK-PACKET.md` (this file), `FACT-CHECK.md`, `IMPLEMENTATION-HANDOFF.md` in this folder.

## 9. Finish

Commit on `feat/multi-2d-ui-redesign-slice4-v1` as "CCF Agent <agent@ccf.local>", conventional message, no personal name;
leave the branch checked out and the tree clean. Do not push, merge, tag or open a PR. Report HEAD, files, gate tails, browser
pass/fail per size, screenshot paths, fact-check headlines and NOT TESTED items. Stop and report on a hard blocker rather than
editing outside the fence.
