# Independent review: 3D waypoint and full-map tablet mockups

- Commit reviewed: `aabfe6f667e309d6f30551b1fe84b36b2f19bcc9`
- Base: `946e48d0f45318fc2ec6044ff628693c1b264395`
- Reviewer: independent review agent. It did not build the work.

**Result: no blocking findings, seven notes.** The notes are optional and do not need another review round.

## Findings

All findings apply to the commit above.

### N1 (NOTE): Option 2's pin is beside the lower trunk, not above it

Reproduce: Waypoint, Option 2, In view. The brief asked for a low-profile marker above the trunk. The pin sits to the left of the trunk, near its base. It is legible and leaves the bark clear, and the treetop is out of frame, so this is a reasonable choice. DESIGN-NOTES.md says the pin belongs on a clear side of the trunk, but does not say this departs from the brief.

### N2 (NOTE): the "Off screen" example does not turn far enough

Reproduce: Waypoint, Option 2, Off screen, then T. The tablet says "Facing 335°". The target bearing is 6°, so the target is 31° to the right. In the In view picture, a 6° offset puts the target about 79 px right of centre. That implies a view about 81° wide, so a target at 31° would still be on screen. The chevron itself is clear, and the notes call the turn a cropped preview. Do not copy 335° into Unity as a test case.

### N3 (NOTE): the backdrop does not look like a pure Sitka rack

Reproduce: any Waypoint view. Broad, leafy foliage and a forked, broadleaf-looking tree are prominent, while the header says "Sitka spruce" and the map is all Sitka. The picture is the real Unity capture named in the notes, but the notes do not mention the mismatch. The picture and map are also not the same viewpoint: the ringed tree stands in for R1-99. The page footer does say "Illustrative data".

### N4 (NOTE): sun and shade are the same photo with different colour treatment

Reproduce: switch Sunlit and Shaded. The shaded version keeps the bright ground patches and blue sky. The notes disclose this. Option 3's "easy to see in shade, fades into sunlit bark" conclusion is therefore only indicative until tried in Unity.

### N5 (NOTE): "Development Build" text is in the embedded capture

Reproduce: open the field tablet and look at the bottom-right corner of the frame. The text is blurred to a faint smudge there, and the bottom bar covers it in the walk view. It is not personal information.

### N6 (NOTE): image source is documented, but no licence is stated

The three crown sprites and the Unity capture match their named sources exactly. PROVENANCE.md records the sprites as owner-supplied, which is what the notes say. Neither document states a licence. Settle that before using the images outside the project.

### N7 (NOTE): text shrinks when the page is opened in a small window

Reproduce: open the page in a 1280 × 720 window. The controls leave room for the frame at 84%, so 17 px text appears at about 14 px. The page shows the percentage, and the expand button gives the true size. Use that button when judging the 720p design.

## What was checked

| Area | Result |
|---|---|
| Offline use | With the network off, the page loaded only itself. No external requests, console messages or page errors. |
| Toggles | All 12 option, size and light combinations worked for the walk, map, drawer and Work Plan. Option 2's off-screen state also worked in its four combinations. |
| Tree drawer | Hidden on opening in all 12 combinations. Five trees were clicked in each; every drawer showed the right tree and did not cover it. Close and Escape both worked. |
| Tabs | Map and Work Plan switched both ways in all 12 combinations. |
| Map height | The map fills the tablet screen: 610 px at 720p and 936 px at 1080p. |
| Clipping and overlap | None found in the automated text check or in the screenshots viewed. Smallest interface text is 13.1 px at 720p and 16.2 px at 1080p. |
| Contrast | Lowest measured tablet or page-control text contrast is 6.15:1, above the WCAG AA minimum of 4.5:1. Walk text sits on opaque dark bars, so the backdrop does not affect it. |
| Keyboard | T, Tab, arrows, Enter, Space and Escape worked, with focus returning to the tree. All 246 trees can be reached with the arrow keys. |
| Tree data | All 246 positions match the starter generator's formula. 240 diameters match directly; the other six match its 1.1 enlargement for broad trees. The six planting gaps match the repository test. |
| Counts and marks | Map, key and plan agree: 4 Crop, 2 Habitat, 4 to fell. The four listed trees and diameters match the map. |
| Basal area | Recalculated as 50.27 m²/ha now, 48.43 left, 3.67% removed. The displayed rounding is correct. |
| Waypoint | Recalculated as 15.02 m at 6.0° east of north. The compass, map position and "15 m" agree. |
| Orientation | North is up and east is right. Rack 1 is west. The south half is active, matching `RackHalf.cs` (below the middle). The 4 m extraction rack at 18–22 m matches the generator. |
| Wording | The corridor is called a rack. Other forestry terms are used correctly. |
| Design notes | All three options are compared for both studies, with a clear 720p recommendation: waypoint Option 2 and tablet Option 1. Untested Unity behaviour is stated. |
| Privacy | No personal names, accounts, host paths or metadata tags found in the page or its four images. |
| Scope | Only `index.html` and `DESIGN-NOTES.md` were added. No simulator edits. `git diff --check` is clean. |

## Not tested

- Unity movement, occlusion, real lighting or performance.
- Browsers other than Chromium, touch input or a screen reader.
- .NET or repository test suites. These files do not affect them.
- Ownership of the original artwork beyond the repository's provenance record.

INTEGRATION DECISION: APPROVED
