# CCF 2D UI redesign — Lane E visual review

**Status:** standalone design mockup; owner visual design accepted 2026-12-02. Not production implementation or approved mechanics.

Open `index.html` in a desktop browser. It contains all styling, vector graphics and interactions; no server, libraries, network access or other files are needed. Compare at 1920 × 1080 and 1280 × 720 (browser zoom 100%).

- **Work Plan:** 14 example trees split into two racks. Change a destination or remove a row; the summary changes. Approve locks the rows and enables Execute. Return to draft unlocks and invalidates approval; Execute produces a demo receipt, not a game action. Reset restores the example.
- **History:** select any year 0–15, or return to Whole scenario. Gold markers indicate thinning years 5, 10 and 14. The fixed Tutorial Step 9 crop-tree card compares years 0 and 15. Annual before/after values mean consecutive closing snapshots, not isolated thinning effects.
- **Map icons:** compare A weathered, B botanical, C ghosted, D geometric, and E bark & lichen on the same stylised forest. The specimens below show snag, log and cut stump separately. Use 60%, 100%, 150% map zoom; the comparison strips stay fixed. Choose a style or identify revisions.

All figures are authored examples; the mockup uses illustrative arithmetic (0.40 ha, €72/m³ sale, €36/m³ variable contractor charge with €2,500 minimum) and fixed history, not actual simulation, pricing or calibrated predictions. Work Plan changes deliberately do not rewrite the separate fixed History example. Symbol dimensions are illustrative relative to crowns, not a measured physical rendering contract. The interface colours reference the live `multi.css`; the map itself is newly authored concept artwork.

## Verification and handoff

- Base: `integration/2d-sim` at `e2fcc76812f2f82737c10a3c2844a719eaa9ec64` (1 December 2026). Live canonical context inspected at `bdeb6a324acaf4129c10fb0846faac8b64974360`; active-task blob `39d4ffd38da382cf540fcd77ecf3b61605061fd8` had no matching mockup path or Lane E entry. Owner's direct packet grants only this separate docs branch/path; no physical worktree, Unity or production lock was used or claimed.
- Author/route: ChatGPT GPT-6.2, single docs-only writer in the current session, selected for available HTML authoring, headless browser and GitHub connector capabilities. No agent dispatch; provider quota, exact reasoning effort and energy unknown. Packet only for design; substantial production UX would require approved spec and separate grants.
- Chromium/Playwright offline `set_content` of exact HTML: both viewport sizes passed the 14-row layout, destination edit, removal, disabled execute before approval, approval lock, return-to-draft, execute receipt, reset, all 16 individual-year views, overview return, five galleries, all three zooms and visible bounds of key panels. Zero console errors, page errors or external requests. Representative 1280×720 screenshots visually inspected. Direct `file://` navigation was blocked by the hosted browser administrator policy; local file opening on the owner's machine remains to be confirmed. No claim of production runtime, Unity, integrated feature or owner acceptance.
- Intended diff fence: `Docs/Mockups/2d-ui-redesign-20261202/index.html` and `README.md` only; no source, tests, assets, saves, integration or main writes. Remote comparison should be verified before reporting publication complete.

## Owner visual decision — 2026-12-02, 09:46 UTC

**Status: OWNER ACCEPTED — VISUAL DESIGN ONLY. Production implementation expressly NOT AUTHORISED.**

Reviewed candidate: [`3d009e2b60b687acdb1605529bbfa92f22734625`](https://github.com/jermur788/CCF/blob/3d009e2b60b687acdb1605529bbfa92f22734625/Docs/Mockups/2d-ui-redesign-20261202/index.html) (unchanged HTML blob `93d6f7aee23a5a2e4e9514aae76c2d137bd0e769`).

| Design | Owner decision |
|---|---|
| Spacious Work Plan | APPROVED — spacious overlay, grouped rack tables, compact summary and separate Approve Plan → Execute Plan gate. |
| Graphical History and Then vs. Now | APPROVED — whole-scenario charts, selectable annual breakdown and visual crop-tree comparison. |
| Dead-tree and felled-tree map icons | SELECTED OPTION E — hybrid natural bark-and-lichen miniature snag and subtle weathered log/cut-stump treatment. Options A–D remain comparison concepts, not selected designs. |

Additional feedback: None. Owner instruction: “Record design decisions only; do not begin production implementation.”

Acceptance is limited to the visual direction demonstrated in this candidate. Illustrative values, example calculations, icon dimensions and mock state transitions are not approved production mechanics or calibration. Any later implementation requires separate owner authorisation, approved substantial-UX specification and scoped lane grant. No source, tests, HTML, integration or main changes; no implementation dispatch or merge. This is the durable Lane E decision record within the previously authorised file fence; canonical Decision Log promotion is not part of this write.

## Owner-requested snag refinement — 2026-12-02, 09:47 UTC

Owner retains the approved Work Plan, History and Option E direction, but requests a more lifelike, less geometric standing-dead snag. Only Option E's standing-dead SVG was changed: asymmetric curved branches, broken/tapered twigs, irregular bark centre and small muted lichen accents. Other symbols, views and mock arithmetic are unchanged. Targeted offline Chromium checks at 1280×720 and 1920×1080 passed gallery rendering and all three zoom controls with zero console/page errors; 1280×720 Option E inspected visually. Direct file navigation remains unverified. Revised HTML blob `e22f3fa9c2a358525a51122a3ad9931ad960f1b9`. Snag refinement awaits owner visual confirmation; no production implementation authorised.
