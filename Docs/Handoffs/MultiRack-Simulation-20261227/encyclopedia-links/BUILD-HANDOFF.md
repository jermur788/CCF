# Encyclopedia links for the four-stage course: build handoff

Date: 2026-12-27. Branch: `fix/2d-s1-encyclopedia-links-20261227`, from `5a7baffaf`.
Status: built and tested, not independently reviewed. The owner still has to approve the eight pairs below before merge.

In Scenario 1, 17 cards offer "Why does this matter?". Eight of them gave a reason but no encyclopedia page. Each now links to
an existing page. No encyclopedia text, lesson, unlock rule or other product file changed.

## The eight cards

| Stage and card | Card's prompt | Its reason | Page | Why it fits |
|---|---|---|---|---|
| 1 `look-around` | Take a moment to look up into the crowns in Rack 1. (Without the 3D walk: You're taking over two racks of Sitka spruce. Start in Rack 1.) | The shape of the trunk gives clues to timber quality. The crown shows how much room the tree has. | Reading a Tree | It explains stem form classes, crown radius and competitors |
| 1 `solo-one` | Choose a Crop Tree of your own. | Aim for roughly 5–7 m between Crop Trees at first thinning. At maturity the guide is about 10–12 m. Let the trees and site guide you. | Crop Trees | It covers how to choose them and the 5 to 7 m spacing |
| 2 `follow-up` | Walk Rack 1 again. Which crowns have grown into the space? (Without the 3D walk: Revisit the marked Crop Trees in Rack 1.) | A crown that needed help four years ago may have enough light now. | Crown Thinning & Competition | It explains how to judge whether neighbours still crowd a tree |
| 2 `review` | Compare a Crop Tree in Then vs. Now. | A stand average can hide what happened to a particular crown. | Average Diameter (DBH) | It says a stand average can hide growth on your best trees, and points to Then vs. Now |
| 2 `execute` | Carry out your plan or leave the woodland to grow. | If the crown has room to grow, you can leave its neighbours in place. | Crown Thinning & Competition | The reason is about whether a release is needed, not how to run a Work Plan |
| 3 `gap` | Find an opening in the canopy. Look down at the brighter ground and under a nearby crown. (Without the 3D walk: Find an opening on the Woodland Map.) | Light can change over a few steps. | Regeneration Lens | It explains ground light and how crowns shade it |
| 4 `structure` | Are the trees becoming more varied in size or species? | Large trees and young growth tell different parts of the story. The 10–12 m guide is for maturity. | Continuous-Cover Forestry (CCF) | It describes the aim: trees of different sizes and ages |
| 4 `independent` | Carry out your plan or leave the woodland to grow. | If the crown has room to grow, you can leave its neighbours in place. | Crown Thinning & Competition | Same prompt and reason as Stage 2 `execute` |

These are the coordinator's suggestions, checked against each card and page. None needed changing.

One small gap: the `solo-one` and `structure` reasons mention 10–12 m at maturity, but no encyclopedia page explains that figure.
An existing test keeps it out of the Crop Tree pages on purpose.

## The seven entries removed

They named steps that no longer exist, so they did nothing.

- `01-reading-releasing`: `stand-metrics`, `draft-review`, `historyOpen`, `overhead-scan`, `growthResponse`
- `02-bringing-on-next-generation`: `regen-lens`, `chapter2-complete`

## Files

- `src/Ui/multi/encyclopedia/links.js`: `TUTORIAL_TOPICS` and its comments.
- `tests/encyclopedia/encyclopedia.test.mjs`: pins the eight pairs, and corrects the comment that said the last section fails.
  No assertion was removed or loosened.

Both are under `Tools/MultiRackSitkaP1Lab/`.

## Checks

| Check | Result |
|---|---|
| `encyclopedia.test.mjs` before | Failed, naming exactly these eight cards and seven entries |
| `encyclopedia.test.mjs` after | Passed, 31 checks |
| All `*.test.mjs` files | 59 of 59 passed |
| Release build of the UI project | 0 warnings, 0 errors |
| `build/2d-gate/module-graph.mjs` | Passed, 55 modules |
| Headless Chromium, 1280x720, built app | 8 of 8 cards passed, with no console, page or HTTP errors |

For each card, the browser check opened "Why does this matter?", clicked the link, and confirmed the page title, the quoted
reason, the step number and the return to the card.

Only the two Stage 1 cards were reached by playing. For the other six, the script grew the woodland to the year the stage needs
(4, 8 and 12) and set the saved tutorial progress to that card, then used Continue. Earlier thinning and planting were not played.

## Not tested

Windows, Edge, Unity and the desktop 3D-walk wording of the cards. Core C# tests were not run because no C# changed. The browser
script was a throwaway and is not in the repository.
