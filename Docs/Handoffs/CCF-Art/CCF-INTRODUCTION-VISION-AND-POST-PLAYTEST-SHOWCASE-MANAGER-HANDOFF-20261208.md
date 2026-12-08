# The Continuous Cover Forester — introduction, development vision and post-playtest showcase

Date: 2026-12-08  
Recipient: CCF Overall Manager (#425)  
Status: OWNER DIRECTION CAPTURE + CREATIVE PROPOSALS FOR REVIEW — NOT production approval, implementation grant, or release commitment.

## 1. Purpose and context

Consolidate the 7 December owner discussion about the simulator's working title, missing introduction screens, broader future capabilities and whether a video should follow the small player test. The owner asks for this handoff on 8 December. Do not treat creative options as accepted merely because they were discussed. The purpose is to allow the Overall Manager to reconcile the roadmap and prepare a coherent owner-review concept without diverting current gameplay development.

Browser/GitHub-only documentation lane; no native worktree, Unity, build, source/asset changes, merge, or execution claim. Difficulty: moderate creative/product communication, potentially higher for later implementation. Provider: ChatGPT GPT-6.2 in Game Dev project; actual runtime/effort and external capacity not established. Observed main base: `bdeb6a324acaf4129c10fb0846faac8b64974360`; live active-tasks read on 8 December before this isolated docs branch was created. Prior attached context snapshot is 19 November at `852304d8a668d6ee2b04547aaec751be6b462c53`, not asserted current; no canonical context change in this handoff. No physical reservation or production lane needed for this read-only concept consolidation.

## 2. Direct owner directions (authority)

- Working title: **The Continuous Cover Forester** (exact spelling, including “The”; not Continual). CCF remains project shorthand; final commercial naming/rights checks are not established.
- Art: highly realistic nineteenth-century landscape oil painting, primarily Peder Mørk Mønsted, secondarily Carl Frederik Aagaard. Natural greens, soft light, subtle painterly texture, botanically credible trees; no cartoon, fantasy, exaggerated brushwork or overly theatrical light.
- Visual narrative: transformation of a conventional Irish Sitka spruce plantation into a structurally diverse continuous-cover forest, alongside the beauty and ecological complexity of native Irish Atlantic rainforest. These are distinct forest types; no guaranteed transformation into ancient rainforest.
- Atmosphere: calm, observational, grounded; “a realistic forestry simulator presented as a living oil painting.”
- The current demo is limited relative to the overall intended product. Explicitly distinguish what the actual player-test build supports from planned capabilities, including that walking in the 3D view is not available in the demo under discussion. This statement is build-specific owner context, not a denial that separate historical Unity prototypes support walking.
- The owner identified introduction screens 1 and 2 as the missing elements, supplied three existing introduction screenshots and requested design options.
- The owner explicitly corrected the future-vision framing: include using maps and drone footage/data to define property/plot size and boundaries; reconstruct starting positions of individual trees from survey data; import international marteloscope datasets as a training tool. These are intended capabilities, not implemented features, validated accuracy claims or promises of delivery dates.
- Owner asked whether a short video after the small player test would be worthwhile versus illustrated pages alone. The following video recommendation is a proposal, not an instruction to start production.

Pinned owner art reference: https://github.com/jermur788/CCF/blob/0699335df931b4e89bfdd60b5baeaeb0f240d6c1/Docs/Handoffs/CCF-Art/CCF-2D25D-MONSTED-AAGAARD-TWO-FOREST-MOCKUPS-20261203.md

## 3. Preserve the existing teaching sequence

The supplied screenshots (7 December, 12:29 local) show elegant serif headlines, pale sky, a panoramic forest progression, dark reflective foreground, restrained gold accents and Back/Next/Begin controls. Their teaching structure:

| Position | Content | Status for this proposal |
|---|---|---|
| 1 | Opening title / visual identity | Missing; propose options |
| 2 | Current demo and broader development vision | Missing; propose options |
| 3 | What is Continuous-Cover Forestry? | Existing supplied screenshot |
| 4 | How CCF works over time | Existing supplied screenshot |
| 5 | Scenario One — Transforming a Sitka Plantation | Existing supplied screenshot |
| 6 | Begin simulation | Transition into actual playable build |

Existing teaching progression: retain continuous cover; manage repeatedly; encourage regeneration; develop varied structure; observe, retain/select, create space/light, regenerate/establish, review and repeat. Scenario One begins with Sitka and aims at retaining productive Sitka while establishing Oak and Beech. Preserve these concepts and avoid unnecessary pre-test redesign of the three supplied screens. Do not claim that the pictured target structure is a guaranteed outcome. Add Work Plan approval, annual advancement and review only where relevant to the actual build, without changing the approved gameplay workflow.

Historical #243/#244/#245 onboarding coordination records on main describe a prior three-page Astra refresh, integrated with a narrow exception waiver, formal test gate FAIL (288/289) and no owner playtest/build acceptance in that record. Do not conflate this record with the exact current standalone demo or infer the supplied images' implementation lineage. Verify the intended build and reuse its existing intro presentation before authoring a production plan. No historical gate changes here.

## 4. Screen 1 — title concept options (not approved)

A — **The living landscape**: a full-screen original oil-painted working forest, visibly Sitka-origin with modest oak/beech regeneration, retained mature conifers, small selective openings, occasional plausible stumps or deadwood, soft Atlantic daylight. Title in quiet negative space, separate from background, simple ivory/forest-green typography. More immersive and artistic.

B — **The forester's journey**: panoramic illustration of a plantation progressing towards an irregular working forest, a pale sky for the title and dark foreground for navigation. Direct continuity with the existing three pages. Avoid clearfell-like gaps, artificial uniformity or portraying native rainforest as an inevitable end state.

Recommended combination: A for screen 1, B-style clear editorial comparison for screen 2. Owner has not selected a composition. Exact title text: The Continuous Cover Forester. Proposed subtitle: An Irish Forestry Simulator. Preferred proposed tagline: “Understand the forest. Shape its future.” Other options: “One forest. Many generations.” / “From real forests to future landscapes.” Place “Early development demo” clearly and keep text/navigation editable and separate from art. Proposed Continue/Next; skip/revisit behaviour to be approved. No final logo or production asset approved.

## 5. Screen 2 — current experience versus wider vision

Suggested headline: **Beyond the forest simulation** or **From simulation to real-world forestry**.

The project is intended to be both a game and an educational/training and management-exploration environment, not simply a future graphics upgrade. Proposed visual: a continuous illustrated landscape or three related vignettes connecting real-world survey/maps (left), simulated forest management (centre), and immersive woodland (right). Use clear labels distinguishing current build footage from future concept art. Prefer the existing typography and gold navigation to a conventional promotional feature grid.

Six capability themes for the wider vision:

| Theme | Player-facing meaning | Status/boundary |
|---|---|---|
| Real woodland representation | Define plot/property boundaries and scale using maps, aerial imagery and drone survey data; recreate real places. | Owner-stated future direction; exact sources/formats/rights undecided. |
| Individual-tree inventory | Import or derive tree positions from suitable survey data; include species and measurements where reliable and available. | Owner-stated positional ambition; extra attributes are proposals, not automatic detection guarantees. |
| Education and professional training | Reconstruct suitable international marteloscope plots, practise tree selection and compare interventions. | Owner-stated future direction; inventory completeness, georeferencing, permission and model validity need separate checks. |
| Long-term management | Compare thinning, regeneration, species mixtures, timber, habitat, resilience and financial trade-offs over decades. | Some management already exists in project lineages; exact demo scope to verify; no validated forecasting claim. |
| Immersive exploration | Connected 2D and walkable 3D views, inspecting trees and experiencing consequences. | Future capability for this demo; separate existing Unity work not erased. |
| Wider land management | More scenarios/species; orchards, water, habitats, infrastructure, timber/natural construction; eventual manual/physical and cooperative work. | Long-term staged vision from Game Brief, not a commitment to immediate feature delivery. |

Possible player-facing copy (draft):

> **This early demo** — Explore a controlled continuous-cover forestry scenario and see how management decisions influence the development of a forest over time.
>
> **Where we are heading** — Recreate real woodlands from mapping, drone surveys and tree inventories. Learn through international forestry training plots, compare management strategies, and experience developing forests in immersive 3D. Over time, the simulator is intended to expand into more woodland types and wider land management.
>
> This is an early development preview. The wider capabilities illustrated here are not yet available in this demo. Your feedback helps shape what comes next.

Before release replace broad current-capability wording with verified features of the exact testing build. State walking in 3D is unavailable in this demo. Avoid implying actual drone import, real-world reconstruction, professional predictive validation, individual-tree identification accuracy, fully developed future ecologies or multiplayer already exist. Future concept art clearly labelled. If the screen is too dense, use short themed labels plus a concise current/future distinction; defer detailed roadmap explanation to video or external project page.

## 6. Post-playtest development showcase (recommendation)

Complete illustrated pages for the small test; they are sufficient for onboarding and can test whether players understand CCF and the demo's scope. After feedback and priority repairs, a short 2–3 minute external-facing development showcase is recommended, not a cinematic prerequisite. Target forestry owners/managers, students, educators, marteloscope networks, researchers, contributors and simulation players.

Illustrative 2:30 storyboard (timings are editorial estimates, not delivery commitments):

| Time | Segment | Evidence/presentation |
|---|---|---|
| 0:00–0:15 | Title and forestry purpose | Living oil-painting identity |
| 0:15–1:00 | What works today | Genuine recording of exact tested build; inspect, manage, advance time and compare actual outcomes where verified |
| 1:00–1:25 | Bring real forests into the simulator | Labelled future concept: survey, property polygon, inventory, reconstruction |
| 1:25–1:50 | Learning and training | Labelled future concept: international marteloscope imports, alternative treatments, additional forest types |
| 1:50–2:15 | A living landscape | Labelled future concept: 3D exploration, wider ecology/forestry, land-management ambition |
| 2:15–2:30 | Close | Working title, development stage and invitation to participate |

Use restrained motion (gentle crossfades, slow camera moves over paintings, ambient sound and optional narration/captions). No simulated first-person camera footage misrepresented as current gameplay. Do not invent player-test endorsements, performance, accuracy, partnerships, release dates or capabilities. Actual tested gameplay is central; illustrative future sequences are visually and verbally distinguished. Consider a shorter edit later for sharing, not an immediate requirement.

## 7. Reusable art and low-cost delivery

One coherent asset collection: title landscape, plantation transformation, real-world mapping/drone inventory concept, training plot concept, native Atlantic woodland, wider managed landscape. Reuse across intro pages, showcase and possible future website. Keep clean background artwork separate from title, copy, indicators and controls; use stage-appropriate navigation, legible at 720p and 1080p, captioning and a skip/revisit option if approved. No need for advanced animation or eight scenario paintings before the small test. Keep current teaching artwork until changes are approved.

The chat contains three user-supplied screenshots and generated exploratory images/wireframes from 7 December. The generated editorial illustration includes blank panels and is not a finished loading screen or complete paired mockup. No screenshots, AI art or binaries uploaded to GitHub by this handoff. Source/rights/provenance and production asset acceptance remain separate; no rights clearance implied. Manager should request the actual chat images if needed for visual review. The handoff itself is sufficient to recover intent, not the original images.

## 8. Manager next action and acceptance gates

1. Reconcile this latest owner direction against live roadmap/decision authority (including real-world data ambitions) and identify the intended player-test build. The prior search found no single complete roadmap covering all owner examples. Do not assume omissions are rejection; distinguish owner-stated direction from proposed details.
2. Present two rendered alternatives for the first two screens (or A title plus B current/future comparison) for owner visual review. Preserve existing screens 3–5 and direct transition into the build. Concept exploration only; no production launch or source edit until approval.
3. For production: classify scope. A bounded static-art/copy replacement may be PACKET ONLY if truly isolated; new first-launch flow, navigation/persistence or cross-system UX is SPEC REQUIRED. Obtain applicable approved spec/plan/tasks/requirements before dispatch. Inspect and reuse existing intro implementation, name exact target branch/build, file allowlist, one writer, active-tasks and physical custody/leases as applicable. Route local Unity or 2D implementation according to the actual build; do not assume same presentation code. No Windows build before applicable owner gate.
4. Pre-test acceptance: exact working title; clearly distinct demo/current and future claims; no invented functionality; readable at target resolutions, correct Next/Back/Begin and no blocking interaction; existing teaching sequence preserved; verified build footage only. Owner review of artwork and copy required. Use proportionate testing, record runtime evidence and report actual defects.
5. Post-test: address priority feedback, confirm exact candidate and capabilities, capture real footage and seek owner approval of script/storyboard before showcase production. No release or outreach authorised by this handoff.

Sources: [Game Brief](https://github.com/jermur788/CCF/blob/bdeb6a324acaf4129c10fb0846faac8b64974360/Docs/Project/game-brief.md) (eight-case programme and staged gameplay); [marteloscope research #452](https://github.com/jermur788/CCF/issues/452); [data/rights research #475](https://github.com/jermur788/CCF/issues/475); [archive verification #479](https://github.com/jermur788/CCF/issues/479) (historical access blocker, not blanket current impossibility); [live coordination](https://github.com/jermur788/CCF/blob/main/Docs/Project/coordination/active-tasks.md). User instructions 7–8 December govern latest intent. Actual current executable was not inspected. No new mechanics, roadmap order, final title rights, creative option, production specification or video expenditure approved here beyond the direct working-title and vision directions.

**Handoff disposition:** concept consolidation complete; owner/Overall Manager review pending. No implementation, integration, verification, acceptance or release claims. No canonical context files changed; mirror regeneration not triggered by this isolated handoff.
