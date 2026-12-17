# Re-read brings back readings that failed to load (F-02)

**Status: built and independently APPROVED at `687b068004e80d463085605d1732d2f485a238ef`.**
Combined onto `integration/2d-sim` by the commit that merges this branch.

| Item | Value |
|---|---|
| Branch | `fix/multi-2d-reread-recovers-readings-20261216` |
| Base | `93706cd53c87ca92263ccd4f9dbea2d29a33f069` |
| Reviewed code | `687b068004e80d463085605d1732d2f485a238ef` |
| Coordinator | Claude Opus 5.5 |
| Builder | GPT-6.3 Astra, medium |
| Reviewer | Claude Opus 5.5, high, fresh read-only thread |

Commits published through the GitHub connection can have different numbers from the local ones above.
This file is the only addition after the reviewed code.

## What changed

A reading that was cancelled or failed stayed missing for the same plan revision, even after Re-read.
A successful Re-read the player asks for now retries each missing reading once. It covers the Work Plan
basal area figure, the pruning quote, tree history, Scots pine, birch and alder details, Crop and Habitat
candidates, and the History timeline. Readings that already loaded are kept, and late old replies are ignored.

Page code: `src/Ui/multi/commands.js`, with two comments in `store.js`.
Tests: `tests/wave4-followup/` (`reads.test.mjs`, `competition-rig.mjs`, `drive-wave4-followup.mjs`).
No engine, save, simulation or Unity file changed.

## Checks on the reviewed code

| Check | Result |
|---|---|
| New tests on the old code | Fail, as they should |
| All 32 unit-test files | 102 pass, 0 fail, 1 skipped (optional `CCF_TUTORIAL_SVG` not set) |
| Module graph | Pass, 46 modules |
| Release build | 0 warnings, 0 errors |
| Wave 4 follow-up browser driver, 1280x720 | All 10 steps pass, including the new one |
| Reported fault in Chromium, 1280x720 and 1920x1080 | Slow reads, a refused edit, then one Re-read: both figures return |
| Server that keeps failing | One attempt per reading per click, no loop |

## Review

Verdict: `APPROVED`. One note, not blocking:

- **Two-rack woodlands, after a lost reply to an edit the server applied.** Tree history can need a second
  Re-read, because the new view is drawn before the page unlocks. Before this fix a second Re-read did not help.
  Suggested, not tested: in `rereadBody`, call `release()` after `applyPayload` on the `api/multi/view` path.

## Not tested

- The reviewer set up some cases by script rather than by clicking.
- Habitat candidates were not checked separately. They arrive in the same reply as Crop candidates.

## Still open

Roadmap items F-03 to F-06 were not part of this task. The roadmap text has not been updated.
