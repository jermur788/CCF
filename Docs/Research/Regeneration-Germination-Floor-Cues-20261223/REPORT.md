# Natural regeneration: what germinates in shade, what dies, what lasts, and how to show it

- Research date: 2026-12-23. Revision 3: wording corrections after the second independent review. Two Wicklow notes from the final, approved review were corrected at merge.
- Code baseline: `55a61357de7bd63add51874b00c3d2accccf1790` (`origin/integration/2d-sim`)
- Species: Sitka spruce, sessile oak, European beech, Scots pine, downy birch, common alder
- Scope: research and a read-only code audit. No code, Unity, save or build file was changed.
- Sources: IDs such as C2 or I4 point to [EVIDENCE-REGISTER.md](EVIDENCE-REGISTER.md), which gives the transfer label and what was actually read.

## 1. Short answers

**The challenge is right: germinating and succeeding are different things.** A floor can carry many seedlings and still produce no trees. A player who sees seedlings should not conclude that regeneration is working.

1. **Sessile oak shows this best, and in Ireland.** In a fenced Killarney oakwood, 250 labelled first-year seedlings under the canopy fell to 74 by year four, 17 by year eight and none by year 20 (I1).
2. **Sitka spruce does start under cover in Ireland.** Under a thinned Sitka stand in Co. Wicklow, natural Sitka seedlings appeared and then failed to establish; the light where they stood was not measured (I9). In a separate Wicklow sowing trial, sown Sitka seed gave many first-autumn seedlings under about 80% canopy cover (I10).
3. **The exact case of a closed, unthinned Sitka stand on needle litter, under 5% light, is still a gap.** Germination there is plausible in damp spots. Nobody appears to have counted it, or followed those seedlings through years 1 to 3.
4. **Beech is the clearest waiter.** It can persist for many years in deep shade, growing slowly and sideways (C8, B1).
5. **Some pine and alder seed can germinate in darkness in laboratory tests** (B16, B15). **Downy birch is unresolved:** in the laboratory test cited here, unchilled seed *needed* light (B19), and what seed does after an Irish winter is **UNVERIFIED**. No source found shows any of the three reliably waiting for years on a dark floor.
6. **The engine does not track germination for any species.** New young trees enter the model already established, at 10 to 18 cm tall.
7. **The 3D walk shows no natural seedlings of any species.** Its floor plants are decoration. A player cannot currently judge regeneration by looking at the 3D floor.

**Recommendation:** first send the regeneration information the engine already has to the 3D walk. Change the ecology rules later, as a separate versioned step.

## 2. What the engine does now (Pillar 1)

Paths are under `Tools/MultiRackSitkaP1Lab/src/`. The engine's light value is a **Modelled Light Index**, described in the code as "not calibrated PAR" (`Core/CanopyLightEvaluator.cs:77`). It must not be read as a field light percentage. Its "density" is an occupancy index, "not a seedling count" (`Ui/MultiApi.History.cs:581`).

### 2.1 Rules by species

The engine separates five things: seed supply, **entry** (a new young tree joins the model as an established juvenile), yearly survival, height growth, and promotion to a tree. It has no germination step.

| Species | How light affects entry | How light affects yearly survival | Minimum height to become a tree | Where |
|---|---|---|---|---|
| Sitka spruce | Same curve as growth: 0→0, 0.10→0.10, 0.20→0.30, 0.25→0.50, 0.55→0.90, 1.0→0.80 | Loses 20% a year below 0.125; no light loss above it | 3.5 m, no light test | `Core/MultiArea/Stage5Models.cs:55-65`, `Stage5Juvenile.cs:14,69`, `Stage5Bands.cs:60-72` |
| Sessile oak | **Its own curve**: 0.75 at zero light, rising to 1.0 at 0.10 | Keeps 20% a year in darkness, 55% at 0.05, 75% at 0.10, 90% at 0.15, 100% from 0.20 | 3.5 m **and** light of at least 0.20 | `Core/MultiArea/Phase2Models.cs:130-137`, `Phase2Rules.cs:75-86` |
| European beech | Same curve as growth: nothing at or below 0.02, 0.15 at 0.05, 0.35 at 0.10, full at 0.35 | Loses 20% a year below 0.05; no light loss above it | 3.5 m, no light test | `Core/MultiArea/Phase2Models.cs:152-156`, `Phase2Rules.cs:75-86` |
| Scots pine | All-or-nothing: light at least 0.60, undergrowth at most 0.30 | Dies at the yearly check below 0.20 | 3.0 m | `Core/SpeciesWave2/ScotsPine/ScotsPineRegeneration.cs:39-41`, `Core/MultiArea/ScotsPine/ScotsPineLive.cs:442-451` |
| Downy birch | All-or-nothing: light at least 0.65, undergrowth at most 0.35 | Dies at the yearly check below 0.20 | 3.0 m | `Core/SpeciesWave2/BirchAlder/BirchAlderRegeneration.cs:61-63`, `Core/MultiArea/BirchAlder/BirchAlderLive.cs:497-505` |
| Common alder | All-or-nothing: light at least 0.55, undergrowth at most 0.40, suitable moisture and a bare-ground test (see 2.3) | Dies at the yearly check below 0.20 | 3.0 m | `BirchAlderRegeneration.cs:65-67,112`, `BirchAlderLive.cs:35-39,81-83` |

How to read this table:

- **Oak's 0.75 in darkness is a multiplier.** It does not mean that 75% of acorns germinate. For Sitka, oak and beech, seed factor × light response × site suitability must exceed 0.01 before anything enters. The seed factor is a 0-to-1 value worked out from the raw seed rain (`Stage5Bands.cs:60-72`, `Phase2Rules.cs:145-151`).
- **Only oak has three separate light tables.** Sitka and beech share one curve for entry and growth, but still calculate survival separately.
- **Pine, birch and alder lack a low-light entry stage, not low-light survival.** A plant already present at index 0.30 survives, and can gain 20 cm a year if unbrowsed with neutral moisture, although no new one could enter there (`LiveLoopGlue.cs:19-35`). Below 1 m, dense undergrowth can also kill it.
- **Older stock is updated first.** Each year, existing bands grow and take losses before new ones enter (`Phase2Annual.cs:123-159`).
- Sitka, oak and beech are stored as blended **bands** of young trees. Merging averages their heights and ages (`Stage5Bands.cs:189-203`), so a fresh carpet and an old stalled group can blur together.
- Pine, birch and alder are stored as **single plants**, starting at 0.10 m. They need a seed tree within 30 m, a good seed year and a 25% roll adjusted for moisture (`LiveLoopGlue.cs:12-35`).
- No band records that it is stalled, dying or misshapen. Browse shape is kept only for individual young trees (`BrowseFormDamage.cs:19-20`).
- `Assets/ForestPrototype/JuvenileEcologyRules.cs` is identical on `origin/main` and `origin/integration/2d-sim`.

### 2.2 What those rules mean for a band that already exists

This is arithmetic from the rules, for light alone: the abundance left after five annual updates, and one year's possible height growth. Browsing, undergrowth and crowding are left out.

| Engine light | Sitka: abundance left / growth per year | Oak: abundance left / growth per year | Beech: abundance left / growth per year |
|---:|---:|---:|---:|
| 0.03 | 33% / 1 cm | 1% / under 1 cm | 33% / 2 cm |
| 0.05 | 33% / 2 cm | 5% / 1 cm | 100% / 5 cm |
| 0.10 | 33% / 4 cm | 24% / 2 cm | 100% / 12 cm |
| 0.15 | 100% / 7 cm | 59% / 5 cm | 100% / 18 cm |
| 0.20 | 100% / 11 cm | 100% / 11 cm | 100% / 23 cm |

The table cannot be laid directly against field percentages. The light scales differ, and band abundance is not a count of plants. It raises three **hypotheses to test**:

- Oak's steep fall in the dark agrees in direction with Killarney (I1) and upland Britain (C4).
- Sitka may last too long in the darkest cells. The nearest trials saw heavy losses of planted stock (C2, I9).
- Beech may enter too weakly in the dark. Long persistence is documented; an entry rate is not.

### 2.3 Hidden gates that decide what can appear

**Becoming a tree (Sitka, oak, beech).** The 3.5 m height only makes a band *eligible*.

- A cell holds up to four represented bands per species, plus one tiny accumulator. At 2.5 m the dividing line is an abundance of 0.0025. The accumulator cannot become a tree while it stays below that line, though merging can lift it across (`Stage5Models.cs:85-90,120-126`, `Stage5Promotion.cs:23-35`, `Phase2Annual.cs:325-345`).
- At most **one tree per 5 m block per year** is created. Each 2.5 m cell in the block earns one credit a year, and a tree costs four (`Phase2Annual.cs:354-467`).
- When a tree is created, matching bands of the same species and year in the block's other cells are removed with it. **A patch that vanishes from the data has not necessarily died.** The display must not show it as a die-off.

Pine, birch and alder are promoted one plant at a time at 3.0 m.

**Natural alder needs a cleared patch.** The bare-ground test is a stand-in, not a soil measurement. It passes if a spot-clearing patch covers the cell centre, or if undergrowth is below 0.10. Undergrowth is updated before the test. At alder's minimum light it rises from zero to 0.143 in one update, already over the limit, and more light only raises it. So **in the yearly run, natural alder cannot enter without a spot-cleared patch over the cell centre** (`BirchAlderLive.cs:35-39,81-83,453-458`, `AnnualPipeline.cs:554-583`). Moisture, seed trees, free space, chance and the 0.40 undergrowth limit still apply.

**Pine and birch have a short window.** Undergrowth climbs towards about 0.51 (pine) and 0.55 (birch) at each species' minimum light, above what that species accepts. Starting from zero cover, both have about two yearly updates at minimum light and one at full light. Low starting cover can open the same window without any recent work (`Stage5Undergrowth.cs:10-24`).

### 2.4 What reaches the player

| Information | 2D | 3D walk |
|---|---|---|
| Sitka, oak and beech bands | Species flags on the map; full height and abundance when a cell is inspected | **Not sent** |
| Natural pine, birch and alder young | Sent as separate lists and drawn in the 2.5D view | **Not sent** |
| Planted oak and beech | Yes | Yes, drawn between 0.4 and 3.5 m |
| Planted pine, birch and alder | Yes | **Silently left out** (`Ui/MultiApi.UnityBridge.cs:326-352`) |
| Light, bramble and bracken per cell | Yes (`Core/MultiArea/MultiAreaEcology.cs:310-313`) | **Not sent** |
| Seedlings that died in bands | Not kept as individuals | **Not sent** |
| Any natural young tree | Once it enters the model | Only once it becomes a tree |

The 3D data is built in `RackSnapshotAsync` (`Ui/MultiApi.UnityBridge.cs:188-201`, contract 2).

The Unity walk code is not on `integration/2d-sim` or `main`. It was read on `origin/feat/unity-3d-playtest-tutorial-tablet-halos-20261223` (`c92d4619cc5d70769de49220ea6c6c08a1960049`). Decorative plants there follow stand geometry, crown openings and past cuts, but receive **no simulated cover**. `RackUndergrowthSites.cs` calls its rules "artistic, not ecological data", and `RackGround.cs` says "The moss is decoration, not ecological data". **The floor can therefore suggest conditions the engine does not have.**

## 3. What the evidence says, by species (Pillar 2)

Light is measured differently in different studies: percent of full light, canopy openness, or canopy cover. "Deep shade" here means about 5–10% light or less, "partial" about 10–20%, "gap" above about 20–30%. These are reading aids, not measured boundaries. Field records with no measured light level are listed separately at the end of section 3.2. They are **not** used as dark-floor evidence.

### 3.1 Two seed strategies

**Heavy seeds (oak, beech)** carry a food reserve, so a seedling can look healthy for a while in shade that cannot feed it. **Small seeds (the other four)** carry little and depend early on a damp surface and their own leaves. For conifers, light is "much less influential" at germination than temperature and moisture (C3).

Moisture, seedbed and damage matter for every species from the first year. *The reserve explanation is source-backed for oak (C4). Extending it to all six is general ecological reasoning.*

### 3.2 Can it start in the shade?

Three kinds of evidence are kept apart here, because they answer different questions: a **germination test**, a **first-season count** (which already hides early deaths), and **later presence** (which says nothing about how many started).

| Species | Germination test | First-season count, with shade recorded | Later presence, with light measured | Main gap |
|---|---|---|---|---|
| **Sitka spruce** | None found | Sown seed at Djouce, Co. Wicklow: many alive in September under about 80% canopy cover. Heavy sowing, one count (I10). `IRISH DIRECT` | None for natural seedlings in deep shade | Germinants in closed, unthinned Sitka |
| **Sessile oak** | Light was not significantly related to germination success in older Welsh work, reported second-hand (C4). `CLOSE TRANSFER` | Killarney, typically 3–4% light: 250 labelled first-year seedlings, a mix of self-sown plants and planted sprouting acorns (I1). `IRISH DIRECT` | Killarney: 17 of the 250 left in year eight, none in year 20 (I1) | The share of acorns that germinate at a given light level |
| **European beech** | Seed germinated in full darkness in a cold Polish laboratory test (B18). `BROADER TRANSFER` | None found for a known dark floor | Young beech growing at about 2–3% diffuse light in Ukraine (B1). `BROADER TRANSFER` | A forest-floor rate |
| **Scots pine** | Finnish seed germinated in darkness, though more slowly in early autumn collections (B16). `BROADER TRANSFER` | None found | None found for a dark floor | A forest-floor rate |
| **Downy birch** | **Unchilled seed needed light** (B19). `BROADER TRANSFER` | None with a light level | None with a light level | Whether seed chilled by an Irish winter still needs light: **UNVERIFIED** |
| **Common alder** | Some seed germinated in darkness: about 12% against 75% in light at 25 °C, a difference the study could not confirm statistically (B15). `BROADER TRANSFER` | None with a light level | None with a light level | A forest-floor rate |

**No light percentage can honestly be given as a germination cut-off for any of the six.**

**Field records with no measured light level.** These are real observations, but they cannot show what happens on a *dark* floor. They are kept out of the dark-floor columns in sections 3.3 and 3.4. The planted Wicklow row has plot averages only.

| Species | What was recorded | Stage | What is known about light |
|---|---|---|---|
| **Sitka spruce** | Natural seedlings appeared among underplanted trees in thinned Wicklow Sitka, but would then "fail to become successfully established" (I9) | Later presence, then loss; not counted | Not measured where they stood |
| **Young conifers in general** | Some last two to three seasons (C3) | Survival, general guidance | "Quite dense stands" only |
| **Sessile oak** | No regeneration beneath the oak canopy over 32 years in Killarney, even with deer excluded (I2) | Recruitment | No values in the abstract |
| **European beech** | Tolerates "deep shade" for many years (C8) | Persistence, general guidance | No measurements |
| **Beech and downy birch, planted** | Wicklow: heavy beech losses in the densest plots, possibly partly from insects; over a third of the birch died within two seasons (I9) | Survival of planted stock | Plot averages, not readings at each seedling. In 2003 the two thinned treatments averaged 8.3% and 11.3% canopy openness, and an estimated 13.4% and 17.7% light. The densest plots were darker |
| **Birch, two species pooled** | First-year seedlings numerous across 20 Highland sites, few reaching a second year. Shading "had little effect on seedling establishment" (C10) | Establishment and early survival | No values in the abstract |
| **Birch** | "Rarely regenerates beyond the seedling stage under its own canopy" (C9) | Recruitment | Not given |
| **Common alder** | First-year seedlings frequent in some woods. Plants 2–3 years old and up to 5 cm tall occur, but rarely get further (C12) | Later presence | Not given |

### 3.3 What happens afterwards

This table covers **survival and growth**, with the type of plant stated. The two shade columns use only records with a reported light level; the rest are at the end of section 3.2. The canopy-gap column also includes general guidance.

| Species | Deep shade | Partial shade | Canopy gap | Does it wait? |
|---|---|---|---|---|
| **Sitka spruce** | Planted stock: none alive after four years at about 2.4% light (C2). Natural seedlings: `RESEARCH GAP` | Planted: 65% alive after four years at about 16% light (C2). Side shoots start to outgrow the leader (C1) | Grows well. About 20–25% light is the usual minimum for adequate growth (C7) | **Partly.** How many years is a `RESEARCH GAP` |
| **Sessile oak** | Killarney, 3–4% light: 250 → 74 (year 4) → 17 (year 8) → 0 (year 20) (I1) | Older British trial: 18% and 32% alive after eight years at 15% and 19% daylight, but averaging only 18 cm tall (C4) | Can recruit if browsing and competition are low (I1). Belgian saplings needed over 20% light for best height growth (B5) | **Not reliably** |
| **European beech** | Grew slowly and sideways at about 2–3% diffuse light in a Ukrainian forest. Survival time was inferred, not observed (B1) | Belgian saplings aged 7–13 neared best height growth at about 10% light (B5) | Grows upright | **Yes**, the clearest of the six (B1, B2) |
| **Scots pine** | Planted stock: none alive at the end of the trial at about 2.4% light (C2) | Planted: 31.6% alive at the end of the trial at about 16% light (C2) | About 30–35% light is guidance for *satisfactory growth*, not survival (C1, C2) | Turkish saplings waited about 10–14 years under **partial** cover (B8). Nothing for dark stands |
| **Downy birch** | `RESEARCH GAP` | `RESEARCH GAP` | Best on open, disturbed ground (C8) | No evidence that it does |
| **Common alder** | About 5% light is quoted for first-year **establishment**, second-hand (C12). Later survival: `RESEARCH GAP` | About 20% light is quoted for later survival, second-hand (C12) | Recruits on wet, freshly exposed ground (C8) | No evidence that it does |

### 3.4 How long seedlings last on a dark floor

Only records tied to a reported light level are used here. "Gap" means none was found.

| Species | First summer | Years 2–5 | Years 8–20 |
|---|---|---|---|
| **Sitka** | Gap for natural seedlings | Gap for natural seedlings. Planted stock: none left after four years at about 2.4% light (C2) | Gap |
| **Oak** | Present in number (I1) | 192 of 250 in year 2, 126 in year 3, 74 in year 4; year 5 not counted (I1) | 17 in year 8, one in years 16 and 18, none in year 20 (I1) |
| **Beech** | Gap | Gap | Decades are possible: a modelled mean of 72 years in deep shade (B2), in the Ukrainian forest where B1 measured about 2–3% diffuse light. **Do not use as a constant** |
| **Pine** | Gap | Gap for natural seedlings. Planted stock: none left at the end of the trial at about 2.4% light (C2) | Gap |
| **Birch** | Gap | Gap | Gap |
| **Alder** | Gap | Gap | Gap |

Short-lived birch and tiny alder have been seen in woods, but without light levels, so they stay in the list in section 3.2. Drying is a known early risk for conifers in general (C3).

The Killarney median plot had reached zero by year eight. This is one fenced wood, and the sample mixed planted sprouting acorns with self-sown seedlings.

**A warning about counting.** Fewer than 25% of conifer germinants commonly remain by year 4, and British guidance treats the third year after germination as the earliest time for a reliable count (C3). That is general guidance, not tied to a light level. High numbers can also go with poor growth: denser Sitka stands had slightly more young seedlings but shorter ones (C16, abstract only).

### 3.5 The question about tight, unthinned Sitka

**Do any Sitka seedlings germinate under less than 5% light on closed needle litter?**

`RESEARCH GAP / UNSUPPORTED` for that exact setting. Damp litter makes it **plausible**. The nearest Irish evidence shows Sitka starting under cover in **thinned** stands (I9, I10).

| | What can be said for natural seedlings in that setting | Numbers |
|---|---|---|
| **Year 1** | Some may emerge in damp spots. Drying is the main known risk (C3) | **UNVERIFIED** |
| **Year 2** | Survivors would be very small and growing poorly | **UNVERIFIED** |
| **Year 3** | Continued loss is likely without more light | **UNVERIFIED** |

**Separate comparisons that point the same way.** None of these measured natural seedlings on closed litter.

- **Edinburgh, planted one-year-old stock (C2).** At about 2.4% light, over 95% of Sitka survived the first season and none survived the fourth. Early survival was misleading.
- **Wicklow, planted stock in thinned Sitka (I9; I5 is Teagasc's short account of the same trial).** The first seedlings, planted in 2003, suffered early losses from drought, hares and poor stock, and nearly all were replaced in January 2004. Among the replacements, Sitka losses after two seasons were roughly half in the most open plots and 91% in the densest. The source disagrees with itself on the first figure: its text says 44%, but its chart shows about 54%. **Do not use it for game balance.** By 2010 nearly all underplanted trees of every species had died, **except in one plot section with a real gap**, where most kept growing.
- **Wicklow, natural seedlings (I9).** They appeared, then failed. Their light was not measured. The report also cites British work that found no natural Sitka regeneration at 5–7% canopy openness, but did find it above 10%.
- **Shade and aphids (C17).** In an infestation experiment, green spruce aphid was denser in shade and cut leader growth.

**Where would seedlings be visible?** Mostly at brighter places. After four thinnings at Ballycullen, Teagasc saw seedlings "only near the edges of the plantation", and at Fossy Hill they were starting where trees had blown down (I4). Seed supply and stand age may also explain this.

**Is one thinning enough?** It *may* not be. Canopy openness in the Wicklow stand fell again within two years of thinning (I9). In that same Wicklow trial, many of the replacement Sitka and birch died within two growing seasons. Teagasc links those losses to rapid canopy closure (I5, I9). The full report gives drought, hares and poor stock as causes of the earlier losses, before the January 2004 replanting (I9). In British plots, regeneration was less likely in stands thinned more than ten years ago or never (C5).

### 3.6 Effect of the ground surface

Each result starts with **what kind of evidence it is**:

- **Germination**, **establishment**, **survival**, **growth** or **damage**: that stage was measured or reported.
- **First-autumn count**: seedlings alive at one count, so germination and early deaths are combined.
- **Survey**: seedlings were found more or less often on that surface. This does not prove cause.
- **Guidance**: a general statement by the authors, with no measurement quoted here.

Species listed in the last column are a `RESEARCH GAP / UNSUPPORTED`. Do not fill them with Sitka values.

| Surface | What was found | No usable evidence for |
|---|---|---|
| **Conifer needle litter** | Conifers generally: **guidance**, can be very favourable for germination, but dries fast (C3). Sitka: **guidance**, too much is unfavourable (C5). Alder: **germination**, none in 16 weeks on spruce litter in pots, then 18–78% once watered continuously (B15) | Oak, beech, birch |
| **Litter of unstated type, or humus** | Sitka: **survey**, regenerates most readily on low moss and litter, on Irish reforestation sites (I3); **first-autumn count**, many sown seedlings on undisturbed humus under cover (I10). Birch: **survey**, few on litter (C10) | Pine, alder. For oak and beech, see the next row |
| **Broadleaf litter** | Oak: **germination**, best under a *thin* cover (C4). Beech: **establishment and survival**, both poorer with more litter (B4); **guidance**, deep litter is harmful (C8) | Sitka, pine, birch, alder |
| **Low or feather moss** | Sitka: **survey**, favourable (I3, C5). Pine: **growth**, *Pleurozium* harmless in pots, taller *Hylocomium* and *Polytrichum* harmful (B17). Oak: **germination**, moss cover seems "particularly favourable" for acorns (C4). Birch: **survey**, few on mosses other than *Sphagnum* (C10). Alder: **germination**, none in 16 weeks on mixed moss in pots, then 19–64% once watered (B15) | Beech |
| **Damp *Sphagnum*** | Birch: **survey**, highest first-year densities on dense cushions; later survival there not measured (C10). Pine: **growth**, *S. girgensohnii* harmless in pots (B17) | Sitka, oak, beech, alder |
| **Deep, dense moss** | Conifers: **survival**, greater losses on dense mosses than on less compact ones (C3); **guidance**, can block roots and dry out (C3). Sitka: **guidance**, tall moss may stop roots reaching soil (C5) | Oak, beech, birch, alder |
| **Bare mineral soil** | Sitka: **first-autumn count**, raking to mineral soil gave almost three times the seedlings, but only under the denser cover (I10). Oak: **germination**, protected acorns did better on exposed mineral soil than on undisturbed forest floor, second-hand (C4). Birch: **survey**, high first-year densities (C10); **guidance**, favourable (C8, C9). Pine: **guidance**, ground disturbance is often needed (C3). Alder: **guidance**, comes up on freshly exposed soil in wet places (C8) | Beech |
| **Open pot substrate** (half forest soil, half growing medium; not a natural floor) | Alder: **germination**, 12–72%; **survival**, fell with drier substrate and with more light (B15) | The other five |
| **Wet or riverside ground** | Alder: **establishment**, needs a surface that stays moist for 20–30 days in spring, in drier climates (C11). Oak: **survival**, worse on badly drained peaty ground, 31 → 4 seedlings by year eight (I1). Pine: **survey**, more small pine on wetter ground at one Scottish site (C13). Birch: **guidance**, copes less well than alder with waterlogging (C11). Sitka: **survey**, poor soils with a peat layer and *thin ground vegetation* regenerated more readily than gleys (I3) | Beech |
| **Bramble** | Oak: **both ways**. **Damage**: during a deer break-in at Killarney, 11% of oaks were browsed where surrounding plants were left, against 49% where they were weeded out, with bramble giving the best cover (I1). **Survival**: plants left in place later lowered it (I1). **Guidance**: heavy bramble shade is harmful (C4). **Survival, modelled**, for pedunculate oak in England: about 80% a year at 25% cover and 50% at 60% (C18). Beech: **guidance**, more than light weed cover is harmful (C8) | Sitka, pine, birch, alder. A negative link in C3 is for Douglas fir |
| **Bracken** | Oak: **growth**, heavy shade makes plants drawn-up and weak (C4); **survival**, lower with more cover, pedunculate oak (C18). Birch: **guidance**, found in less dense bracken; dense cover inhibits it (C8) | Sitka, pine, beech, alder. A negative link in C3 is for Douglas fir |

Moisture and depth may explain why sources disagree about litter. That is a reasonable reading, not a measured rule.

**Reading the ground.** If ground plants are abundant but there are no young trees, light is probably **not** the limit (C1). Look instead at seed supply, browsing and competition.

## 4. What the player should see (Pillar 3)

### 4.1 Four floor views

**All four views are `SIMULATION ABSTRACTION / CALIBRATION`.** They describe what is visible. They do not diagnose a cause.

| View | From walking distance | Close up | What it must not claim |
|---|---|---|---|
| **1. New seedlings** | A low patch of similar-sized plants | Oak: single upright shoots. Beech: large jade-green seed leaves (C8) | Success |
| **2. Possibly stalled** | Low or spreading plants, no taller than on the last visit | Leader shorter than side shoots (Sitka); flat sprays (beech) | That shade is the cause, or that they will die |
| **3. Signs of damage** | Short, dense or bushy outline | Clipped or missing tips, forks | That an animal did it, unless the engine recorded browsing |
| **4. Growing up** | Clear leaders rising above bramble and bracken | Full foliage, longer leader | Certainty. They can still be shaded or browsed later |

- **Views can overlap.** A plant can be shaded and browsed at once.
- **Forks alone prove nothing.** In one study, forked and broom-shaped beech became *more* common with more light (B6).
- **The strongest cue is change.** The question for the player is: **"Are they taller than last time, or are there just a lot of them?"**
- Do not show mildew, dead stems or a definite browsing or shade diagnosis without a matching engine record.

### 4.2 Species signs

| Species | Possibly stalled | Growing well | Evidence |
|---|---|---|---|
| **Sitka** | Flat "umbrella": top side shoots longer than the leader. Assess only plants above about 25 cm | Leader clearly longer. A ratio of 1.5 is a cautious field aid for undamaged trees | C1, C6. **Strong** for the cue. The size at which the shape first appears is **UNVERIFIED** |
| **Beech** | Leaning or bent top, flat layered sprays | Upright leader. Some straighten after opening | C8, B6, B7. **Strong**; recovery uncertain |
| **Oak** | Thin, weak shoot; few leaves | Sturdy upright shoot | C4, I1. **Good** for low growth. Fine details are close-up only |
| **Scots pine** | **No umbrella.** Little height growth | Strong leader | C1, B8. Crown detail is `CALIBRATION` |
| **Birch** | Mostly **absence** on the next visit | Slim upright stem on open ground | C9, C10. Shape is `CALIBRATION` |
| **Alder** | Tiny plants under 5 cm in wet woodland | Upright stems on wet, bare edges | C12, C8. Shape is `CALIBRATION` |

Mildew is not a shade sign. In Killarney it was mainly in the bright clearing, and its effect appeared negligible (I1).

### 4.3 Forest-Floor Detail Priority Guide for 3D

Listed by teaching value. This ranking is design judgement (`CALIBRATION`). Nothing was measured or viewed in Unity.

| Priority | Spend detail on | Why it teaches | Practical approach |
|---:|---|---|---|
| **1** | **Young trees 0.3–3.5 m**: patch extent, outline, and height against bramble and bracken | This is where growing up and stalling separate | Upright and spreading outlines for Sitka, oak and beech first. Add a damaged outline only where browsing is recorded |
| **2** | **Change between visits** | The most honest sign of success | Draw from stored values so the same patch is comparable each time |
| **3** | **Bramble and bracken at the engine's real cover** | Shows competition honestly | Reuse the current plants, placed from engine values |
| **4** | **Ground surface**: dry needles, low moss, deep moss, leaf litter, bare soil, wet ground | Helps explain where seedlings start | Blended materials first. Keep it marked as decoration until the engine stores a surface |
| **5** | **Seedling patches** | Shows "present, not yet successful" | Cheap instanced plants near the camera, only where the engine has a young band |
| **6** | **Pine, birch and alder young trees** | They mark gaps, wet edges and disturbance | One simple shape each. Include the planted ones now left out |
| **7** | **Stumps, root plates, wheel marks on extraction racks, brash** | Links disturbance to new seedlings | A few clear examples near racks and gaps |
| **8** | Cones, twigs, loose bark, mildew spots | Atmosphere only; too small to carry a lesson | Keep the current set |

**Rules for keeping it honest and readable**

- Never place a seedling, bramble patch or moss carpet that contradicts the engine.
- Show abundance as **sparse, patchy or carpet**, never as a count.
- Reduce floor decoration before reducing tree detail when performance is tight.

**Keeping the six species unmistakable overhead**

A species name in the data does not guarantee a distinct tree. At the walk commit, `RackYoungForms.cs:24-36` has young forms for Sitka, oak and beech only, and other species can fall back to a spruce stand-in (`RackStand.cs:379-413`, labelled "Stand-in model" at line 687). Species files for pine, birch and alder exist there, but no tracked scene or prefab uses them.

**Acceptance check for any later build:** from normal walking view, with the new floor detail on, a player can tell all six species apart by stem, branching and crown, **without clicking**. Until someone does this, walking-distance readability is **UNVERIFIED**.

Likely features to aim for, from general field knowledge and **UNVERIFIED** here: smooth grey beech, ridged oak, scaly Sitka, orange upper stems on pine, pale birch, dark alder with small cones.

## 5. A minimal model for a future engine version (Pillar 4)

**This section is advice only. It changes no specification.**

### 5.1 The idea

```
seed lands → germinates → NEW SEEDLINGS ───→ GROWING UP → tree
                                │              ↑     ↓
                                └────────→ POSSIBLY STALLED
```

- A seedling can go **straight** to growing up if conditions are good.
- One that was growing can stall later if the canopy closes.
- Plants can be lost at any stage, including while growing up.
- Damage is a separate condition that can overlap any stage.

The separation of stages is **empirically supported**. The order, names and boxes are `SIMULATION ABSTRACTION`.

### 5.2 Two steps, in order

**Step A: show what already exists. No change to ecology rules or saves.**

1. Send, for each ground cell in the walked rack: light, bramble and bracken.
2. Send **each band separately**, with its height, year, abundance, expected browsing and whether it is a represented band.
3. Send natural pine, birch and alder plants as individuals, and the planted ones now left out.
4. Work out a display view from those values, for example "possibly stalled" when a band is short for its age.

Limits of Step A: one snapshot holds no recent height gain, so real growth needs two comparable visits. Merged bands blur age. A band that left through promotion must not be shown as dead. Step A shows no shaded seedling flush that the engine does not already have.

**Step B: a versioned ecology change, only if the owner approves it.** The smallest useful addition per 2.5 m cell:

| Addition | Purpose | Status |
|---|---|---|
| **New-seedling abundance** per species (none, sparse, patchy, carpet) and **its year** | Keeps a fresh flush apart from older stock | Keeping stages apart is supported; classes and amounts are `CALIBRATION` |
| **Years in poor light**, one small counter per band (Sitka, oak and beech only) | Helps separate a stalled band from a young one | `SIMULATION ABSTRACTION` |
| **Ground surface type**, one per cell shared by all species | Affects germination | That surfaces matter is supported; one type per cell and all effect sizes are `CALIBRATION` |

**Proposed handoff, so nothing is counted twice** (`CALIBRATION`). A new flush lasts one yearly update.

- **Sitka, oak and beech:** what survives joins the normal bands with its own year. This **replaces** today's direct entry; it is not added to it.
- **Pine, birch and alder:** plants that meet the other existing entry rules become individuals as now. The rest of the flush expires. **Check for a good seed year once, when the flush starts, and carry that result forward.** Good years are 3–5 years apart, so checking again a year later would reject every flush (`ScotsPineRegeneration.cs:56-62,72-88`, `BirchAlderRegeneration.cs:90-101,131-143`). This is a design risk read from the code, not a tested result.

This rule needs its own test and a check of existing balance before anyone builds it. Individual seedlings, exact counts and a disease model are not recommended.

### 5.3 What the evidence allows

| Design point | Status |
|---|---|
| Early stages and later recruitment respond differently to light | **Empirically supported** (C3, C4, B10). C10 points the same way for birch but gives no light values |
| A separate light curve for each stage of every species | `CALIBRATION`. A proposal; the data to fit them do not exist |
| Oak appears in deep shade, then declines over years | **Empirically supported** (I1, one Irish wood; C4, British upland) |
| A fixed oak lifespan at a given light level | `UNSUPPORTED`. Do not use "five years" or "20 years" as a constant |
| Beech waits longest | **Supported as a qualitative reading**. No study compared all six |
| Natural Sitka can appear under thinned Sitka and then fail | **Empirically supported** (I9), light not measured |
| Downy birch can start in low light | `UNSUPPORTED`. Unchilled seed needed light (B19); after an Irish winter, **UNVERIFIED** |
| Planted Sitka fails within a few years in very dark plots | **Empirically supported** at about 2.4% light (C2). Losses were also heavy in Wicklow, where light was estimated as plot averages (I9). Applying this to natural germinants is inference |
| Sitka umbrella shape, assessed above about 25 cm | **Empirically supported** (C1, C6) |
| Umbrella shape for pine | **Contradicted** by C1. Do not use |
| Bramble both shelters and suppresses oak | **Empirically supported** (I1, C4, C18). Strength is `CALIBRATION` |
| Size of shaded flushes, any species | `UNSUPPORTED` |
| One light percentage per species for germination | `UNSUPPORTED` |
| Matching field light percentages to the engine's light index | `UNSUPPORTED` until someone measures the relationship |
| Seedlings per square metre in the game | `UNSUPPORTED`; the engine does not count stems |
| Years Sitka can stall at 10–20% light | `RESEARCH GAP` |
| Germination on each surface under controlled shade, all six species | `RESEARCH GAP` |
| Survival of **natural** Sitka germinants in closed Irish Sitka, with measured light and seedbed | `RESEARCH GAP` |

## 6. Main limits of this report

- Irish evidence is strongest for oak in Killarney and for Sitka in Wicklow. Both come from a few sites.
- The best Sitka and pine survival figures used **planted** stock, not germinants.
- Dark germination of beech, pine and alder rests on laboratory tests from outside Ireland.
- For downy birch, the only germination test cited found that unchilled seed needed light. Its behaviour after an Irish winter is **UNVERIFIED**.
- Several field records give no light level (I2, C3, C8, C9, C10, C12 and the natural seedlings in I9). They cannot show what happens on a dark floor.
- I5 and I9 describe one Wicklow trial. They are not independent evidence.
- Alder light figures are second-hand.
- Page *et al.* (2001) was seen only as an abstract, and only by the reviewer.
- Nothing was run or viewed in Unity. Statements about the 3D walk come from reading its code.

## 7. Suggested next steps

1. Decide whether to approve **Step A** as a small bridge and display task.
2. Decide separately whether natural alder should really need a spot-cleared patch (section 2.3). The report recommends no change here; it only shows what the rules do.
3. Ask Teagasc, UCD or Maynooth for natural seedling counts with measured light and seedbed in closed Irish Sitka. That would fill the largest gap.
4. Consider **Step B** only after players have used the Step A floor.
