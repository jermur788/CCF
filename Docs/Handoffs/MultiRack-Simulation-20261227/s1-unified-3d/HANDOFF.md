# Scenario 1 guided rack walks · Phase 3B

This is a local implementation for independent review on `feat/unity-3d-s1-unified-and-fixes-20261227`. The coordinator owns publication and integration. The approved tablet base is `7f4ba6da4e75179eeb675ddecd1739698b107ebd`, the project context is `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e`, and the Phase 2 script SHA-256 is `1b586a859f22196a03af474c218288d1e3a859e4665ac202b149de767fffeaf0`.

## What to check

Use the host's registered rack walk. The snapshot supplies the objective ID, rack, year, mode, marks, competitive ranks, crop suggestions and regeneration. Only the first two marking visits use launcher tutorial stages. A stage flag alone gives no lesson. Ordinary visits stay free of the guide.

| Objective | Check in the player |
| --- | --- |
| `s1-pocket` | Look up or walk a few steps. Inspect R1-99 with E. The guide stays left and the Inspector opens right. M toggles only the explanation. Keep the tree with C and a click. Compare nearby rivals with F. Mark one with X or use the equipped orange can. A second is optional. Follow the white ring to R1-122 and use H. Choose two more Crop Trees. A linked release and habitat protection count on return. No rivals are required for the two practice choices. |
| `s1-replicate` | Use T and the dashed outline to explore the second half of Rack 1. F helps up close. The player chooses when to return. No mandatory tablet pick, count test or extra Habitat Tree. |
| `s1-after-thinning` | After execution in Rack 2, find the stump and look up. E works. Spray and undo must leave the draft unchanged. |
| `s1-follow-up` | At Year 4 in Rack 1, check earlier crowns, keeping the previous Crop Trees and habitat. Try returning unchanged, choosing one or two ranked rivals and retaining one optional new suggestion. A second addition is refused, including on re-entry. |
| `s1-gap` | At Year 8 follow the bright patch on the registered rack. Approach and look down to compare a nearby cell with less light. The figures are modelled light indices. Plant claims use represented bands and recorded ground vegetation. |
| `s1-closing` | Revisit the current rack. Look up, across and down near recorded young growth or an available landmark. Return without edits. |

Look-only registrations cannot write. The guide chooses positions and prompts, never progress on the map. A missing light reading or stump is described as missing. Spacing advice is about 5–7 m at first thinning and 10–12 m at maturity. The host supplies a spacing-filtered Crop Candidate flag, with no separate gap flag. Unity uses only current unmarked suggestions for the optional addition. Earlier marks are remembered locally for the same woodland session, rack, objective and source. A new source or cleared preferences cannot reconstruct earlier decisions from the snapshot alone.

F starts off. It also works on look-only walks, which show competitors without offering new marks. Face a marked Crop Tree from within 5 m. Aim or select it to hold one group while looking up or circling. Move beyond 5.6 m, change focus or switch off to clear it. The white habitat example is independent. A nearby amber suggestion is optional. Moss uses the existing floor material and vertex colours in live racks, with no new geometry, package, scene, prefab, engine rule or save format.

With T raised, walk with WASD, pan with arrows or drag, and zoom with the wheel. Click Full screen or use B, restore, rotate with G and press Esc. The first Esc lowers the tablet without pausing. Try both Inspector and Work Plan tabs. F10 returns directly. Esc on foot closes an inspection or list before the pause menu.

## Bounded repair after independent review

Reviewed build L97 at `bd002db7863b2cd8234872c5615024d215810777` received NEEDS CHANGES in review `45073074a5a2866fcee3984d55a2c7f1a33da27e`. The builder reproduced the stuck group on L97 at 720p. R1-99 stayed held at a 172.4° angle while inspecting R1-83. The original probe clicked after E, so the repair check acquires a fresh lock before each action.

| Finding | Required result on the repaired player |
| --- | --- |
| F1 | Passing an unrelated trunk keeps the group. E or an empty-handed click on that trunk releases it. Facing the old crop behind the trunk cannot immediately restore the preview. Direct aim or selection can restore it. A ranked rival stays in the comparison. |
| F2 | Approve locks the whole plan. Only Execute cuts. Check the marking footer beside the open Inspector and explanation. |
| F3 | Compare the new Crop Tree’s rivals in the Lens, Inspector or list. Only earlier crowns qualify for removals in this walk. Refusal of R1-94 when listed only for new R1-90 is expected. The original probe’s informational acceptance check has the opposite expectation. A rival shared with an earlier crown remains eligible under that crown’s usual limits. |
| F4 | A held group softens from 4.5 m to zero at 5.6 m. A facing preview fades by 5 m. The single ring mesh tags the white teaching cue separately so distance to a Crop Tree cannot dim it. Opt-in frame diagnostics record distance and opacity sent to the material. |

The probe results for the repaired SHA belong in its `repair` directory under the same evidence root as the ordinary walks. The external builder probe uses independent focus actions, records the refusal and checks distance samples. No change to forestry calculations, saved woodland records, the 2D host or the independent review.

## Verification and reproduction

Use Unity 6000.6.0f1 with URP 17.6.0 on the verification host. From this clean checkout the external evidence store is located as follows.

```bash
root=$(dirname "$(realpath "$(git rev-parse --git-common-dir)")")
out="$root/Verification/s1-unified-20261227/3d"
sha=$(git rev-parse HEAD)
tools="$out/tools"
ls "$out/$sha"
```

The SHA directory holds aggregate test and build reports, the scope and privacy audits and player captures in `final/1280x720` and `final/1920x1080`. Use `verified.json` for the individual accepted run paths if a repeat was needed. The matching Linux executable is in `builds/CCF-S1-20261227-L*-<first seven SHA characters>-Linux-x64/CCF.x86_64`. The build identity must match all 40 characters. Run one gate at a time with the shared Editor lock, no running Editor or player, the verified art pack and at least 15 GiB free on each drive. Inspect the external scripts first. Reuse an existing matching build for player rechecks. Use a fresh tag for captures.

```bash
bash "$tools/run-gate" broad broad
bash "$tools/run-gate" play play
# Only for a fresh build, with an unused sequence during the authorised window
bash "$tools/build" L98
for size in 1280x720 1920x1080; do
    bash "$tools/repair-display" "$size" repair-recheck focus rules recover
    bash "$tools/display" "$size" recheck pocket replicate after-thinning follow-up gap gap-first closing free
done
bash "$tools/audit"
python3 -IB "$tools/verified.py" recheck
python3 -IB "$tools/private.py"
```

The test-only assembly uses reflection to exercise the predefined Unity assembly. No test startup is shipped. The display harness uses a private Xephyr display and disposable data against the prebuilt Phase 2 Release host. It checks walk identity, input, proposal outcomes, return and unlock. Screenshots include `pocket-inspector`, `pocket-ranked`, `pocket-moss`, `pocket-away`, `replicate-tablet`, `replicate-expanded`, `after-thinning-stump`, `after-thinning-look-lens`, `follow-up-existing`, `gap-ground-reading` and `closing-floor`. Frame samples include capture overhead and are local observations.

The base passed 430 focused EditMode cases. An intermediate candidate passed 535 focused EditMode and three PlayMode cases. Live testing found a glass edge under the bezel and an unwanted map reset on resizing. The final code moves the displayed glass and click plane together and preserves the map view. One intermediate 1080p run lost host confirmation. Its repeat returned and unlocked. Consult the exact-commit reports before accepting the branch.

The build wrapper uses the repository builder. It prevents the optional identity scan from opening licence XML and excludes the isolated generic words CCF and agent from Git name fragments. The full identity and project, account and path checks remain. Four optional URP post-processing warnings matched the earlier player logs and are counted separately from exceptions. Earlier interrupted build output was discarded. No protected reference stand, 2D project or shared configuration is changed. The new 2D UI and integration branch still need coordinated testing.
