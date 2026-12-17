# Lane A – map, markers and overlays

Base `4e9f838d7fa9c87baae062227ccb6517e4b80547`. Tested Tools head `035c93a6a42cf75d2eeb85bc65c9b7da8f5e2270`. This handoff is the only later change. Local branch `feat/multi-2d-playtest-map-overlays-20261217` awaits coordinator integration.

## Changes

Implementation paths are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

- `main.js`, `map/view25d/adapter.js`, `map/view25d/geometry.js` – the active border ignored depth and a second gold band appeared on the Rack tab and after switching. Removed the band, timer and diagnostic. One depth-tested line follows the finished floor and tracks at 0.5 m intervals or closer, with a 5 cm lift.
- `map/view25d/overlays/extend-treatment-overlay.js` – removal proposals use a dedicated shared solid orange ring at 0.82 times marker radius. B1 widened the stroke inward from 4.5% to 18% of the radius in `geometry.js`. The retained Crop Tree ring is unchanged. Crop and habitat proposals retain larger dashed rings. Work Plan orders keep their badges. The Map Key has no removal entry. The separate Extend panel retains its × icon in excluded `multi.css`.
- `store.js`, `main.js` – `areaId` aliases `activeRackId`. Each rack used to remember separate switches, and ordinary ground clicks ignored the other rack. Switches now follow the player until reset. Rings and first pick exclude dead and already marked trees like Tab. Clicking ground in Select Tree changes rack without reframing.
- `multi.html`, `main.js`, `encyclopedia/topics.js` – removed the rack scope control, rendering and click listener. M remains.
- `store.js`, `encyclopedia/topics.js` – Regeneration's default turned on Light Guide whenever the overlay was off. It now defaults to off. Manual choice, other lens defaults and inspection floor light are unchanged.

Lane B also touches `main.js` and `multi.html`. Keep both sets of edits during integration. No panel, CSS, tutorial, C#, test or dependency changes.

## Checks

Windows 11 with bundled Node 24.22.1 and SDK 8.0.134 in place of Linux Node and 8.0.133. Release build passed with 0 warnings and 0 errors. Module graph passed for 48 modules. Diff check clean and P0 reference SHA-256 unchanged.

Plain Node passes include candidate cycling (81), encyclopedia (30), time safety (60), Wave 4 cleanup (21), focus (1), scene material reuse (17) and path/road layout (136). A scratch scene check also passed border subdivision, instancing, non-picking, counts, reuse and disposal across four builds.

Six suites passed on the base and now fail on old expectations. Paths are relative to the lab’s `tests/` folder.

- `extend-treatment/test-extend-preview-rings.mjs` and `view25d-tidy/test-overlay-seam.mjs` require the old cross. The latter also expects scale 1.35.
- `demo1-builder/demo1-builder.test.mjs` W03 line 427 still expects Regeneration to enable Light Guide (46/47 pass, 47/47 on the base).
- `wave2a-panels/panels.test.mjs` expects per-rack switches and crosses (4/6 pass).
- `wave4-stage1-fixes/wave4.test.mjs` expects the gold band and uses its deleted function as the end of an unrelated field-tag source slice (8/10 pass).
- `wave2-stand-inspection/wave2-stand-inspection.test.mjs` expects the removed All racks span (20/21 pass).

Stale browser drivers include `drive-wave4.mjs` (gold diagnostic), `drive-wave2a.mjs` (separate switches), and `drive-phase2a.mjs`, `drive-crown-ui.mjs`, `drive-fullscreen-layout.mjs`, `drive-map-first-lenses.mjs` and `drive-ui-redesign.mjs` (deleted toggle). The older `edge-extend-treatment.mjs` already assumes a superseded Work Plan entry point.

## Browser evidence before B1 (Tools head `547b90d1`)

The stock launcher refused the single-area fixture on Windows with `PlatformUnverifiable` (Linux x64 only). An external loopback host used the built DLL's real multi-area session, PlayerApi, embedded UI and a temporary slot directory. No repository server changes. The stock launch path, save/load, full tutorial, Linux, Unity and full integration gates were not tested.

Chrome at 1440 × 900. Drivers, logs and reviewed screenshots are in `%TEMP%\ccf-lane-a-2ea2e6da`.

- `renderFinal.mjs` passed 10 checks. In `border-final-1440x900.png` the line follows the exposed track and disappears behind trees. Tree and Rack share the same active material (#e6eef4, opacity 0.7, width 1, depth test on). `extend-final-1440x900.png` shows six thin orange removal rings in Rack 2, distinct from dashed proposals and Rack 1 Fell badges. Dismiss cleared the marks and preserved the view payload.
- `keysFinal.mjs` passed 47 checks. E, selector, minimap, tree and ground clicks all led to Rack 2. Tab covered exactly 15 ringed trees and Shift+Tab reversed. Marking three left 12 candidates, with three Crop Trees to cycle when both switches were off. Checked Q, unchanged border after E, T, Stand Inspection open/close, M and menu removal. Light Guide stayed off through Regeneration, worked with Inspect Cell when chosen and stayed on across lenses.
- `habitatFinal.mjs` passed 9 checks. The mixed woodland cycled two Rack 2 habitat candidates. The replica's empty list stayed put. No console errors, 404s or 5xx responses in these three runs.

Software rendering hit the 15-second candidate request timeout in an earlier run. The two keyboard drivers skipped large WebGL draw calls during input checks. Scene construction, picking, real keys and the server were unchanged. Full drawing was restored for `cycled-final-1440x900.png`. The two other screenshots used a separate full-render run. No performance claim.

## B1 verification at the current Tools head

The build, module graph and Node checks above were repeated. The scratch scene check also confirmed distinct geometry and unchanged Crop Tree stroke. Chrome used the same Windows host, 1440 × 900 viewport and external evidence folder as above. The drivers deferred drawing during setup and dismissal, with all WebGL draws enabled for the captured views.

- `old5.mjs` and `after5.mjs` used the same five-rack Sitka plantation and Rack 1 sample (3 Crop, 1 Habitat, 6 pending Fell). At fit both previews had 12 crop, 4 habitat and the same 23 removal proposals. Hiding only the removal batch produced byte-identical images across versions.
- `pixels.mjs` compared RGB pixels with the batch visible and hidden. Changed pixels rose from 1,281 to 2,556, or **55.7 to 111.1 per removal**. Pixels changing by at least 64 levels in any channel rose from 24.9 to 87.9 per removal. These are batch averages including occlusion.
- Reviewed `old5-fit-1440x900.png`, `after5-fit-1440x900.png`, `after5-zoom-1440x900.png` (1.56×) and `after2-fit-1440x900.png`. Small solid loops stand out among larger dashed proposals and pending Fell badges. Crowns can still hide parts of a loop. The two-rack replica showed six compact removal rings with open centres. Approved orders were not separately staged.
- `after5.mjs` and `after2.mjs` each passed 9 checks. Dismiss cleared the removal batch and preserved the view. No console errors, 404s or 5xx responses.
