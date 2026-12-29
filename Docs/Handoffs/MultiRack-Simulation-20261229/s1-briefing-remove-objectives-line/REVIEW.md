# Independent review: remove the objectives line from the Scenario One briefing

- Commit reviewed: `89cf2b644006622a8c04af2283158021e0f93df0`
- Base: `c4d43d831f37143c4d3c084c2ad0ad3262458b22` (the feature commit's direct parent)
- Reviewer: claudeAgent/claude-opus-5-6/medium, working alone. Nothing under review was changed.
- Lab paths are relative to `Tools/MultiRackSitkaP1Lab`.

## Item sign-off

**Item 1, remove the "Rack 1 objectives · …" line from the briefing: `VERIFIED (with screenshot)`**

My screenshots: `~/ccf-scratch/2d-s1-briefing-line-fix-20261229-review/briefing-1080p.png` and `briefing-720p.png`.

- Neither phrase is on the briefing at 1920x1080 or 1280x720.
- The bottom-left shows only the painting. The footer holds just the two buttons and has no background or border, so no empty pill or box remains.
- The title, description, painting and columns are intact. Nothing is clipped, and both buttons are where they were.

## Checks

| Check | Result |
|---|---|
| Builder's images opened and inspected | PASS. `before-vs-after-1080p.png` shows the line on the left and gone on the right. `after-720p.png` is clean. |
| Builder's proof is honest | PASS. The "before" program contains the base briefing markup and not the feature's. `proof.mjs` attaches its error counters before the page loads. My screenshots match the builder's "after" images pixel for pixel at both sizes. |
| Before against after | PASS. The only pixels that differ lie inside the removed text's area, at both sizes. |
| My own run as a player (Continue, Next, Starting Menu, Start Scenario 1) | PASS at both sizes. Back returns to the Starting Menu. Begin Scenario 1 opens Stage 1, Step 1. No console errors, page errors, failed requests or HTTP errors. |
| Full diff scope | PASS. One file, `src/Ui/multi/multi.html`, +1/-2. `Assets`, `Packages`, `ProjectSettings`, `src/Core` and `.p0ref` untouched. |
| `origin/main` | PASS. Still `bdeb6a324acaf4129c10fb0846faac8b64974360`. |
| Commit trailer | PASS. `Executed-By: codex/gpt-6.3-astra/medium`. |
| Personal names or absolute host paths added | PASS. None. |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS. 0 warnings, 0 errors. |
| `node build/2d-gate/module-graph.mjs` | PASS. 63 modules. |
| Existing tests that depend on the removed line or footer | PASS. None found; details below. |

The tutorial and walk text elsewhere is unchanged, as required.

The new class `foot0` is the existing rule that right-aligns a footer. It is needed: the removed paragraph was what pushed the buttons to the right.

### Existing tests

- The phrase appears in two tests, `tests/playtest-overhaul-20261228/drive.mjs` and `tests/tutorial-s1-50yr/stages.test.mjs`. Both check the tutorial card's live counter, not the briefing.
- `tests/intro-three-page/check-intro-contract.mjs` gives identical output on base and feature: 14 of 145 checks fail on both.
- `tests/intro-three-page/run-intro-three-page.mjs` on the feature: 208 of 210 checks pass, including every briefing check. See N1 for the other two.

## Findings

No blocking findings.

- **N1 (note, not caused by this change).** Two introduction tests are out of date. To reproduce, run the two `intro-three-page` tests above. The contract test's 14 failures are the same on base. The browser test fails once per size because it expects "Continue" on page 2, where the button now says "Starting Menu". This change does not touch page 2; I did not run the browser test on base.
- **N2 (note).** The feature branch has no handoff document. To reproduce, list the files in the diff. `AGENTS.md` asks for a tracked handoff for substantive work; for a two-line fix, this report and the commit message may be enough.

## Not run

Scenario 2, full playthroughs, slow suites, `selftest.sh`, `2d-gate.sh`, Save suites and Unity were skipped as instructed. All servers and browsers I started have stopped.

INTEGRATION DECISION: APPROVED
