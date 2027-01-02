# Review: version label v0.1.5 on the Stand Map

APPROVED

Candidate `f9e67868846b7e6fc47b7a15c173df6e0bb40e82`, base `c3c06d5111b66274cc2ec9c22ac59f879c3c8fb3`. Reviewed 2027-01-02.

| # | Requirement | Result | Evidence |
| --- | --- | --- | --- |
| 1 | v0.1.5 on the opening page and loading screen, clean at both sizes, no v0.9 | PASS | Own screenshots at 1920x1080 and 1280x720 of both screens, plus the builder's four. Loading label measured: inside the page, not clipped, uncovered, one copy. No `v0.9` text in the tracked lab files. |
| 2 | Test still checks both screens, no weaker | PASS | The pattern and "both match" checks became exact checks of `v0.1.5` on each screen. Serving v0.9 on both screens failed the first check. Serving v0.9 on the loading screen only failed the second. |
| 3 | Unity handoff records v0.1.5 as owner-approved | PASS | The note says the owner approved it on 2027-01-02 for both the Stand Map and Unity. The code lines it quotes match the source commit it names. |
| 4 | Nothing else changed | PASS | Two files, three lines: `intro.js` and `stage3-two-beech.mjs`. `Executed-By` trailer present. No personal names or host paths. |

## Checks run

- .NET SDK 8.0.133. Engine library SHA-256 matched `9a99f781…34b3`.
- Solution and UI project Release builds: 0 warnings, 0 errors each.
- `module-graph.mjs`: PASS, 64 modules.
- `golden.mjs`: PASS, Year 8, 341199 bytes, 17.4 s. An earlier call stopped at once because the reviewer passed it an argument it does not take.
- `stage3-two-beech.mjs`: PASS at 1280 and 1920, 0 console or page errors. No timeouts or retries.

## Findings

None at any severity.

Note: the exact check means the next version change must update the test too. That is reasonable for an owner-chosen label.

## Not tested

- Unity. The handoff is a plan only, and Unity does not show v0.1.5 yet.
- The desktop launcher window, Windows, and other screen sizes.
- The approval itself beyond what the handoff note records.
