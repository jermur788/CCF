# Task 2 · Stand Map controls, Execute and walk pin · 31 December 2026

Local branch `feat/multi-2d-controls-speed-pin-bridge-20261231`, base `3d90e59f1`. That base already had the F cycle, the three Advance Year choices and the first Execute speed improvement. F passed the existing headless typing, modifier, dialog and cycling checks unchanged. Roadmap v1.89 preserves the newer v1.88 decisions and updates the host split and branch positions.

* H and C share the wait for a mark save. Map-owned Tabs then use the refreshed suggestions in order. The existing typing, dialog and F6 guards stay in place.
* Direct Execute and carry out before advancing close the comparison when the receipt and replacement frame check out. Refusal or an unconfirmed response keeps it open. This also removes the post-execution proposal request, second map draw and second receipt render measured with comparison open.
* With three or more racks, the page already reads a matching overview and visible racks. It opts into `X-Multi-Reply-Mode: execution` on Execute to skip preparing a whole view it would discard. A successful response contains `replyMode` and the original `execution` receipt. Older servers, ordinary callers and refusals keep the full response path. No Core or save changes.

## 60 fell orders

I could not reproduce 4–5 seconds. Release UI, isolated headless Chromium at 1920×1080, overhead, ANGLE GL. Median (range) in ms from Execute click to the event, idle page, plan readings, deadwood and two frames. The first row uses the existing batch driver. The other rows use its instrumentation with Work Plan and comparison open. Extended runs marked Crop and Habitat, extended six fells and topped up to 60. The lesson ran only in the last row.

| Case | Runs per build | Base | Changed |
|---|---:|---:|---:|
| Scenario 1, Rack 1, comparison closed | 5 | 412.3 (377.4–478.7) | 395.2 (378.1–798.6) |
| Five racks, Extend Treatment | 3 | 793.0 (785.9–897.7) | 711.7 (711.2–745.0) |
| Two racks, Extend Treatment, Money on, Year 3 with history | 3 | 609.9 (561.9–616.4) | 529.6 (512.5–534.6) |
| Scenario 1 lesson running | 3 | 431.1 (395.1–510.5) | 379.9 (377.8–394.3) |

Five-rack Execute fell from 1,776,665 to 19,440 response bytes and from 193.8 to 53.1 ms median request time. Some work shifted to the following overview read. Small samples and laptop load limit timing comparisons. Views including ordered events, Stage 4, ecology and economy matched by case after replacing the session ID. No automatic slot write occurred. Explicit saves after the three extra cases matched after excluding only session IDs, save time and derived checksum. Desktop autosave remains unverified.

## Wire contract for the Unity reader

`setGroundPin({x,z,rackId,label?})`, `readGroundPin()` and `clearGroundPin()` in `multi/store.js` hold one page-only target. New woodland, survey inspection, load and session replacement clear it. No save or desktop message carries it. No button was added. **Nothing in Unity reads it yet.**

Only when GET `api/unity-bridge/status` advertises `"groundPin":true` and a pin exists does the page append e.g. `"groundPin":{"x":70.125,"z":10.25,"rackId":"MA-B","label":"Gap"}` to POST `api/unity-bridge/walk`. The client checks the boolean independently of field order. X east and Z north are finite woodland metres in the tree xM/zM frame. The exact current area ID names the rack containing the point, including its boundary. A walk in another rack carries the pin unchanged. Optional label is 1–120 UTF-16 code units without control characters. Omit absent values. Invalid pins including null, duplicate or unknown members return 400 on an otherwise admissible request without registering a walk.

Read `groundPin` on the registration or GET walk reply, or `walk.groundPin` on an active rack snapshot. Absence means no pin. The next walk starts without one unless supplied again.

## Verification

The base dropped H → Tab and kept comparison open after success. The new page drivers passed delayed forward, reverse, double Tab, unmark and refusal, both Execute routes, unreadable execution, full and smaller five-rack replies and current/older pin senders, with zero console or page errors. Pin tests failed before implementation. The bridge part passed including 36 pin checks. Ten pinless legacy/live replies matched base bytes after normalizing generated IDs. Status differed only by the appended capability. The Release UI build was warning-free. The 63-module graph, four requested Node suites plus pin tests, and 127 management checks passed. Merge-tree with the separate HUD branch at `22b7c2639` was clean.

Post-commit gate results and raw evidence are in `~/ccf-scratch/overnight-2d-20261231-evidence/t2-build/` under `gates.log`, individual logs, `timing-results.log`, `profile.mjs` and `smux/`. No Unity, visible browser, native desktop or full simulation gate ran. No push, merge or PR.
