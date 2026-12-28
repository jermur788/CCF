# Repair review 1: Map Backdrop in the live woodland

Commit reviewed: `1af95e4e19e09695faeca25d214df27799267353`. The repair was checked against `77deac5c600967a08ca9e1ab149b651802c22cee`; the feature base is `aed74120cb2d133e0fcd34a9919999e80631ce61`.

INTEGRATION DECISION: NEEDS CHANGES

Both player-facing faults from the first review are fixed, and I found no new blocking fault in the page itself. One thing blocks: the new test for the image credit still passes when the credit cannot be seen at all. Only the test needs repair.

## Blocking finding

### B-1. The credit test passes when the credit is completely hidden

Where: `coveredCredit` in `tests/satellite-backdrop/credit.mjs`, used by `e2e.mjs`.

The test asks which element would receive a click at each pixel of the credit, and expects the stand. The credit ignores clicks, so the answer is the same whether or not its text is on top. Anything painted over the credit that also ignores clicks goes unnoticed. So does text that is not painted.

Steps, using the committed `e2e.mjs` unmodified at 1280x720 and changing only the served `multi.css`:

| Fault added to the served page | What the player sees | Test result |
| --- | --- | --- |
| Reviewed layout from `77deac5c6` | Credit partly under the lens bar | Fails, as it should |
| `.ov-foot .lens-dock{margin-bottom:-34px}` | Credit partly under the lens bar | Fails, as it should |
| `.ov-foot-row::after{content:"";position:absolute;left:0;right:0;bottom:-60px;height:60px;background:#000}` | A black strip, no credit | **Passes 67/67** |
| `#backdrop-credit{color:transparent!important;background:none!important}` | No credit | **Passes 67/67** |

Why it blocks: the first review asked for a check that fails when any character is covered, and a required check must not pass while the thing it checks is broken. The footer row already ignores clicks, so an ordinary styling change there could cause this. The repository also already treats it as a real gap: `tests/shared/opening-flow.mjs` has a `cover-through` fault for the walk toast, described as a box "no hit test can find".

Needed: keep the click-through check and add one based on what is painted. For example, colour the credit and its text one solid test colour, take a screenshot and require that colour across the credit box, allowing for the lens bar's soft shadow. Also check that the normal text colour is visible against its background. Show that both missed faults above now fail.

## What is fixed

- **Image credits.** I used a painted-pixel check of the kind described above. Credits of 71 and 120 characters were uncovered and let clicks through at both sizes, with the side panel open and closed, in the plain view and with Overlays, Map Key, the full symbol list, the Regeneration key or the Encyclopedia open. The plain and Overlays views also passed with ordinary words, unbroken wide letters, Chinese characters and a single letter. The longest took two lines, or three beside the Encyclopedia.
- **Footer with no credit.** Every footer element had exactly the same position and size with the hidden credit in the page and with it removed, with Overlays closed and open.
- **PNG orientation.** A PNG tagged orientation 6 by an ordinary image library decoded as 480x640 before the repair's filter and 640x480 after it, which is its stored shape. The committed ground placement checks for tags 3 and 6 also passed in my runs.
- **Ordinary PNGs.** Palette, palette with transparency, greyscale, 16-bit colour and greyscale, 1-bit, interlaced, part-transparent, colour profile, text and compressed text, animated, and 22 MB files in 8 KB or 4 KB pieces all loaded. Pixels matched the browser's own decode exactly (the orientation-tagged file is meant to differ).
- **Damaged PNGs.** Eight damaged files were refused with the plain note: cut short, one changed byte, missing end, impossible length, 9,000 empty chunks, random image data, too little image data and an invalid pixel format. The page never stalled for more than 40 ms on these. Three oversized-content files that remain readable loaded normally, including ones that expand to 200 MB, without a hang. Checking a 22 MB file took about 0.1 s.
- **Quick sequences.** Load, switch, load again; load and end on Clean Woodland; switching during a held read; two reads finishing in the wrong order; a new woodland during a read; reload during preparation. The newest choice won every time and nothing stale appeared.
- **Start-up and lost graphics.** With no WebGL2, with Satellite remembered from earlier, and with the context lost as the stand mounted, the page showed its notice with no exceptions and no credit. Trying to load an image afterwards did nothing harmful. By reading the code, the controls are set up in the same uninterrupted start-up pass before the woodland is first read, so `renderAll` cannot run first; `showStandViewUnavailable` tolerates it either way.

## Notes, not blocking

- **N-1. A tall tutorial card can touch the raised lens bar at 1280x720.** With a two-line credit the lens bar moves up 45 px. If a tutorial card is at its full height, the bar covers the lower right corner of its button (about 5%). I reached this only by padding the card's text. The real first card was clear, even with its details open. Later cards were not checked. The button's words stayed readable.
- **N-2. A refused file can leave the ground clean until the style is changed again.** With an image showing, choose a bad file and switch to Clean Woodland and back while it is being read. The refusal note appears but the old image does not return. Switching once more restores it. The read is normally too short for a person to do this. The handoff's sentence that a refused replacement leaves the current image alone is not true in this case.
- **N-3. Two unusual kinds of PNG are now refused.** One has spare bytes after the end marker; the other has more than 8,192 pieces, such as a 22 MB file in 2 KB pieces. Browsers accept both. The note says the file could not be read, and saving it again would fix it.
- **N-4. The History drawer covers the credit while it is open.** It covers the whole foot of the map, including the lens bar, so I treated this as expected.

## Handoff statements

The corrected statements on orientation, alignment, tile sources, click-through and lost graphics match the code and what I saw. The Tab limitation matches the first review's result. The recaptured 1280x720 controls picture shows the current help text. The exception is N-2. The description of the credit test is accurate about what it does, but see B-1 for what it misses.

I have no evidence against the first review's view that the B01 and staging `img-src` failures are harmless. I did not rerun them.

## What I ran

Release build, real local server, Chromium with `CCF_ANGLE=gl`. Scripts and logs are in the external evidence folder under `t1-rereview`.

| Check | Result |
| --- | --- |
| Release build | 0 warnings, 0 errors |
| Review checkout against the feature commit | Only `REVIEW.md` differs |
| Files changed, commit trailers, names, home paths, inline styles, outside addresses in the repair | Within limits, none found, all trailers present |
| Credit layout, four runs (two sizes, side panel open and closed) | 18/20 each; the two failures in each are the History drawer (N-4) |
| Tutorial card with credit, both sizes | No overlap on the real first card; padded card gives N-1 |
| PNG files | 15 of 17 readable files loaded (the other two are N-3); 8 of 8 damaged files refused |
| Quick sequences and footer comparison | 13/13 |
| Start-up without graphics or with it lost | 3 of 3 cases clean |
| Committed e2e at 1280x720 with four served faults | 2 caught, 2 missed (B-1) |

The raw PNG log prints `FAIL` for all 11 files in its second group. That is a mistake in my script: it treated three readable files as damaged, and the first of them changed the credit it compared against. The counts above come from the recorded result for each file.

## Not tested

Later tutorial cards, Windows, other browsers, other window sizes, screen readers, real satellite imagery, survey accuracy and frame rate. The full 58-script comparison, unit suite, adapter suite and unmodified e2e runs were already reported by others and were not repeated.
