# Track 2 — Owner Decisions 1–6: Interactive 3D Tree Marking + Scenario 1 Tutorial

- **Date:** 2026-12-19
- **Branch:** `docs/track2-3d-marking-tutorial-spec-20261219`
- **Recorded on top of:** `ace9353702f65fb16e14b548bc52fcb2b5e5ac6d` (the mouse-controls independent review,
  `MOUSE-CONTROLS-REVIEW.md`). It matched the remote tip after `git fetch origin --prune`.
- **Status:** Owner-approved product decisions for Track 2 implementation.
- **Scope of this file:** a record only. No spec, handoff, review or prototype file was edited. The specs still carry the
  words "default" and "open decision" beside these items; this file is what settles them. Where the two differ, this file wins.
  Nothing was merged.

## Owner instruction (verbatim)

> "Approve all five remaining decisions—record Decisions 1–6 together in `OWNER-DECISIONS.md` once the mouse-update review
> finishes pushing (keeping fast mode active):"

Earlier, about the mouse defaults, the owner said: "accept all six mouse defaults".

## Map from decisions to the earlier open items

| Decision | Closes | Topic | Outcome |
|---|---|---|---|
| 1 | OD-1 (`AUTHOR-HANDOFF.md` §4) | Tutorial order | Flow A |
| 2 | OD-2 | Two leftover account links | Replace with repository-internal paths; accept new checksums; inherit the 2D privacy scrub |
| 3 | OD-4 | Habitat marks on save/load | No save change in Track 2; warning in tutorial text; separate follow-up save task |
| 4 | OD-5 | 3D tutorial targets, optional Stage 5 step | 1 Crop Tree, 1 Habitat Tree, 2 competitors; Stage 5 step omitted |
| 5 | OD-3 | "Minor sweep" stand-in model | Closest clean tree model; no new art |
| 6 | Mouse defaults (`MOUSE-CONTROLS-HANDOFF.md`, "Defaults the owner may change") | Mouse controls | Confirmed as recorded |

OD numbering in `AUTHOR-HANDOFF.md` does not follow the owner's decision numbering (OD-3 is art, OD-4 is saves). The table
above is the mapping.

---

## Decision 1 — Tutorial order: Flow A

**Owner's words:** "Decision 1 — Tutorial order: Flow A (keep the `Begin Scenario 1` opening walk observe-only; teach initial
concepts overhead, then unlock live eye-level marking in Walk This Rack in 3D)."

**Closes:** OD-1 ("Flow A (hybrid) or Flow B (3D-first)").

**Binds:**
- Spec 01 `## 2. Flow comparison`, `### Flow A — Hybrid (recommended default)`: Flow A is now the decided flow, not only the
  recommendation.
- Spec 01 `## 3. Browser-only and failure guarantees (both flows, binding for Flow A)`: BR-1…BR-5 are binding.
- Spec 01 `## 4. Revised Scenario 1 script (Flow A)`, including `### 4.0 Begin Scenario 1 — opening walk (observe-only,
  mechanism UNCHANGED, copy AMENDED in Unity)` and `### 4.1 Stage 1`, new steps `walk-mark` (Step 8) and `walk-review`
  (Step 9).
- Spec 04 `## Lane C` (intro welcome copy) and `## Lane D — Scenario 1 tutorial and Management sync` (new steps, gate,
  receipt wording).

**Implementation consequences:**
- The opening walk keeps `walkKind: 'intro'` and observe-only. No lane makes it interactive.
- Spec 01 `## 5. Flow B script outline` stays an outline only. Flow B is not implemented in Track 2. The prototype's Flow B
  toggle stays a storyboard aid.

## Decision 2 — Two leftover account links

**Owner's words:** "Decision 2 — Two leftover account links: Approved — replace them in `Core/TrustTables.cs` (and tests) with
repository-internal paths and accept the updated trust-table checksums. (Note: already dispatched in the weekend 2D
privacy-scrub pass on `integration/2d-sim`, so Track 2 implementation should inherit it cleanly rather than duplicating the
edit.)"

**Closes:** OD-2 ("Replacement text for the two account-bearing URLs").

**Binds:**
- Spec 04 `## Lane B — Launcher flag and return polish (+ account-link scrub)`: writable-fence entries for
  `Lab/src/Core/TrustTables.cs` and `Lab/tests/Core.Tests/Program.cs`, and work item 3.
- Audit `00-LIVE-CODEBASE-AUDIT.md` §2.4 (where the links live; no save reads the digests).

**What the links are (shape only):** web links to a public code-hosting site that include an account name, used as
`ReviewRef` / `ManagerAcceptanceRef` string values in `Core/TrustTables.cs` and as two test constants in
`tests/Core.Tests/Program.cs`. The account name and URLs are deliberately not reproduced here.

**Status, verified for this record:**

| Ref | `TrustTables.cs` matching lines | `Core.Tests/Program.cs` matching lines |
|---|---|---|
| `origin/integration/2d-sim` = `cfbb8279b7fe5c06a49f9843a3f281de670a550f` | 8 | 2 |
| Track 2 base `300d6796ea990a0dd991292db33662d88b618711` | 8 | 2 |

Command: `git grep -c -i "github\.com/" <ref> -- Tools/MultiRackSitkaP1Lab/src/Core/TrustTables.cs
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs`. So the links are **still present** at the live integration tip. The
weekend privacy scrub has not landed yet.

**Implementation consequences:**
- **Track 2 lanes must NOT duplicate this edit.** Spec 04 Lane B work item 3 is withdrawn from Track 2; the
  `TrustTables.cs` and `Core.Tests/Program.cs` fence entries become read-only for Track 2.
- **Before Lane B starts** (and any other lane that touches those two files), it rebases onto `origin/integration/2d-sim`
  **after** the weekend privacy scrub lands, then confirms:
  1. the same `git grep -c` returns no matches in both files; and
  2. the trust-table checksums (`OriginalTrustTable.Digest()`, `DerivedCatalog.Digest()`) were updated by that scrub, with the
     old → new values recorded in its handoff.
- If the scrub has not landed when Lane B is ready, Lane B does its other work items and leaves those two files untouched. It
  stops and reports rather than making the edit itself.
- The owner accepts the changed checksums. No save reads them (audit §2.4).

## Decision 3 — Habitat marks on save/load

**Owner's words:** "Decision 3 — Habitat marks on save/load: Leave save format unchanged in Track 2; add a brief warning note in
the tutorial text and log Habitat-mark persistence as a separate follow-up save task."

**Closes:** OD-4 ("Persist Habitat marks in saves").

**Binds:**
- Spec 01 `## 3.` **BR-5** (no step may require a Habitat mark to survive Save/Load; no copy may claim it is saved).
- Spec 01 `#### Step 7 \`habitat\` — AMENDED`: the warning sentence "The mark lasts for this session; if you load a saved game,
  check your Habitat Trees again." is now required, not provisional.
- Spec 02 `## 7. Save-file safety`, **SV-3** (Habitat marks stay session-only).
- Spec 04 `## Lane D` ("habitat copy BR-5") and `## 6. Native Windows playthrough checklist`, step 13 (Habitat marks do not
  survive save/load: expected).

**Implementation consequences:**
- No lane changes the save format, save schema or `persistence.js` storage shape in Track 2.
- **Follow-up task logged here: "Habitat-mark persistence on save/load".** It is a separate, future save task and is **not
  part of Track 2**. Because it changes what saves contain, it needs its own task packet and its own independent review
  (old saves, load of saves without Habitat data, and save/load round-trip). When it lands, the Step 7 warning sentence and
  BR-5 should be revisited in the same task.

## Decision 4 — 3D tutorial targets

**Owner's words:** "Decision 4 — 3D tutorial targets: Accept 1 Crop Tree, 1 Habitat Tree, and 2 competitors, and omit the
optional Stage 5 3D step."

**Closes:** OD-5 ("Optional Stage 5 3D sentence, and the objective targets").

**Binds:**
- Spec 01 `### Flow A — Hybrid` item 3 and `#### Step 8 \`walk-mark\` — NEW — "Mark Rack 1 at Eye Level"`: gate
  `rackMarksSinceBaseline`, targets shown `1 · 1 · 2`, progress line `Crop Trees marked: n/1 · Habitat Trees: n/1 ·
  Competitors marked: n/2`.
- Spec 03 `## 1. In-Stand Tutorial Objective Card` (OC-2, OC-3).
- Spec 01 `### 4.3 Stages 3, 4, 5 — UNCHANGED (one optional sentence in Stage 5)`: the optional `understorey` sentence is
  **omitted**.
- Spec 04 `## Lane D`: the writable-fence entry for `lessons/02-next-generation.js` ("Stage 5 optional sentence only, OD-5")
  is withdrawn. Lane D does not edit that file.

**Implementation consequences:**
- The targets are implemented as written in spec 01 Step 8. The gate's minimums and the displayed targets are unchanged by
  this decision.
- **These numbers are gameplay calibration approved by the owner, not a forestry rule.** Tutorial copy must not present
  "two competitors per Crop Tree" or any of these counts as a silvicultural standard.

### Decision 4 follow-up — completion gate now requires 2 competitors (2026-12-19)

**Mismatch found:** the step-8 objective card targeted 2 competitors (`Competitors marked: n/2`), but spec 01's completion gate
`rackMarksSinceBaseline{ ..., rivals: 1 }`, spec 02's objective `completeAt.PendingFell: 1` and the prototype all completed the
step with 1. A player could finish the step while the card still read `1/2`.

**Owner's words (2026-12-19):** "Go with requiring 2 competitors so the 3D progress card and the completion check in
`specs/interactive-3d-marking-tutorial-v1/01-product-design-and-tutorial-flow.md` agree (matching Decision 4: 1 Crop Tree,
1 Habitat Tree, and 2 competitors). Have a writer update Spec 01 (and the matching check note in `OWNER-DECISIONS.md` if
referenced) in fast mode on Opus 5.5, run a quick verification check, and push to `docs/track2-3d-marking-tutorial-spec-20261219`
— then close out Track 2 specs cleanly so the branch is ready once the weekend itch.io build ships."

**Resolution:** the gate and the card now both require **1 Crop Tree, 1 Habitat Tree and 2 competitors**. The bullet above
("The gate's minimums and the displayed targets are unchanged by this decision") is superseded for the competitor minimum: it
is now 2, not 1. The predicate is otherwise unchanged (in Rack 1, newly pending Fells since the step began, any source).

**Lines changed:** spec 01 Flow A item 3 ("1–2" → "2" crown rivals), Step 8 Field Notes and Overhead copy ("one or two" →
"two"), Step 8 gate (`rivals: 1` → `rivals: 2`; "at least 1 newly pending Fell" → "at least 2 newly pending Fells"), example
receipt ("3 marks" → "4 marks"); spec 02 objective `completeAt.PendingFell` 1 → 2 and the single-proposal reply example
`complete: true` → `false`; spec 04 playthrough steps 7, 8 and 10 and the Lane D `walk-mark` assertion; prototype gate
(`PendingFell >= 1` → `>= 2` in both counters) and copy, with harness checks that 1 competitor does not complete the step.

**Open note for Lane D (not a new rule):** the gate counts any newly pending Fell in Rack 1, so it can always reach 2 while the
rack has two unmarked trees the engine accepts for Fell; it does not require the Fells to appear in `rivalsOf`. The copy,
though, asks for "two of its rivals". Spec 01 has no rule for a Crop Tree that the engine ranks with fewer than 2 competitors
(spec 02 `rivalsOf` lists up to the top 5). Lane D checks on live Rack 1 data whether every plausible Crop candidate has at
least 2 `rivalsOf` entries and reports the result; if one does not, the owner decides the copy or rule. This is unverified.

## Decision 5 — "Minor sweep" stand-in model

**Owner's words:** "Decision 5 — \"Minor sweep\" stand-in model: Accept falling back to the closest clean tree model for
Track 2."

**Closes:** OD-3 ("Art for a 'Minor sweep' Sitka form").

**Binds:**
- Spec 02 `## 4. Readability data path`, **RD-2**: "Minor sweep → swept form (needs art, OD-3)" now reads, for Track 2,
  "Minor sweep → closest clean form".
- Spec 04 `## Lane C — Unity live marking + in-stand HUD`, Forbidden list ("scenes, prefabs and models unless a separately
  approved art brief exists").

**Implementation consequences:**
- Lane C maps Minor sweep to the closest existing clean tree form in `RackSitkaForms.Pick` and adds no model, prefab or scene.
- **No new art without an approved asset brief.** A swept Sitka form, if wanted later, needs a full asset brief per the
  repository rules (state, reference, scale, variants, LOD, Unity requirements, source/licence, acceptance criteria) and its own
  task.
- The hover bar still names the defect note "Minor sweep" from the engine (spec 02 RD-4 pattern), so the player still reads
  the stem form even though the model is clean.

## Decision 6 — Mouse controls

**Owner's words:** "Decision 6 — Mouse controls: Confirmed as recorded (left-click sprays, right-click clears, all six mouse
defaults accepted)." Earlier: "accept all six mouse defaults". The original mouse decision was "use left-click spray and
right-click clear, add it" (`MOUSE-CONTROLS-HANDOFF.md`, "Owner decision").

**Closes:** the six items in `MOUSE-CONTROLS-HANDOFF.md`, "Defaults the owner may change". There was no OD number for these.

**Binds:**
- Spec 03 `## 2.1 Spray can and mouse marking (owner decision, 2026-12-19)`, SP-1…SP-19; also spec 03 `## 2.`, `## 5.`,
  `## 6. Accessibility` (AX-2, AX-6, AX-6a) and `## 7. HUD acceptance checks`.
- Spec 02 `### 3.5 Undo / clear` (mouse sends the same single-item `proposals`; no wire field, route or refusal code added).
- Spec 01 Step 8 "Show me how".
- Spec 04 `## Lane C` (mouse work items and Unity gates; `ForestPlayer.cs` stays forbidden) and `## 6.` (step 1 mouse checks,
  step 8a).

**The six accepted defaults, as `MOUSE-CONTROLS-HANDOFF.md` states them:**
1. **Putting the can away:** press the key of the colour in hand with no tree aimed (SP-3).
2. **One can per walk:** each walk starts with `Spray: none`, and returning to Management drops the can (SP-5).
3. **Left-click with no colour only takes the mouse.** This is today's verified behaviour in the bridge walk (SP-9). Making it
   inspect like E would be a separate, small `RackStand` change and is not in V1.
4. **Right-click on an unmarked tree sends nothing** and shows a neutral hint. U and Backspace still send, and the engine's
   "no mark to clear" toast answers them (SP-11).
5. **Right-click with the mouse free does nothing** and does not capture (SP-13).
6. **Crop ↔ Habitat by spray is a swap.** Spraying Habitat on a Crop Tree, or the reverse, changes the mark in one step,
   because the engine already does that for the H and C keys (`Commands.Crop.cs`, `Commands.Habitat.cs`; spec 03 SP-7).

**Implementation consequences:**
- The alternatives listed beside these defaults (a dedicated put-away key, can away after each spray, left-click inspects,
  "Right-click to clear first" instead of the swap) are not implemented.
- Unchanged rules still hold: a Habitat Tree refuses Fell with the same toast; marks are staged only and never approved
  automatically; every rule stays in the C# engine; the capture click never sprays; observe-only walks have no spray; the 2D
  map's right-click is unchanged.

---

## Non-blocking review notes carried into implementation

From `MOUSE-CONTROLS-REVIEW.md` (no BLOCKING findings):

- **MR-N1** — Prototype, Flow A with 7 Work Plan rows: the return receipt covers Approve (existing layout, not a regression;
  extends RR-N1/RR-N2). Prototype only.
- **MR-N2** — SP-17 names two other mouse users; three more exist (`ForestBuildable.cs`, `ForestSawPit.cs`,
  `ForestWoodStorage.cs`), none conflicts. Lane C adds them to its post-rebase mouse-handler check.
- **MR-N3** — The capture rule relies on the "locked last frame" flag. Lane C updates it on every `UpdateHud` call, before any
  early return, and re-checks SP-15 if Resume or the welcome card ever locks the cursor.
- **MR-N4** — **Lane C must decide and record** which tree a click acts on while the E inspection card is open (keys use
  `inspection ?? target` today; SP-6/SP-10 say "the aimed trunk"). Record the choice in the Lane C handoff and in spec 03 SP-6/
  SP-10 through the normal spec-update route.
- **MR-N5** — Wording gaps: spec 01 "the key you pressed last is your spray colour" is close to but not exactly SP-2/SP-3;
  the prototype hint "Mouse taken. Click again to spray." is allowed by HB-3. Lane D/C tidy copy when they touch it.
- **MR-N6** — Prototype only: a spray click keeps the mock aim on that trunk. Does not apply to the game's centre-dot aim.

From `RE-REVIEW.md`: **RR-N1** (Work Plan panel overlaps the return receipt) and **RR-N2** ("Nothing was approved" note
below the fold at 1280×720) are **prototype-only** cosmetic notes. Lane D should still check the real Management page's
receipt and plan layout at 1280×720 during its rendered review.

## Base moved: start from the live integration tip

`origin/integration/2d-sim` has moved from the Track 2 base `300d6796ea990a0dd991292db33662d88b618711` to
`cfbb8279b7fe5c06a49f9843a3f281de670a550f` (seen after `git fetch origin --prune` for this record). Implementation lanes A, B and
D must start from the **live** integration tip at their own start, not from `300d6796`, and must re-verify every file/line
citation they rely on from `00-LIVE-CODEBASE-AUDIT.md` and specs 01–04 before editing. Lane C keeps its own base rule from
spec 04 (the bark-paint branch) and re-verifies its Unity citations the same way. A citation that no longer holds is reported
in the lane handoff, not silently re-pointed.

## Not verified

This file records decisions. No Unity, dotnet, test suite, launcher or browser was run for it. The only check run was the
`git grep -c` count in Decision 2.

For the Decision 4 follow-up, the only check run was the prototype smoke harness in headless Edge (229 PASS, 0 FAIL, ERRORS
none). Synthetic browser events only; no Unity, dotnet, repository test suite, launcher or physical mouse.
