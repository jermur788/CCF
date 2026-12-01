# Independent re-review of Crown UI repair cycle 2

## INTEGRATION DECISION

**Status: NEEDS CHANGES**

**Reviewed HEAD / base:** `7ad83d2a7807e25b2fd5cc84ea436e8f17b593c7` / `96609dfaf11044512635c050da33dbb944ffe7da` (`feat/multi-2d-crown-ui-overhaul-20261130-v1` / `integration/2d-sim`). Both refs matched GitHub. The candidate worktree was clean before and after the review. The only commit published in this review is this Markdown on `review/2d-crownui-20261130`.

| Finding | Verdict | Independently observed |
| --- | --- | --- |
| R1 · Rank button hit testing and association | **PARTIAL** | At Fit, both sizes had five distinct hit areas and five leaders that reached their own crown and button. All ten centre clicks toggled the intended draft ID, and another click restored each draft. At 1280×720, three Zoom In clicks exposed a clickable rank 2 with its crown and leader anchor outside the map. |
| R2 · Map clearance and navigation | **FIXED** | The overlay rectangles and selectable map were disjoint in all 28 independently scanned camera states. Rack 2 content that started outside the viewport could be panned into it and selected. Mini-map pointer and Tab/Enter worked from 1.52×, with both legend states and sizes. |
| R3 · Clustered order status | **PARTIAL** | All four exact words fit their own pills at Fit in all six size and status combinations. At 1.15× the same Completed cluster has visible clipped words at both sizes. At 1280×720, Pan East obscures all four words. |
| F1 · Camera responsiveness | **PARTIAL** | The builder's headed Windows Edge matrix supplies a GPU-available proxy result. The discrete-control proxy measured a worst median of 81.3 ms and a slowest sample of 85.3 ms. Presented-frame timing at native viewport sizes remains unverified. |

| Deliverable | Verdict | Basis |
| --- | --- | --- |
| D1 · Sheet v2 icons, badges and status | **FAIL** | Action controls, snag and expired-shelter checks passed. The zoomed Completed text fails R3. |
| D2 · Crowns and camera | **FAIL** | Exact crown geometry and art passed. A map rank can remain active after its crown and association are clipped. F1 remains partial. |
| D3 · Rack UI | **PASS** | R2 overlay clearance and rack navigation passed, with 1-rack and 10-rack full-page fixtures and their existing layout limitations. |
| D4 · Targeted verification | **PASS** | Clean build and 160/160 shipped checks, including restart and Load. The separate probes exposed missing camera-edge cases in the shipped assertions. |

## R1 · Major · A visible Fell draft control loses its crown association at zoom

At Fit I selected MA-A-001 in MA-1 and independently measured the five rank button hit areas and both SVG leader endpoints. Both sizes had zero overlapping hit-area pairs and 5/5 exact hits. In order, the IDs were MA-A-015, MA-A-016, MA-A-002, MA-A-030 and MA-A-017. Ten real pointer centre clicks each added exactly the expected tree. A second click removed that tree, and the button centre was stable during the toggle. The shipped run also passed its larger footprint check that includes the check badge.

**Reproduction:** At 1280×720 in a fresh MA-1, select MA-A-001 as Reference, leave the legend closed and click Zoom In three times from Fit. The left edge of the painted map is x=195. Rank 2 is fully inside, with its centre at (210.8, 596.0). Its crown centre is (164.8, 615.9), its radius is 14.1 px and its leader anchor is at x=177.8. The whole crown and the anchor are outside the map. Clicking the rank centre still adds MA-A-016 to the Fell draft. In another panned 1.52× state the probe found the same problem on rank 5, MA-A-017. The inspector still identifies both ranks by ID.

I compared the same input sequence on `254fd793`. At the first 1.52× state the prior rank 2 button was partly clipped at the bottom, and its crown was still in the painted map. Cycle 2 introduces the specific case of a fully visible, actionable rank beside a clipped leader with its entire crown outside the viewport. The rank search relaxes its viewport constraint when the crown centre is outside the viewport and still instantiates the button. [Rank placement](https://github.com/jermur788/CCF/blob/7ad83d2a7807e25b2fd5cc84ea436e8f17b593c7/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js#L1389)

**Required change:** Every usable map rank needs a visible association to its own crown. Exclude out-of-view ranks from map input and focus, or place and mark them so the corresponding crown is visibly identifiable. Recheck the MA-A-001 Fit and zoom repro at both sizes, including pointer hits and keyboard focus at the clip boundary. Preserve the exact crowns and the inspector's rank controls.

## R2 · Overlay-free viewport and Rack 2 navigation

With the Work Plan alert up, I checked Fit, 1.52×, Pan East, Pan West twice, Pan South, and Pan North for both sizes and both legend states. Four additional scans at the east/south limits made 28 states total. The open legend had 22 entries in every relevant scan. The mini-map, legend and dock had zero intersection area with the selectable viewport, zero painted crown centres under them, zero painted rack points on a 5 px grid, and zero map or rank-layer hits inside their sampled rectangles. The browser can still calculate positions for off-view SVG children. The viewport clips those children.

With both overlays open at 1280×720, the map was 470×291 px and had 41 selectable Rack 2 crown centres at 1.52×. At the east/south limit it had 58. In each size and legend combination I panned MA-B-002 from outside the viewport into it, then selected that crown by pointer while still at 1.52×. A real mini-map pointer click switched to Rack 1 and returned to Fit. I zoomed back in three times before Tab and Enter, verified focus reached the Rack 2 mini-map target at 1.52×, and pressed Enter to reach Rack 2 at Fit. These were separate zoomed pointer and keyboard checks. [Viewport sizing](https://github.com/jermur788/CCF/blob/7ad83d2a7807e25b2fd5cc84ea436e8f17b593c7/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js#L130)

## R3 · Major · Completed text clips and overlaps along the zoomed viewport edge

I queued real fenced Fell orders on MA-A-001, MA-A-015, MA-A-016 and MA-A-002, and used the page's actual Approve and Execute controls. At Fit, for all six size and status combinations, the four exact words `PENDING`, `APPROVED` or `COMPLETED · HISTORY LOG` fit inside their own backgrounds. I measured both SVG text and glyph-range bounds. All 24 pills were fully inside the map, with zero pill intersections, zero dock intersections and zero crowded placements. Each pill was next to its crown or had a leader reaching from its crown to the pill.

**Reproduction:** At 1280×720 on the completed plan, leave the legend closed, select Fit and click Zoom In once (1.15×). MA-A-001 and MA-A-015 each show only the last 53–55 px of a roughly 131 px word line. The image shows two cut-off `STORY LOG` fragments. Click Pan East once. All four word lines are clipped, each with 13–42 px left exposed. Within the painted viewport I measured eight directed pill-background-to-other-text intersections among those four. The open legend also reproduces clipping, and 1920×1080 also clips Completed text at 1.15× with either legend state. The Work Plan receipt keeps its full text. The obstruction is at the map clip boundary beside the dock. When an order crown's centre leaves the viewport, the placement bypasses collision checks and still draws the original pill below it. Wide pills can therefore protrude into the viewport with incomplete and overlapping words, even with only four orders. [Status pill placement](https://github.com/jermur788/CCF/blob/7ad83d2a7807e25b2fd5cc84ea436e8f17b593c7/Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js#L1413)

**Required change:** Apply the complete-text and collision constraints to every visible pill, including those near a viewport boundary. A clipped crown may suppress its map pill until its association can be shown. Recheck the four real orders at Fit, 1.15× and through pan at both sizes, with zero partial or overlapping words and a visible association for every rendered pill. The larger-cluster crowded fallback is a separate residual.

## F1 · Headed evidence judgement

I read the builder's raw headed JSON, launch log and timing implementation. It records a visible Edge 158 window with ANGLE identifying Intel UHD 630 / D3D11. The browser had focus=false in the recorded window metadata. Its actual outer bounds were 1138×1032, with x=782 after Windows repositioned it onto the desktop. CDP emulated the two test viewports. Each of six cells records five pan and eight zoom samples using the player controls, with 13 viewBox changes per cell and stable crown-layer identity. The worst median was 81.3 ms and worst sample was 85.3 ms, both at 3,000 crowns and 1920×1080 emulation.

Those results support the stated 100 ms control-response budget on the browser scheduling proxy. The click timestamp is taken to a task after the next animation-frame callback. The logs supply no compositor or presentation timestamp, and WebGL capability alone leaves the SVG paint path unverified. The matrix used one run per cell in the smaller desktop window with emulated viewports. F1 stays **PARTIAL** for representative presented-frame smoothness. My own final software run at 2,700 crowns and 1920×1080 measured pan median 58.2 ms (max 67.7), zoom median 63.3 ms (max 94.7) and a full-render proxy median of 84.1 ms. The builder's six-cell software run passed the 100 ms median gate with a worst median of 79.3 ms. [Timing method](https://github.com/jermur788/CCF/blob/7ad83d2a7807e25b2fd5cc84ea436e8f17b593c7/Tools/MultiRackSitkaP1Lab/tests/crown-ui/drive-crown-ui.mjs#L537) · [Repair handoff](https://github.com/jermur788/CCF/blob/7ad83d2a7807e25b2fd5cc84ea436e8f17b593c7/Docs/Handoffs/MultiRack-Simulation-20261116/CrownUI-20261130/REPAIR-CYCLE-2.md)

## Regression checks and remaining integration work

- **F3:** 18 crown sprite routes and all 35 art responses passed. All art and extraction files are byte-identical to the alpha-qualified `254fd793` review. I used that prior pixel qualification for the alpha mattes.
- **F4:** The full-page 1-rack fixture produced 171 crowns and rows. The 10-rack fixture exercised pointer Rack 10, dock Rack 5 and keyboard Rack 9, including the 278 px map at 1280×720 on Rack 9. The earlier stacked-label overlap and compact end-rack layout remain recorded. Live 1/10 creation is still an owner decision.
- **F6:** The shipped run verified Sheet v2 symbols and accessible text on 11 action controls, 461 standing snags using the Sheet deadwood art and a real year-9 expired shelter with no action button. The isolated status pills passed. The clustered zoom case stays open under R3. Owner confirmation of the Plant/Prune rim colours is pending.
- **F7:** Independently compared raw engine X/Z coordinates and radii to all 244 sprite bounds and hit discs at both sizes. Zero discrepancies outside 0.0016 m rounding tolerance. The MA-A-001 engine radius was 1.616737 m and its displayed sprite measures 3.233 m across in map coordinates. The first independent script used camel-case HTTP coordinate keys and reported missing X/Z values. I corrected the external probe to accept the actual lower-case keys and repeated the exact-head geometry comparison at both sizes.
- **F5 and protected paths:** The four shared-driver filesets are byte-identical across cycle 2. Compared with the integration base, the parity driver has the two existing data-URL and receipt case changes from `a72c68f7`. The other three filesets are unchanged. No diffs in Unity assets, package settings, the legacy lab, P0, Core including Phase1, fixtures, canonical context, protected `wwwroot` or frozen gate files. `wwwroot` still has tree ID `dabdbd7fa07cd01148af14464c45ceea02548378`. P0 DLL SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` matched. The full base-to-HEAD diff passed `git diff --check`.

The candidate needs the R1 and R3 boundary cases resolved before approval. F5 remains an integration gate: coordinate the shared driver edits, preserve both sets of parity assertions, adjust stale legend/lane and shared-frame click assumptions, and qualify the affected suites on a combined SHA. The two owner decisions remain open.

**NOT TESTED:** native-viewport display latency, rapid repeated input, stands over 3,000 crowns, many completed orders in view, other fallback fonts, live 1/10 creation, shared suites at a combined SHA, the full integrated gate and Unity. Core and frozen-anchor evidence is from the prior review, with the paths checked by Git diff for this cycle. Coordination and dashboard updates are outside this review-only publication and remain unverified.

## Commands and evidence

From `Tools/MultiRackSitkaP1Lab`, `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj` passed with **0 warnings, 0 errors** using SDK 8.0.134 in 1.46 s. With external `TMPDIR`, `bash tests/crown-ui/run-crown-ui-edge.sh <external evidence dir>` passed **160 checks, 0 failed in 151 s**, including actual server restart, Save v3 Load, and zero unexpected network, CSP or console events. The independent probes reused the Edge launcher and CDP input helpers with separately defined test sequences and measurements. The prior candidate comparison ran from a disposable external archive.

Evidence root: `/home/jer/.ccf-orch/evidence/ccf-crownui-rereview-7ad83d2a/`.

- `build.log`, `edge/run.log`, and `independent/run.log` contain the build, main run and independent Fit, overlay and status evidence.
- `comparison/run.log` contains the corrected R1/F7 measurements, panned control records and actual orphan-button draft toggle. Compare `baseline-evidence/run.log` for `254fd793`. The key capture is `comparison/crownui-main-comparison-clicked-orphan-1280x720.png`.
- `pill-edge/run.log` gives the raw pill and text boxes. Key captures are `pill-edge/crownui-main-pills-edge-false-0-initial-1280x720.png` and `pill-edge/crownui-main-pills-edge-false-0-east-1280x720.png`.
- Builder headed raw data is in `/home/jer/.ccf-orch/crownui-r2/evidence/headed2/`.
