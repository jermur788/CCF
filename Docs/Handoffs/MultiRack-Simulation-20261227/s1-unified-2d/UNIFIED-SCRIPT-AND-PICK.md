# Scenario 1 · Unified script and interface decisions

27 December 2026 · Phase 2 · Decisions for the two implementation branches

The brief fixes the order of the four stages and the quiet Field Lens. This note resolves choices left open in the two [Astra](AUDIT-ASTRA.md) and [Opus](AUDIT-OPUS.md) audits. It is the common lesson for the Woodland Map and the walks. The examples below are game observations. All tree measurements, eligibility, competitor rankings, prices, forestry thresholds and changes over time come from the engine.

| Input | Commit |
| --- | --- |
| 2D and 2.5D | `6e384710b52ad6c2fbfb4bd8a9439b51290304a3` |
| Unity | `7f4ba6da4e75179eeb675ddecd1739698b107ebd` |
| [Three standalone mockups](../../../Design/s1-ui-mockups-20261227/index.html) | `598e529eb3b35bcec6db327fca6365703c9ac825` |

## What we took from each audit

Both auditors found five active stages, conflicting completion rules between the map and the walks, a compulsory second thinning, a redundant map exercise and a scripted finish that could reward unnecessary cuts. They agree on naming the real controls, teaching judgement and revisiting actual decisions. Neither report is a runtime sign-off. Opus records partial coverage of a parked lesson and two supporting files. The Astra inventory and the live checks here supplement that coverage.

| Decision | Astra proposed | Opus proposed | Choice and reason |
| --- | --- | --- | --- |
| First walk | Separate observation, inspection and marking beats around the named examples | Six short beats with considerable freedom to substitute trees | Give the player time to look around. Keep R1-99 and white-ringed R1-122 as worked examples. Combine the explanations and let the player choose the rival. There is no prescribed removal ID. Respect valid alternatives already marked and recover when an example is unavailable. |
| First and second halves | A deliberate finish for each half with real practice evidence | A short return overview and a single Rack 1 check | Use the short overview. Finish each half once, with a genuine opportunity to inspect it. Counting one unrelated mark or making players exhaust a list would miss the lesson. |
| Rack 2 | Protect habitat, see Extend Treatment and recognise actual work | Offer leaving Rack 2 immediately as an equal first-pass route | The first pass teaches extension and the subsequent opening. Keep this route, allow adjustments and handle unavailable proposals by hand. At follow-up, leaving either or both racks alone is a valid outcome. |
| Eligible trees | Explain the separate batch-pruning operation when available | Use the two existing operations and add no approval button | Both are right. The live starter returned one eligible tree out of two in the reproduced case below. Queue pruning only by choice. Approval covers the entire plan, including any removals. |
| Year 4 | Walk, compare the same tree, allow no work, require an intentional decision | Short sequence with an explicit no-work choice | Combine these. Walk before comparing. Keep the choice even if the engine lists five rivals. Extend only from a usable sample. Scan both racks before the decision. |
| Planting | Teach a sheltered planting where feasible and handle earlier attempts, losses or unsuitable sites | Require a real planting in the ordinary lesson | Teach one or more sheltered oak or beech plantings in the standard flow. Do not prescribe both species or require a survivor. If planting is unavailable, inspect and revisit the patch. |
| Closing year | One independent cycle after establishment | Year 16 for a normal four-year rhythm | Use the next actual review. Year 16 is typical. There is no Year 50 gate or promise of a mature woodland by any date. Longer exploration belongs in free play. |
| Returns and progress | Explicit objectives, guarded returns and per-step migration | Shorter prompts and a readily available overhead alternative | Use the tested objective IDs below. Require a matching return where the desktop player is available. Preserve a clear map equivalent for unavailable 3D. A failed launch is never a successful walk. Retain earned access and migrate unfinished lessons. |

## Interface decision

**B · Split view for the Tree panel and B · Aligned table for Pending Tree Orders.** The offline HTML contains all three options. Choose a resolution, use 1:1 for actual size, and change the tree state to check the controls. Both panels are shown together for comparison. In play they remain separate tabs.

| Option | 1280 × 720, Tree / Plan widths | 1920 × 1080, Tree / Plan widths | What mattered |
| --- | --- | --- | --- |
| A · Stacked | 320 / 320 px | 380 / 380 px | Leaves the most map space. The second line of each competitor is crowded at 720p. Removing a pending order relies on a cross alone. |
| B · Split view | 444 / 438 px | 538 / 540 px | Each number maps to one row, distances line up, the four actions stay beside the identity and the last competitor remains visible. Every order names the rack, tree and removal action. |
| C · Field cards | 384 / 352 px | 462 / 426 px | Excellent comparison at the top. Alternating columns make the keyboard sequence harder to follow. A filtered list can conceal orders from the other rack during whole-plan approval. |

I checked all 24 combinations of option, resolution and tree state in Chromium, including five rivals and six orders in the Crop Tree example. All fit the preview and there were no page errors or external requests. Those are preview measurements. The playable UI has its own toolbar, footer, fonts, camera and tutorial. Allow for them when sizing the panel. Keep the minimap, navigation, active tree and tutorial reachable at 720p. Never shrink the forest or change visual quality to fit the panel.

Keep B's side-by-side header, aligned rival list and visible comparison. In **Then vs. Now** prioritise diameter and crown radius for the same tree and the two real years. Replace a less useful summary metric if needed. Leave detailed readings accessible. Keep all existing actions functional. The mockup numbers, Year 10, decorative bars, illustrative controls and shorter example labels are not game data. For orders, use one line per tree with an accessible Remove control, clear order type and tree ID. Keep additional detail available without squeezing labels into narrow columns. Preserve non-tree work, approval, cancellation, full-plan impact and execution. Do not hide pending work from another rack.

Use calm woodland colours for Advance Year until the tutorial highlights it. Keep committed marks bold, selected work distinct and suggestions softer, with a shape or line-weight cue as well as colour. Keep one high-quality visual tier throughout.

## How to read the script

Each row is one teaching moment. A walk may update a card in place as the player acts. Use the middle column as always-visible inline **Show me how** text. Only **Why does this matter?** can expand. Omit an empty explanation. Keep the guide visible beside the Inspector. Use the existing tool labels and the actual tree or year when a saved woodland differs from an example. No second welcome on return, extra confirmation of marks, compulsory trunk inspection on the map or extra rack navigation button.

**Briefing** — You’re taking over two racks of Sitka spruce. Most trees are much the same age. Choose some to grow on, keep others for wildlife and see what happens when you give their crowns more room. Later, look for places where younger trees could grow. Start in Rack 1.

### Stage 1 · First Thinning · Year 0 to Year 4

#### Act 1 · On foot in Rack 1

| What the player sees | Show me how | Why does this matter? |
| --- | --- | --- |
| Take a moment to look around. Follow a stem up to its crown. Look at where the branches meet. | Walk with WASD. Move the mouse to look around. | The stem tells you about timber quality. The crown shows how much room the tree has. |
| Find R1-99. Look at its straight stem and its upper crown. Keep it as your first Crop Tree. | Walk to the guide, aim and press E. Close the Inspector when ready. Press C and left-click the trunk to paint it blue. | A Crop Tree is one you choose to grow on for timber. Painting records your choice. Nothing is cut on this walk. |
| Which crowns press into R1-99? Choose one rival to remove. A second is possible if you think the crown needs more room. | Press F for the Field Lens. Face the marked tree from nearby. Select it to keep its rivals in view as you circle. Press X and left-click the rival you choose. | Giving a crown room by removing a competing neighbour is called releasing it. Stronger rings show closer competition. You decide which side needs space. |
| Find the white ring at R1-122. Look at the branches. Keep this tree for wildlife. | Aim and press E. Choose H and left-click to give it the white Habitat Tree mark. | Heavy branches and other unusual features can provide shelter. A Habitat Tree can be valuable even if its timber is poor. |
| Choose a Crop Tree of your own. Look for a promising stem and a strong crown. | Use F to look for an open place. Inspect a tree with E, then use C and left-click to keep it. Look up before choosing any rival. | Aim for roughly 5–7 m between Crop Trees at first thinning. At maturity the guide is about 10–12 m. Let the trees and the site guide you. |
| Choose one more. Which neighbours, if any, would you remove? | Stand near your choice and face it. Compare the crowns. Use X and left-click for a rival, or move on if there’s room already. | An amber suggestion is a place to look. You can choose a different tree. |
| See your work from above. Your draft will be waiting on the Woodland Map. | Lower the tablet if it’s up. Press Esc and choose Return to Woodland Map. | Seeing the same trees from above makes it easier to judge spacing. |

The full starter teaches three retained trees, one real linked release and habitat protection. Two assisted choices are the practice, with no quota of rivals for those choices. A recovered session must recognise equivalent earlier work. If a guide tree or rival is unavailable, explain what happened and use another eligible choice. Let the player correct a mistaken mark. Never demand clearing a good mark solely to continue.

#### Act 2 · Finish the first half on the Woodland Map

| What the player sees | Show me how | Why does this matter? |
| --- | --- | --- |
| Here are your marks from the walk. Find the trees you kept and the neighbours you chose to remove. | Look down with Overhead (T) if you like. Select a marked tree to see its crown and its rivals. | The plan is still a draft. You can change it before approval. |
| Finish the first half of Rack 1. Leave the shaded half for your next walk. | In Overlays, turn on Show Crop Candidates. With the map focused, use Tab to visit a tree. C keeps it. Use 1–5 to tick the rivals you want. Spacebar adds only those ticks to the draft. Choose I’ve finished the first half when ready. | Look for a spread of good crowns about 5–7 m apart. You can leave suggestions unused. |

Tab follows unmarked candidates when the overlay is on and candidates remain. On a marked Crop Tree, or once the candidates run out, it cycles marked Crop Trees. Shift+Tab goes back. Preserve ordinary keyboard access in fields, controls and dialogs. Never preselect a rival for removal, use another tree’s ticks or send orders on Tab, number keys alone or empty Spacebar.

#### Act 3 · Work independently in the second half

| What the player sees | Show me how | Why does this matter? |
| --- | --- | --- |
| Walk the other half of Rack 1. Decide where to keep a Crop Tree, protect habitat or leave a group alone. | Choose Walk This Rack in 3D. Press T for the Field Tablet. Walk with WASD, check your position and use F to compare crowns up close. | Looking at both halves helps you avoid leaving a large gap or doing too much in one place. |
| Look across the second half once more. Have you kept what matters here? | Use E to inspect, C for Crop Tree, H for Habitat Tree or X for Fell. Left-click to mark. Esc lowers the tablet. Return to Woodland Map when ready. | Look for places that need no work as well as crowns that need space. |
| Look across Rack 1. Are you happy with the second half? | Review the draft, change anything you wish and choose I’ve finished the second half. | A decision to leave a group alone is worth recording too. |

No second count test, forced rival per tree or mandatory extra Habitat Tree. A cancelled walk leaves a retry. The explicit finish belongs to the reviewed half. Preserve the earlier habitat choice.

#### Act 4 · Extend to Rack 2, look up and allow time to pass

| What the player sees | Show me how | Why does this matter? |
| --- | --- | --- |
| Choose one or more Habitat Trees for Rack 2 before extending the thinning. | Select Rack 2 using the usual map controls. Open Overlays and choose Show Habitat Candidates. Select a tree and use H to keep it for wildlife. | Protecting it first keeps it in view when you judge the proposal. |
| Use your Rack 1 choices as a starting point for Rack 2. Check the trees to keep and the proposed removals. | Open Extend Treatment. Use Rack 1 as the source and Rack 2 as the target. Review the preview and choose Apply Marks & Stage Removals when ready. | Conditions can differ between racks. Adjust the draft to suit what you see. |
| Check the Work Plan for both racks. Look at the effect on the stand and remove any order you no longer want. | Open Work Plan with Shift+R. To approve all eligible Crop Trees for pruning, first choose Prune All Eligible Crop Trees. That adds optional pruning orders for review. | Pruning removes branches. A Fell order removes a tree. Both are work, and both belong in your review. |
| Ready for your first thinning? | Check every order. Choose Approve to lock the plan for both racks, then Execute to carry it out straight away. | Approval covers the whole plan. Nothing is cut until you execute it. |
| Take a short walk in Rack 2. Find a stump and look up. Which crowns have more space now? | With Rack 2 selected, choose Walk This Rack in 3D. This visit is for looking only. Return to Woodland Map when ready. | A view from beneath the canopy shows the opening your choices made. |
| Let the woodland grow to Year 4. | Beside Advance Year, open More time choices. Choose Skip to Review for Year 4 and confirm, or advance a year at a time. | The trees need time to respond. You’ll come back to the same crowns. |

Show the optional pruning sentence only when the command is available. If no trees qualify, say so or omit it. If Extend cannot propose usable work, explain the reason and allow a manual review. Preserve any genuine underlying protection or inspection requirement. No fixed Rack 2 tree is the answer. Count the actual first thinning and resolved orders before the post-work visit.

### Stage 2 · Follow-Up Thinning · Year 4 to Year 8

| What the player sees | Show me how | Why does this matter? |
| --- | --- | --- |
| Walk Rack 1 again. Look for an old stump and the crowns around it. Which branches have grown into the space? | Select Rack 1 and choose Walk This Rack in 3D. Use the tablet to find your earlier marks. | The stump shows where you made room. The crowns show how the trees used it. |
| Walk up to a blue-marked Crop Tree. Does it still have room? Check the others as you go. | Press F and face a marked tree from nearby. Use E to inspect it. Select it to follow its rivals while you look around the crown. | A tree that needed help four years ago may have enough light now. |
| Leave a free crown alone. Where a crown is crowded, choose one or two rivals if that would help. | Move on to leave a tree alone. For a removal, press X and left-click your chosen rival. | Removing a neighbour just because it has a ring can make an opening larger than you need. |
| Is there a genuine gap in your Crop Trees? You may keep one new Crop Tree there. Otherwise, leave the group as it is. | Check the spacing on T. Look for a suitable stem where the Field Lens suggests a gap. Use C and left-click only if you want to keep it. Return to Woodland Map. | Most of this visit is about trees you already chose. |
| Compare one of your Crop Trees in Then vs. Now. Has its stem thickened? Has its crown spread? | Select an earlier Crop Tree. Read the two years, diameter and crown radius side by side. Tab visits the next marked tree. | The stand average can hide what happened to a particular crown. |
| How much of that treatment belongs in Rack 2? | With new removals in Rack 1, open Extend Treatment, review the proposal for Rack 2 and apply only what makes sense. If there is no sample to extend, check Rack 2 yourself. | One rack may need attention while another can wait. |
| Scan both racks from above. Does anything stand out? | Check the protected trees, crowded patches and larger openings. Review any draft in Work Plan. | Looking across the whole stand can reveal a pattern you missed on foot. |
| Carry out the work you chose, or leave the woodland to grow. | If there is work, choose Approve and then Execute. With an empty plan, choose No work needed this time. | Leaving an uncrowded tree alone is good forestry. |
| Come back at Year 8. | Choose Skip to Review for Year 8 or advance one year at a time. | The next visit starts on the woodland floor. |

The walk is the teaching moment. Zero, one and two removals are legitimate decisions for each tree. A new Crop Tree is optional, at most one during this follow-up, and only in a genuine gap supported by engine evidence. No repeated quota after a return or reload. Preserve prior Crop Trees, habitat and draft safety. A finished walk without changes is valid.

**Comparison evidence.** Save the earlier readings while they are available. Match the same woodland, tree and year. The starter example R1-99 measured 26.2 cm with a 2.036 m crown radius before the sample work, then about 28.09 cm and 2.099 m at Year 4 in one disposable run. These figures are evidence, never defaults. Do not mix trees, estimate an earlier radius from diameter, use mock data or promise an increase. When history lacks an earlier reading, say “No earlier reading for this tree” and let the player choose one with a record or review the available evidence.

### Stage 3 · Regeneration and Underplanting · Year 8 onwards

| What the player sees | Show me how | Why does this matter? |
| --- | --- | --- |
| Walk to an opening in the canopy. Look down at the brighter ground, then under a nearby crown. | Choose a rack with a gap and Walk This Rack in 3D. This visit is for looking only. | Light can change over a few steps. |
| Can you see seedlings or low plants? Where would you look for the next generation? | Check the patch on the Field Tablet. Return to Woodland Map. | A gap may already have young trees. Other plants can compete for the same space. |
| Compare a bright patch with a shaded one. | Choose Regeneration (Shift+2), open Overlays and choose Light Guide. Use Inspect Cell to read the light, seedlings, bramble and bracken. | Light is only part of the picture. Check what is growing there already. |
| Try a sheltered planting in a suitable patch. Choose Sessile oak or European beech. | Choose Plant and a planting point. Select the species, tick Add 8-year shelter and choose Queue to Work Plan. You can try another patch too. | In this woodland model, oak needs a brighter place. Beech tolerates more shade. A shelter helps protect a young tree from browsing. |
| Check each planting and its shelter. | Review the Work Plan. Choose Approve and then Execute. Find the new planting in Regeneration. | A planting order becomes a young tree when the work is done. |
| Give the young trees a growing period, then come back. | Advance to the next four-year review. Select a sapling or open its record. Check height, shelter and browsing. Inspect the patch again. | A young tree can grow, struggle or die. All three outcomes tell you something about the place you chose. |

Use actual light, seedling and existing planting records. One appropriate sheltered planting is enough for the standard route. An existing planting or later shelter can count when supported by the records. Never force a third thinning, an extra species or a particular survival result. No suitable point means compare other patches or revisit at a later review.

### Stage 4 · Multi-Cycle Transformation Review

| What the player sees | Show me how | Why does this matter? |
| --- | --- | --- |
| Look back across the years. How has the whole woodland changed? | Open History. Compare the early and latest readings in Overview. Look at the years when you carried out work. | One year on its own can hide a longer change. |
| Are the trees becoming more varied in size or species? What is growing underneath? | In History, use Details and Woodland structure. Check the younger trees in Regeneration and the crowns across both racks. | Large trees and young growth tell different parts of the story. The 10–12 m guide is for maturity. Give the woodland time. |
| Make your own decision for the next cycle. Help a crowded crown, protect habitat, tend young growth or leave things alone. | Review the full Work Plan. Approve and Execute any work you choose. If it is empty, choose No work needed this time. | You can manage a woodland by waiting as well as by working. |
| Let one more cycle pass. What changed after your decision? | Advance to the next review. Compare the last two reviews in History. | Compare what happened with what you expected. |
| Take a last walk through a rack you remember. Look up, across the stems and down at the younger growth. What layers can you see? | Choose Walk This Rack in 3D. This is a look-only walk. Use the tablet to revisit a familiar place. Return to Woodland Map. | You can see how the woodland is changing and what still needs time. |
| The woodland is yours to manage. | Choose Finish Scenario 1 to continue in free play. Save your woodland if you’d like to come back. | Return when the woodland needs another look. |

Do not unlock free play for a new run until the closing visit or its explicit map equivalent and completion. Preserve existing free-play entry points outside the lesson. Never grade an independent cycle against a prescribed cut.

## Recovery and continuity

- Keep the lesson on the same woodland. Restore the exact prior 2D or 2.5D viewing angle, pan and zoom on walk return before any requested manual navigation. A return must not apply a default overhead view.
- On a map-only host, teach the same decision. Use Overhead, Select Tree and the Tree panel for the worked examples and independent choices. Use marked trees and competitors for follow-up, actual openings for the after-work look, Regeneration and Inspect Cell for the gap, and History plus the canopy for the final look. Name the map route plainly. A broken or cancelled launch should offer retry. Never report a visit that did not happen.
- Before a no-work decision or time jump check pending and approved work across all racks, including felling, pruning, planting, shelters and clearing. Never cancel orders, advance, approve or execute automatically. A changed plan invalidates stale confirmations. Reconcile interrupted steps against the current session, earlier and present work, the relevant rack, year, tree and walk.
- Keep the existing first four lesson identifiers where possible. Retire the separate fifth lesson everywhere it was active, including navigation, completion, replay and copy. A completed old course stays complete. Old Stage 4 alone did not finish the old course. Map it and unfinished Stage 5 to the last appropriate independent review or closing step. Preserve earned access without granting it for an unrelated partial record.
- For earlier records, use the migration table in section 9 of the Astra report. Match preserved marks and evidence to the next meaningful decision. Never replay a completed cut, duplicate planting, erase a previous baseline or discard a save because a card was renamed. Distinguish tutorial progress from a woodland continuation.
- Use the existing New Input System. In 3D keep F visible everywhere, with L only as an unadvertised alias if needed. No distant blue floor rings. Use trunk paint, a local white teaching cue for R1-122 and quiet amber hints for genuine gaps only. With the lens on, show the competitors of one nearby, roughly faced marked Crop Tree at about 4–5 m. Aim or select to hold that tree while circling. Fade or release on leaving, changing focus or turning the tool off. Keep the floor calm with the lens off.
- In the walk, T raises the tablet. Keep WASD movement. Allow an expanded map away from trunk selection. Esc lowers the tablet before it can open the pause menu. The E Inspector and guide must coexist without covering text or tools. Keep the start card clear of the lower-left tools.

## How the map and the walk agree

The current launcher accepts only two tutorial flags. An observation carrying either flag is rejected. Use the existing contract 2 registration, with `walkKind: "rack"` and the following objective IDs in the bridge request. Do not send an objective to the launcher. Each new objective contains only an ID and a short title. Keep all permissions with the existing server. A guide may restrict input further, never grant permission.

| Scene | Rack | Objective ID | Registered mode | Launcher tutorialStage |
| --- | --- | --- | --- | --- |
| First group | 1 | `s1-pocket` | mark | `pocket` |
| Second half | 1 | `s1-replicate` | mark | `replicate` |
| First opening after work | 2 | `s1-after-thinning` | observe | omit |
| Year 4 follow-up | 1 | `s1-follow-up` | mark | omit |
| Regeneration gap | live rack with a gap, default Rack 1 | `s1-gap` | observe | omit |
| Closing walk | player's current live rack | `s1-closing` | observe | omit |

Use the returned mode and current walk identity, including on resume. The launcher gets `observeOnly: true` on all three looking walks. Leave the existing flags for the first two marking walks only. In Unity read `objective.id` from the rack snapshot even for observation, without starting the old marking checklist. A missing, stale or refused registration must not manufacture a completed visit. A real, matching return with zero changes counts for observation or follow-up. Cancellation, expiry, blocked launch and wrong rack leave the choice to retry. Keep an honest map route where the desktop player cannot run. A normal free walk does not acquire a lesson from the year or rack alone.

I checked all four new IDs against the actual unmodified 2D host. Each registration, lock, snapshot and return succeeded. Each of the three observation walks rejected an attempted change with `WalkObserveOnly`. This was a transport check on a temporary starter, separate from the year-specific playthroughs required of both builders.

## Why a smaller Crop Tree can appear beside a larger tree

We reproduced a matching pair in the guided Year 0 starter, seed 20261130. The original observation gave diameters without tree IDs or a save, so this identifies a repeatable case, not the original session.

| Rack 1 tree | Engine reading | Result after the marks below |
| --- | --- | --- |
| R1-4 | 16.1 cm diameter, subdominant crown, straight Class A stem | Suggested to cover a gap |
| R1-11 | 24.3 cm diameter, dominant crown, Class B stem with a slight bend | No suggestion |
| R1-21 | 24.0 cm diameter, previously suggested | No longer offered after R1-15 is retained |
| R1-60 | 24.3 cm diameter, dominant, straight Class A stem | Still suggested elsewhere in Rack 1 |

**How to reproduce it.** Start the two-rack Scenario 1 woodland. Retain R1-99, propose R1-93 for felling and designate R1-122 for habitat. The map still offers R1-21 and neither member of the smaller pair. Retain R1-15 and inspect R1-4 and R1-11. Retaining R1-15 alone in a fresh calibration session also reproduces the pair. R1-26 alone is a second trigger.

**What the engine did.** At the start R1-21 covers R1-4 from 5.96 m away. Keeping R1-15 puts R1-21 inside the 5.5 m exclusion distance, at about 4.8 m. R1-4 fails the initial diameter and crown tests. The initial diameter threshold is 22.8 cm. On the second pass the engine looks for places with no retained tree or suggestion within 7 m. That pass considers form before crown class and diameter. R1-4 qualifies for the second pass, with no stronger clean, dominant or co-dominant stem within 3.2 m meeting the rule. The 24.3 cm neighbour has a slight bend, so it cannot displace R1-4 under that test. The engine promotes R1-4 third of 19 coverage additions. By the time it considers R1-11, R1-4 is only 2.29 m away and covers that spot. The engine reports form as the deciding factor.

These are game settings. An amber suggestion invites inspection. The player can prefer a different stem or leave the patch alone.

**Evidence.** The 2D base `6e384710b52ad6c2fbfb4bd8a9439b51290304a3` returned the same flags in the calibration comparison, the playable map's view and the Unity rack snapshot. On an untouched start, 56 of 246 living stems were suggested. The thinnest was R1-79 at 17.6 cm. No living starter tree measured exactly 16.0 cm. Under `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/`, see `Marteloscope.cs` (base pool), `CropCandidateSpacing.cs` (selection, stronger neighbours and fallback order) and `Calibration/CalibrationExplainer.cs` (promotion trace). No engine change is part of this decision.
