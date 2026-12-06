# FACT-CHECK — engine behaviour behind the encyclopedia's Practical and Technical copy

Read-only inspection of `Tools/MultiRackSitkaP1Lab/src/Core/**` at base `f2a9ae23a79cfcddc544115c535ec16850f696c4` (no file in
`src/Core` was changed). Paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Core/`. Line numbers are at that base.
The design handoff (`ui-blend-design/DESIGN-HANDOFF.md` §3.7) left three points "to be confirmed": regeneration ranges, the
H/D stability thresholds of 80 and 100, and the weighting of the crowding score. All three are settled below.

## Headline findings

1. **Regeneration is driven by a 0–1 light index under the crowns, not by basal area.** There is no basal-area range in
   any regeneration rule. Natural Sitka seedlings, planted oak and planted beech each read the light index of their ground
   cell through piecewise-linear tables; bramble and bracken grow towards a light-driven cover; deer browsing depends on
   height and shelters. The mock-up's "target basal-area ranges for regeneration" do not exist in the engine, and the copy
   says so.
2. **There are no H/D thresholds of 80 or 100.** Slenderness (height ÷ DBH, same units) enters the windstorm exposure index
   smoothly as `(H/D ÷ 70)²`, together with height, dominance, openness and recent openings. The only thresholds are on the
   combined index (Stable < 1.5 ≤ Watch < 3 ≤ Exposed), and the engine itself labels those as game settings. Storms are
   switched off in the Scenario 1 tutorial woodland. The stem-form check uses slenderness relative to the stand median, not
   absolute values. The copy uses a worked example (20 m / 25 cm = 80) only to explain the ratio, and states that there is no
   cut-off.
3. **The crowding score is a distance-weighted diameter ratio over living neighbours within 8 m.** Each neighbour adds
   `(its DBH ÷ max(1 cm, target DBH)) ÷ max(0.5 m, distance)`. Neighbours are ranked by that contribution (ties by tree id)
   and the top five are listed with their share of the total; share bands are Low < 5 %, Moderate 5–10 %, Strong ≥ 10 %.
   Height, crown radius and species are not used. The score slows diameter growth by `1 ÷ (1 + score ÷ Ci50)` (Sitka and
   oak 5, beech 6.5) and shrinks the crown target; it does not slow Sitka height growth.

## 1. Regeneration, light and basal area

| Fact | Value in the engine | Citation |
|---|---|---|
| Light index | Relative 0–1 index per ground cell; reach = crown radius × 1 + 2.5 m; vertical effect = clamp(h ÷ 8 m); product of (1 − influence) over living trees only. The engine's own caveat: not a field light measurement. | `CanopyLightEvaluator.cs:82` (`ShadeBufferM = 2.5f`), `:84` (`ShadeReachPerCrownRadius = 1f`), `:86` (`VerticalFullHeightM = 8f`), `:89–93` (caveat); header `:3–8` (only living trees) |
| Natural Sitka seedlings: light response | Piecewise through (0, 0) (0.10, 0.10) (0.20, 0.30) (0.25, 0.50) (0.55, 0.90) (1.00, 0.80) | `MultiArea/Stage5Models.cs:64–65`; `MultiArea/Stage5Juvenile.cs:11–29` |
| Natural Sitka seedlings: shade loss | 20 % a year when the response is below 0.15 (that is, light index below ≈ 0.125) | `MultiArea/Stage5Models.cs:62–63`; `MultiArea/Stage5Juvenile.cs:69–70` |
| Seed production | Maturity starts at 20 years, full at 30 | `MultiArea/Stage5Models.cs:68–69` |
| Bramble / bracken target | `0.8 × (0.1 + 0.9 × light)`: ≈ 8 % cover in deep shade to 80 % in full light | `MultiArea/Stage5Undergrowth.cs:10–17`; `Stage5Models.cs:110–111` |
| Undergrowth loss for short juveniles | `0.35 × cover × clamp((1.5 − h) ÷ 1.2)`: full at ≤ 0.3 m, none at ≥ 1.5 m | `MultiArea/Stage5Undergrowth.cs:26–36`; `Stage5Models.cs:104–106` |
| Planted oak: growth table | light 0 / 0.01 / 0.05 / 0.1 / 0.15 / 0.2 / 0.3 / 0.4 / 0.5 / 1 → 0 / 0 / 0.02 / 0.07 / 0.15 / 0.3 / 0.6 / 0.8 / 1 / 1 | `MultiArea/Phase2Models.cs:131–132`; `MultiArea/Phase2Rules.cs:68–69` |
| Planted oak: survival table | light 0 / 0.01 / 0.05 / 0.1 / 0.15 / 0.2 / 0.3 / 1 → 0.2 / 0.3 / 0.55 / 0.75 / 0.9 / 1 / 1 / 1 | `MultiArea/Phase2Models.cs:134–135`; `MultiArea/Phase2Rules.cs:75–79` |
| Planted beech: growth table | light 0 / 0.02 / 0.05 / 0.1 / 0.2 / 0.35 / 1 → 0 / 0 / 0.15 / 0.35 / 0.65 / 1 / 1 | `MultiArea/Phase2Models.cs:153–154` |
| Planted beech: survival | Legacy rule: 20 % loss a year when growth response < 0.15 (light below ≈ 0.05) | `MultiArea/Phase2Rules.cs:75–79`; `Phase2Models.cs:142–156` |
| Promotion to an adult tree | 3.5 m tall and light ≥ 0.2 (oak) or ≥ 0 (beech) | `MultiArea/Phase2Models.cs:130`, `:152`; `MultiArea/Phase2Rules.cs:137–138` |
| Browsing | Palatability oak 1.0, beech 0.5; fully exposed ≤ 1.2 m, out of reach ≥ 1.8 m | `MultiArea/Phase2Models.cs:139`, `:157` |
| Planting | 3 years old, 0.6 m tall, ≥ 0.7 m from a living adult stem | `MultiArea/Phase2Models.cs:210–214` |
| Shelters | Protect only within 0.25 m of the sapling, for 8 years | `MultiArea/Phase2Models.cs:217–218`; `MultiArea/Phase2Annual.cs:494–505` |
| Spot clear | A circle of 1 m² (radius √(1/π)) | `MultiArea/Phase2Models.cs:221` |
| Basal area in the engine | Reported as Σ DBH² × π ÷ 40 000 ÷ area (m²/ha). No regeneration rule reads it. Its only rule use found is the mixed-species density mortality budget (0.125 of stand basal area, racks with oak or beech); Sitka-only racks use the relative-density boundary. | `AnnualRules.cs:200`; `MultiArea/Phase2Models.cs:197`; `MultiArea/Phase2MixedDensity.cs:17–27` |

**What the copy says.** Regeneration Lens, Sessile Oak, European Beech and Planting pages give the table values in plain
words, describe the index as a comparison inside the simulator, and state that basal area does not decide regeneration. Basal
Area's Technical level explains the mortality budget and the absence of a basal-area target for regeneration. The 40–55 m²/ha
and 15–25 % figures appear only as the tutorial's teaching guidance (from `tutorial/lessons/01-reading-releasing.js`), labelled as such.

**What the copy does not say.** No basal-area range for regeneration, no shade-tolerance rating beyond the tables, no
claim about seedling numbers per hectare.

## 2. Height-to-diameter slenderness and stability

| Fact | Value in the engine | Citation |
|---|---|---|
| Simplified exposure index (windstorms on) | `V = (H/20)² · min(1, H/Htop)² · (H/D ÷ 70)² · (1 + 0.6·light) · (1 + 0.8·recent opening)`, D in metres. The engine floors height and diameter at 0.01 m and local top height at 1 m. It clamps light to [0, 1] and floors recent opening at 0 with no upper bound. Site and edge multipliers are 1, and output is bounded to [0, float.MaxValue]. | `NaturalProcesses/StormVulnerability.cs:8–10`, `:24–37` (`:28` H/D, `:32–33` index) |
| Bands | Stable < 1.5, Watch < 3, Exposed ≥ 3; "a relative model judgement … not a failure probability. Band thresholds are gameplay calibration." | `NaturalProcesses/StormVulnerability.cs:20–22`, `:46–49`; `NaturalProcesses/NaturalProcessText.cs:13–15` |
| Felling adds recent openings | Executed fells add 1.0 to their cell's recent-opening value when the windthrow model is on | `MultiArea/MultiAreaContinuation.Commands.Plan.cs:269–278` |
| Openings fade | × 0.5^(1/3) a year: half about every three years | `MultiArea/JayWindstorms/WindstormStep.cs:13` |
| Scenario 1 tutorial woodland | `stormModel: 0` (storms off), `standingDeadwood: false` | `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:28–31` |
| Stem-form check | Slenderness `100 · h ÷ DBH` compared with the stand median: fork < 0.80 ×, coarse < 1.0 ×, minor sweep ≥ 1.15 × or < 0.90 × (with other conditions) | `MultiArea/Marteloscope.cs:86–98`, `:233`, `:176–186` |
| Why crowded trees get slender | Sitka height growth follows an age-based site curve (no competition term); diameter growth is multiplied by `1 ÷ (1 + CI ÷ Ci50)` | `AnnualRules.cs:132–136` (model 0), `:170–173` (connected-woodland model) |

**Not implemented:** the mock-up's H/D thresholds of 80 and 100. There is no absolute slenderness cut-off anywhere in
`src/Core`. **What the copy says:** slenderness explained with a worked ratio, the exposure score described in plain words
with its factors, the bands named and described as game settings, "there is no fixed slenderness cut-off in the simulator",
and storms off in the tutorial woodland. The test `tests/encyclopedia/encyclopedia.test.mjs` fails if copy says "above 80",
"over 100" or "80–100".

## 3. Crowding score and the top-5 competitors

| Fact | Value in the engine | Citation |
|---|---|---|
| Neighbourhood | Living trees within 8 m (distance > 8 m skipped); the target itself excluded | `PlayerCompetitionDiagnostics.cs:41–47`; `SpeciesProfile.cs:42` |
| Term per neighbour | `(neighbour DBH ÷ max(1, target DBH)) ÷ max(0.5, distance)` | `PlayerCompetitionDiagnostics.cs:48`; same arithmetic as growth: `AnnualRules.cs:111–125` (`:122`); floor `SpeciesProfile.cs:43` |
| Share and band | share = 100 × term ÷ total; Low < 5 %, Moderate < 10 %, Strong otherwise | `PlayerCompetitionDiagnostics.cs:56–58` |
| Ranking | By contribution descending, ties by ordinal tree id; top five listed; remaining count and share reported | `PlayerCompetitionDiagnostics.cs:60–64` |
| Planned removals | A hypothetical "after" total excludes pending/approved Fell neighbours; read-only | `PlayerCompetitionDiagnostics.cs:34–38`, `:49–51`, `:62` |
| Growth effect | DBH increment × `1 ÷ (1 + CI ÷ Ci50)`; Ci50 Sitka 5, oak 5, beech 6.5; crown target = potential × response (model 0) or potential ÷ √(1 + CI ÷ Ci50) (C2 model) | `AnnualRules.cs:132–141`; `SpeciesProfile.cs:38`; `MultiArea/Phase2Models.cs:125`, `:147`; `CrownModel.cs:11–16`, `:37–39` |
| Not used | Height, crown radius, species | `PlayerCompetitionDiagnostics.cs:48` (only DBH and distance) |

**What the copy says:** the formula in words, the 8 m radius, the 1 cm and 0.5 m floors, ranking, shares and bands, and the
growth multiplier. The score is called the "crowding score" throughout; the engine's code name is never printed.

## 4. Other engine facts the copy relies on

| Copy statement | Citation |
|---|---|
| Status-bar Average diameter is the arithmetic mean DBH of living trees, all racks pooled; History has a separate quadratic mean | `MultiArea/WoodlandStandSummary.cs:9`, `:33–35` |
| Sitka DBH potential 1.2 cm a year, shrinking to nothing at 120 cm | `SpeciesProfile.cs:40–41`; `AnnualRules.cs:134` |
| Crop Tree and Habitat Tree candidates; crown position from top height (100 largest stems/ha; 95 % / 85 % / 70 %); cavity note at age ≥ 60 and DBH ≥ 40 cm; crop candidates from the top 20 % by DBH, Class A, dominant or co-dominant | `MultiArea/Marteloscope.cs:65–69`, `:80–82`, `:107`, `:176–186` |
| Habitat designation changes nothing biologically; refused while the tree has a Fell or Prune order; clears a Crop mark | `MultiArea/MultiAreaContinuation.Commands.Habitat.cs:9–40` |
| The engine never fells a Habitat Tree; the page removes the designation first after a confirmation | `src/Ui/multi/commands.js:248–256` |
| Scenario 1 starter has a 4.0 m tree-free strip from 18 m to 22 m, full length, across the rack boundary (tutorial convenience) | `MultiArea/ForestMaker/Year0RackClearance.cs:5–11`, `:23–27`; applied on creation `MultiArea/ForestMaker/ForestMakerGenerator.cs:263–266` |
| No rutting or machine-traffic logic | `Corridors/CorridorStatus.cs:32–33` |
| Growth and crowns use the whole connected woodland across racks; Work Plans and summaries stay per rack | `MultiArea/MultiAreaContracts.cs:204` |

## 5. Statements that are general forestry knowledge, not engine facts

Kept short and uncontroversial, with no figures and no citations: Sitka spruce is native to the Pacific coast of North
America and is the most widely planted conifer in Irish and British forestry; sessile oak is native to Ireland and Britain,
long-lived and rich in associated species; beech is native to mainland Europe and southern Britain and was introduced to
Ireland; continuous cover avoids clear-felling and covers systems such as single-tree selection, group selection and irregular
shelterwood; extraction racks are corridors for harvesters and forwarders. These should get a source check by a forestry
reviewer before release (see IMPLEMENTATION-HANDOFF, NOT TESTED).

## 6. Tutorial teaching guidance repeated in the copy (not engine rules)

10–12 m Crop Tree spacing, about 70–100 Crop Trees per hectare at maturity, 40–55 m²/ha for an unthinned Sitka plantation, a
15–25 % first thinning and the 5-year review cycle. Source: `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:10–11`,
`:24`, `:44`, `:62–64`, `:124`, `:151` (the file states these are owner-provided teaching guidance, not engine rules). The
encyclopedia labels them as the tutorial's guidance.
