# Independent re-review: 3D walk fixes 2, after the repair

- **Commit reviewed:** `352238f796c725313c66d7d2bfe3601527c064c9` (code `3b6eac179655f15c76f0d3959c45ef04bc64778e`; the last commit changes only the handoff and its pictures)
- **Previously reviewed:** `82a3761c8c2c644e58aa10200d44dcb9ec304393`
- **Player:** `CCF-S1-20261227-L106-3b6eac1`, Linux x64
- **Reviewer:** Claude Opus 5.6, medium effort, fresh read-only thread

## Result in brief

The first review's blocking finding is fixed: the label, card, tablet and seedlings now follow the player into every rack. I found no regression in the two-rack Scenario One walks.

The repair adds one new fault in woodlands where some racks reach past the 25 m tree limit. The game now counts those racks as fully mapped. The tablet can say "No marks in this rack yet" about a rack that has marks, and "All racks" shows standing woodland as bare ground. The previous build did neither. I count this as blocking.

## Earlier findings

| Finding | Status | What I saw |
| --- | --- | --- |
| F1. Partly shown rack has the wrong label and no seedlings | **Fixed** | Label correct in every rack I entered, in both directions, with 3, 4 and 6 racks. No flicker. Seedlings laid in every rack. |
| N1. No message when neighbour data is missing | **Fixed** | "Suggestions are unavailable for Rack 2." appears only in that rack and only with a lens on. |
| N2. Inspector offers paint that will be refused | **Fixed in the Inspector** | It now says "You can only mark trees in Rack 2, where you started." A small leftover is in R2. |
| N3. Leftover wording | **Fixed** | The bar says "Look only". The new paint message was read in the code, not triggered. |
| N4, N5 | Left as notes by agreement | Not checked again |

## New finding that needs a change

### R1. The tablet gives false information about racks beyond the tree limit (blocking)

| Woodland, started in Rack 1 | Host's draft | Repaired player | Previous player, same route |
| --- | --- | --- | --- |
| 60 × 40 m, three racks, standing in Rack 3 | One Crop Tree in each rack | "Rack 3", "Crop 0", "No marks in this rack yet." Wider view says "All racks", with most of Rack 3 bare. | Label wrongly stays on Rack 2, but its count and mark are right for Rack 2. Wider view says "Racks 1 and 2", both correct. |
| 90 × 40 m, six racks, standing in Rack 6 | One Crop Tree in Rack 6 | "Rack 6", "Crop 0". "All racks" shows Racks 4 to 6 with no trees. | Not run |

I saw the three-rack case at 1280 × 720 and 1920 × 1080, and the six-rack case at 1280 × 720.

**Steps to reproduce**

1. Create a custom woodland, 60 × 40 m, three racks, pure Sitka, seed 20261130. Advance eight years.
2. Mark a Crop Tree in Rack 3 on its far side, more than 25 m from Rack 1 (tree `MA-C-0056` in my run).
3. Start a marking walk in Rack 1, walk east to about x = 43 m and raise the tablet.
4. Open Work Plan, then Inspect and "Wider view".

**Cause.** `RackMaps.CompleteWalk` lists every rack but fills it only with trees inside the 25 m limit. The tablet offers "All racks" when the number of listed racks equals the number in the woodland. That test used to mean "every rack is fully known". It is now true in every ordinary woodland. The top bar, tablet counts and Work Plan page use the same partial list.

**Why it matters.** The player is told something untrue about their own work plan, and the map does not match the overhead view it is meant to match. No draft data is at risk. The new three- and four-rack tests check the rack's outline, label and seedlings but not its counts or map, so they pass with this fault.

**Suggested repair.** Either:

- fill the map and counts from the neighbour reading, which already contains every tree and mark in that rack; or
- keep a "fully known" flag for each rack. Use it for "All racks", and say that marks are not fully shown in a partial rack.

Trees added to the map only would also need to be excluded from pins, because they have no trunk in the walk. Add a test with a mark beyond the limit.

**Scope.** Both Scenario One woodlands have two 20 m racks, which always fit inside the limit, so they are not affected. If the owner accepts this for larger custom woodlands, R1 becomes a known limitation and I have no other blocking finding.

## Notes (not blocking)

- **R2. Bottom bar still suggests spraying a look-only tree.** With a can in hand and a tree in another rack under the aim, the bar says "Look only" but also "Left-click to spray · Right-click to clear". Spraying is refused with a clear message.
- **R3. The 25 m tree limit is now easier to notice.** Far racks show seedlings and shrubs but no mature trees, so they look clear-felled. In Rack 6 the Crop Lens is on with no rings and no explanation. The limit is older than this work and is acceptable for the 3D view if it is a known limitation. It is not acceptable as a source for counts and "All racks", which is R1.

**Irregular racks.** The builder tested these only with fixtures. I changed the host's replies on the way to the player to give two racks a sloping shared edge. The label was right at all four places I checked, including where the two outlines overlap. The tablet still frames the rack as a rectangle. That is a minor limitation.

## What I exercised

I made 23 launches of the repaired player, plus one of the previous player for comparison, with real key and mouse input. All of them returned and unlocked with exit code 0 and no exceptions. Every walk meant to leave the draft alone did so.

| Area | Size | Result |
| --- | --- | --- |
| Three racks from Rack 3, west to Rack 1 and back, both lenses and tablet in each | 720p | Correct |
| Three racks from Rack 2, look only, both ways | 1080p | Correct |
| Four 10 m racks from Rack 4, to Rack 1 and back | 1080p | Correct |
| Three racks in 50 m, so the edges do not fall on the ground grid | 720p | Correct |
| Six 15 m racks, walking to Rack 6 | 720p | Label and seedlings correct; R1 |
| Marks in far racks, Work Plan and wider view | both | R1 |
| One neighbour reading fails, the next one works | both | Notice in Rack 2 only; Rack 3 has rings and seedlings |
| Neighbour replies with broken outlines | 720p | Walk opens, labels correct, both racks' extra data skipped, clean return |
| Year 4 from Rack 1, and from Rack 2: two return crossings, F10 from the other rack, then a second launch in that rack | 1080p and 720p | Label, card and tablet agree; lenses start off; no writes |
| Small steps on the shared edge, then attempted marks in the other rack | 1080p | One label change, no writes |
| Inspector on an unmarked tree and a Crop Tree in the other rack, all three cans, then a home tree | 720p | No writes; paint offered again at home |
| Painting a Rack 1 tree while standing in Rack 2, then undo | 720p | Accepted and undone; no false notice in the captured frames |
| Lens, mark, undo, clear and rival group checks | 720p | All 16 passed |
| Pin set, replace, drag, clear, arrive, cross and new walk on a look-only walk | 720p | All 18 passed |

The last two rows and the edge check reused the first review's scripts. The other routes are new.

Three failures came from my scripts. Two attempts to find a tree close to the rack edge used too narrow a search. One six-rack walk stopped early on a time limit. All passed after correction. On the previous player, the "Rack 3" label check failed as expected, because that is F1.

## Code, tests and scope

- The repair changes only the prototype's walk code, its tests and the handoff folder. Nothing outside `Docs` differs between the code commit and the reviewed commit.
- `git diff --check` is clean, and every repair commit carries an `Executed-By` trailer. I found no personal names, account handles or absolute host paths in the added text.
- No forestry calculation was added to Unity. Extra readings are read only, and marking is still limited to the starting rack.
- The new partial-rack tests are recorded failing before the repair for the right reason. Their gap is R1.

## Relied on, not repeated

The records for 884 EditMode tests, 4 PlayMode tests, the build with 0 errors, 15 builder walks and the tablet fit checks, all on the exact code commit. I also relied on the builder's timings, seedling counts and eight-rack opening.

## Limitations

- Linux only, on a private nested display. Windows was not tested.
- The guided first lesson was not walked again from start to finish. I relied on the first review and the builder's records.
- The sloping edge was made by altering replies, not by a real irregular woodland.
- Only pure Sitka woodlands were walked.

INTEGRATION DECISION: NEEDS CHANGES
