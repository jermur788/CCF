RESEARCH DECISION: APPROVED

# Final independent check

Reviewed `d129c986379764f37f37c31deda4c6872dd21f14` against `61a8e55eddc8f14ccc00448320708250b643375d`.

A thick flush of seedlings can disappear before a single tree grows through. The report now gives players a useful way to judge progress by comparing height and patch extent on return visits. It leaves the fate of natural Sitka on closed needle litter below 5% light unresolved. No blocking finding remains.

| Finding | Status | What changed |
|---|---|---|
| D1 | RESOLVED | §§3.5 and 6 and register I5/I9 count the Wicklow underplanting once. [Teagasc’s CONTINUCOVER link](https://teagasc.ie/news--events/daily/continuous-cover-forestry-management-an-alternative-approach/) leads to I9. Djouce (I10) is a separate sowing trial. |
| R4 | RESOLVED | §§1, 3.2–3.4, 5.3 and 6 limit the [birch test](https://doi.org/10.1093/jxb/10.1.134) to unchilled seed and mark Irish overwintering **UNVERIFIED**. The [Highland survey](https://doi.org/10.2307/2258992) pools two birches and the abstract gives no light values. The report separates germination tests, first-season counts and later presence. The dark-floor columns no longer rely on those unquantified observations. |
| R6 | RESOLVED | §3.6 distinguishes unspecified litter and humus from needles, names the stage or type of evidence, and separates the [alder pot mixture](https://iforest.sisef.org/contents/?id=ifor4842-019) from field soil. B4 concerns beech establishment and survival. |

## Other corrections checked

- [C4, p. 12](https://cdn.forestresearch.gov.uk/1991/03/fcop031.pdf#page=17) supports both added oak statements. Shaw found no significant association with light. Moore’s comparison involved protected acorns. The report keeps both second-hand and gives no germination threshold. The [printed Table 3, p. 16](https://cdn.forestresearch.gov.uk/1991/03/fcop031.pdf#page=21) confirms the survival percentages.
- I2 and C8 belong with observations or guidance lacking numerical light levels. [C12, p. 107](https://dendro.cnre.vt.edu/dendrology/USDAFSSilvics/157.pdf#page=3) gives about 5% daylight for first-year alder establishment and 20% for later survival. The report retains the second-hand caveat. I10’s “approximately matches” fits the arithmetic below.
- At engine base `55a61357de7bd63add51874b00c3d2accccf1790`, §§2.1 and 2.3 correctly describe the transformed seed factor and how merging can lift an accumulator over the threshold. In §5.2 the proposed handoff checks the seed year once. Both cited schedules allow gaps of 3–5 years, so a second check the next year would always fail. The proposal remains calibration.

## Non-blocking notes on the Wicklow comparison

**N3 · Plot light, §§3.2 and 5.3, register I9.** “Only canopy openness was recorded” is incorrect. [I9, pp. 5–7 and Table 3](https://www.coford.ie/media/coford/content/publications/projectreports/CCF.pdf#page=17) also estimates diffuse light transmission from photographs at 1.3 m. In 2003 the two thinned treatments averaged 8.3% and 11.3% openness and 13.4% and 17.7% transmission respectively. These are treatment means. Describe the trial as having plot estimates of openness and diffuse light. Keep the natural seedlings outside the measured-light categories because their own exposure was unknown.

**N4 · Planting year and mortality, §3.5 and register I9.** [I9, p. 3](https://www.coford.ie/media/coford/content/publications/projectreports/CCF.pdf#page=7) attributes early losses to drought, hares and poor stock before replanting in January 2004. Keep those causes separate from the replacement cohort’s two-season figures. For Sitka at the lowest basal area, [p. 14](https://www.coford.ie/media/coford/content/publications/projectreports/CCF.pdf#page=18) says 44% mortality, as quoted in the report, while [Figure 8](https://www.coford.ie/media/coford/content/publications/projectreports/CCF.pdf#page=19) shows about 54%. The exact value is **UNVERIFIED**. Describe the loss as “roughly half” and keep this figure out of calibration.

These qualifications affect the planted comparison. Both readings show substantial losses, and neither supplies a survival rate for natural germinants.

## Scope and limits

Read the full diff and both corrected files at the reviewed SHA. The same 47 source entries and links remain. The diff from the engine base adds only `REPORT.md` and `EVIDENCE-REGISTER.md`. This check changes only `REVIEW.md`. I checked existing sources and code only. No simulation, Unity, browser or server ran. Walking-distance readability remains **UNVERIFIED**.

# Previous delta review (superseded)

> **Superseded decision** — RESEARCH DECISION: NEEDS REVISION

# Delta review

Reviewed `61a8e55eddc8f14ccc00448320708250b643375d` against `55125a48620c62483a7b434173722ac55f69fc42`. The revised report answers the closed-litter Sitka question honestly. Two issues still affect the teaching advice. One Irish trial is counted twice, and some observations are still presented as evidence for a stage or light level the study did not measure.

## Blocking findings

### D1 · New · One Wicklow trial counted twice

**REPORT §3.5, line 173** — “a second Irish trial lost Sitka and birch as the canopy closed (I5)”.

The [Teagasc account, I5](https://teagasc.ie/news--events/daily/continuous-cover-forestry-management-an-alternative-approach/) links **CONTINUCOVER** directly to [the COFORD report, I9](https://www.coford.ie/media/coford/content/publications/projectreports/CCF.pdf). Both describe the same six-species underplanting in a roughly 40-year-old Sitka stand. I9 identifies the Ballinagappoge experiment on pp. 1–3, shows canopy reclosure in Table 3 and reports mortality on pp. 14–15. Counting this twice gives the impression of independent replication. Djouce (I10) is a separate sowing trial with a first-autumn count only.

**Correction.** Replace the clause with “In that same Wicklow trial, many planted Sitka and birch died within two growing seasons. Teagasc links those losses to rapid canopy closure (I5, I9).” Cross-reference I5 and I9 in the register. Keep I9’s other possible causes.

### R4 · Carried forward · The low-light claim for birch lacks support in the cited tests

**REPORT §§1, 3.2–3.4 and 6, lines 17, 111–120, 130–146 and 326** — “Pine, birch and alder can start in low light in some tests”, “germination and emergence only” and “How long seedlings last on a dark floor”.

[B19](https://academic.oup.com/jxb/article-abstract/10/1/134/435309) says intact unchilled birch seed required light. [C10](https://doi.org/10.2307/2258992) reports establishment of two birches together, without light values in the abstract. Neither establishes the report’s positive claim about downy birch in a low-light test. I10 counted survivors in September. Placing that count beside germination experiments obscures early losses. I9’s natural Sitka, C9’s birch and the C10/C12 age observations still appear under dark-floor headings despite unknown light.

**Correction.** Keep pine and alder in the low-light summary. For birch say that unchilled seed required light and the response after an Irish winter is **UNVERIFIED**. Alternatively cite [Nitsch 1956, p. 123](https://ipps.org/wp-content/uploads/2025/05/I.P.P.S._Vol_6_1956.pdf#page=106) as `BROADER TRANSFER`, secondary evidence for dark germination after experimental prechilling. In §3.2 distinguish direct germination tests, observed emergence and later presence. Put observations without measured light beside the tables and mark those dark-floor cells as gaps.

## First-review findings at the revised commit

| ID | Status | Basis |
|---|---|---|
| R1 | RESOLVED | §§3.5, 5.3 identify a gap for natural Sitka on closed litter below 5% light, mark years 1–3 counts **UNVERIFIED** and separate C2, C17, I9 and I10. D1 concerns the new description of I5. |
| R2 | RESOLVED | §§2.1–2.2 separate supply, established entry, growth, losses and promotion. Oak’s multiplier, the 20 cm example at index 0.30 and the hypotheses are sound. |
| R3 | RESOLVED | §2.3 gets the shared block credit, neighbouring bands, alder’s centre patch and the cover windows right. From zero, pine and birch pass the cover test for two updates at minimum light and one at full light. Alder reaches 0.1428 immediately. |
| R4 | PARTLY RESOLVED | §§3.2–3.4 and C2, C12, B3, B5, B8 now distinguish the replanted pine, alder establishment, separate beech samples and older saplings. The remaining evidence problem is above. |
| R5 | RESOLVED | §§4–5 describe overlapping views, require records for damage and repeat observations for growth, and label the new handoff as calibration. |
| R6 | PARTLY RESOLVED | §3.6 and I3, C3, C5, C14 correct the claims about vegetation over peat, moss structure, litter quantity and fire. The table shows both effects of bramble. Some surface and stage labels still need tightening, as noted below. |
| N1 | RESOLVED | I1’s Table 4 counts and missed fifth year check out. C16 correctly credits the reviewer’s abstract access. |
| N2 | RESOLVED | §§2.4, 4.2–4.3 cover decorative placement, the leader comparison, the spruce fallback and a six-species walking check. All three additional species assets exist. Their GUIDs have no tracked scene or prefab references at the walk commit. |

## Non-blocking notes

- **R6, §3.6.** “Needle litter” includes I3 and C10, which leave litter type unspecified, and I10, which describes unraked humus. Group these under unspecified litter or humus. [B15, experiment 2](https://iforest.sisef.org/contents/?id=ifor4842-019) used a soil and cultivation substrate mixture. Call it open pot substrate. “E, S” for beech should say establishment and survival associated with litter cover (B4). C8 gives general guidance on deep litter. Mark the untagged ground-cover statements as guidance, association, damage or survival as appropriate.
- **Register C4.** “Table 3 does not print a unit” is a text extraction error. The [printed table on p. 16](https://cdn.forestresearch.gov.uk/1991/03/fcop031.pdf#page=21) says “Survival %”. Remove the caveat. The report’s 18% and 32% and both 18 cm means are correct.
- **§§2.1–2.3.** Use “seed factor” for “seed supply” in the 0.01 test. Both cited methods transform raw seed rain first. Say the accumulator cannot promote *while below threshold*. Merging can bring it across (`Phase2Annual.cs:325–345`).
- **§5.2.** For pine, birch and alder, “existing entry rules” leaves the seed year ambiguous. If a flush starts in a good year, test seed supply once and carry that year’s result forward. Testing again next year would exclude every such flush. Good years are 3–5 years apart (`ScotsPineRegeneration.cs:56–62,72–88`, `BirchAlderRegeneration.cs:90–101,131–143`). This is a risk for a future design. No implementation was tested.

## Verification and limits

Recalculated the means from the archived text of [Farrelly et al., I10, Table 3](https://web.archive.org/web/20231129212254id_/https://journal.societyofirishforesters.ie/index.php/forestry/article/download/9943/9033/#page=25). Across sowing rates, unraked means were about 2.56 and 2.58 million seedlings/ha at 150 and 300 stems/ha. At 300 the raked mean was 6.875 million, about 2.66 times the unraked mean. The “shelterwood mean” row tracks the raked columns. At 150, the extracted 2.725 differs slightly from the calculated 2.733 million. Say “approximately matches” in I10. The direction of the effect in the report is sound.

Read both revised files with `git show`. Checked the eight added references, including all six new DOI records against Crossref, and rechecked changed claims against the cited passages or abstracts. No invented citation found. For the new sources I read I9 and I10 in the linked archives, B15, B17 and B18 in full-text copies, and C18, B16 and B19 at abstract level. C16 full text and unmeasured field conditions remain **UNVERIFIED**.

Rechecked changed code claims at `55a61357de7bd63add51874b00c3d2accccf1790` and walk sources at `c92d4619cc5d70769de49220ea6c6c08a1960049`. The later integration tip `824805ff75c5b3596425d32d7a94bce9d05b01fd` leaves the audited regeneration and bridge rules unchanged. No Unity, browser, server or simulation ran. Walking readability remains **UNVERIFIED**. `git diff --name-status` from the engine base to the revised SHA lists only the two research documents as additions. Privacy checks passed. Only `REVIEW.md` changed on this branch. Its local copies of the research documents remain at the earlier revision.

# First review (superseded)

> **Superseded decision** — RESEARCH DECISION: NEEDS REVISION

The evidence supports the central lesson. A carpet of seedlings can disappear before any tree grows through. The report goes too far when it predicts the year of loss, diagnoses the cause from a silhouette, or treats a height threshold as a guaranteed new tree. These affect what the player would learn.

## R1 · Blocking · The three-year Sitka story exceeds the evidence

**REPORT §§3.3–3.4, 5.3** — “Sitka runs out.” “many tiny seedlings can appear in damp spots” and “most are gone” by year three. “A single thinning is not enough.”

[C3, pp. 17, 20, 27–28](https://cdn.forestresearch.gov.uk/1999/06/fcbu120.pdf) gives general conifer guidance. Drying can kill new germinants and some young conifers can persist for two or three seasons in dense stands. [C2, pp. 359–361](https://silvafennica.fi/pdf/404) planted one-year-old nursery stock. Its narrow treatment averaged 2.4 ± 0.5% of open light. More than 95% of Sitka survived the first season there and none survived to the end of the fourth season. The largest change between seasons two and three is a general trial result. Neither paper measures how many natural Sitka germinants on closed needle litter survive year three. C17's second year is the second year of an infestation experiment. [C5, methods and discussion](https://iforest.sisef.org/contents/?id=ifor2888-012) models probability of presence. Its last class pools stands thinned over ten years ago with never-thinned stands.

**Correction.** Keep the exact under-5% question at `RESEARCH GAP / UNSUPPORTED`. Damp litter makes germination plausible. First-summer drying and poor subsequent growth are risks. Numbers emerging and losses in each of years 1–3 are **UNVERIFIED**. Move C2 and C17 into separate comparisons. Say that reclosure can undo an opening and that one thinning *may* be insufficient. Drop the inference about the brightness of an unmeasured stand from stems per hectare alone.

Two missing Irish checks materially improve this answer.

- [Ní Dhubháin 2010, COFORD, Ballinagappoge methods, mortality, Fig. 8 and discussion](https://www.coford.ie/media/coford/content/publications/projectreports/CCF.pdf#page=6) — `IRISH DIRECT`, READ. This is the study cited in C7 Table 1, reference 57. Natural Sitka appeared among the underplanting and failed to establish. The measured trial used planted stock, including Sitka, downy birch, beech and sessile oak, with replacements after early losses. In the highest basal area treatment the results report 91% Sitka mortality after two growing seasons. Most of the underplanting eventually died, with an important exception in a bright gap. This qualifies both “Irish data missing” for beech and “Any seedling survival curve measured in closed Irish Sitka” in §5.3. Keep the gap specific to natural germinants followed by measured light and seedbed. Do not assign the stand's pre-thinning light range to the natural seedlings.
- [Farrelly, Keane & Ní Dhubháin 2003, Wicklow, methods and Tables 3–4](https://www.academia.edu/17542498/An_analysis_of_the_effect_of_shelterwood_seeding_density_and_scarification_on_the_regeneration_of_Sitka_spruce_on_a_forest_site_in_Co_Wicklow) — `IRISH DIRECT`, READ. The densest shelterwood had the most seedlings at the first autumn count. Only there did exposing mineral soil clearly help. This was a sowing trial after thinning. The count combines emergence and survival. Canopy cover cannot supply the missing light percentage.

## R2 · Blocking · Seed arrival, germination and entry to the model are conflated

**REPORT §§1, 2.1–2.2** — “already separates these stages for oak, but only for oak”, “Pine, birch and alder have no shaded seedlings at all”, “Beech arrives too weakly in shade”.

The code distinguishes seed supply, entry to the model, subsequent losses, growth and promotion. None of the six tracks germination itself. In `Core/MultiArea/Phase2Annual.cs:123–159`, existing bands grow and undergo survival assessment **before** new bands enter. Oak alone among the three band species has three distinct light tables. Sitka and beech share an establishment and growth response but still have separate survival calculations. The seed factor times the light response and suitability must exceed 0.01 before any moisture adjustment or competition for shared space (`Stage5Bands.cs:60–72`, `Phase2Rules.cs:145–151`). Oak's 0.75 in darkness is a multiplier. It cannot be read as 75% of acorns germinating.

The three individual species have separate entry, growth and survival rules too. For example, an existing recruit at index 0.30 can survive and grow even though none can enter there. See `ScotsPine/ScotsPineLive.cs:338–358,401–412,442–450` and `BirchAlder/BirchAlderLive.cs:373–396,453–466,497–505`. Light below 0.20 kills at the annual assessment. Below 1 m, vegetation exposure of at least 0.70 can also kill. Growth scales up to index 0.60. At 0.30 an unbrowsed survivor with a neutral moisture modifier can gain 20 cm in one year (`LiveLoopGlue.cs:19–35`).

**Correction.** Rename “arriving” to “entering the model as an established juvenile”. Separate seed rain from that event. State that pine, birch and alder lack a low-light *entry* stage. Keep the §2.2 numbers as five annual updates to an existing band's abundance and one year's potential increment. Replace the verdicts about too little beech entry and excessive Sitka durability with hypotheses. Persistence gives no beech entry rate, and retention of band abundance at index 0.03 cannot be compared directly with survival of planted stems in C2.

## R3 · Blocking · Two hidden gates change what can reach the walk

**REPORT §§2.1–2.3** — “Becomes a tree at”, “up to four blended bands”, “suitable moisture and exposed mineral ground”, “only arrive soon after opening or clearing”.

- **Natural bands.** Four *represented* bands per species can coexist with one smaller accumulator. At 2.5 m, the representation threshold is 0.0025. A band below it cannot win promotion. Even at 3.5 m and adequate light, candidates compete for at most one tree per aligned 5 m block per year. Each 2.5 m cell in the block adds one credit each year and one tree costs four credits. Other represented bands of the same species and establishment year in neighbouring cells of that block can leave with the winner. Disappearance need not mean death. See `Stage5Models.cs:85–90,120–126`, `Stage5Bands.cs:17–21,137–174`, `Stage5Promotion.cs:23–66` and `Phase2Annual.cs:354–467`.
- **Alder.** “Exposed mineral ground” is a proxy. The annual pipeline passes the updated cover to recruitment (`AnnualPipeline.cs:554–581`, `Phase2Annual.cs:118–122,203–208,489–493`). At the minimum eligible light of 0.55 the target is 0.476. Even from zero, cover has already risen to 0.30 × 0.476 = **0.1428**, above the strict exposure cutoff of 0.10. At higher light the minimum only rises. Without a spot patch covering the centre, the bare-ground test therefore cannot pass on this path. A patch satisfies that test, but the separate 0.40 cap still reads whole-cell cover (`BirchAlderLive.cs:35–39,81–83,453–458`). The isolated test BA2-06 supplies zero cover directly and skips this update.

**Correction.** Call the listed heights minimum eligibility heights and explain the shared promotion rule. Distinguish the three individual 3 m promotions. Describe the centre patch requirement for natural alder and the remaining moisture, cover, seed, occupancy and chance checks. For pine and birch, low starting cover can also create a window without a recent intervention (`Stage5Undergrowth.cs:10–24`). Do not draw verified bare mineral soil from this proxy.

## R4 · Blocking · The shade table mixes germination, survival and growth

**REPORT §§3.1–3.3, 5.3** — “Can it germinate in deep shade?”, “Weak. About 5% light needed for the first year”, “Few reach a second year anywhere”, “58% alive after one season, none after four years”.

**Correction.** Give the measured stage, stock and setting alongside each result. Keep records of unknown light outside the deep-shade column. Where the requested first summer, years 2–5 or years 8–20 have no evidence for a light band, mark the gap. The following distinctions affect all six species.

- **Alder.** [C12, p. 107](https://dendro.cnre.vt.edu/dendrology/USDAFSSilvics/157.pdf) assigns about 5% to first-year **establishment** and about 20% to later survival, both second-hand. It even describes germination followed by failure to emerge. Water is an important dispersal route. [Tiebel & Karge 2026, experiments 1–2](https://doi.org/10.3832/ifor4842-019) (`BROADER TRANSFER`, READ) observed germination in darkness at 25 °C on moist paper. The light effect was statistically inconclusive. In separate German greenhouse pots, no germination was observed on the tested spruce litter or mixed moss during 16 weeks. On open soil, more radiation reduced survival but increased growth. Replace the implied germination cutoff and the blanket requirement for an open site at every stage.
- **Scots pine.** Sheep broke through the C2 fence. The Scots pine were replanted in spring 2000. October 1999's 58% and Table 2's final zero in the narrow treatment describe different cohorts. Retain the final figures by treatment as end-of-trial observations. Label 30–35% as guidance for satisfactory growth. [Nygren 1987, abstract](https://doi.org/10.14214/aff.7648) shows dark germination can occur in Finnish seed tests, with collection date and temperature important. This is `BROADER TRANSFER` and supplies no Irish floor rate. B8 supports 10–14 years in its discussion (10–12 in its abstract), reconstructed from surviving Turkish saplings under partial cover.
- **Downy birch.** [C10](https://doi.org/10.2307/2258992) pools two birches across 20 Highland sites, with unquantified shade. Limit “few” to those sites. Its establishment result cannot demonstrate germination under closed Sitka. [Black & Wareing 1959, abstract](https://doi.org/10.1093/jxb/10.1.134) found a light requirement for intact, unchilled downy birch seeds. Treat that laboratory result as `BROADER TRANSFER` with natural overwintering unresolved.
- **Beech.** [B3, methods and Tables 2–3](https://jfs.agriculturejournals.cz/pdfs/jfs/2009/04/01.pdf) reports 44% first-season survival at S1 and a later density ratio of 94.6/206.9 = 45.7% across permanent plots. These are different samples. Plot light readings were taken in November 2008, after the 2004–07 observations, and averaged 11–28% by plot. Move both figures out of the dark-floor timeline. B1 and B2 support persistence. For germination specifically, [Michalak et al. 2023, germination tests](https://pmc.ncbi.nlm.nih.gov/articles/PMC9968092/) used cold, dark conditions with Polish beech seed and measured emergence separately (`BROADER TRANSFER`, READ).
- **Sessile oak and beech.** [B5](https://orbi.uliege.be/bitstream/2268/151307/1/paper2.pdf) describes height growth of established Belgian saplings aged 7–13. Say so beside 10% and over 20%. [C4, pp. 1, 14–17](https://cdn.forestresearch.gov.uk/1991/03/fcop031.pdf) supports a common decline over about five years. It does not specify a five-year lifespan under a fixed light band. Table 3 gives useful eight-year observations at 15% and 19% daylight. Keep “Beech waits far longer than the others” as a qualitative synthesis with no common six-species comparison. B2 estimates a mean of 72 years for one Ukrainian forest.

## R5 · Blocking · The proposed display diagnoses causes the data cannot resolve

**REPORT §§4.1–4.3, 5.1–5.3** — “one even height”, “Animals are holding them back”, “The remedy differs”, “This makes the 3D floor honest”, “WAITING”.

A short band in low light could have been browsed, merged or only recently shaded. A fork alone cannot establish cause. B6 even reports more forked and broom-shaped beech with increasing diffuse light. [Kelly, results and discussion](https://is.muni.cz/www/danek.pavel/kelly-2002-for_ecol_man-q_petraea_regeneration_25_yr_experiment.pdf#page=12) found mildew in the clearing too. C4 reports first-year oak heights of 8–25 cm in one wood. In the engine, `Phase2Annual.cs:253–286` and `Stage5Bands.cs:192–203` store and blend expected browse fractions, heights and years. One snapshot contains no band-level measurement of recent height gain, individual leader damage, disease or dead stems.

**Correction.** Keep the four views as `SIMULATION ABSTRACTION / CALIBRATION`. Show a patch of similar-sized seedlings, low or spreading crowns, signs consistent with damage, and vigorous leaders. Use close inspection for tips or seed leaves. From walking distance prioritise patch extent, silhouette, height relative to cover and change on a return visit. Allow several causes to coexist. Withhold mildew, dead stems and definitive browse or shade diagnoses when there is no corresponding record. Send each band separately and distinguish individual records. Use “possibly stalled” for the proposed age/height proxy. Real growth over time needs comparable observations.

Keep Step B small. Allow direct growth from emergence, later suppression and loss during recruitment. Make damage an overlapping condition. The separation of stages has empirical support. The sequence, counters, one surface per cell and display classes are design choices. Mark a separate light curve for each stage of every species as a proposal and the size of shaded flushes as unsupported. Pine, birch and alder have no existing bands to own the proposed counter. Specify that it applies only to bands, and say whether the previous flush joins older stock or expires before the next one. Remove “Nothing else is needed” until that handoff is clear.

## R6 · Blocking · The seedbed advice loses the stage and sometimes the direction

**REPORT §3.5 and register I3, C3, §5** — “Bramble or bracken”, “Harmful through shade”, “Losses greater on dense moss than on compact moss”, “damp, shallow litter works and dry or deep litter fails”.

**Correction.** Mark each cell as germination, emergence, survival, growth or a survey association. Give missing stages a gap label. Include the requested damp *Sphagnum* and feather moss separately.

- C3 p. 24 compares dense mosses with **less compact** mosses. Its bramble and bracken correlations concern Douglas fir. Keep transfer to Sitka and pine explicit. C10 found high first-year birch densities on dense *Sphagnum*. It did not estimate survival there. [Stuiver et al. 2014](https://doi.org/10.3390/f5081931) (`BROADER TRANSFER`, READ) planted already germinated Scots pine in a Swedish greenhouse study. *Pleurozium schreberi* and *Sphagnum girgensohnii* did not depress growth there, while taller mosses could. This cannot supply germination rates.
- C3 separates drying risk on needles from emergence through litter. [I3, abstract](https://web.archive.org/web/2024/https://journal.societyofirishforesters.ie/index.php/forestry/article/view/9773) reports regeneration on low moss and litter on reforestation sites. Correct “thin peat” in both documents. The study describes thin vegetation cover on soils with a peat layer. C5 cautions against **too much** litter. Keep moisture and depth as possible modifiers. C14 compares fire treatments on heathland and cannot isolate a bare-soil effect. Remove the binary success rule and the claim that I3 measured germination specifically on needle litter.
- C4 pp. 12, 18 and [C8 p. 31](https://cdn.forestresearch.gov.uk/1988/03/fcbu078.pdf) distinguish thin litter over acorns, heavy shade under bracken and possible protection from browsers by bramble. Kelly found a temporary protection benefit and later competition. Show both effects. Keep this separate from the engine's shared vegetation penalty.
- “Unsuitable by general knowledge”, the unchecked adult identification list in §4.3 and the register's “Not re-checked” entries need sources or the explicit **UNVERIFIED** label. Treat “Its first summer tells you about the seed, not the site” as an overstatement. Moisture, seedbed and damage already matter in year one.

## N1 · Note · Two cautious access labels can now be updated

**REPORT §§3.3, 6–7 and register I1, C16** — “only its citation was confirmed”, “Content UNVERIFIED at source”. The original cautions were appropriate. I could open more.

**Correction.** Use [Kelly 2002, Table 4 and methods](https://is.muni.cz/www/danek.pavel/kelly-2002-for_ecol_man-q_petraea_regeneration_25_yr_experiment.pdf#page=5) as `IRISH DIRECT`. The under-canopy sample pooled planted, already sprouting acorns and self-sown seedlings. Of 250 labelled in year one, 74 remained in year four, 17 in year eight, one in year 18 and none in year 20. The **median plot** had reached zero by year eight. Year five has no count. The discussion gives typical summer and autumn light penetration of 3–4% at Tomies Wood. Keep these as observations from one exclosure. Poorer survival in the part of the clearing with impeded drainage also qualifies the oak wet-ground “Gap” in §3.5. They answer the long wait question better than a generic five-year endpoint.

[Page et al. 2001, abstract](https://www.sciencedirect.com/science/article/pii/S0378112700006939) confirms the weak positive association for density up to age four and negative associations for height, leader length and leader/lateral ratio with overstorey basal area. Cite that as ABSTRACT. Retain the full-text limitation.

## N2 · Note · Make the visual priority guide testable

**REPORT §§1, 2.3, 4.2–4.3** — “do not follow the engine”, “A ratio of 1.5”, “Keep overhead species identification clear without clicking”.

**Correction.** Say that decorative placement uses stand geometry, crown openings and cuts but receives no simulated cell cover. [C1 p. 3](https://cdn.forestresearch.gov.uk/2004/12/fcin063.pdf) supports comparing the leader with the topmost lateral above about 25 cm. [C6, manuscript lines 160–179 and 467–472](https://pure.bangor.ac.uk/ws/portalfiles/portal/20424176/2018_Light_growth_responses_of_sitka_spruce.pdf) excluded visibly damaged trees, compared complete same-season shoots and averaged the longest and shortest laterals. Its 1.5 is a conservative field aid. Keep the Sitka silhouette and flat beech, with recovery possible. Use 25 cm as a minimum size for assessment. The onset of the form is **UNVERIFIED**. Avoid applying the Sitka test to pine.

A species ID in the snapshot does not ensure a distinct model. At the walk commit, `RackYoungForms.cs:24–36` handles Sitka, oak and beech. `RackStand.cs:379–413,687` can fall back to a spruce stand-in. I found no pine, birch or alder species asset references in the tracked scenes or prefabs. Require a later walking-view check that all six can be distinguished by stem and crown with the floor visible, without clicking. A cone or a tiny patch of mildew is too small to carry that lesson alone.

## Verification and limits

- Reviewed `55125a48620c62483a7b434173722ac55f69fc42` on the requested clean review branch. Context was `3d8ec2e8febc6f24508a1831625fb7c577585e1c`. Engine references above use `55a61357de7bd63add51874b00c3d2accccf1790` under `Tools/MultiRackSitkaP1Lab/src/`, with short engine paths relative to `Core/MultiArea/` and short UI paths relative to `Ui/multi/`. The later integration merge `7f6de9f37478177083879d09136c74e537e84a24` adds landscape authoring, tests and a handoff. It changes none of these paths or findings.
- Checked every §2 file, line citation and named method. The index and occupancy warnings, curve knots, initial heights, light cutoffs, minimum promotion heights, seed distance, good-year condition and moisture-adjusted base chance check out. The source file `Assets/ForestPrototype/JuvenileEcologyRules.cs` has the same Git blob on base, main and integration. Recalculated all 15 pairs in §2.2 from the source tables using annual retention to the fifth power and 35 cm times interpolated response. All round as printed. Targets are 0.512, 0.548 and 0.476 in pine, birch, alder order.
- Verified 2D flags, cell detail and individual recruits through `MultiAreaEcology.cs:418–475`, `MultiAreaContinuation.cs:637–666`, `Ui/multi/main.js:710–724,824–865`, `modes/interactive.js:209–229` and `map/view25d/geometry.js:8099–8113`. Contract 2's `RackSnapshotAsync` sends standing trees and selected planted juveniles. The “Silently left out” claim is correct. All five plantable species can reach the planted list, but `Ui/MultiApi.UnityBridge.cs:326–352` skips all except living, active oak and beech. No natural juvenile or per-cell cover list reaches that snapshot.
- Checked the separate walk source at `c92d4619cc5d70769de49220ea6c6c08a1960049` under `Assets/ForestPrototype/Bridge/`. Confirmed the 0.4–3.5 m display clamp and species filter in `RackSaplings.cs:12–15,46–65`, both quoted decoration comments, and placement in `RackUndergrowth.cs:37–65`, `RackUndergrowthSites.cs:128–158` and `RackGround.cs:88–111`. The walk files are absent on base, main and the checked integration tip.
- All 39 entries exist. Checked all 24 DOI records with Crossref and opened the other cited records, including I3's archive, both I6 files and C17. Compared relevant text in I1–I2, I4–I7, C1–C9, C12, C17, B1, B3–B5 and B7–B10. Checked abstracts for I3, I8, C10–C11, C13–C16, B2, B6 and B11–B14 through publisher, repository or index records. Full text for that latter group remains **UNVERIFIED** in this review. Also checked the [Harmer & Morgan abstract](https://doi.org/10.1093/forestry/cpm006) on pedunculate oak. The stated access levels are plausible. I cannot reconstruct the author's reading. I found no fabricated reference.
- Cross-checked C2 Table 2's actual wide, medium and narrow survival values of 95.9/65.0/0% for Sitka and 100/31.6/0% for pine. The medium treatment averaged 15.9 ± 13.6% light. C3 Table 4.1's approximate 50% Sitka establishment guidance differs in endpoint from C1 Table 1's half-growth figures. The [Ballycullen and Fossy Hill observations](https://teagasc.ie/news--events/daily/continufor-project-update-four-thinnings-into-our-continuous-cover-trials/) and [CONTINUCOVER account](https://teagasc.ie/news--events/daily/continuous-cover-forestry-management-an-alternative-approach/) match the quotations. I6's 87% is an overall four-month result. I7 is secondary guidance and I8 uses pedunculate oak down to 28% light. Retain the transfer cautions. No common six-species survival curve or exact closed-litter Sitka trajectory was verified.
- Static review only. No Unity, browser, server, simulation, rendering or performance test ran. Walking-distance readability remains **UNVERIFIED**. Dashboard synchronization was outside the one-file scope and remains unverified.
- `git diff --name-status` from the engine base to the research commit showed only added `REPORT.md` and `EVIDENCE-REGISTER.md`. The privacy scan found no owner name or absolute personal paths. A PDF extraction command unexpectedly wrote an untracked `-.png`. I removed that output immediately and verified a clean tree before writing this review. The only change retained for this review is `Docs/Research/Regeneration-Germination-Floor-Cues-20261223/REVIEW.md`. Both research documents are unchanged.
