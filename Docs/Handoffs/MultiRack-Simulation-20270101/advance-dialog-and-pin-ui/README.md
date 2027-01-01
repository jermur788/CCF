# Advance Year choices and Survey pin

Visual hold for owner review. Based on `05782288b` with `93cf19bbd`, `501258bd2`, `0d3d60127` and `5fb847987`. No integration push or merge.

- Inspect Cell keeps the sharp pointer. The walk marker uses the approved Survey pin SVG, with the tip at (16, 27). Pin and Clear pin are text controls. The marker ignores pointer input and clears on load or replacement.
- Overlays used to start 31 px inside the Esc hint at 1280 × 720. The popup now leaves room for the measured label stack. Candidate clearance accounts for the pin and limits label movement above the bottom controls.
- Advance Year, Skip to Review and cycle skips offer the Work Plan choices. Skipping still requires confirmation. The existing individual discard requests are unchanged.
- Scenario 1 cards retain the original wording, including references to Select Tree after the button was removed. The active tool toggles off, or press Esc. The controls lesson and Scenario 2 use the new tool locations.
- Excludes the four-card rewrite (`722b4b6d8`), walk planting (`8b75fac7b`), rack HUD figures (`22b7c2639`) and morning playtest notes.

Headless Chromium checks at 1920 × 1080 and 1280 × 720 cover scoped bars, the Cell panel, camera and rack changes, confirmations and an economy plan with 60 Fell orders, a clear and three unsent choices. In the initial runs all nine measured tip errors were below 0.6 px. The 720p Builder Habitat case kept its last ring fully clear with a pin beside the moved labels. Local evidence is in `ccf-scratch/pin-ui-20270101-evidence`. The bridge test uses a simulated desktop receiver. No Unity or physical cursor check.
