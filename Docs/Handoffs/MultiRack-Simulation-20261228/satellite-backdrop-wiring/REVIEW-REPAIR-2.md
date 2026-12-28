# Repair review 2: the image credit test

Commit reviewed: `6a56a61730003baac38f1fca256ed6bbe980fecc`, compared with `1af95e4e19e09695faeca25d214df27799267353`. The feature base is `aed74120cb2d133e0fcd34a9919999e80631ce61`. The review checkout was at `a12e6d5f7`, which differs from the feature commit only by `REVIEW.md` and `REVIEW-REPAIR-1.md`.

INTEGRATION DECISION: APPROVED

B-1 is fixed. The test now fails when the credit is covered or cannot be seen, including both faults it missed before. The unmodified page passes at both sizes. I found no blocking faults, and three small notes.

## B-1: fixed

I ran these through the full browser test at 1280x720, changing only what the server sent to the page. The first two used the committed test as it stands. The other four used a copy with my faults added to its list and the same checking code. Every run passed the pointer check, then stopped at "painted and readable".

| Fault | Result |
| --- | --- |
| Transparent text, no background (from B-1) | Fails, as it should |
| Black click-through strip (from B-1) | Fails, as it should |
| Credit background removed, leaving pale text on the ground | Fails, as it should |
| Dark grey text, `#555` | Fails, as it should |
| 70% black click-through veil | Fails, as it should |
| Script change setting the credit to 20% opacity | Fails, as it should |

I also tried 46 styling faults on a loaded page, calling the committed check directly. With the 71-character credit at 1280x720:

- The paint check stopped on 35, one of them (extreme letter squeezing) with a screenshot error instead of its own message. These included heavier blur, clipped text, a frosted panel, squeezed letters and the lens bar moved over the credit.
- Six of the other 11 left the credit readable in the screenshots, so passing was reasonable.
- The remaining five are in N-1.

In a second short run, other text drawn over the credit from the footer row and a one-pixel line across it were both caught.

## The check itself

- **It leaves the page as it found it.** The page's HTML, stylesheets, canvas count, credit styling, scroll position and keyboard focus were identical before and after, at both sizes.
- **The still copy is a real picture.** It was fully drawn, not blank, so it does not flatter the contrast.
- **It is steady.** Eight repeated checks at each size, and eight more in the second run, gave no false failures. It also passed with the three theme settings, at 75% and 145% view brightness, and with a white credit card or larger bold text.

## Notes, not blocking

- **N-1 (low). Five unusual faults still pass.** They are a 9-pixel line struck through the text, extra text added by the credit's own `::after`, mirrored text, 6-pixel text and a 1-pixel blur. The first two pass because the probe hides those marks along with the text, so it counts them as part of it. None is a likely styling change. The handoff already says the check cannot prove that every stroke is legible. Steps: add, for example, `#backdrop-credit{text-decoration:line-through 9px}` to the served `multi.css`.
- **N-2 (low). A fade on the credit would cause a false failure.** With `#backdrop-credit{transition:all .25s}`, a readable credit is reported as "obscured line", because the pictures are taken mid-fade. The page has no such rule today, and the mistake is on the safe side. If a fade is ever added, the probe's stylesheet should also set `transition: none`.
- **N-3 (low). The 120-letter credit is a weaker contrast test.** It is all capital W, so very small or slightly blurred text can pass on it. The 71-character credit runs first in the same test and caught those cases, apart from the two in N-1.

## Limits and handoff

- The repair changes only `credit.mjs`, `e2e.mjs` and `BUILD-HANDOFF.md`. No product file changed. The whole feature does not touch `PlayerApi.cs`, Unity folders or `.p0ref`. The reference DLL still has the required SHA-256.
- Every commit has an `Executed-By` trailer. I found no personal names, account names, absolute home paths or uses of "corridor" in the repair.
- The handoff records the owner's decision of 2026-12-28 correctly: one local image and its location file, no tile servers, the stricter `img-src data:` rule kept, and the 30/31 staging result accepted. It says that decision covers only the image rule. B01 is described as a known harmless failure, not as owner-approved.
- The sentence about refused files (the previous review's N-2) is now correct.
- The builder's logs match the handoff: 77/77 twice at each size, 13 of 13 paint faults detected, and unit checks 96/96.

## What I ran

Existing Release build, real local server, Chromium with `CCF_ANGLE=gl`. Scripts, logs and pictures are in the external evidence folder under `t1-rereview2`.

| Check | Result |
| --- | --- |
| Committed test, unmodified, 1280x720 and 1920x1080 | 77/77 each, no page errors |
| Full test with a served fault, 1280x720 | 6 of 6 caught |
| Direct check, 71-character credit at 1280x720 | 46 faults: 35 caught, 6 still readable, 5 missed (N-1) |
| Direct check, 120-letter credit at 1920x1080 | Same 46 faults: 28 caught (N-3) |
| Other text, one-pixel line, themes and brightness, 1280x720 | 2 of 2 faults caught, 5 of 5 normal settings passed |

For speed, the direct checks added the styling to the open page instead of the served file.

## Not tested

The builder's other listed faults (I read their logs), Windows, other browsers, other window sizes or screen scales, and the credit at low image opacity. As instructed, I did not repeat the adapter suite, the 58-script comparison or the full unit suite.
