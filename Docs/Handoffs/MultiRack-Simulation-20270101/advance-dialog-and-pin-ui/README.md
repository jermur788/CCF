# Advance Year choices and Survey pin

Visual hold for owner review. Based on `05782288b` with `93cf19bbd`, `501258bd2`, `0d3d60127` and `5fb847987`. Merged the approved batch discard from `6c739f8ac` into the feature branch only.

- Inspect Cell keeps the sharp pointer. The walk marker uses the approved Survey pin SVG, with the tip at (16, 27). Pin and Clear pin are text controls. The marker ignores pointer input and clears on load or replacement.
- Overlays used to start 31 px inside the Esc hint at 1280 × 720. The popup now leaves room for the measured label stack. Candidate clearance accounts for the pin and limits label movement above the bottom controls.
- Advance Year, Skip to Review and cycle skips offer the Work Plan choices. Skipping still requires confirmation. Skip discards pending or approved orders with one `POST api/multi/plan/discard`. A refusal or unconfirmed reply stops the skip, preserves recovery controls and explains the result on screen and in the live announcement. Advance Year keeps its annual command.
- The map’s Clear pin label uses Survey pin gold and turns cream on hover or focus. Only the Scenario 1 map cards `look-around` and `follow-up` now say to click a tree. The latter also explains how to turn off a tool with Esc.
- Excludes the other two card edits from `722b4b6d8`, walk planting (`8b75fac7b`), rack HUD figures (`22b7c2639`) and morning playtest notes.

Headless Chromium checks at 1920 × 1080 and 1280 × 720 cover scoped bars, the Cell panel, camera and rack changes, confirmations and an economy plan with 60 Fell orders, a clear and three unsent choices. In the initial runs all nine measured tip errors were below 0.6 px. The 720p Builder Habitat case kept its last ring fully clear with a pin beside the moved labels. Local evidence is in `ccf-scratch/pin-ui-20270101-evidence`. The bridge test uses a simulated desktop receiver. No Unity or physical cursor check.

The Skip to Review test queues 20 Fell orders on each of three racks. From the discard click to confirmation, local samples took 4,700 ms with 60 requests on `f38a8acaf` and 310 ms with one on `45cd5048c`. The test requires under 3 seconds, an empty plan in Year 0 and exactly one skip after confirmation. The lens test reopens Overlays if the map closed it to reveal a candidate. Integration logs are in the evidence folder under `integration`. The dialogs and marker are visually unchanged.
