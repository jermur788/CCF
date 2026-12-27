# Scenario 1 map playtest fixes · 27 December 2026

Built from `e520b3b5e`. Changes cover the multi-rack web UI and its tests. The visit IDs, existing step IDs, bridge fields and simulation are unchanged.

## What to try

1. Turn on Crop Candidates. Click a tree, mark it with **C**, then press **Tab** and **Shift+Tab**. Follow the remaining rings along this rack, including the tutorial’s half-rack limit. Try Habitat Candidates and **H** too. With both on, Crop comes first, then Habitat. One ring is still eligible. With no rings or both switches off, review marked Crop Trees. Click a tick box or card control and try again. **F6** gives the pane ordinary Tab until pointer use or leaving the pane. Text fields and dialogs keep normal navigation.
2. Select a tree and drag the map away. Press **O** or click **Overhead**. The ground at screen centre stays centred with the same zoom and heading. An active inspection keeps its tree centred. **T** remains an unadvertised alias. The camera uses the centre ray against terrain and samples ground height beyond the pickable meshes.
3. After the first half, the walk card explains the next half and Extend Treatment. The map-only route retains its keys. Finish the second half and try the highlighted **Rack** tab, **Q / E** and rack buttons. Compare living and marked tree counts. The overview waits for **Continue**. Older four-stage saves already at or beyond Rack 2 skip the introduction and retain their progress.
4. Choose a Habitat Tree in Rack 2. Open **Extend**, use Rack 1 as source, include Rack 2, check the preview and choose **Apply Marks & Stage Removals**. Inspecting proposals is optional. A preview may suggest Crop marks without removals. In that case the card guides manual work.

### The disappearing instruction

On the base, marking R2-60 and then unmarking it at `rack2-thinning` produced a preview with five removals and a proposed R2-13. Apply was blocked and the same card switched to an Inspect instruction. Inspecting restored the Apply guidance. Leaving R2-60 marked avoided the detour. This reproduced a conditional change of text within one step. No independent timer was observed. Removed the tree-specific check, its state, copy and highlight. The focused run observes both previews and applies a fresh one without inspecting it.

## Card decisions

Guidance is visible directly. The marks card explains double gold Crop rings, double green Habitat rings and dashed amber pending work. Casual instructions use “trunk”. Measurements keep forestry units. Only steps with a forestry explanation render a collapsed **Why does this matter?**.

| Stage | Keep | Omit |
| --- | --- | --- |
| 1 | look-around, crop, mark, habitat, solo-one, rack1-framework, rack2-thinning, thinning-execute | solo-two, marks-above, walk-mark, rack-overview (new), rack2-habitat, rack2-walk, advance1 |
| 2 | follow-up, review, execute | wave2, stand-scan, advance2 |
| 3 | gap, inspect-gap, choose-planting, inspect-young-trees | review-plant-plan, advance-regen |
| 4 | structure, independent | cycle-rhythm, cycle-review, final-history, closing, finish |
| Controls | None | select-rack, lenses-tools, crop-and-competitors, review-approve, execute, advance-history |
| Scenario 2 | All other existing explanations | s2-execute-and-settle |

## Verification

From `Tools/MultiRackSitkaP1Lab` with SDK 8.0.133 and the pinned Chromium environment, set `BASELINE` to the supplied file list and `OUT` to an external evidence directory. Each driver starts a fresh local server. Run both sizes with the three variants.

```sh
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
node build/2d-gate/module-graph.mjs
node --test --test-concurrency=4 $(cat "$BASELINE")
node tests/extend-treatment/test-extend-preview-rings.mjs
for width in 1280 1920; do
  for route in acts browser focused; do
    CCF_ANGLE=gl timeout 180s node tests/s1-tutorial-reshuffle-20261225/drive-reshuffle.mjs "$OUT" "$width" "$route"
  done
done
```

The Node run includes old progress and sloping terrain. The two stale starter tests now pin the four-stage lesson at `1807605cb` and check that the player chooses the rival. The browser route covers zero removals and manual work. The acts route uses a stand-in player over the local bridge. The focused route checks live keys, camera error under 1 cm, card layout, Rack switching and optional inspection. See external `evidence/base` for reproduction and `evidence/<12-character commit>` for results, file lists and screenshots.

No native Unity or Windows run. Skipped `drive-replay.mjs` and `verify-legacy.mjs` because their recordings were unavailable.
