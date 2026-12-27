# AUDIT-OPUS: Scenario 1 tutorial, Stages 1–4 (2D/2.5D and 3D)

**Auditor:** Claude Opus 5.6, effort high, standard speed, independent and read-only. The other auditor's report was not read.

| Source | Ref | Context commit |
|---|---|---|
| 2D | `6e384710b52ad6c2fbfb4bd8a9439b51290304a3` | `3049c4cbc3661005c29057d7b54c136ed4a8d854` |
| 3D | `7f4ba6da4e75179eeb675ddecd1739698b107ebd` | `6e265fd22071f04aefbdf4fe0df4e9a2a7f2b18e` |

**Method:** all source was read from Git objects at these refs. No tests, builds, Unity, browser or server were run, so every behaviour statement is a source reading, not a runtime check.

**Labels:** **[E]** evidence in source. **[I]** inferred from source, not run. **[P]** proposal.

**Path shorthand:**
- `T/` = `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/`
- `M/` = `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`
- `B/` = `Assets/ForestPrototype/Bridge/`

---

## 1. Verdict

Stage 1 has the right parts but teaches some of them twice. Stages 2–4 do not yet match the locked design:
- They have no guided 3D walks.
- They force cuts that their own text says are optional.
- The scenario still has five stages over 50 years.

The locked design looks achievable inside the edit fence. The page server already accepts new walk objectives, so the server and launcher need no change (section 7).

### Top findings, most important first

| # | Finding | Basis |
|---|---|---|
| 1 | **Stages 2–4 have no guided 3D walk.** A Stage 2–4 marking walk opens as free marking: "There is no tutorial goal on this walk". | [E] `T/runner.js:2212-2219`, `M/walk.js:10-16`, `B/RackCoach.cs` `RackStep.Free` |
| 2 | **Leaving trees alone is praised but blocked.** Stage 2 needs at least two fells and an executed fell. Stage 4 needs an executed fell and an oak. | [E] `T/lessons/01-reading-releasing.js:64`, `T/curriculum.js:121`, `wave3` and `plant-oak` in `T/lessons/02-next-generation.js` |
| 3 | **There are five stages, not four.** The last lesson in the list decides completion, so removing Stage 5 needs a progress migration. | [E] `T/curriculum.js:18-19, 43-51, 103-104, 210` |
| 4 | **The Habitat lesson has one right answer.** 2D and 3D accept only R1-122, though a general "any Habitat Tree in this rack" check exists. | [E] `T/checks.js:575-578`, `B/RackHalf.cs`, `B/RackFirstWalk.cs:112-114` |
| 5 | **2D repeats the opening 3D walk.** R1-99, its rival and R1-122 are taught again, plus "Check my marks" and its pins. | [E] steps `check-marks`, `crop`, `mark`, `habitat` |
| 6 | **Mature spacing is missing from 2D.** 3D gives both 5–7 m and 10–12 m. 2D gives only 5–7 m. | [E] `B/RackCoach.cs:57-59`, `T/lessons/01-reading-releasing.js:121, 233, 263, 272` |
| 7 | **The first Stage 3 card asks for work it never checks.** It says "Open History, then carry out the third thinning", but Continue passes with neither done. | [E] step `compare1` |
| 8 | **A returned walk can skip the player's own decision.** One new second-half mark completes `walk-mark` before "I've finished the second half" is pressed. | [E] `T/runner.js:1478-1496` |
| 9 | **The 3D controls differ from the locked target.** This covers the Lens key, ground rings, Inspector, tablet and Esc (section 4). | [E] |
| 10 | **A wrong-year warning can appear.** Any step called `advance1` warns about "Year 4", including Stage 4 (Year 16) and Stage 5 (Year 36). | [E] `T/runner.js:1110-1112` |

---

## 2. Step map today

### 2D/2.5D

| Stage | Steps in order (R = read-only Continue) | Notes |
|---|---|---|
| Welcome | One-time "Welcome to the Woodland Map" card | `T/runner.js:1260-1384`, `T/curriculum.js:187-194` |
| **1** `01-reading-releasing` | `look-around` R, `overhead-view` R, `stand-metrics` R, `check-marks` R, `crop`, `mark`, `habitat`, `rack1-framework`, `walk-mark`, `overhead-scan` R, `draft-review` R, `rack2-habitat`, `rack2-thinning`, `thinning-execute`, `rack2-walk` R, `advance1`, `growthResponse` R | `T/lessons/01-reading-releasing.js:137-437` |
| **2** `s1-02-second-thinning` | `review` R, `competitors`, `wave2`, `execute`, `advance2` | Same file, 461-557. No 3D step |
| **3** `02-bringing-on-next-generation` | `compare1` R, `regen-lens` R, `inspect-gap` R, `choose-planting`, `review-plant-plan`, `advance-regen`, `inspect-young-trees` R, `chapter2-complete` R | `T/lessons/02-next-generation.js:51-168`. No 3D step |
| **4** `s1-04-expanding-light` | `cycle-rhythm` R, `wave3`, `plant-oak`, `execute-oak`, `advance1`, `quiet-review` R, `advance2`, `finalReview` | Same file, 172-281. Years 12–24 |
| **5** `s1-05-fifty-year-woodland` | `long-view`, `advance1`, `understorey`, `finalReview`, `historyOpen`, `compare-0-50` | Same file, 285-366. Years 24–50. Outside the locked design |

**Conditional cards [E]:**
- `walk-mark` has `afterWalk`, `overhead` and `whenPlanApproved` variants.
- `rack2-thinning` has `whenNoSample`, four `whenExtend` variants and `whenPlanApproved`.
- `thinning-execute` has two `whenRack2Dropped…` variants.
- `rack2-walk` has an `overhead` variant.

**Mostly passed over after a full opening walk [I]:** `crop`, `mark` and `habitat`. `T/runner.js:340-344` copies the opening baseline into `crop`, so they should complete themselves. They stay live in browser-only play and after a cancelled walk.

### 3D

| Walk | Steps | Source |
|---|---|---|
| Opening | FirstInspect → FirstCrop → FirstRival → HabitatInspect → HabitatMark → (OwnCrop → OwnRival) ×2 → Review | `B/RackFirstWalk.cs`, `B/RackCoach.cs` `FirstText` |
| Second half | Tablet → TabletInspect → HalfCrop / HalfRival / HalfFix / HalfHabitat → Review | `B/RackHudState.cs:161-177`, `B/RackHalf.cs` |
| Look-only | Explore → **Inspect (compulsory)** → Return | `B/RackHudState.cs:150`, `B/RackCoach.cs` |
| Rack 2 after thinning | Same as look-only | `B/RackSession.cs:430-439` |
| Any other Scenario 1 walk | Free marking | `RackStep.Free` |

### Unreachable, fallback-only or leftover

| Item | Status |
|---|---|
| "Explore the Stand" welcome, `Assets/ForestPrototype/UI/StandaloneSessionMenu.Welcome.cs:14-18` | [I] Not reached from the current page, which always sends walk kind `rack` |
| Generic `Crop` / `Competitors` / `Habitat` 3D copy | [E] Used only when there is no suggested tree to guide to |
| `Assets/ForestPrototype/UI/ScenarioOneOnboardingCopy.cs` and the older `ScenarioOneManager` flow | [I] Legacy Unity-only tutorial. Found by search, not read in full |
| Runner features `ringLegend`, `holdInspection`, `rack1Draft`, `rack1Release`, `rack1CropsReleased` | [E] Unused by Scenario 1 data. Scenario 2 was not checked, so do not delete them on this evidence |
| Header comment in `B/RackHalf.cs:4-14` | [E] Describes a completion gate that 2D no longer has |

---

## 3. Critique

### Logic and contradictions

1. **2D and 3D disagree on when the second half is finished [E].** 2D lets the player finish with any number of marks. 3D `Complete` still wants:
   - a new Crop Tree with a rival;
   - a rival for every older Crop Tree;
   - R1-122 kept.

   The 3D guide therefore keeps correcting a player whose plan 2D would accept.
2. **"Has no competitor marked" is treated as a fault [E].** The `draft-review` card also tells the player to check that each Crop Tree has one or two competitors marked. A Crop Tree with open space around it should pass with none.
3. **The walk objective says less than the walk [E].** The objective title names R1-99, R1-93 and R1-122 (`T/lessons/01-reading-releasing.js:60`). The walk also asks for two solo Crop Trees, so the server's "complete" flag turns true early (`B/RackFirstWalk.cs:11-13`).
4. **Extend Treatment depends on Rack 1 [E].** It needs a Rack 1 felling this year as its sample. In Stage 2, a player who rightly cuts nothing in Rack 1 cannot use it, so the script needs a by-hand or leave-alone path.
5. **Then vs. Now is missing from Stage 2 [E].** It needs `thenNowFrom` or a capture step (`T/runner.js:681-683`), and Stages 2 and 4 have neither. Crown radius is hidden inside the "All readings" fold (`T/runner.js:715-756`).
6. **The Habitat save message is inconsistent [E].** The 3D help says Habitat marks last only for the session. `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs:149` says Save v3 stores them. Check this and correct the help text.

### Wording

- One idea has several names: rival/competitor, Fell plan/Work Plan, and Avg diameter/Average DBH/Mean DBH. **[P]** Use **rival**, **Work Plan** and **average diameter (DBH)** in the lesson. Explain once that the panel says "competitors".
- "The untinted half" means nothing without the map. **[P]** Say "the first half, shown without a tint".
- `CCFSimulator.exe` appears in player messages (`M/walk.js`), which is wrong on Linux. **[P]** Say "the desktop app".
- **"Approve all eligible Crop Trees" does not exist [E].** Similar real controls are:
  - **Prune All Eligible Crop Trees** in the Work Plan (`M/multi.html:1200-1205`), which orders pruning;
  - **Apply Marks & Stage Removals** in Extend;
  - **Approve**, which approves the whole Work Plan.

  The script uses the real names.

### Pacing

- The welcome card and four read cards come before any 2D work.
- `inspect-gap` puts five numbers for two species on one card.
- `overhead-scan` and `draft-review` are two stops for one check.
- "Show me how" is a button that also opens panes, changes lens and hides text (`T/runner.js:526-550, 1153-1161`). "About this lesson" is a second collapsible (`T/runner.js:1065`).

### Legacy leftovers to retire

| Leftover | Where |
|---|---|
| Check my marks and pins | Step `check-marks`; `T/curriculum.js:154-167`; `T/runner.js:445-512, 1193-1201`; `M/walk.js:51-65, 202-211`; 3D echoes at `B/RackCoach.cs:161, 280` |
| "Go to Rack 2" | `T/lessons/01-reading-releasing.js:310, 404-417`; `T/runner.js:1136-1140, 1629` |
| Compulsory "Inspect a tree" on look-only walks | `B/RackHudState.cs:150` |
| Third thinning inside Stage 3 | Step `compare1` |
| Stage 5 and "Five stages over 50 years" | `T/curriculum.js:210` and the Stage 5 lesson |

---

## 4. Controls and colours

### 3D: today against the locked target

| Control | Today [E] | Target | Work needed [P] |
|---|---|---|---|
| Field Lens | **L** cycles Off → Crop → Habitat. Locked in opening parts 1–2 | **F**, with L hidden and optional | Add F and update all copy. F's old harvest action is already off in walks: `Assets/ForestPrototype/ForestPlayer.cs:387-395` clears it and `WalkTheStand.Active` is always true. F also withdraws wood at a wood store (`ForestWoodStorage.cs:81`); check that none is in the rack scene |
| Marked Crop Trees | Permanent blue ground ring (`B/RackStand.cs:288`) | No permanent blue ground ring | Show the choice as paint on the trunk. Rewrite copy that teaches from overlapping ground rings |
| Habitat ring | Every marked Habitat Tree has a ring (`B/RackStand.cs:289`) | White ring for R1-122 | Keep it for the lesson. Decide whether later Habitat rings stay |
| Rival rings | Stay for the Crop Tree being released. No facing rule | One marked Crop Tree, roughly faced, within 4–5 m, with soft-lock | New selection rule. The list opens from up to 25 m today |
| Candidate rings | Amber, tied to lens and step | Subtle amber in real gaps | Reduce strength. Use only candidates the engine sends |
| Inspector | **E** hides the guide (`B/RackWalkHud.cs:386-390`) | Both visible | Layout change |
| Tablet | **T**. WASD pans until Tab is pressed. Expanded by default. Esc pauses (`B/RackStand.cs:794-799`) | WASD walks, expand when not selecting, Esc lowers | Input order change |

### Keys that change meaning between views [E]

| Key | 2D/2.5D | 3D |
|---|---|---|
| E | Next rack | Inspect |
| Q | Previous rack | Canopy-gap preview |
| T | Overhead | Field Tablet |
| X | See-through crowns | Fell can |
| R | Reset view | HUD |
| Tab | Step through trees | Free cursor |
| Right-click | Mark Crop Tree | Clear mark |
| Undo | Z | U or Backspace |

**[P]** Do not remap 2D. Name the view whenever a key is given.

### Tab, 1–5 and Spacebar

- **Tab today [E]:** with candidate rings on, it visits unmarked candidates only. With rings off, it visits marked Crop Trees. It never moves from one list to the other (`M/candidate-cycling.js:262-312`).
- **Tab proposal [P]:** when the unmarked Crop candidates run out, continue to marked Crop Trees and announce the change.
- **Marking keys [E]:** 1–5 tick rivals and Spacebar adds the ticked rivals to the Work Plan. No key approves or executes. These keys are 2D only and should stay that way.

### Colours that differ [E]

| Mark | 2D and tablet | 3D |
|---|---|---|
| Crop Tree | Gold | Blue |
| Habitat Tree | Green | White |
| Rivals | Red to yellow | Crimson to pale red |

**[P]** Keep the colours and explain them once, on the first 2D card after the walk.

---

## 5. Completion gates

| Beat | Today [E] | Proposed [P] |
|---|---|---|
| Habitat Tree, Rack 1 | R1-122 only | Any Rack 1 Habitat Tree. R1-122 is the worked example |
| First half | Player confirms | Keep |
| Second half | One new 3D mark completes it | Always wait for **I've finished the second half** |
| Rack 2, Stage 1 | At least one Rack 2 fell | Keep, plus a **Leave Rack 2 for now** choice |
| Stage 2 rivals and thinning | One rival view, at least two fells, one executed fell | Player confirms each rack. Zero is valid |
| Stage 2 execute | A fell must be executed | Plan executed, **or** Work Plan empty and **No work needed this time** pressed |
| Stage 3 planting | Any broadleaf queued, then planted | Keep |
| Stage 4 cycle | Fell and oak required | Any executed work, or **No work needed this time** |
| 3D walks in Stages 2–4 | None | Never block. Returned, cancelled and browser-only play all allow Continue |

The confirm button already exists as `confirmWhenReady`, `confirmLabel` and `confirmNoneNote` on `rack1-framework`, so no new kind of gate is needed.

---

## 6. Save, resume, cancellation and fallback

### How it works today [E]

- Progress is in local storage under `ccf.multi.tutorial.v1`, schema version 1, separate from saved woodlands (`T/persistence.js`).
- Unknown step ids are kept and ignored. A removed active step falls to the first open step (`T/runner.js:1981, 2350`).
- A completed lesson **reopens** if it gains a new required step (`T/runner.js:1975-1980`). `skipIfAlreadyPast` and `migrateDoneIf` prevent this.
- Many steps use `baselineFrom: 'crop'`, as do `T/runner.js:343, 2383, 2394` and `M/main.js:2678-2712`.
- A cancelled or expired walk shows a notice that can be dismissed. Marks already sent stay in the draft.

### Migration rules [P]

1. Keep the four lesson ids and the step id `crop`.
2. Reuse an old step id only if it does the same job. Use new ids for the Stage 4 time step to avoid the `advance1` warning.
3. Give every new step in Stages 1–4 a skip or migrate rule, so finished players are not sent back.
4. Players with only `growthResponse` open in Stage 1: mark Stage 1 complete and open Stage 2.
5. Players with **any** Stage 5 progress: mark Scenario 1 complete, keep the old data, and show once: "The tutorial now has four stages. You have finished it, and your woodland is unchanged."
6. Players who completed the old Stage 4 but never opened Stage 5: treat them the same way.
7. Check Builder unlock, "Stage N of 4", `stageFourWait` and `resumePausedStageFour`, which depend on the lesson list or Stage 4 timing.
8. Clear the unused `ccf.multi.walk-return.v1` session entry when pins are removed.

### What each situation should do [P]

| Situation | Result |
|---|---|
| Walk returned, with or without marks | Show the marks from above. Wait for the player to confirm |
| Walk cancelled or failed | Keep sent marks. Offer **Walk This Rack in 3D** again and **Do this on the Woodland Map** |
| No desktop app | Show the map version at once. Never show a dead 3D button |
| Work Plan already approved | "Finish or cancel the approved Work Plan before you mark trees in 3D." |
| Opening walk skipped | Show the map versions of `crop`, `mark` and `habitat` |

---

## 7. Cross-view handoff and the edit fence

**Good news [E]:** `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.UnityBridge.Live.cs:33-93` accepts any objective with an `id` and `title` of up to 120 characters. Optional counts cover Crop Trees, Habitat Trees and Pending Fells. It also keeps an objective on look-only walks. Unity already reads the objective id (`B/RackSession.cs:476`).

### Proposed walks [P]

| Walk | Mode | `tutorialStage` | Objective id |
|---|---|---|---|
| S1 opening, Rack 1 | mark | `pocket` | `s1-pocket` (existing) |
| S1 second half, Rack 1 | mark | `replicate` | Existing |
| S1 Rack 2 after thinning | mark request, which Unity makes look-only | `replicate` | **None.** Unity's detection requires no objective |
| S2 follow-up, Rack 1 | mark | `replicate` | `s1-stage2-review` |
| S3 gap walk | observe | omitted | `s1-stage3-gaps` |
| S4 closing walk | observe | omitted | `s1-stage4-closing` |

### Limits

- The launcher accepts only `pocket` and `replicate`, and only on marking walks. It rejects unknown message fields (`Tools/CcfUnifiedLauncher/Core/RackWalk.cs:11, 64-66`). A new stage word would break the fence. An objective id does not.
- `M/walk.js` treats every Scenario 1 walk as a marking stage and closes it if marking is unavailable. `scenarioWalkStage` must return no stage for the two observe walks.
- **3D must support the new ids before 2D sends them.** [I] An older 3D build may treat an unknown Rack 1 objective as the second-half lesson.
- The Rack 2 look-only walk needs Year 0 stumps in Rack 2. If Rack 2 was left uncut, offer only the map view.
- 3D has no ground-light reading, so the gap walk teaches looking. The 2D lens gives the reading.
- Lesson files are listed in `MultiRoutes.cs`, outside the fence. Reuse the existing files and add no module.

---

## 8. Proposed unified script [P]

**Rules for every card**
- "Show me how" is plain text, always visible, never a button. Any pane or lens change happens through a normal spotlight.
- **Why does this matter?** is the only collapsible.
- Suggestions are never called right answers.

**Shared spacing text, used word for word in both views:**
> Aim for about 5 to 7 metres between Crop Trees at first thinning. Later thinnings remove some of them, so by maturity the best trees stand about 10 to 12 metres apart. These are guides, not rules.

### STAGE 1: First Thinning (Year 0 to 4)

#### Act 1: 3D, Rack 1, first half

**1.1 Welcome** · 3D · changed
- **Copy:** Welcome to your woodland. These Sitka spruce are 25 years old and crowded. You will choose a few good trees to keep and give them room. Nothing is cut while you walk.
- **Show me how:** Move with WASD and look with the mouse. Follow the marker to R1-99.
- **Gate:** reach R1-99.

**1.2 Meet R1-99** · 3D · `FirstInspect`, `FirstCrop`
- **Copy:** Look at its straight stem, then up at its crown. This would make a good Crop Tree: one you keep to grow on for timber.
- **Show me how:** Press E to inspect it. Press C for the blue paint, then left-click the trunk.
- **Why:** Choosing the trees to keep comes first. The thinning then follows from what those trees need.
- **Gate:** one Crop Tree marked. Another tree is accepted.

**1.3 Give it room** · 3D · `FirstRival`
- **Copy:** Rivals are neighbours whose crowns press into your Crop Tree and share its light. Deeper red rings mean stronger rivals. Mark one or two to fell. This is only a plan.
- **Show me how:** Face your Crop Tree from within about 4 metres to see the rings. Press X, then left-click a rival.
- **Why:** A crown with more light can grow wider, and the stem can thicken faster.
- **Gate:** one rival marked. If none can be marked, choose another Crop Tree.

**1.4 Keep a tree for wildlife** · 3D · `HabitatInspect`, `HabitatMark`
- **Copy:** Find R1-122, the tree with the white ring. Its heavy branches make it less useful for timber, but they can shelter wildlife. Keep it as a Habitat Tree, or choose another that suits.
- **Show me how:** Press E to inspect it. Press H, then left-click the trunk.
- **Why:** Trees with cracks, holes, dead limbs or heavy branches add variety that a plantation lacks.
- **Gate:** any Rack 1 Habitat Tree.

**1.5 Choose two yourself** · 3D · `OwnCrop`, `OwnRival` ×2
- **Copy:** Now choose two Crop Trees of your own. Look for a straight stem and a full crown. *[Shared spacing text.]* Mark one or two rivals where a crown is crowded.
- **Show me how:** Press F for the Field Lens. Amber rings suggest trees to look at. They are only suggestions.
- **Gate:** two more Crop Trees. A Crop Tree with clear space may have no rival.

**1.6 Return** · 3D · `Review`
- **Copy:** Good start. Your marks are in the draft Work Plan. Next, see them from above.
- **Show me how:** Press Esc, then choose Return to Woodland Map.

#### Act 2: Woodland Map, first half

**1.7 See your marks from above** · 2D · `overhead-view`, changed. Replaces the welcome card, `look-around`, `stand-metrics` and `check-marks`
- **Copy:** These are the trees you just marked. Crop Trees are blue in 3D and gold here. Habitat Trees are white in 3D and green here.
- **Show me how:** Press T for Overhead. Click a marked tree to read about it.
- **Gate:** Continue.
- **Without a walk:** show the map versions below instead.

| Map version | Copy | Show me how |
|---|---|---|
| `crop` | Choose your first Crop Tree. R1-99 is a good example: straight, with a strong crown. | Click a tree, then press C. |
| `mark` | Choose one or two rivals crowding it. The tree panel calls them competitors. | Press 1–5 to tick them, then Spacebar to add them to the Work Plan. |
| `habitat` | Keep one tree for wildlife. R1-122 is a good example, but you can choose another. | Click a tree, then press H. |

**1.8 Finish the first half** · 2D · `rack1-framework`, changed
- **Copy:** Fill the gaps in the first half of Rack 1, shown without a tint. *[Shared spacing text.]* Choose one or two rivals where a crown is crowded.
- **Show me how:** Open Overlays and turn on Show Crop Candidates. Press Tab to step through them, C to keep one, 1–5 to tick rivals and Spacebar to add them.
- **Why:** From above you can compare gaps and crowns along the whole rack. Stems and branches are easier to judge in 3D.
- **Gate:** **I've finished the first half**. Any number of marks is fine.

#### Act 3: 3D, second half

**1.9 Walk the second half** · 2D launch card · `walk-mark`
- **Copy:** Now try the other half of Rack 1 on your own.
- **Show me how:** Choose Walk This Rack in 3D, or choose Do this on the Woodland Map.
- **Without the desktop app:** The second half is open on this map. Choose Crop Trees in the gaps, then rivals where crowns are crowded.

**1.10 Work on your own** · 3D · tablet and `Half…` steps, simplified
- **Copy:** Walk to the area outlined on your tablet. Choose Crop Trees where there is a real gap, and rivals where crowns press in. You decide when it is done.
- **Show me how:** Press T for the Field Tablet; you can keep walking while it is up. Press Esc to lower it. Press F for the Field Lens.
- **Gate:** none. Remove the compulsory tablet tree click and the "no competitor marked" correction.

**1.11 Check Rack 1** · 2D · `walk-mark` after the walk. Replaces `overhead-scan` and `draft-review`
- **Copy:** Your marks from both halves are here. Look along the rack for wide gaps and crowded crowns. Change anything you like.
- **Show me how:** Press T for Overhead and drag to move along the rack.
- **Gate:** **I've finished the second half**, always pressed by the player.

#### Act 4: Rack 2, felling and time

**1.12 A Habitat Tree for Rack 2** · 2D · `rack2-habitat`
- **Copy:** Choose at least one tree in Rack 2 to keep for wildlife. Look for a forked stem or heavy branches.
- **Show me how:** Press E for the next rack. Open Overlays and turn on Show Habitat Candidates. Click a tree, then press H.
- **Gate:** any Rack 2 Habitat Tree.

**1.13 Extend your thinning** · 2D · `rack2-thinning`
- **Copy:** Extend Treatment uses your Rack 1 marks to suggest a similar thinning in Rack 2. Check the suggestions before you accept them. Nothing is cut yet.
- **Show me how:** Open Extend Treatment, look at the marked trees, then choose Apply Marks & Stage Removals.
- **Why:** It saves time, but it cannot make the decision for you. You can change any mark.
- **Gate:** a Rack 2 removal is planned, or **Leave Rack 2 for now**.
- **If Extend cannot help:** Mark Rack 2 by hand. Keep the existing `whenExtend` messages.

**1.14 Approve and execute** · 2D · `thinning-execute`
- **Copy:** Check the plan for both racks. About 15–20% of basal area is a guide for a standard first thinning, and 7–12% for a lighter one. Basal area measures how much tree stem fills the stand. Execute fells the trees straight away.
- **Show me how:** Press Shift+R to open the Work Plan. Remove anything you doubt, then choose Approve, then Execute.
- **Optional tip, only if the control is available:** Prune All Eligible Crop Trees adds pruning orders for your Crop Trees. It does not choose or approve trees.
- **Why:** Approve is your last check. It covers everything in the plan.
- **Gate:** plan executed and empty.

**1.15 Look up in Rack 2** · 3D, look only · `rack2-walk`
- **Launch card:** See what the thinning changed. Press E for Rack 2 if needed, then choose Walk This Rack in 3D. You can skip this walk.
- **In 3D:** Walk past the stumps and look up. Where has the canopy opened? Which crowns now have more room?
- **Show me how:** Press Esc, then choose Return to Woodland Map when you are ready.
- **Gate:** Continue. No tree inspection.
- **Without the desktop app, or if Rack 2 was left uncut:** Look over the racks from above. Press T for Overhead.

**1.16 Let four years pass** · 2D · `advance1`
- **Copy:** Your Crop Trees need time to use the extra light. Move on to Year 4.
- **Show me how:** Open the arrow beside Advance Year and choose Skip to Review · Year 4. You can also press Advance Year until Year 4.
- **Gate:** Year 4. **Finish line:** Stage 1 complete. Next, see how your trees responded.

### STAGE 2: Follow-up (Year 4 to 8)

**2.1 Walk Rack 1 again** · 2D launch card · new `followup-walk`
- **Copy:** Four years have passed. Go back to Rack 1 and see which Crop Trees still need help.
- **Show me how:** Go to Rack 1, then choose Walk This Rack in 3D.
- **Without the desktop app, or if cancelled:** Turn candidate rings off and press Tab to visit your Crop Trees on this map.

**2.2 Look before you mark** · 3D · objective `s1-stage2-review`
- **Copy:** Find the stumps, then look up. Have the crowns beside them spread?
- **Show me how:** Press T to find your Crop Trees on the tablet. Press E to inspect one.
- **Gate:** none.

**2.3 None, one or two?** · 3D
- **Copy:** Visit your Crop Trees. If the crown has room, leave its neighbours alone. If it is crowded, mark one rival, or two if both press in.
- **Show me how:** Face a Crop Tree from within about 4 metres to see its rivals. Press X, then left-click one to mark it.
- **Why:** Leaving a tree alone is a real decision. Neighbours give shelter, and cutting them brings little benefit if the crown is already free.
- **Gate:** none.

**2.4 A new Crop Tree, only if there is room** · 3D · optional
- **Copy:** Is there a wide gap with a good tree and no Crop Tree nearby? You may add one. If not, add none.
- **Show me how:** Press F for the Field Lens. Press Esc, then choose Return to Woodland Map when you are done.

**2.5 Then vs. Now** · 2D · new `then-now`, replaces `growthResponse` and `review`
- **Copy:** Compare your first Crop Tree at Year 0 and today. Look at its diameter, then its crown. Did it respond as you expected?
- **Show me how:** Read the bars under Then vs. Now. Open All readings to see crown radius.
- **Why:** The numbers show whether the extra space helped. One tree does not speak for the whole stand.
- **Gate:** Continue. **No picture saved:** There is no Year 0 record for this tree, so check its size today in the Tree tab.
- **Needs:** `thenNowFrom: '01-reading-releasing'`. Preferably move crown radius out of the fold.

**2.6 Finish Rack 1** · 2D · `competitors`, changed gate
- **Copy:** Check your Rack 1 marks from above. Change them if you wish. Having no rivals to fell is fine.
- **Show me how:** Turn candidate rings off and press Tab to visit marked Crop Trees. Press 1–5 to tick rivals and Spacebar to add them.
- **Gate:** **I've checked Rack 1**.

**2.7 Rack 2 and the whole stand** · 2D · `wave2`, changed gate
- **Copy:** Use Extend Treatment to carry your approach across Rack 2, then scan the whole stand. Leave any part that already has room.
- **Show me how:** Open Extend Treatment, check the suggestions, then choose Apply Marks & Stage Removals. Press T for Overhead.
- **If Rack 1 has no felling this year:** Extend Treatment has nothing to copy. Press E and check Rack 2 by hand, or leave it.
- **Gate:** **I've checked the whole stand**.

**2.8 Carry it out, or leave it** · 2D · `execute`, changed gate
- **Copy:** If you planned work, check it, then approve and execute it. If the woodland has enough room, leave it alone.
- **Show me how:** Press Shift+R for the Work Plan. Choose Approve, then Execute. With an empty plan, choose No work needed this time.
- **Gate:** plan executed, or an empty plan and **No work needed this time**.

**2.9 On to Year 8** · 2D · `advance2`
- **Copy:** Give the woodland another four years.
- **Show me how:** Use Skip to Review if it offers Year 8. Otherwise press Advance Year until Year 8.
- **Gate:** Year 8. **Finish line:** Stage 2 complete. Next, look down at the forest floor.

### STAGE 3: The Next Generation (Year 8 to 12)

**3.1 Walk to the gaps** · 2D launch card · new `gap-walk`, replaces `compare1`
- **Copy:** Your thinnings have let in more light. Walk a rack and look for places where young trees might grow.
- **Show me how:** Choose a rack with a gap, then choose Walk This Rack in 3D.
- **Without the desktop app, or if cancelled:** Look for breaks in the canopy with Overhead, then continue.

**3.2 Look up, then down** · 3D, look only · objective `s1-stage3-gaps`
- **Copy:** Look for a break in the canopy, then at the ground below it. Can you see seedlings, bramble or bracken? You may find no seedlings yet. That is useful to know too.
- **Show me how:** Walk slowly between the stumps. Press Esc, then choose Return to Woodland Map.
- **Gate:** none.

**3.3 Read the light** · 2D · `regen-lens`
- **Copy:** The Regeneration lens shows light on the ground, undergrowth and natural seedlings. Find the places you saw on your walk.
- **Show me how:** Choose Regeneration in the lens bar, or press Shift+2. Turn off candidate rings in Overlays if they are in the way.
- **Gate:** Continue.

**3.4 Choose light patches** · 2D · `inspect-gap`, shortened
- **Copy:** Look for patches with Low to Moderate light and little bramble. In this simulation, beech copes with less light than oak. Oak does best in Moderate light or brighter.
- **Show me how:** Open Overlays and choose Light Guide. Choose Inspect Cell, then click the ground.
- **Why:** The Light Index runs from 0, deep shade, to 1, open ground. Young beech reaches full growth here at about 0.35 and oak at about 0.5. Oak struggles below 0.2.
- **Gate:** Continue.

**3.5 Plant beneath the canopy** · 2D · `choose-planting`
- **Copy:** Plant a few young oak or beech in patches that suit them. Give each one a shelter against deer. Two or three trees are plenty.
- **Show me how:** Choose Plant and click a planting point. Pick a species, tick Add 8-year shelter, then choose Queue to Work Plan.
- **Why:** Planting is not always the best choice. Here it adds broadleaves to a stand of one species. Where natural seedlings are doing well, they may need only time and light.
- **Gate:** one oak or beech queued. The shelter is advised, not required.

**3.6 Approve and execute** · 2D · `review-plant-plan`
- **Copy:** Check the species, places and shelters. Execute plants the trees.
- **Show me how:** Open the Work Plan, choose Approve, then Execute.
- **Gate:** planting executed.

**3.7 Give them time** · 2D · `advance-regen`
- **Copy:** Move on four years to see whether your young trees have settled in.
- **Show me how:** Use Skip to Review or Advance Year. Allow four full years after planting.
- **Gate:** existing four-year check.

**3.8 See what has established** · 2D · `inspect-young-trees`, absorbs `chapter2-complete`
- **Copy:** Click a young tree. Is it alive, growing and still sheltered? Check for bramble and for natural seedlings nearby. Some losses are normal.
- **Show me how:** Choose Select Tree and click a sapling. Use Planted saplings in the tree list to find any that died.
- **Why:** A living tree may still be short of light or heavily browsed. What you see now shapes the next decision.
- **Gate:** **Finish Stage 3**.

### STAGE 4: Your Woodland (from Year 12)

**4.1 Look back** · 2D · `cycle-rhythm`, changed
- **Copy:** Open History and follow your thinnings from Year 0. Then look at the whole stand. Is there more variety in tree size, species and open space than when you began?
- **Show me how:** Choose History at the top right. Gold bands mark thinnings. Close it, then press T for Overhead.
- **Why:** Varied structure means trees of different sizes and ages, with gaps between them. It builds up slowly over many visits.
- **Gate:** Continue. Do not send players to the "M_i & T_i" structure panel, whose own note says it does not measure biodiversity.

**4.2 Your decision** · 2D · `wave3`, changed gate. Replaces `plant-oak`
- **Copy:** This review is yours. Check your Crop Trees, the light and the young trees. You can thin lightly, plant, do both, or do nothing.
- **Show me how:** Press Tab to visit your Crop Trees with candidate rings off. Use the Regeneration lens to check the ground. Add any work to the Work Plan.
- **Why:** Good management includes knowing when to wait. Work should answer a need you can see.
- **Gate:** **I've made my decision**.

**4.3 Carry it out, or wait** · 2D · new `cycle-execute`, replaces `execute-oak`
- **Copy:** Approve and execute your plan. If you chose no work, leave the plan empty.
- **Show me how:** Open the Work Plan, choose Approve, then Execute. With an empty plan, choose No work needed this time.
- **Gate:** any plan executed, or an empty plan and **No work needed this time**.

**4.4 Four more years** · 2D · new `cycle-advance`, replaces `advance1`, `quiet-review`, `advance2` and `finalReview`
- **Copy:** Let the woodland respond, then take one last walk.
- **Show me how:** Press Advance Year four times, or use Skip to Review if it offers the year you want.
- **Gate:** four full years since 4.3.

**4.5 Walk your woodland** · 3D, look only · new `closing-walk`, objective `s1-stage4-closing`
- **Launch card:** Walk the woodland you have shaped. Choose either rack, then Walk This Rack in 3D.
- **In 3D:** Look at your Crop Trees, the stumps, the Habitat Trees and any young trees. The change has begun, and it will take many more years. What would you do next?
- **Show me how:** Walk where you like. Press Esc, then choose Return to Woodland Map.
- **Gate:** Continue. **Without the desktop app, or if cancelled:** Take a last look from above with Overhead.

**4.6 Free play** · 2D completion card
- **Copy:** You have finished the tutorial. You chose trees to keep, gave them room, started a new generation and learned when to wait. This woodland is yours to carry on.
- **Buttons:** **Keep managing this woodland** · **Start a new woodland**

---

## 9. Implementation split

| Lane | Work |
|---|---|
| **3D, `Assets` only, first** | F Field Lens. Quiet floor and facing rule. Inspector beside the guide. Tablet walking and Esc. No compulsory inspect on look-only walks. Any Habitat Tree. Softer second half. Three new objective guides. Shared spacing text |
| **2D, `M/` and tests, second** | Four-stage lesson data. Confirm and no-work gates. Remove pins, Check my marks and Go to Rack 2. Inline Show me how. New objectives in `walk.js`. Walk stage by step. Then vs. Now in Stage 2. Migration |
| **Outside the fence** | Nothing required by this proposal. A new `tutorialStage` word, a new lesson module or a new approve control would need approval |

**Tests likely to change [I]:**
- About 30 suites under `Tools/MultiRackSitkaP1Lab/tests` mention this text or flow, including `tutorial-s1-50yr`, `s1-tutorial-reshuffle-20261225`, `s1-tutorial-pacing-20261225`, `tutorial-stage1-ladder`, `map-welcome-intro`, `walk-rack` and `tutorial-planting`.
- Unity `Assets/ForestPrototype/Editor/Rack*Tests.cs` also pins copy, steps, rings and keys.
- `M/encyclopedia/links.js` refers to step ids. Its `01-reading-releasing/historyOpen` entry has no matching live Stage 1 step.

**New checks needed [P]:**
- A zero-cut run through Stages 2 and 4.
- A Habitat Tree other than R1-122.
- Returned, cancelled and browser-only versions of every walk.
- Resume from each retired step, from old Stage 4 complete and from inside Stage 5.
- New 2D with old 3D, to confirm the failure is safe.
- Input tests for F, E, T, Esc and Tab.

---

## 10. Decisions for the owner

1. **Where should Stage 4 end?** This script can end at Year 16. Shelters last 8 years, so trees planted at Year 8 will only just be leaving theirs, and the woodland will be changing rather than transformed. **Recommendation:** end there with the honest closing text above, and leave the longer view to free play.
2. **What did "Approve all eligible Crop Trees" mean?** No such control exists. **Recommendation:** use the real names and add no new button.
3. **Should Habitat Trees other than R1-122 keep a white ground ring?** **Recommendation:** show the ring only during the Habitat lesson or when the Habitat lens is on. Trunk paint does the job otherwise.
4. **Should planting be required in Stage 3?** The locked flow includes it, so this script keeps it. It is the only forestry action in Stages 2–4 that the player cannot decline.

---

## 11. Not verified

- Runtime behaviour, layout, readability and performance in either view.
- That the opening walk completes `crop`, `mark` and `habitat` in live play.
- How the current 3D build reacts to an unknown objective id.
- Whether natural seedlings are visible at Year 8 in the starter woodland.
- Whether Prune All Eligible Crop Trees is available in the guided starter.
- Not read, or only partly read: `T/lessons/03-timber-habitat.js`, `M/intro/intro.js`, and parts of `B/RackStand.cs`.

**Audit state:** read-only. No files, commits, branches, processes or agents were created or changed.
