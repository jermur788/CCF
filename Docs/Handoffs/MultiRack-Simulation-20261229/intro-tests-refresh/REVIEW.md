# Independent review: refresh the two out-of-date introduction tests

- Commit reviewed: `abb3f57f0c28cd8a23672d4faff0517f52c761b2`
- Base: `b7eccc07ebbb0bff41cef7565f7f71d0cd80afa2` (its direct parent, `integration/2d-sim`)
- Reviewer: claudeAgent/claude-opus-5-6/medium, working alone. Nothing under review was changed.
- Paths are relative to `Tools/MultiRackSitkaP1Lab`.

## Result

No blocking findings. Three notes, none introduced by this commit. Both tests now match the introduction on screen, and the wording checks still fail when that text is wrong.

## Checks

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | PASS. 0 warnings, 0 errors. |
| `check-intro-contract.mjs` | PASS. 145 checks, 0 failed. |
| `run-intro-three-page.mjs` | PASS. 210 checks, 0 failed, at 1920x1080 and 1280x720. Needed `CHROME` set; see note 3. |
| Files changed | PASS. Only the two test files, +15/-11. |
| Commit trailer | PASS. `Executed-By: codex/gpt-6.3-astra/medium`. |
| Personal names or absolute host paths added | PASS. None. |
| Nothing loosened, deleted or skipped | PASS. Still 145 and 210 checks. Each old phrase has a replacement, and most new ones include the surrounding tag, so they are stricter. The page 2 browser check still requires the exact buttons, order and focus. |

## Were the on-screen changes deliberate?

Yes. `git blame` on the introduction in `src/Ui/multi/multi.html` confirms the builder's five commits:

| Expectation | Commit |
|---|---|
| Page 1 body and closing sentence; page 2 body and all five steps | `7ae5b06a1` |
| Page 2 button reads "Starting Menu" | `852f60af6` (its message describes the move) |
| Page 3 body, "You're taking over two racks..." | `c3bccb122` |
| Page 3 footer sentence | Reworded in `c3bccb122`, replaced in `e11abf61c`, removed in `89cf2b644` |

`852f60af6` updated the static test but not the browser test, which is why the browser test was left expecting "Continue".

## Mutation checks

- **Mine:** in a throwaway copy, I changed each of the 64 pieces of text on pages 0-3 one at a time and ran the static test each time. It failed for 62. The two it missed are in note 1.
- It also failed when I put an objectives line back in the page 3 footer, and when I gave step 1 the wrong heading.
- **Builder's browser log:** consistent with a real run. It has a live server address, all 210 checks and a clean server stop. The only two failures are the page 2 button checks, reporting `["Back","Continue"]`, which matches `mutation.diff`. I did not repeat that run.

## Findings

1. **Note: the small "INTRODUCTION" label is only checked once, but appears on pages 1 and 2.** Change it on either page alone and the static test still passes. Every other piece of text on pages 1-3 is covered. This was already so on the base.
2. **Note: an extra sentence on page 1 is not noticed.** Add `<p>Extra.</p>` before `<ul class="principles">` and the static test still passes, because it checks that expected text is present, not that nothing else is. This was already so on the base.
3. **Note: the browser test looks for one fixed Chromium version.** Without `CHROME`, it stopped here with an error after the server checks, because that version is not installed. It did not pass falsely. Run it with `CHROME="$CHROMIUM"` after loading the environment file. This was already so on the base.

## Not checked

Scenario 2, full playthroughs, the slow and Save suites, `selftest.sh`, `2d-gate.sh` and Unity were skipped as instructed.

INTEGRATION DECISION: APPROVED
