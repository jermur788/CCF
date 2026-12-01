# Independent re-review 3 of Crown UI boundary fixes (R1, R3)

## INTEGRATION DECISION

**Status: APPROVED**

**Reviewed HEAD / base:** `d3c664c7dc2c4580d8bf7263ad17704c361cb66d` / `96609dfaf11044512635c050da33dbb944ffe7da` (`feat/multi-2d-crown-ui-overhaul-20261130-v1` / `integration/2d-sim`). The local worktree, `origin` and the brief all agree on that HEAD. The candidate worktree `git status --porcelain` was empty before my first command and after my last one. I edited nothing in it and committed nothing to its branch. Build output (`bin/obj`) is gitignored. The only thing this review publishes is this Markdown, on `review/2d-crownui-20261130` on top of `3f820f0b`.

| Finding | Verdict | Independently observed |
| --- | --- | --- |
| R1 · Rank buttons and association at zoom | **FIXED** | The exact repro (1280×720, MA-1, MA-A-001, legend closed, Zoom In ×3 = 1.52×) now draws **no** rank button. All five competitor crowns are left of the map edge (x = 195; crown centres at 148–190 px), so `#rank-layer` is empty and `data-ranks-off-map="5"`. A real click at the old orphan point (210.8, 596.0) hits no rank button, and the Fell draft stays `[]`. My own scan of **199 camera states** (Fit through 2.30×, a pan walk at every zoom level, both sizes, legend closed and open) found 0 orphans, 0 stray hit targets, 0 duplicates and 0 failed hit tests. 5/5 buttons toggle by real pointer and Enter at Fit, and the 3 rendered buttons at the 1.32× clip boundary also toggle by both inputs. |
| R3 · Clipped Completed pills at zoom and pan | **FIXED** | **315 pill scans** (Pending, Approved and Completed, four real orders, both sizes, legend closed and open, Fit through 2.30× with pans) found 0 problems. That is 0 pills clipped by the map edge, 0 partial or wrong words, 0 directed pill-to-text or pill-to-pill intersections, 0 pills under the dock, mini-map, legend or rank buttons, and 0 pills without a visible crown. The reviewer's 1.15× + Pan East state now draws no pill instead of 13–42 px word fragments. Every required Completed state was observed (table below). |
| F1 · Camera responsiveness | **PARTIAL** (unchanged) | I did not repeat the headed-GPU run, because it puts a window on the owner's screen. The builder's 81.3 ms worst median is a browser-scheduling proxy, not a presented-frame measurement. In the shipped software-raster run, 2,700 crowns at 1920×1080 gave pan median 74.2 ms and zoom median 63.5 ms with every crown node kept attached. This change did not touch the camera path. |

| Deliverable | Verdict | Basis |
| --- | --- | --- |
| D1 · Sheet v2 icons, badges and status | **PASS** | Shipped suite: 11 action controls, 461 standing snags with the Sheet deadwood art, the year-9 expired shelter, and the Pending, Approved and Completed pills. R3 is now fixed at every zoom and pan I measured. |
| D2 · Crowns and camera | **PASS**, with F1 **PARTIAL** | Exact crown geometry matched in 244/244 crowns in every state I measured, with zero out-of-tolerance crowns. R1 is fixed. F1 stays PARTIAL as above. |
| D3 · Rack UI | **PASS** | The R2 overlay scan found 0 intersections in 52 camera states, and the shipped 1/2/5/8/10-rack checks pass. |
| D4 · Targeted verification | **PASS** | 213/0 on the shipped suite, plus 3 independent probes on separately written measurements. |

## Merge conditions

1. **F5 shared-driver integration must be qualified on the combined SHA.** `tests/s0c-parity/drive-parity.mjs:352` waits for exactly 5 `#rank-layer [data-rank-toggle]` at its own camera. The boundary rule makes the count depend on the camera, so it must be run, not assumed. **NOT TESTED** here.
   - Against the base, `drive-parity.mjs` and `ui-smoke-multiarea.sh` carry the earlier `a72c68f7` edits (shared frame, rack wording). **Nothing has changed in any shared driver since `7ad83d2a`**; the diff is empty.
2. The two owner decisions remain open: live 1-rack and 10-rack creation, and the Plant/Prune rim colours.
3. F1 presented-frame latency stays PARTIAL. Do not describe it as verified.

## R1 · FIXED

**Repro, step by step (real CDP pointer and key input).** I used a fresh MA-1, selected MA-A-001 by the Quick ID box with Enter, kept the legend closed, and clicked Fit then Zoom In three times.

| Size | Zoom | Map box | Rank buttons | Competitor crown centres (rank: x,y) | Click at (210.8, 596.0) |
| --- | --- | --- | --- | --- | --- |
| 1280×720 | 1.52× | [195, 294.5, 735, 644.5] | **0**, `data-ranks-off-map=5` | 1: 148.3,619.9 · 2: 164.8,615.9 · 3: 184.5,633.6 · 4: 151.4,598.5 · 5: 190.2,614.5 | no rank button there, draft `[]` → `[]` |
| 1920×1080 | 1.52× | [203, 349.5, 1307, 999.5] | **0**, `data-ranks-off-map=5` | all five at x ≤ 193 | no rank button there, draft `[]` → `[]` |

Rank 2 is at (164.8, 615.9), exactly as in the previous review, and is no longer drawn. The click at the old point did select a crown (MA-A-033 at 1280×720). That is the normal crown-selection behaviour of the map, not the old rank control, and the Fell draft stayed empty. The screenshots are `probe-r1/crownui-r1-r1-repro-before-*.png` and `…-repro-after-orphan-click-*.png`.

**Camera walk (own scan).** For each size, with the legend closed and open, I took Fit, then each Zoom In (1.15×, 1.32×, 1.52×, 1.74×, 2.00×, 2.30×), and at each level up to nine Pan clicks west, south, east, north. That is 50, 47, 52 and 50 states. At every state I measured each rendered button independently of the shipped driver:

- its box lies fully inside the painted map;
- its crown centre is inside the painted map;
- its leader anchor is inside the map, within 1.5 px of the crown edge, and within 1.5 px of the button;
- `elementFromPoint` at the button centre returns that button;
- a 5 px grid of hit tests across the whole map finds no rank button that is not in the DOM list;
- the `#rank-layer` child count equals the rendered ids, with no duplicates;
- `data-ranks-off-map` equals the five competitors minus the rendered ones.

Result: **0 failed states** and **0 orphans**. There were also 0 cases of a crown centre in view whose button was missing, so the rule is not over-suppressing here. Rendered-button counts across states were 0 (139 states), 1 (4), 2 (1), 3 (7), 4 (7) and 5 (41). So the clip boundary, where some buttons draw and others do not, was exercised in both sizes.

**Real input on rendered buttons.** At Fit, in both sizes and both legend states, 5/5 real pointer clicks and 5/5 Enter presses each added exactly that tree and the second press restored the draft. At 1.32× (3 of 5 rendered, 2 off-map) all 3 toggled by both inputs, at 1280×720 and 1920×1080, in both legend states. My own probe did not click at 1.52× after a pan, because it never met a partial state there. That case is covered by the shipped suite, which passed it in both sizes (`R1 boundary MA-A-001 at 1.52× after pan west, 5 rendered / 0 off-map`): real pointer, Enter, and a Tab walk that reached only the five rendered buttons. I did not repeat those Tab walks.

**Inspector rows still work.** At 1.52× with **0** map buttons, a real pointer click on each of the five "Competitors for Fell" rows added exactly its own tree, and a second click restored the draft. That is 5/5 at both sizes. Space on the focused row-2 checkbox (MA-A-016) also toggled the draft.

## R3 · FIXED

**Setup.** MA-1 and four real Fell orders (MA-A-001, MA-A-015, MA-A-016, MA-A-002). I created them with the fenced `pending/add` API, which is how the prior reviews did it. Approve and Execute were real pointer clicks on the page's own controls (`#view-plan`, `#approve`, `#execute`, `#execute-confirm`). MA-A-001 was the selected tree, so its rank buttons were present as blockers.

**Per-scan measurement (own code).** Each pill's background box, its SVG text box and its glyph range must lie inside the map and inside its own background. The word must be exact. Each pill must clear the dock, mini-map, legend and rank buttons. Each pill's background must not intersect another pill's text or background. Its crown centre must be inside the map. It must touch the crown or have a leader whose anchor is on the crown edge and inside the map. The renderer's `data-pills-off-map` must equal 4 minus the drawn pills. No `#marks` text or rect may straddle the map edge.

**Required Completed states, observed (legend closed and open gave identical counts, both sizes):**

| Camera | Drawn / suppressed | Problems |
| --- | --- | --- |
| Fit | 4 / 0 | none |
| Zoom In ×1 (1.15×) | 4 / 0 | none |
| 1.15× after Pan East | **0 / 4** (renderer count 4) | none. The previous review's 8 intersections are gone |
| Zoom In ×3 (1.52×) | 0 / 4 | none |
| 1.52× after Pan West (second click) | 4 / 0 | none |
| 1.52× in the other pan states | 0 / 4 | none |

**Full walk.** The 315 scans covered Pending, Approved and Completed at both sizes and both legend states, 23–28 camera states each, over zooms 1.15×, 1.32× and 1.52×. The drawn-pill count per scan was 4 (97 scans), 0 (185), 3 (8), 2 (21) and 1 (4). **Mixed suppression, 33 scans with 1–3 pills, was therefore observed, and the per-pill rule held there too.** The builder's handoff says mixed pill suppression was not observed, so this is extra evidence. Every pill that was drawn had no problem, and none was drawn for an off-map crown.

**Text elsewhere.** The Work Plan chips and the Latest receipt kept the full words in the zoomed state. The receipt reads `COMPLETED · HISTORY LOG Ecological year 0 · work revision 0 → 1 · 4 trees felled …`. My probe's own "exactly 4 chips" assertion fired 3 failures. That is **a defect in my probe, not the candidate**. The panel holds the visible chips plus a compact duplicate set (8 nodes for Pending and Approved) and, after Execute, the receipt rather than chips, so a count of 4 was a wrong assumption. The shipped D1 checks cover the chip text and passed. The raw text is in `probe-r3/run.log`.

## Residual: every callout hides at 1.52× on the west edge

**Judgement: acceptable, not a blocker.**

- In that state MA-A-001 and all four of its neighbours are off the map, so there is no crown left on the map for a rank button or pill to attach to. The previous review named this remedy itself: *"A clipped crown may suppress its map pill until its association can be shown"* and *"Exclude out-of-view ranks from map input and focus"*. The tree list and inspector are exactly the preserved fallback I asked for, and I verified they work with a real pointer and the keyboard.
- The change is reversible by the player. Panning west brings 5/5 buttons and 4/4 pills back, and I observed both.
- It does not mislead. Nothing is drawn that is not tied to a visible crown. The previous behaviour acted on an invisible tree.

**Non-blocking follow-ups, not required for this merge:**

- There is no edge indicator saying that competitors exist off-screen. A player at 1.52× on the west edge sees an unmarked map and has to use the inspector.
- At the clip boundary the partial set can look inconsistent, for example ranks 2, 3 and 5 drawn and ranks 1 and 4 hidden at 1.32×. The ranks are labelled on the buttons and in the inspector, so I judged it readable.
- **Observation, out of scope of R1 and R3.** The "Reference" selection tag (`tag(...)` in `renderer-svg.js`) is clipped mid-word at the left map edge ("…ence") in my 1280×720 1.32× screenshot. It is a separate element from the rank buttons and status pills, and the boundary rule does not cover it. I did not measure it or check whether it predates this branch. It is worth a follow-up, but it is not part of this finding set.

## Regression checks

- **R2 overlay clearance:** passed. My scan has 13 camera states in each of 4 size and legend combinations, 52 in total, on Rack 2 with the Work Plan alert up. The mini-map, legend and dock intersected the painted map in 0 px and held 0 crown centres, 0 rack-polygon samples and 0 hit-test hits. This also passed again inside the shipped run (the `F2` lines).
- **F7 exact geometry:** 244/244 crowns matched the raw engine X/Z and radius, sprite size and position within 0.0016 m, on Rack 2 at 1.52× after the pan walk (both sizes, legend closed and open), and on Rack 1 at Fit and 1.52× (1920×1080 only). The shipped run's D2/F7 checks also passed for 5, 8, 10 and 2,700-crown scenes.
- **F3 crown art and alpha:** unchanged. `git diff 7ad83d2a..HEAD` touches only `renderer-svg.js`, the crown-ui driver and the handoff, so the crown art and extraction files are byte-identical to the alpha-qualified commit. I used the prior pixel qualification and did not re-measure alpha.
- **F4:** the shipped run served the 1-rack fixture (171 crowns, 2 stand reads) and the 10-rack fixture (8 stand reads) with Rack 9, Rack 5 and keyboard Enter on mini-map R9. The compact end-rack layout at 1280×720 held (summary 159 px, focused card 151 px, map 278 px). Live 1/10 creation remains an owner decision.
- **F6:** (shipped suite) icons on 11 action controls, standing snags on the Sheet deadwood art (461) and the real year-9 expired-shelter state (labelled and non-interactive) passed, as did the isolated Pending, Approved and Completed pills at Fit.
- **Console, network and CSP:** the shipped main and load runs and all three of my probes showed zero 404/5xx/external requests, zero console errors and zero CSP violations. The server wrote nothing to stderr.
- **Scope:** `git diff --check` was clean. Compared with the base, there was an empty diff for `Assets`, `Packages`, `ProjectSettings`, `src/Ui/wwwroot` (tree `dabdbd7fa07cd01148af14464c45ceea02548378`), `fixtures`, `src/Core`, `build`, `Docs/Project` and `Tools/MultiRackSitkaLab`. The P0 DLL SHA-256 matched the pin `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Since `7ad83d2a`, `multi.css`, `multi.html` and all four shared-driver filesets are unchanged.

## Commands and evidence

From `Tools/MultiRackSitkaP1Lab`, using SDK 8.0.134, an external `TMPDIR` and an external evidence directory:

- `dotnet build src/Ui/SitkaP1.Ui.csproj --disable-build-servers`: **0 warnings, 0 errors**. It was an incremental no-op (1.5 s). The served page carries the new `data-ranks-off-map` attribute, so the fixed renderer is what the browser ran.
- `bash tests/crown-ui/run-crown-ui-edge.sh <external dir>`: **213 passed, 0 failed in 212 s**, including a real server restart, Save v3 Load, and a clean SIGINT stop for both servers. That is the builder's 213/0 reproduced.
- **Stalled launches, cause not established.** My first three launches of the shipped runner stalled with no FAIL line: the log stopped advancing (the last screenshot was 4–8 minutes old, load near zero) at three different steps, after roughly 35, 68 and 109 passes. I killed them and kept their logs as `suite-attempt*-hung.log` and `01-attempt*.log`. All three were detached with `setsid nohup`. The fourth, which ran attached to one persistent tool call, completed, and my probes also ran attached. I cannot prove detachment was the cause, and I did not investigate the driver's timeout handling. These stalls were not failed checks, and the 213/0 above is a complete run with both servers stopped cleanly. If the integration owner sees a similar silent stall, run the suite attached to one persistent call.
- **Independent probes**, which reuse only the shipped Edge launcher and CDP input helpers (`click`, `mouseAt`, `pressKey`) and use my own measurement code:
  - `r1`: 214 checks, 0 failed;
  - `r3`: 317 passed, 3 failed (all in my wrongly specified Work Plan chip count, above);
  - `regress`: 11 checks, 0 failed.

Evidence root: `/home/jer/.ccf-orch/evidence/ccf-crownui-rereview-d3c664c7/`.

- `build.log`, `suite.out` and `edge/run.log` (the shipped run), plus `suite-attempt*-hung.log` for the launches I stopped.
- `scripts/probe-body.mjs` and `scripts/run-probe.sh` (my probes); `driver/probe-*.mjs` holds the assembled drivers.
- `probe-r1/run.log`, `probe-r3/run.log` and `probe-regress/run.log`, with screenshots in each folder.
- Key captures: `probe-r1/crownui-r1-r1-repro-before-1280x720.png`, `…-repro-after-orphan-click-1280x720.png`, `probe-r3/crownui-r3-r3-completed-closed-z1-1280x720.png`, `…-z1-east-1280x720.png` and `…-z3-west-1280x720.png`.

## NOT TESTED

- F5: `tests/s0c-parity/drive-parity.mjs` and the other shared suites on a combined SHA, and the full integrated gate.
- Presented-frame latency at native viewport size (F1), rapid repeated input, stands over 3,000 crowns, and many completed orders in one view. The crowded-placement fallback with many orders is unchanged and separate.
- Other reference trees away from the west edge. My R1 walk used MA-A-001 only, so the rule is checked at the edge it was written for. The rule itself is geometric and is not specific to one tree.
- Crown status rings staying on a crown whose pill is suppressed. I viewed screenshots but did not measure this, so I rely on the builder's handoff and the shipped D1 checks.
- Live 1-rack and 10-rack creation, and Unity. Coordination and dashboard updates are outside this review-only publication.
