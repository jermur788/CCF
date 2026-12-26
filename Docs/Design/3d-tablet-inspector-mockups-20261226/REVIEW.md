# Independent review · 3D tablet and inspector mockups

- Commit reviewed: `b325ebaebd0fe984052601dddc704e90c0c48187`
- Base: `837a67863c6f4f61640952eb6cd8648adc689874` (`origin/integration/2d-sim`)
- Unity source read at `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1` (`origin/integration/unity-3d`)

**The page was not rendered.** No browser, preview tool, server, Node, dotnet or Unity was run. Layout findings are calculated from the source.

## Result

No blocking findings. There are eight notes, all optional.

## What was checked and how

Python is not installed on this machine, so short PowerShell scripts kept outside the repository did the calculations.

**Layout.** A script followed every `<use>` and transform in the six panels and measured each text string with the installed Arial, Consolas and Georgia fonts. It ran for north-up and heading-up. It also ran for both ways a browser might apply the `.mono` and `.serif` rules inside nested `<use>` copies.

- No two text boxes overlap or come within 4 px of each other on the same line.
- Text and symbols were compared by hand with their boxes, dividers and panel edges. None is clipped.
- Outer bounds at 1280 × 720 are x 31–1249 and y 37–683, as the handoff says. The 1920 × 1080 panels also stay inside the frame.
- Neighbouring map marks fit the 42 px pitch. The tightest pair, Crop and rank 1, needs 39.7 px.
- Panel type is 16 px or larger at true frame size.

**Contrast.** Main panel text measures 10:1 or better. Page captions are 5.5:1. The lowest text value is the rank 1 numeral at 4.1:1, which is bold and has a dark outline. The Crop and Habitat rings are 5.0:1 and 4.3:1 against the map's bare earth, with a dark backing ring.

**Toggles.** Traced by hand:

- Side by side hides nothing. A, B and C each hide the other two articles.
- Both, T and E hide the correct figures.
- Each frame size hides the other, and the hiding rules outrank `.frame { display:block }`.
- The orientation control sets `--north` and `--east` on `body`. These inherit through nested `<use>` copies, so the map, north arrow, bearing and "North up / Heading up" text change together.

**Map.** All directions and distances agree.

- The pitch is 42 px for 2.2 m, so a diagonal is 3.11 m, shown as 3.1 m.
- R1-76 is east, R1-84 north, R1-74 west, R1-66 south and R1-85 north-east. The numbers rise eastward and northward, as the generator assigns them.
- The player stands south-west of R1-75. The 045° arrow and cone point at it.
- In heading-up, east is at the top, the player arrow points up and N points left.
- The dashed square is 20.1 m across, matching a 20 × 20 m half of a Stage 1 rack.

**Competitor order.** Recalculated as DBH ratio divided by distance, the basis used in `Marteloscope.cs` and `AnnualRules.cs`:

| Rank | Tree | DBH | Distance | Score |
|---|---|---|---|---|
| 1 | R1-76 | 22.8 cm | 2.20 m | 0.421 |
| 2 | R1-84 | 20.6 cm | 2.20 m | 0.381 |
| 3 | R1-74 | 18.4 cm | 2.20 m | 0.340 |
| 4 | R1-66 | 16.9 cm | 2.20 m | 0.312 |
| 5 | R1-85 | 22.2 cm | 3.11 m | 0.290 |

**Terms and symbols.**

- "Stem form · Class A", "Crown · Co-dominant", "Crop Tree", "Habitat Tree" and the `R1-75` label match the 2D code.
- Rank colours, the gold C and green H double rings, the amber dashed Fell ring and the shield colours match their sources.
- The Sitka Crop portrait is identical to the drawing in `tree-illustrations.js`.
- DBH, height, age, species and classes are the same in the tablet, the inspector and all three options.
- There is no clearfelling language or invented ecology. No extraction corridor is shown or misnamed.

**HTML and SVG.** The page parses as well-formed XML. Ids are unique, every fragment reference and label resolves, and there are no scripts, event handlers or external requests. The radio inputs stay focusable and their labels show a 3 px focus outline.

**Scope and privacy.** Only `index.html` and `HANDOFF.md` were added, both in the permitted folder. The files and commit messages contain no personal names, account handles, repository URLs or host paths.

**Requirements and handoff.** All three options show both screens, with "Press T to lower", the dashed active half and N on each tablet. The data is labelled illustrative. The handoff matches the sources except as described in N4.

## Findings

### Blocking

None.

### Notes

**N1 · Side-by-side text is too small to read.** `.gallery`. In a 1920 px window each frame is about 593 px wide, a scale of 0.46, so 18 px text appears at about 8 px. At 1366 px it is about 6 px. This view suits comparing overall style. The page already tells the reader to choose A, B or C for a full frame.

**N2 · R1-75 would probably not be in the second half of a real Rack 1.** `#plot` and the "Second half" labels. Stage 1 has 1,800 stems per hectare, or about 144 trees per rack, numbered from south to north. The second half is the southern half, so it holds roughly trees 1–72. The data is labelled illustrative and the relative numbering is right. A number near 40 would suit the centre of that half.

**N3 · Height and spacing differ slightly from the simulator.** The starting height rule in `ForestMakerGenerator.cs` gives 17.3 m for a 24.6 cm DBH, and the mockup shows 17.8 m. A 2.2 m grid is about 2,070 stems per hectare against 1,800. Both are plausible for 25-year-old Sitka spruce.

**N4 · The page does not say which inspector content is new.** `aside` and `HANDOFF.md`. Today's `E` card in `RackStand.cs` and `RackWalkHud.cs` is on the left. It shows name, species, stem assessment, DBH, height and mark as text. The portrait, badge and ranked competitors would be additions, and option A moves the card to the right. The handoff says the Unity files "inform" card placement but does not mention the move. Whoever builds the chosen option should know this.

**N5 · Option C hides the inspected trunk.** `#inspector-c` covers x 106–1174, and the central trunk is at about x 500–672. The page says the spread "covers more of the forest", but does not say the inspected tree is hidden. A and B both leave it visible.

**N6 · Fonts may differ between browsers in B and C.** `.mono text` and `.serif text`. Text inside nested `<use>` copies, such as `#rows`, `#map-key` and `#index`, may appear in Arial instead of the panel's typeface. Both cases fit.

**N7 · "Rivals" and "Competitors" are both used.** `#tablet-b` says "RIVALS", while the other panels say "Competitors". Both words exist in the product. One would be clearer.

**N8 · The Fell wording differs from the current 3D label.** `#map-key` and `#tablet-c` say "Fell · pending". Unity's tree label says "Marked to Fell", and its tablet key says "Fell". The meaning is the same.

## Could not be checked

- Actual rendering, including font smoothing, gradients, the canopy pattern and how the forest art looks.
- `:has()`, custom properties through `<use>`, and keyboard behaviour in a real browser. These were traced from the source only.
- Whether the art style appeals, which is the owner's choice.

A quick look in a browser before the owner opens the page would cover the first two.

APPROVED
