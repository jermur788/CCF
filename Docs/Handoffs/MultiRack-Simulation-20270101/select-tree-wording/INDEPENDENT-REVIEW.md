# Independent review: Select Tree wording pass

- Commit: `398c0b90588d8dd8e53f2af54e50e35bb92c1993`
- Base: `3b5fb19d4ed9d8a46bc45a5ad3e42aec95b7fc9d`
- Reviewer: anthropic/claude-opus-5.6/medium, read-only, headless. Linux, .NET SDK 8.0.133, one Release build (0 warnings, 0 errors).

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Changed strings are true in the page | VERIFIED | One Scenario 2 run at 1280x720 with real clicks. Inspect Cell, Plant and Spot Clear each turned off by Esc (after a map click), the close button and a second click on the tool: 9 of 9. Map hints sit inside the map and are not clipped (two lines for Inspect Cell and Spot Clear, one for Plant). The three close tooltips are correct. No page errors. |
| 1 | "No tool on" announcement makes sense | VERIFIED | Announced after all 9 exits. A crown click with no tool on then selected a tree, as it says. |
| 2 | Nothing player-facing still names Select Tree | VERIFIED | Own search of JS, HTML, CSS and C#, without stripping comments. Remaining exact-phrase hits are code comments and one encyclopedia keyword; other matches are ordinary sentences such as "Select a tree and press C". The page DOM (text and attributes) was clean with each tool on. |
| 2 | The search alias is never displayed | VERIFIED | `keywords` is read only by topic setup and `searchTopics`. Typing "select tree" lists "Woodland Lens"; the alias is not shown. |
| 3 | Scenario 1 cards frozen | VERIFIED | Loaded the lesson modules of both commits and compared every field, including function source. Both Scenario 1 modules (all four stages) are identical. The only differences are one `how` field in `controls` (no scenario) and one in `s2-01-hillside-ground` (Scenario 2). `runner.js` is unchanged. |
| 4 | The new test fails on the base | VERIFIED | Passes here; on the base it lists all 12 old phrases. |
| 4 | The test is not easily fooled | VERIFIED | Caught 6 of 8 trial insertions: plain text, joined strings, aria label, `&nbsp;`, "Tree mode" and lesson text. See note 1 for the two misses. |
| 4 | No existing test weakened | VERIFIED | The only test change is one added file. Three related existing test files pass. |
| 5 | Scope | VERIFIED | Six UI files with wording edits only, plus the test. Nothing under Assets, Packages, ProjectSettings, `src/Core` or `.p0ref`. One commit, with its `Executed-By` trailer. No names, handles or absolute host paths in the diff. |

## Findings

No blocking findings.

Notes only:

1. The test misses the phrase when it is split across HTML tags (`<b>Select</b> <i>Tree</i>`) or follows ` // ` inside a string. Neither form exists in the page today.
2. The Inspect Cell and Spot Clear announcements still end "press Escape to return". This is older wording and does not name the button, but "to turn it off" would match the new hints.
3. At 1280x720 the close button shows only "×", while the panel note says "Exit cell mode". The button text was already there before this change.

My page scan also reported four "joined text" failures. They were false: it joined the separate table headers "Select" and "Tree ID", which this commit does not touch.

## Unverified

- The edited lesson cards and the edited encyclopedia paragraph were checked as text, not opened on screen.
- 1920x1080 was not rerun. The Inspect Cell and Plant switch-on announcements had not appeared when my script read them, so they were checked in source only. The builder's log covers both.
- The other builder results (graph, 33 node tests, management graphics, layouts, inspect-cell driver) were read from logs, not rerun.
- No screen reader was used.

Screenshots and run log: `~/ccf-scratch/select-tree-wording-20270101/review/`

APPROVED
