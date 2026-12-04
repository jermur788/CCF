# Fable — CCF 2D simulator introduction: three independent design concepts

**Date:** 2026-12-04. **Status:** OWNER-REQUESTED DESIGN EXPLORATION ONLY — ready for user dispatch; not running, no implementation authority. **Difficulty:** medium creative UX design. **Provider:** Fable, as requested by owner; actual model and available design tools to be established in the receiving chat. **Task class:** PACKET ONLY for concept exploration; any later production onboarding workflow requires its own approved scope/spec as appropriate.

## Assignment

Create three distinct alternative visual design concepts for the introduction to the standalone CCF forestry simulator. Each alternative should cover the complete three-part introduction below, in sequence, so the owner can compare the actual proposed experience rather than isolated opening screens. Deliver visual wireframes or mock-ups using the receiving chat's available capabilities. Explain each alternative briefly. The owner will choose whether to develop any of them.

The original Unity introduction existed as three sequential pages. The owner has tried recreating it in the standalone simulator and is not satisfied with the current result. The purpose of this assignment is independent creative exploration, not a reconstruction of the existing artwork. No visual direction is prescribed: determine the design yourself. No prior artwork, palette, composition, typography, illustration, visual hierarchy, layout or style preference is supplied. The descriptions below identify content, not prescribed UI components. Preserve the existing player-facing wording in the concepts; do not silently rewrite, omit or invent claims. Any proposed copy changes must be separately identified for owner consideration.

## What the simulator is for

CCF is a forestry management and learning simulator centred on continuous-cover forestry in an Irish context. The player observes a forest, chooses which trees to retain and which competing trees to remove, plans interventions, approves work, advances ecological time and observes the consequences. Repeated decisions affect timber production, tree growth and competition, light, recruitment, browsing, species diversity, habitat, resilience and economics. It is intended to teach management judgement through visible consequences over decades, not prescribe one universally correct treatment. Smaller private woodland and farm-forest owners/managers are the primary reference audience; learners may be unfamiliar with forestry.

The standalone version presents the forest through an interactive map and an angled 2.5D view. It is a separately developed simulation environment, not the Unity game running in a browser. Its longer-term direction is substantive forestry-information and workflow parity with the 3D presentation and eventually a shared simulation engine, not a claim that the numerical models already match. Existing 2D experiments use synthetic forests; they must not be presented as validated Irish field forecasts. The original Unity Scenario One copy below describes the intended first forestry transformation experience; it does not prove that the current standalone experimental roster, dimensions or available actions match the Unity scenario. Do not promise current availability of every roadmap feature.

## Roadmap context (for understanding, not a requirement to add roadmap content to the intro)

The accepted overall direction is a sequence of eight independent Irish forestry scenarios, teaching different woodland situations and expanding understanding of tree species and life stages. The accepted teaching order is:

1. Inherited Sitka Plantation
2. Working Mixed Forest
3. New Farm Woodland
4. Neglected Broadleaf Wood
5. Exposed Upland Forest
6. Atlantic Oakwood
7. Wet Woodland and River Valley
8. Complete Irish Forest Estate

Scenario One teaches transformation of an even-aged Sitka plantation into a productive continuously covered forest with Sitka, Oak and Beech. Subsequent scenarios are intended to introduce at least one new encountered or plantable species where appropriate, and deepen understanding of species and forest development. Each scenario is an independent forest; knowledge and experience carry over, not the same inventories or forest. The first complete external demo remains Scenario One. Exact later species, site designs and mechanics remain subject to separate approvals.

The wider product direction is Stage 1 forestry management simulation; Stage 2 expanded land-management simulation (fruit/nut trees first, then possible water, habitat and infrastructure systems); Stage 3 optional manual/hybrid solo execution; Stage 4 physical cooperative world. These are future directions for the broader project, not features of today's 2D simulator or content that needs to be included in the three intro screens.

For the 2D programme specifically, the owner-directed parity roadmap covers forestry inspection/competition information, light, seed-bearing, regeneration and management workflows. Recent work includes standalone 2D/2.5D visualisation and management graphics; the reviewed graphics branch and in-progress mouse fix are separate from this concept task. The source of truth for actual implemented capabilities is the inspected repository and exact runtime, not this brief.

## Original Unity player-facing copy (verbatim wording)

The source is the locked production-copy document, cross-checked against the Unity C# copy. Editorial descriptors below identify text groups only; earlier visual instructions have deliberately been removed. Navigation words are included as existing copy, not a requirement for specific control styling.

## Page 1

Eyebrow: INTRODUCTION
Title: What is Continuous-Cover Forestry?

Continuous-cover forestry keeps a forest continuously wooded while it is managed. Instead of clear-felling the whole stand, trees are removed selectively and new generations establish beneath and between those that remain.

Additional statement:

The forest is renewed gradually over time, creating a mixed-aged, more resilient and productive woodland.

Progression:
- BEFORE — Even-aged Sitka plantation
- SELECTIVE TRANSFORMATION — Mature trees retained; openings allow regeneration
- DEVELOPED CCF STRUCTURE — Productive trees, broadleaf diversity and new generations

Principles:
- Keep forest cover
- Manage repeatedly over time
- Encourage regeneration
- Build varied structure

Footer: CCF is a long-term process of repeated decisions, observation and adaptation.
Action: Next

## Page 2

Eyebrow: INTRODUCTION
Title: How CCF works over time

CCF is a cycle of decisions, observation and adaptation. Retain continuous forest cover as you create space for new generations and review how the stand develops.

Five management steps:
1. Observe the stand
   Read its structure, regeneration and growing conditions.
2. Retain and select
   Keep productive trees and select competing trees for removal.
3. Create space and light
   Remove selected competitors to make suitable conditions for young trees.
4. Regenerate and establish
   Encourage natural regeneration and establish other species for a diverse forest.
5. Review and repeat
   Observe the response, adapt decisions and repeat management over many years.

Footer: Retained trees, regeneration and varied ages and sizes build a continuously covered forest over time.
Actions: Back | Next

## Page 3

Eyebrow: SCENARIO ONE
Title: Scenario One — Transforming a Sitka Plantation

You begin with an even-aged Sitka plantation. Your task is to retain the best Sitka, create the conditions for change, and work out how to establish both Oak and Beech so that the future forest contains all three.

 INITIAL STATE — Even-aged Sitka plantation
 REPEATED SELECTIVE MANAGEMENT
 Over many years
 LONG-TERM GOAL — Sitka, Oak and Beech under continuous cover

Initial state:
- Largely one species
- Similar ages and sizes
- Regular plantation spacing

Target state:
- Productive Sitka retained
- Both Oak and Beech established
- Varied ages and sizes
- Regeneration beneath and between trees
- Continuous cover and varied structure

Key idea:
Transformation is gradual. Repeat management cycles, observe the forest's response and adapt your next decisions.

Footer: Establish and retain all three species while maintaining a productive, continuously covered forest.
Actions: Back | Begin



## Scope, handback and stop conditions

This is a new, non-production design lane. No production source, Unity, existing UI assets, active development branches, saves, integration or builds may be changed. No physical Ops/Unity reservation is required or granted for browser-only concept work. The concepts are not screenshots of a running simulator and must be identified as proposals. Do not infer owner acceptance or start an implementation agent.

If the receiving chat can access GitHub and needs to publish substantive results there, use a unique new docs-only branch based on the exact handoff commit, with a new sibling concept-results folder under `Docs/Handoffs/MultiRack-Simulation-20261204/` and no overlapping writes; register the actual actor and writable paths before publishing, and verify readback. Otherwise return the three concepts in the chat and disclose the publication limit. Do not require the owner to supply any visual guidance before creating the alternatives. If an exact current implementation fact cannot be verified, label it unknown rather than inventing it.

## Source provenance

- Source/context read base: main `bdeb6a324acaf4129c10fb0846faac8b64974360`; live coordination board inspected at blob `39d4ffd38da382cf540fcd77ecf3b61605061fd8`. No canonical context source is changed by this packet; publication/mirror refresh is not triggered.
- [Locked Unity production copy](https://github.com/jermur788/CCF/blob/bdeb6a324acaf4129c10fb0846faac8b64974360/specs/scenario-one-three-page-onboarding-v1/production-copy.md), blob `81a1ac43ccc8cae86f2b580e40c16c51a5e15f35`. Previous visual directions intentionally excluded from the supplied brief; consult the text only if needed.
- [Unity copy implementation](https://github.com/jermur788/CCF/blob/bdeb6a324acaf4129c10fb0846faac8b64974360/Assets/ForestPrototype/UI/ScenarioOneOnboardingCopy.cs), blob `e1d90daf37e019dc2b8a731936bed063fd294405`.
- [Game brief — eight-scenario teaching order and wider stages](https://github.com/jermur788/CCF/blob/bdeb6a324acaf4129c10fb0846faac8b64974360/Docs/Project/game-brief.md), D-078/079/080.
- [Owner-directed 2D parity roadmap #881](https://github.com/jermur788/CCF/issues/881).
- [2.5D graphics candidate #901](https://github.com/jermur788/CCF/issues/901); [separate mouse-control work #904](https://github.com/jermur788/CCF/issues/904).
- The current standalone intro wording/render has not been inspected in this handoff. The owner's requested content basis is the original Unity intro; it is not represented as the current standalone screen.

**Owner next action:** paste the handoff URL into a fresh Fable chat and ask for three complete visual concept alternatives. Return the concepts to the owner for selection only.
