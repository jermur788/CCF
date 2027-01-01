# Review: Scenario 1 guided walk cards

**Verdict: CHANGES REQUIRED.** Two blocking findings, both small.

Candidate `c4afa4c2cbfaa6a06d54f12cb8b8a39c2dc9b00f`, base `5e1b44383a7a8941772a822bbc9ed22fa5148486`. The player was built from `cf86bee302cb838d118be5586aaa3781d1000e39`; the only later change is HANDOFF.md.

The approved wording is exact on all four cards, and no other card's wording changed. The problems are in what else the change hides or covers.

## Blocking findings

### B1 (Medium): the starter tree's inspection note can no longer be opened

`Assets/ForestPrototype/Bridge/RackHudState.cs:119` and `:257`, `Assets/ForestPrototype/Bridge/RackWalkHud.cs:494`

- **Steps:** start the walk, press Enter, walk to R1-99, press E, press M.
- **Base player:** M opens "Why it is a strong Crop Tree", with three points: straight trunk, Class A, Dominant.
- **Candidate player:** there is no M row and M does nothing. The note is still built but never shown.
- **Cause:** `CanExplain` turns explanations off by step name. That removes the card's own line, as asked, but also the separate inspection note that shares the M row. The starter note exists only during these steps, so it is now unreachable anywhere.
- **Same cause:** during FirstInspect, FirstCrop and Review, inspecting a tree outside the starting rack no longer offers "You can only mark trees in Rack 1, where you started." This case was read in code, not played.
- **Why it blocks:** the owner asked only for the card's line to go. This removes other teaching text, and the handoff does not mention it.
- **Tests:** they cover it the wrong way round. `RackFirstWalkTests.cs:1870` checks that the note exists, then the new lines `:1871-1874` require its button to be hidden and M to be refused.

**Suggested fix:** show the M row and accept M whenever there is text to show, instead of listing steps. With no text, M must stay inert; otherwise it would hide the card's drawing. Test both cases: no M row on the plain card, and the note opening with the starter inspected. If the owner prefers to lose the note, record that decision instead.

### B2 (Medium): the centred introduction overlaps other HUD pieces

`Assets/ForestPrototype/Bridge/RackWalkHud.cs:356` (tree readout), `:341-347` (held can), `:383-385` (only the reticle is hidden)

- **Readout:** on the introduction, press R once or twice. The aimed-tree readout is drawn over the card and hides parts of three lines of the body. Seen at 1280 × 720 in both alternative HUD modes and at 1920 × 1080 in the first. A tree is already in reach at the start, so no walking is needed.
- **Held can:** in the default HUD, press C. The card covers the top of the can and hand. Seen at 1920 × 1080. Scrolling selects a can through the same code.
- **Base:** the card sat at the top right, clear of the readout.
- **Why it blocks:** the approved text says this card overlaps no other HUD piece, and R, C and Scroll are all advertised on screen at that moment.
- **Tests:** `RackTabletFitTests.cs` checks the introduction only in the default HUD, with no can in hand, and never compares it with the readout.

**Suggested fix:** hide the readout and the can while the introduction shows, as is already done for the reticle. Extend the fit test to all three HUD modes and a held can.

## Checked and sound

- **Default HUD, introduction:** centred at both sizes, clear of the compass and controls. At 1280 × 720 it also clears the raised tablet, the inspector and the minimap. M does nothing. There is no empty row.
- **After Enter:** the card returns to the top right and the reticle comes back, at both sizes. No gap where the explanation was. O, the tablet and pausing behave normally.
- **Pausing or raising the tablet during the introduction:** both work, and the introduction returns afterwards still waiting for Enter. Enter does not dismiss it while the tablet is up, as on the base.
- **OwnCrop:** scroll up gives blue, white, orange, blue; scroll down goes back to orange, at both sizes. M opens and closes the new shorter line (seen at 1920 × 1080).
- **Later walks:** a walk started with R1-99 already marked opened at the next step, with no introduction. The introduction shows only on the first guided walk with no marks yet, and that rule is unchanged.
- **Planting and other walks:** P does nothing during the introduction. Planting is limited to free walks. Field visit cards use none of the four steps. These points come from code and the existing tests, apart from the P key.
- **Warning line:** unchanged in code and covered by the existing tests.

## Edited tests

Apart from B1 and the gap in B2, no check was weakened. The guide panel test now also requires the M row to be absent where a card has no explanation. The PlayMode inspector layout test moved from the introduction to OwnCrop because it needs a card with an explanation, which is reasonable.

## Check results

| Check | Result |
| --- | --- |
| Compile, Unity 6000.6.0f1 | 0 errors |
| Warnings, three assemblies | 272 on base, 272 on candidate, identical lists |
| EditMode, the handoff's 12 test classes | 509 passed, 0 failed, 0 skipped |
| PlayMode, full set | 20 passed, 0 failed, 0 skipped |
| Player package | `CCF-S1-20270101-L01-cf86bee`; all 187 files match the manifest; whole-package digest matches the handoff before and after my runs |
| Player.log | 8 completed candidate runs and 2 base runs, 0 exceptions |
| File limits | no change to Packages, ProjectSettings, scenes, prefabs, `.meta` files or Tools |
| Privacy | no personal names, account handles or absolute host paths in the diff |

EditMode ran with automatic competitor display off, as in the handoff. Unity's known incidental material change was restored. Tests ran in the existing warm Unity worktree, which was returned to its own branch. The builder's captures were viewed for the introduction at both sizes, first tree and OwnCrop at 720, and Review at 1080.

Two 1920 × 1080 launches timed out while other work had the machine heavily loaded. The same run passed once the load dropped.

## Not tested

FirstCrop onwards as one continuous playthrough, my own capture of Review, the tablet and inspector over the introduction at 1920 × 1080, other aspect ratios, a physical mouse, Windows, the launcher, save and load, performance, and EditMode classes outside the 12 listed.
