# 01 — Product Design and Scenario 1 Tutorial Flow

- **Spec ID:** SPEC-interactive-3d-marking-tutorial-V1 (part 1 of 4)
- **Status:** DRAFT — not approved; no implementation authorised by this document
- **Created / updated:** 2026-12-19
- **Context commit:** `300d6796ea990a0dd991292db33662d88b618711` (`integration/2d-sim`); Unity reference `2e156ee5` (bark-paint branch)
- **Evidence:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/00-LIVE-CODEBASE-AUDIT.md` (cited below as **Audit §n**)
- **Prototype:** `Docs/Handoffs/Track2-3D-Marking-Tutorial-20261219/preview/index.html` (mock, not the game)
- **Companions:** `02-technical-architecture-and-bridge-contract.md`, `03-3d-hud-controls-and-accessibility.md`,
  `04-phased-implementation-and-verification-plan.md`

Labels used for content claims: **ENGINE FACT** (in code), **SOURCE CONVENTION** (Irish CCF marking source as recorded in
`Docs/Handoffs/Unity-CCF-Paint-Marks-20261218/MARKING-SCHEME-REF.md` at `dc825604`/`2e156ee5`), **GAMEPLAY CALIBRATION**
(a deliberate game choice), **ASSUMPTION — NEEDS RESEARCH**.

## 1. Product intent

Scenario 1 teaches a player to turn an even-aged Sitka plantation towards continuous cover by **choosing trees**. Today the
choosing happens entirely on the 2D map: candidate halos, ranked Field Tags and a Tree tab (Audit §4.3). The 3D walk is
look-only (Audit §1.5 G-B1). Track 2 adds the step a real forester takes: **walk the rack, judge each stem by eye, spray the
mark on the bark, then go back to the plan and decide.**

Core principle — **visual-first tree readability**:

1. The player can judge **stem straightness, forks, coarse/wolf branching, crown vigour and Habitat features by eye** in 3D,
   and what they see agrees with what Management says about the same tree.
2. The player **sprays authentic Irish CCF marks** (SOURCE CONVENTION, owner mapping in MARKING-SCHEME-REF):
   - Crop Tree (retain for timber quality): **blue ring, full circumference, ~2 m**.
   - Habitat Tree (retain for biodiversity): **white triangle, 3 or 4 sides, ~1.5 m** (owner eye-level choice; the 30 cm DBH
     split is a display rule).
   - Selected removal (Fell): **orange diagonal slashes around the trunk, ~2 m**.
3. A spray mark is a **proposal**. It lands in the draft Work Plan as *staged — awaiting your approval*. Nothing is approved,
   executed or cut from 3D, ever (ENGINE FACT: the bridge never calls Approve/Execute, Audit §1.4).
4. The player **returns to Management** to review the staged Work Plan, its basal-area effect and wind guardrail, and to
   approve it there.

### 1.1 Readability precondition (blocking)

At `2e156ee5` a Sitka's 3D form is chosen from its existing mark or from a hash of its ID, not from the engine's stem-form
reading (Audit §Exec-6, G-B6). A tree that looks forked in 3D may be Class A in the Tree tab. **Live marking must not ship to
players until 3D forms follow the engine's `defectNote` / `timberQualityClass` / `crownVigor`** (spec 02 §4, Lane A + Lane C).
Otherwise the lesson "judge the stem by eye" teaches the wrong thing.

Engine vocabulary to show (ENGINE FACT, `Core/MultiArea/Marteloscope.cs:33-56`; every threshold there is labelled GAMEPLAY
CALIBRATION in code): defect note ∈ Straight bole, Minor sweep, Forked stem, Coarse branching, Trunk cavity; quality Class A
(straight bole), B (minor sweep), C (fork, coarse branching or cavity); crown Dominant / Co-dominant / Subdominant / Suppressed.
In the Scenario 1 starter, **Trunk cavity cannot occur until stems reach age ≥ 60 and DBH ≥ 40 cm** (ENGINE FACT,
`Marteloscope.cs:186`), so a starter-age Habitat Tree is recognised by **fork or coarse branching**, not a hollow.
Bracket fungi in the 3D art (`4fd52def`) are **display only**; the engine has no fungi state. Any "fungi mean habitat" copy
is **ASSUMPTION — NEEDS RESEARCH** and is not used in the script below.

## 2. Flow comparison

### Flow A — Hybrid (recommended default)

1. **Begin Scenario 1 → opening walk stays observe-only** (unchanged mechanism; new welcome copy that promises marking later).
2. Stage 1 teaches Crop Tree, competitor reading, first release and Habitat Tree on the 2D map (unchanged steps).
3. New step **"Mark Rack 1 at Eye Level"**: **Walk This Rack in 3D** with live marking for about **1 Crop Tree, 1 Habitat
   Tree and 2 crown rivals** (GAMEPLAY CALIBRATION).
4. New step **"Read Your Marks in the Work Plan"**: back in Overhead, the staged marks are already in the draft Work Plan.
5. Continue with the existing Rack 1 framework, Extend to Rack 2, approve and execute (gates amended to count 3D rivals).

### Flow B — 3D-first marking

1. Begin Scenario 1 → opening walk is **interactive** (mark immediately).
2. Stage 1 starts in 3D: spray a Crop Tree, a Habitat Tree and rivals before the 2D tools are taught.
3. The 2D map is then introduced as the place to review, extend and approve.

### Comparison

| | Flow A — Hybrid | Flow B — 3D-first |
|---|---|---|
| Friction | Low. Player already knows Crop/Habitat/rival before entering 3D; one extra walk. | High. First minutes need WASD + mouse-look + marking keys + forestry concepts at once. |
| Learning payoff | Strong transfer: map reading (ranks, halos) first, then "do it by eye" reinforces it; 2D candidate halos act as scaffolding. | Vivid, but no scaffolding: without halos or competitor ranks, early marks are guesses; misconceptions harden. |
| Failure modes | Desktop app missing / Unity build missing / crash → step falls back to 2D with the same gate. Live sync means marks already sprayed survive a crash. | Same failures hit the **very first** action of the scenario; a crash in the opening walk stalls onboarding; observe-only intro (current owner design, Audit §4.2) must be reversed. |
| Browser-only | Fully completable: the new step's gate is mode-agnostic (engine marks), copy offers "do it here in Overhead". | Needs a parallel 2D-first branch of Stage 1 — two scripts to maintain. |
| Code impact | Tutorial: 2 new steps + gate amendment. Intro walk unchanged. | Tutorial restructure of Stage 1; intro walk becomes interactive (server + page + Unity copy). |
| Risk to existing progress | Low: new step ids inserted; existing ids kept; `migrateDoneIf` covers players already past them. | Medium: Stage 1 step order changes; migration of stored progress harder. |

**Recommendation: Flow A.** It keeps the owner's accepted observe-only opening walk, preserves every existing step id and
gate, teaches the concepts once in 2D before asking for them by eye, and has one script that works with or without Unity.
Flow B is kept as an option for a later scenario aimed at returning players (open decision OD-1 in the author handoff).

## 3. Browser-only and failure guarantees (both flows, binding for Flow A)

- **BR-1** Scenario 1 MUST be completable from Begin to "Scenario 1 complete" without the desktop app or Unity.
- **BR-2** Every gate MUST read engine state (marks, pending orders, years), never "a 3D walk happened".
- **BR-3** Any 3D step MUST show a 2D route in the same card ("Prefer the map? Do the same here in Overhead…").
- **BR-4** If the walk cannot open (no host, missing build, crash, lock refusal), the card MUST show the 2D route and never
  block. Marks already confirmed in a live walk stay in the draft Work Plan (spec 02 §3).
- **BR-5** No step may require a Habitat mark to survive Save/Load (Habitat marks are session-only, Audit §1.5 G-B10). The
  Stage 1 copy MUST NOT claim the Habitat mark is saved.

## 4. Revised Scenario 1 script (Flow A)

Conventions. **Top-bar prompt** = the step `prompt`. **Field Notes** = `note` (the Forester's Field Notes card body).
**Show me how** = `how`. **Why does this matter?** = `why`. **Gate** = check spec (all gated steps keep `woodlandIsStarter`).
**UNCHANGED** = same id, copy and gate as `300d6796`; only listed. **AMENDED** = same id, listed changes only. **NEW** = new id.
Numbers marked GC are GAMEPLAY CALIBRATION.

### 4.0 Begin Scenario 1 — opening walk (observe-only, mechanism UNCHANGED, copy AMENDED in Unity)

- Mechanism: unchanged — `walkKind: 'intro'`, Rack 1, observe-only, skipped silently without the desktop app
  (Audit §4.2).
- 3D welcome title: **Explore the Stand (Look Only)**.
- 3D welcome body: "Walk the plantation at eye level and notice how dark and crowded it is. Look at the stems: most are straight,
  a few fork or carry heavy side branches. This walk is for looking. Later in Stage 1 you'll come back to Rack 1 with a spray
  can and mark trees yourself. Press Esc and choose Continue to Management when you're ready."
- Removed claim: "Tree marking in 3D is temporarily disabled in this version" (`StandaloneSessionMenu.Welcome.cs:12`).

### 4.1 Stage 1 — First Thinning & Habitat Trees (Year 0 to 4)

Stage blurb AMENDED: "Year 0 to 4. Choose Crop Trees, protect a Habitat Tree, mark Rack 1 at eye level and thin both racks in one
Work Plan. Read the woodland's response in the Review Snapshot."

| # | Step id | Status |
|---|---|---|
| 1 | `camera` | UNCHANGED |
| 2 | `observe` | UNCHANGED |
| 3 | `trees` | UNCHANGED |
| 4 | `crop` | UNCHANGED |
| 5 | `competitors` | UNCHANGED |
| 6 | `mark` | UNCHANGED |
| 7 | `habitat` | AMENDED (one sentence) |
| 8 | `walk-mark` | **NEW** |
| 9 | `walk-review` | **NEW** |
| 10 | `rack1-framework` | AMENDED (gate + copy) |
| 11 | `rack2-thinning` | UNCHANGED |
| 12 | `prune` | UNCHANGED |
| 13 | `thinning-execute` | AMENDED (gate semantics + one sentence) |
| 14 | `advance1` | UNCHANGED |
| 15 | `growthResponse` | UNCHANGED |

#### Step 7 `habitat` — AMENDED

- Append to **Why does this matter?**: "The mark lasts for this session; if you load a saved game, check your Habitat Trees
  again." (Required by BR-5 until Habitat persistence is decided, OD-4.)
- Gate UNCHANGED: `habitatTreeCountAtLeast{min:1}`.

#### Step 8 `walk-mark` — NEW — "Mark Rack 1 at Eye Level"

- **Title:** Mark Rack 1 at Eye Level
- **Top-bar prompt:** Walk Rack 1 in 3D and spray your marks.
- **Field Notes:**
  "Choose **Walk This Rack in 3D** with Rack 1 selected. Walk slowly and look at each stem from trunk to crown.

  Spray a **blue ring** on one straight, vigorous stem with a full crown: a Crop Tree. Spray a **white triangle** on a forked or
  heavily branched stem: a Habitat Tree. Then find two neighbours pressing into your Crop Tree's crown and spray
  **orange slashes** on them.

  Each mark goes straight into your draft Work Plan as staged — awaiting your approval. Nothing is cut."
- **Show me how:**
  "Aim the dot at a trunk within about 4 metres. The bar at the bottom names the tree and its stem form. Press **C** for Crop
  Tree, **H** for Habitat Tree, **X** to mark to fell, and **Backspace** or **U** to clear. Press the same key again to take the
  mark off. Or use the mouse: the key you pressed last is your spray colour, so **aim and left-click** another trunk to spray
  it, and **right-click** a trunk to clear its mark. Press **E** for a closer look. When the card says you're done, press **Esc** and choose **Return to Management**.

  Prefer the map? Do the same here in Overhead: retain one Crop Tree, designate one Habitat Tree and add two of its rivals
  to the Work Plan in Rack 1."
- **Why does this matter?**
  "On the ground you see what a map can't: a fork high in the crown, a heavy side branch, a crown pushed to one side. Foresters
  mark at eye level so that the harvesting crew can read the decision from any side of the tree."
- **Gate (NEW check, mode-agnostic):** `rackMarksSinceBaseline{ rack: 1, crop: 1, habitat: 1, rivals: 2 }` — in Rack 1, since
  this step began: at least 1 newly retained Crop Tree, at least 1 newly designated Habitat Tree, at least 2 newly pending
  Fells. Targets shown as `1 · 1 · 2` (GC). The in-stand objective card counts the same three things from the walk's net
  changes (spec 02 SST-4), so the two numbers agree: the card and this gate both complete at `1 · 1 · 2` (owner follow-up to
  Decision 4, 2026-12-19). Reads `view.areas[].cropTreeIds`, `habitatTreeIds`, `view.pending` (ENGINE FACT,
  `MultiAreaContinuation.cs:1448-1455`).
- **Progress line (card):** `Crop Trees marked: n/1 · Habitat Trees: n/1 · Competitors marked: n/2`.
- **Spotlight / Show me:** `focusId: 'walk-rack'`.
- **2D → 3D handoff (Walk dialog while opening):** "Opening Rack 1 in 3D… Your marks are saved to the draft Work Plan as you
  spray them."
- **3D → 2D handoff (receipt banner on return):** "Back from Rack 1 — 4 marks staged in your draft Work Plan, awaiting your
  approval." (existing `walkSummary` wording family, `walk.js:7-24`, with "awaiting your approval" added).
- **Fallback copy (no desktop app / walk failed):** "The 3D walk isn't available here. Mark the same trees in Overhead: the step
  completes the same way."
- **Already-done migration:** `migrateDoneIf: FIRST_THINNING_DONE` (players past the first thinning skip it).

#### Step 9 `walk-review` — NEW — "Read Your Marks in the Work Plan"

- **Kind:** read (Continue).
- **Top-bar prompt:** Check the marks you sprayed in the Work Plan.
- **Field Notes:**
  "Open the Work Plan. The trees you marked in 3D are listed under Pending Tree Orders with the reason *Proposed in the 3D view*,
  and your Crop and Habitat Trees show their marks on the map.

  Everything here is **staged — awaiting your approval**. You can take any order back out before you approve."
- **Show me how:** "Press Shift+R or choose Work Plan. Select a tree on the map to see its mark in the Tree tab."
- **Why does this matter?** "Marking and approving are separate decisions. Reviewing the whole plan before approval is where you
  check the basal area you're taking out and keep shelter across the rack."
- **Show me:** `{ pane: 'plan' }`.
- **Browser-only:** same copy minus "in 3D" (runner chooses the variant by whether the step-8 baseline shows a returned walk
  receipt; purely presentational).

#### Step 10 `rack1-framework` — AMENDED

- **Field Notes** append: "Rivals you marked in 3D count here too. You can finish in Overhead, or walk Rack 1 again."
- **Gate amendment:** `rack1CropsQueued{min:4}` MUST also count a Rack 1 pending Fell that the engine ranks among the five
  strongest competitors of a Rack 1 Crop Tree (spec 02 §4.3 `rivalsOf`), in addition to the existing 2D competitor-batch links
  (Audit G-T1). Threshold unchanged (GC).

#### Step 13 `thinning-execute` — AMENDED

- **Field Notes** append: "This includes the marks you sprayed in 3D."
- **Gate semantics:** `rack1CropsReleased{min:1}` uses the same widened link source as step 10. Other parts unchanged.

### 4.2 Stage 2 — Growth Review & Follow-up Thinning (Year 4 to 8)

| Step | Status |
|---|---|
| `review` | UNCHANGED |
| `competitors` | UNCHANGED |
| `wave2` | AMENDED (optional 3D sentence only) |
| `execute` | UNCHANGED |
| `advance2` | UNCHANGED |

`wave2` Field Notes append: "Want to see the crowns from below? Walk This Rack in 3D and spray orange slashes on a rival that is
pressing into a Crop Tree again." Gate UNCHANGED — `cropTreesMarkedAndReleased` already counts every pending Fell regardless of
origin (ENGINE-backed, `checks.js:347-372`).

### 4.3 Stages 3, 4, 5 — UNCHANGED (one optional sentence in Stage 5)

All steps of Stage 3 (`compare1` … `chapter2-complete`), Stage 4 (`cycle-rhythm` … `finalReview`) and Stage 5 (`long-view` …
`compare-0-50`) are UNCHANGED. Planting is not offered in 3D (no planting proposal exists, Audit §1.2).

Optional (OD-5): Stage 5 `understorey` Field Notes append: "You can also Walk This Rack in 3D to see the young beech and oak at
eye level." Planted saplings are already in the rack snapshot (ENGINE FACT, `UnityBridge.cs:262-289`).

## 5. Flow B script outline (not recommended; kept for comparison and the prototype toggle)

1. Begin Scenario 1 → **interactive** opening walk on Rack 1 with an objective card: Crop 1 · Habitat 1 · Rivals 2.
2. `camera`, `observe` merged into a short "Find your way" read step after return.
3. `trees`, `crop`, `competitors`, `mark`, `habitat` become **review** steps that show the 3D marks on the map and teach the
   halos and ranks as a check of what was sprayed.
4. `rack1-framework` onward as Flow A.
Browser-only: the opening walk is skipped and steps 3's review copy is replaced by the current 2D instruction copy — a second
script variant.

## 6. Acceptance criteria (product)

- **AC-P1** With the desktop app and Unity, a player can complete `walk-mark` entirely in 3D and see `walk-review` list exactly
  the marks sprayed, each "staged — awaiting your approval".
- **AC-P2** Without the desktop app, the same steps complete through 2D only (BR-1…BR-4).
- **AC-P3** Pressing X on a Habitat Tree in 3D shows the engine's refusal ("Habitat Trees are protected…") and paints nothing
  (spec 03).
- **AC-P4** No 3D action approves, executes or advances time.
- **AC-P5** A tree's 3D stem form agrees with its Management stem form for every living Sitka in the rack (§1.1).
- **AC-P6** Existing stored tutorial progress at any step loads without loss; players past the first thinning are not sent back.
