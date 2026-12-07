# Repair result, round 1: Scenario 1 tutorial overhaul (Lane 3)

Review of the pinned candidate `330f2d9a` found three copy-level defects, all inside this lane's fence. This commit repairs
them on the feature branch; no behaviour, check, gate or file outside the fence changed.

- Reviewed candidate: `330f2d9adf80baf1866d3de2f280711ba7393b8b`
- Base: `132502461a7335a695f4e9de118347adb20bd85b`
- Author of both the build and this review: DeepSeek V4.1 Flash (the packet's Codex GPT-6.2 Sol review was not available).
  This is therefore an author self-check plus a delta re-run, **not** the independent review the packet requires.

## Findings and repairs

### R1 — the new "Show me how" Encyclopedia link was glued to the sentence (fixed)

`runner.js` appended the inline link straight after the how text node, so the rendered and copied sentence read
`…you have ticked).Read “Crown Thinning & Competition” in the Encyclopedia`. The button's `.link-button` padding gave a
small visual gap, but there was no separator for screen readers or copy/paste.

- Repair: `how.append(' ', el('button', …))`.
- Evidence: the disposable runner drive now asserts a whitespace-only text node immediately before the link
  (`… | " " | <BUTTON>`) — `runner-smoke`/`review-drive` output in
  `/media/jer/Files/CCF/Verification/playtest-tutorial-overhaul-20261207/`.

### R2 — crop-candidate reason did not match the engine rule (fixed)

The `crop` step said the halo marks "straight, vigorous trees in the largest size class with full, dominant crowns". The
engine rule is narrower and specific: `Marteloscope.cs:263` — a crop candidate is in the **top 20 % of living stems by DBH**
(the "largest fifth"), is **Class A**, and has a **dominant or co-dominant crown**.

- Repair: the note now says "Class A trees in the largest fifth of the stand by diameter, with dominant or co-dominant
  crowns", which also matches the Crown Thinning / Trees Lens pages.
- Guard: `tests/encyclopedia/encyclopedia.test.mjs` asserts `largest fifth of the stand by diameter` and `Class A` in that
  note, so the vague phrasing cannot come back.

### R3 — middle-click shortcut is 2.5D-only (fixed)

The `mark` step said "middle-click your Crop Tree on the map". Quick marks are sent only by the 2.5D canvas
(`map/view25d/adapter.js` `QUICK_MARK_ACTIONS` / `tryQuickMark`); the 2D map, which is the chapter's default view
(`#view-mode-2d aria-pressed="true"`), has no such path, so in 2D the instruction silently did nothing.

- Repair: "middle-click your Crop Tree **in the 2.5D Stand view**", with the existing `Add to Fell plan` alternative kept.
- Guard: the encyclopedia test asserts `in the 2.5D Stand view`.

## Re-verification (same pinned toolchain)

| Gate | Result |
|---|---|
| `dotnet build …SitkaP1.Ui.csproj -c Release` | Build succeeded, **0 Warning(s), 0 Error(s)** |
| `node build/2d-gate/module-graph.mjs` | **MODULE-GRAPH PASS** (39 modules, acyclic, 1 script tag) |
| `check-intro-contract.mjs` | **128 checks, 0 failed** |
| `chapter2.test.mjs` | **45 assertions PASS** |
| `encyclopedia.test.mjs` | **29 checks, 0 failed** |
| runner drive (disposable) | warning at 10.0 %, none at 15.0 %/15.3 %; old progress resumes on `camera`; how-link separated |

## Not changed on purpose

- `panels/fell-draft.js:92` still prints `Tree · DBH · CI share` in the Competitors header while the tutorial says
  "crowding share". Outside this fence; one-line follow-up for the integrator.
- `main.js` `NEXT_ACTION_BY_STEP` still maps the retired `compare1`/`reviewPlan` ids. They are now inert; cleaning them is a
  follow-up in `main.js` (outside this fence).
- The legacy browser drivers under `tests/floating-tutorial-ux/`, `tests/tutorial-flow-fix/` and `tests/tutorial-part1-ui/`
  still drive the old sequence; they are excluded by the packet's bare-minimum scope and need re-pointing before a full-suite
  run.
