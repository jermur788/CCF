# 3D walk screen choices · 26 December 2026

Base `837a67863c6f4f61640952eb6cd8648adc689874` on `origin/integration/2d-sim`. Unity read at `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1` on `origin/integration/unity-3d`.

Open the adjacent `index.html` directly in a modern browser. It works offline. Compare both screens across A, B and C, then select a letter for a larger view. Tab moves between groups and arrow keys change options. The page uses CSS radio controls and inline SVG. No game files changed.

**Recommendation — A, Field-Notebook Minimal.** The inspector leaves the centre open and puts all five competitors beside the tree measurements. B separates measurements from ranks for contrast. C gives the portrait more space.

## Sources

- Under `Assets/ForestPrototype/Bridge/`, `RackTablet.cs`, `RackTabletView.cs`, `RackTabletBody.cs` and `RackHalf.cs` inform the raised glass, north-up projection, player arrow, cone and active half. `RackMapInk.cs` supplies the dotted rival rings and `RackInk.cs` the paired Fell strokes. `RackWalkHud.cs`, `RackHudState.cs` and `Resources/WalkOverlays.uss` inform keys and card placement.
- Under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`, `map/view25d/geometry.js` supplies gold C and bright green H double rings and dashed pending amber. This uses the newer overhead H in place of Unity’s single green ring and triangle. `map/contract.js` and `map/view25d/competitor-badges.js` supply rank colours and order. The forest and overhead crowns are original SVG sketches.
- `panels/tree-portrait.js` selects the Sitka Crop drawing copied from `panels/tree-illustrations.js` as a reusable SVG symbol. `multi.css`, `map/map-key.js` and `panels/inspector.js` supply framing, role shields, stem and crown terms. The badge key shows both roles separately. `store.js`, `tutorial/lessons/01-reading-releasing.js` and `encyclopedia/topics.js` guide IDs, wording, age and crowding order.

## Assumptions and checks

R1-75 and its neighbours are illustrative. The five ranks follow DBH ratio divided by distance, strongest first. The map shows a close view of the second half of Rack 1. Heading up is a proposal. Facing east turns the map and north arrow left by 90° while letters stay upright.

At 1280 × 720, panel bounds stay within x 31–1249 and y 37–683. The 480-square map uses a 42 px pitch and adjacent marks span under 42 px each. Essential type starts at 16 px. At 1920 × 1080 the forest scales by 1.5 and panels by 1.25 with a 160 × 90 px inset. Reviewed text widths, rows and margins by hand.

Static checks covered balanced tags, IDs, labels, fragment references, matching ranks, frame ratios, scripts, external links, identifying paths, file scope and Git whitespace. **The page was never rendered in a browser because of machine memory limits.** Visual fit, keyboard behaviour and legibility still need browser review.
