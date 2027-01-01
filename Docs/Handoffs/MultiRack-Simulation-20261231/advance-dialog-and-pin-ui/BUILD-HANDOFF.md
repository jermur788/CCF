# Task 3 · Work Plan choices and Stand Map pin

Local branch `feat/multi-2d-advance-dialog-and-pin-ui-20261231` starts at `1a52ffbe8`. Hold for owner visual review. No push, merge or PR.

* `07c9d1144` reuses the Advance Year dialog for Skip to Review and both cycle skips. Return and Esc reopen the Work Plan. Approval and Execute use the normal path. An approved plan can be cancelled in one request. Pending orders use their existing individual Remove commands, so a failed discard can be partial. Each reply and remaining count must check out before continuing. The page reports confirmed removals on interruption. A fresh preview and the usual separate confirmation still gate the skip. Cancelling there leaves the chosen work or discard in place.
* `8aabccd94` adds the Inspect Cell action and a Clear pin control by the map key. One page-only pin uses the square centre in woodland metres, or a point inside both the clipped square and its rack. The live 2.5D map projects the foot at the rack’s sampled ground height each draw. The mini-map shows racks and stems only. MapLibre supplies a backdrop. Neither shows inspected cells. The Inspect Cell icon, cursor and tools box are unchanged.
* The live Stand Map field tags supplied the screen sizing and contrast reference. The shape and colours follow `RackMapInk.Waypoint` on `feat/unity-3d-field-journal-hud-20261231`. The waypoint study (Option 2) and map and navigation images on `review/3d-waypoint-and-fullmap-tablet-mockups-20261227` informed ground placement. **Nothing in Unity reads the pin yet.** The real server accepted and echoed the page pin. No Unity or native desktop launch.

## Verification

Headless Chromium, ANGLE GL, 1920×1080 and 1280×720. The new drivers cover return, Esc, carry out, discard, partial removal, refusals, lost Execute reply, separate confirmation and cancellation, keyboard pinning, moving across racks, both camera views, clearing, save load, woodland replacement and survey entry. The clipped edge test uses a triangular fixture. The regular second-rack square is the live registration case.

Evidence in `~/ccf-scratch/overnight-2d-20261231-evidence/t3-build/`. See `gates.log`, individual logs, `fence.log`, `layout.log` and the six paired PNGs (01 Skip, 02 cell, 03 angled, before on left). The original Extend Treatment guided driver expects a welcome card before Step 1 and stops there on both the base and feature. Compare any affected `extend-*.log` with `base-proof-extend-*.log`. The tutorial is frozen.
