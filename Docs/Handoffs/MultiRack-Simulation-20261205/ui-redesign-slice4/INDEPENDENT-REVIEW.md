# Independent Re-Review — UI Redesign Slice 4 (Repaired Candidate)

Reviewed repaired candidate `a83b6b0eac185eba0b2b59e62198c3cc79a83470` (product repair commit `fa30761812071c45f36e39e546968c6f6670cc87`; round-1 candidate `04613b6e0449b253b4131292bddff0e68825148c`) from base `origin/integration/2d-sim` (`f2a9ae23a79cfcddc544115c535ec16850f696c4`) on branch `review/multi-2d-ui-redesign-slice4-v1`. Protected `origin/main` remained `bdeb6a324acaf4129c10fb0846faac8b64974360`.

## Routing, Freshness and Independence

Fresh delegated review session (`review-task`) started in a separate thread with no shared implementation context with either the original implementer or the repair implementer. Reviewer/model: Gemini 4 Neon (Antigravity harness in T3 Code), running read-only inspection and project gates in the designated clean review worktree (`~/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Redesign-Slice4-Review-20261206`). Inputs received: the re-review dispatch, the read-only round-1 review (`~/.ccf-orch/evidence/ui-redesign-slice4-20261206/INDEPENDENT-REVIEW-round1.md`), the repository commits/files on `a83b6b0e`, and the browser evidence under `~/.ccf-orch/evidence/ui-redesign-slice4-20261206/`. Read-only discipline was maintained: no product, test, asset, or other documentation files were edited, no nested reviewers were spawned, and no push/merge/tag/rebase occurred.

## Round-1 Finding Disposition

All nine round-1 findings (2 MAJOR, 6 MINOR, 1 NIT) were verified directly in source, engine files, tests, browser logs, and rendered PNGs on `a83b6b0e`:

| # | Round-1 finding | Status | Verified fix in `a83b6b0e` |
|---|---|---|---|
| 1 | MAJOR — Related links and open-by-ID bypass guided discovery | **RESOLVED** | `src/Ui/multi/encyclopedia/discovery.js:58-64` introduces `visibleTopicIds(guidedIds, showAll = false)` and `relatedTopicIds(topic, visibleIds)`. `panel.js:166` filters rendered related pills through `relatedTopicIds(topic, visibleIds())`; `panel.js:179` guards `showTopic` with `if (!visibleIds().includes(topicId)) return;` before `markSeen`; `panel.js:289-292` checks `if (requested && !ids.includes(requested)) return false;` in `openEncyclopedia` before opening the panel, altering state, or writing `ccf-encyclopedia-seen`. Verified by Node tests, an independent `/tmp` behavioral probe, browser checks (refused `regeneration-lens` arrives as `New` in Chapter 2), and `03`/`04` screenshots at both sizes. |
| 2 | MAJOR — Closing from Overlays explanation loses exact return target | **RESOLVED** | `src/Ui/multi/main.js:1150-1156` records the Overlays `?` trigger and supplies a `fallback` callback when `trigger?.closest('#overlays-panel')` that calls `setPopup('overlays-toggle', 'overlays-panel', true)` and returns `trigger`. `panel.js:274-278` calls `event.stopPropagation()` on `#ency-close` clicks so `main.js:2534`'s outside-click listener does not dismiss the restored popup; `panel.js:313` runs `ui.onOpenChange(true, origin)` before `showTopic(...)` so popup dismissal cannot steal open focus. Both Esc (`main.js:2285-2289`) and Back restore `#overlays-panel`, `aria-expanded="true"`, and focus on the original `?` button. Verified in `verify-*-repair.json` and `06a`/`06b` screenshots at both sizes. |
| 3 | MINOR — Show all topics persists on reopen | **RESOLVED** | `panel.js:299` resets `ui.showAll = false` on every `openEncyclopedia` call, and `panel.js:290,303` selects `fallbackTopic` from `visibleTopicIds(guidedIds)` (default `showAll = false`) so reopening never lands on a locked article. Toggling `#ency-show-all` off while open (`panel.js:262-273`) keeps the article if reached (re-rendering without resetting scroll via `renderArticle(false)`) and otherwise switches to `ids[0]` (`woodland-lens`). Verified by independent `/tmp` probe and both browser repair logs. |
| 4 | MINOR — Basal Area Technical wrong status-bar and mortality descriptions | **RESOLVED** | `src/Ui/multi/encyclopedia/topics.js:358-359` now states: *"The status bar shows the current basal area for the whole woodland. The change since the last thinning is shown on Avg diameter."* and *"In mixed stands using the general density rule, basal area helps set how much stem area can be lost to crowding in a year. Each tree's growth responds to its own crowding score. There is no basal-area target for regeneration. Seedlings respond to conditions such as light beneath the crowns."* Matches `src/Ui/multi/main.js:1634-1649`, `src/Core/MultiArea/WoodlandStandSummary.cs:60-61`, and `src/Core/MultiArea/Phase2MixedDensity.cs:270`. `FACT-CHECK.md:49-50` updated in step, and verified visually in `1280x720-02-basal-area-technical-repair.png`. |
| 5 | MINOR — CCF Technical and Harvesting Lens conflate planned work with natural change / approve vs execute | **RESOLVED** | `topics.js:424` (CCF Technical) separates player-planned Approve/Execute from natural annual crowding mortality and optional windthrow when time advances (`src/Core/MultiArea/JayWindstorms/WindstormStep.cs:36-49`). `topics.js:165` (Harvesting Lens Technical) distinguishes the lens view, Approve locking for review, and confirmed Execute carrying out planned work, matching Work Plans Technical (`topics.js:621`). |
| 6 | MINOR — Woodland Lens and Beech Technical overstate verified rules | **RESOLVED** | `topics.js:77` (Woodland Lens Technical) frames crown overlap as a visual clue and accurately states the crowding score compares stem diameters and distances to living neighbours within 8 m (`src/Core/PlayerCompetitionDiagnostics.cs:41-48`). `topics.js:291` (European Beech Technical) states beech reaches full juvenile growth at a lower light index than oak (`0.35` vs `0.5`) and both reach `0.35 m/year` in bright light before browsing losses (`src/Core/MultiArea/Phase2Models.cs:130-132, 152-154`). |
| 7 | MINOR — Starting Menu modal semantics conflict with active encyclopedia | **RESOLVED** | `panel.js:309,325` sets `aria-modal="true"` on `#encyclopedia` when `origin === 'start'` and removes it on close; `main.js:1114-1116` sets `byId('start-menu').inert = open` when `origin === 'start'`, keeping the background painting visible while removing `#start-menu` from the accessibility tree and focus order while reading, then restoring `inert = false` before `closeEncyclopedia` focuses `#start-encyclopedia` (`panel.js:328-340`). CDP `Accessibility.getFullAXTree` in both repair logs confirms one active modal before (`Where would you like to begin?`), during (`Encyclopedia`), and after Back and Escape (`Where would you like to begin?`). |
| 8 | MINOR — Missing Ink and Spruce captures at 1280 × 720 | **RESOLVED** | `verify-1280x720-repair.json` and `screenshots/1280x720-10-scheme-{ink,spruce-forest}-repair.png` capture and measure all four schemes (`mist-ink`, `ink`, `dark-graphite`, `spruce-forest`) at both 1920 × 1080 and 1280 × 720. Lowest sampled contrasts: Mist & Ink `5.36:1`, Ink `5.36:1`, Charcoal `6.91:1`, Spruce `6.61:1` (all ≥ `4.5:1`), with 0 of 252 woodland crowns under the panel or tutorial strip. Both 1280 × 720 PNGs were visually inspected and are crisp and legible. |
| 9 | NIT — Wind exposure formula omits input floors | **RESOLVED** | `Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice4/FACT-CHECK.md:60` labels the expression *"Simplified exposure index (windstorms on)"* and records the exact guards from `src/Core/NaturalProcesses/StormVulnerability.cs:26-37`: 0.01 m floor on height and diameter, 1 m floor on local top height, `[0, 1]` clamp on light, `0` floor on recent opening (unbounded above in `Index`), unit site/edge multipliers, and `[0, float.MaxValue]` output bound. |

## New Findings (Repair Round)

Zero **MAJOR** and zero **MINOR** findings remain. Two non-blocking **NIT**s were observed during regression inspection:

1. **NIT (`R2-N1`) — Top-bar Encyclopedia toggle does not stop click propagation when closing back to Overlays.**
   - **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1127-1130`, `:2474`, `:2534-2541`.
   - **Why it matters:** Both required close routes (Escape and `#ency-close` Back) restore `#overlays-panel` and focus its `?` button cleanly because `panel.js:276` stops click propagation on `#ency-close`. However, if a player opened the encyclopedia from Overlays `?` → *More about this* and then clicks the top-bar `Encyclopedia` button (`#encyclopedia-open`) to toggle it closed, `openEncyclopediaFromTopBar()` calls `closeEncyclopedia(true)` without `event.stopPropagation()`. The fallback briefly reopens `#overlays-panel` and focuses `?`, and in the same click dispatch the document outside-click listener (`main.js:2534-2541`) immediately dismisses `#overlays-panel` and moves focus to `#overlays-toggle`. Focus lands on a valid control and no state is broken, so this is non-blocking.
   - **Suggested action (optional):** Accept `event` in `openEncyclopediaFromTopBar(event)` and call `event?.stopPropagation()` when closing an open encyclopedia, or intentionally return focus to `#encyclopedia-open` on top-bar toggle close.

2. **NIT (`R2-N2`) — `felling-choices` explanation still shows "More about this" if Money is manually enabled mid-guided-chapter.**
   - **Location:** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/dom.js:192-193`, `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js:1146-1157`.
   - **Why it matters:** Scenario 1 guided chapters run with Money Off, so `#economy-quote-panel` (`data-explain="felling-choices"`) is hidden during normal guided play. Only if a player explicitly confirms a fresh Year-0 session reset to turn Money On while a guided chapter remains active, expands *Quote details*, and opens the `felling-choices` explanation does `#explain-more` appear while mapped to `harvesting-lens` (locked in guided chapters). Clicking it is cleanly refused by `openEncyclopedia` (`false`, popover stays readable, nothing marked seen), so the guided-discovery invariant holds; it just produces no visible action on that niche path.
   - **Suggested action (optional):** Query whether the mapped explanation topic is currently visible before unhiding `#explain-more`.

## Acceptance Contract and Regression Checks

- **Repair diff scope (`04613b6e..a83b6b0e`):** 7 files changed (`FACT-CHECK.md`, `IMPLEMENTATION-HANDOFF.md`, `encyclopedia/discovery.js`, `encyclopedia/panel.js`, `encyclopedia/topics.js`, `main.js`, `tests/encyclopedia/encyclopedia.test.mjs`). No weakening of the guidance gate, tutorial progress, focus containment (`onTabKey`), or existing test suites.
- **Full candidate scope (`f2a9ae23..a83b6b0e`):** 18 files, all inside the `TASK-PACKET.md` §5 file fence; zero edits under `src/Core/**`, `Assets/**`, `Docs/Project/**`, `view25d/**`, or frozen baselines.
- **Data-driven content and constraints:** 18 topics (5 lenses + 13 core topics), all with non-empty Everyday / Practical / Technical entries; pure data modules (`topics.js`, `links.js`); zero engine arithmetic or network/save mutation in `src/Ui/multi/encyclopedia/**`; zero inline `style=` attributes in `multi.html` (and 0 inside `#encyclopedia` at runtime, 3 existing map CSSOM nodes); 1 `<script>` tag; 0 duplicate static HTML IDs across 594 IDs; LF-only, 0 BOM files; commit authors and full diff contain zero personal names (`CCF Agent <agent@ccf.local>`).

## Commands Run and Results

Commands ran in WSL Bash (`DOTNET_ROOT="$HOME/.dotnet"`, `PATH` prefixed with `"$HOME/.dotnet:$HOME/.local/node/bin"`; .NET SDK `8.0.134`, Node `v26.13.1`). The ignored `.p0ref/SitkaLab.Core.dll` is absent in the review worktree, so the verified hash-pinned copy in `~/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Redesign-Slice4-20261206/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` (SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`) was read in place via `-p:P0CorePath=...`.

| Command | Result |
|---|---|
| `sha256sum .../CCF-Multi-2D-UI-Redesign-Slice4-20261206/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (exact match) |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath="$P0REF"` | **PASS** — 0 Warning(s), 0 Error(s) |
| `node build/2d-gate/module-graph.mjs` | **PASS** — 39 modules, acyclic, all reachable from `main.js`, 1 module script tag |
| `node tests/theme/theme.test.mjs` | **PASS** — 27 checks |
| `node tests/intro-three-page/check-intro-contract.mjs` | **PASS** — `checks=128 failed=0` |
| `node tests/tutorial-planting/chapter2.test.mjs` | **PASS** — 40 assertions (Node experimental `localStorage` warning only) |
| `node tests/encyclopedia/encyclopedia.test.mjs` | **PASS** — `checks=27 failed=0` (Node experimental `localStorage` warning only) |
| Temporary read-only probe `/tmp/slice4-review-probe.mjs` (removed after run) | **PASS** — 7 behavioral groups: locked topics refused & never written to `ccf-encyclopedia-seen`; guided Woodland Lens & Work Plans omit locked related pills; Show all exposes 18 topics and locked related pills; toggling Show all off replaces a later article with `woodland-lens`; Back button calls `stopPropagation()`; closing with Show all on and reopening resets `showAll=false` and restores 10 topics & reached article; Starting Menu toggles `aria-modal="true"` cleanly and returns focus; refused `sessile-oak` still arrives with `New` badge in Chapter 2 |
| `git diff --check f2a9ae23..a83b6b0e` | **PASS** — clean |
| Python hygiene & contract audit over `f2a9ae23..a83b6b0e` | **PASS** — 18 files, 0 CR, 0 BOM, 0 inline `style=`, 1 `<script>`, 0 duplicate static IDs, 0 personal names, `verify-repair.mjs` SHA-256 `b45dbf2a81c7e3a7e967143202f51c501cfb43574fc8673dd778ab54f2bd1a95` matched handoff |
| `git rev-parse HEAD origin/integration/2d-sim origin/main` | `a83b6b0e...`, `f2a9ae23...`, `bdeb6a32...` (verified unchanged at start and end of review) |

## Browser Evidence and Screenshot Inspection

Inspected both JSON logs (`~/.ccf-orch/evidence/ui-redesign-slice4-20261206/logs/verify-1920x1080-repair.json` and `verify-1280x720-repair.json`), verified all 54 PNGs in `screenshots/` (24 original + 30 `-repair`, valid PNG headers and exact dimensions), spot-checked `scripts/verify-repair.mjs`, and visually inspected 17 `-repair.png` captures across both viewports (`1280x720` captures `02`, `03`, `04`, `06a`, `06b`, `09-mist-ink`, `10-ink`, `10-dark-graphite`, `10-spruce-forest`; `1920x1080` captures `01`, `03`, `04`, `06`, `06b`, `08`, `10-ink`, `10-spruce-forest`).

| Metric (Edge `158.0.4370.61`) | 1920 × 1080 (`-repair`) | 1280 × 720 (`-repair`) |
|---|---:|---:|
| Checks passed / failed | 83 / 0 | 82 / 0 |
| Panel width × height (list / article) | 800 × 992 (268 / 530) | 640 × 648 (196 / 442) |
| Document `scrollWidth` | 1920 | 1280 |
| Console errors / exceptions / CSP / 404–5xx | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| Runtime `[style]` in encyclopedia / total | 0 / 3 | 0 / 3 |
| Schemes tested & min contrast (≥ 4.5:1) | Mist & Ink `5.36`, Ink `5.36`, Charcoal `6.91`, Spruce `6.61` | Mist & Ink `5.36`, Ink `5.36`, Charcoal `6.91`, Spruce `6.61` |
| Woodland crowns under panel / dock | 0 / 0 (252 crowns, right x=1007 vs panel x=1104) | 0 / 0 (252 crowns, right x=605 vs panel x=628) |

Visually confirmed in rendered screenshots:
- `02-basal-area-technical-repair.png` displays the corrected Basal Area Technical copy (current basal area in status bar, thinning delta on Avg diameter, mixed-stand crowding mortality budget, no regeneration target).
- `03-chapter1-encyclopedia-mist-ink-repair.png` (both sizes) shows Woodland Lens with only `Trees Lens`, `Extraction Racks`, and `Basal Area` in Related Topics (`Regeneration Lens` omitted), and `06-tutorial-deep-link-basal-area-repair.png` likewise omits locked related pills.
- `04-chapter1-show-all-repair.png` (both sizes) reveals all 18 topics with chapter/Free Play badges and restores `Regeneration Lens` to Woodland Lens's Related Topics.
- `06a` and `06b` (both sizes) show Overlays hidden while reading Woodland Lens and restored with the `?` button focused on return.
- `08-chapter2-encyclopedia-repair.png` shows `Regeneration Lens`, `Sessile Oak`, and `European Beech` arriving with `NEW` badges (confirming the earlier refused direct open did not mark `regeneration-lens` seen).
- All four schemes at 1280 × 720 (`09-scheme-mist-ink`, `10-scheme-ink`, `10-scheme-dark-graphite`, `10-scheme-spruce-forest`) and Ink/Spruce at 1920 × 1080 are legible with zero text clipping, overlap, or horizontal overflow.

## NOT TESTED

- This review did not re-run headless Edge live; browser behaviour was verified from the captured logs, driver source, and rendered screenshots alongside live Node/dotnet execution and the independent `/tmp` behavioral probe.
- Live screen readers, headed browsers, non-Edge browsers, browser `localStorage` throwing at runtime, viewports other than 1920 × 1080 and 1280 × 720, and wheel scrolling an overflowing article at 1920 × 1080 (regular articles fit at 1920 × 1080).
- 2.5D interaction, real-woodland survey inspection, save/load round-trips, Unity runtime execution, separate forestry literature verification of general species notes (`FACT-CHECK.md` §5), and the two optional smoke stand-in suites.
- Remote push, G4 integration onto `integration/2d-sim`, GitHub handoff publication, and dashboard synchronization remain for the coordinator.

INTEGRATION DECISION: APPROVE
