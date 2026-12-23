# Natural regeneration: what germinates in shade, what dies, what lasts, and how to show it

- Research date: 2026-12-23
- Code baseline: `55a61357de7bd63add51874b00c3d2accccf1790` (`origin/integration/2d-sim`)
- Species: Sitka spruce, sessile oak, European beech, Scots pine, downy birch, common alder
- Scope: research and a read-only code audit. No code, Unity, save or build file was changed.
- Sources: IDs such as C2 or I4 point to [EVIDENCE-REGISTER.md](EVIDENCE-REGISTER.md), which gives the transfer label and what was actually read.

## 1. Short answers

**The challenge is right: germinating and succeeding are different things.** Seedlings can be common on a floor that is too dark for them to grow up. A player who sees seedlings should not conclude that regeneration is working.

1. **Oak** does this most clearly. A good acorn year can carpet a shaded floor, and most of those seedlings fade over about five years (C4). In Killarney, oak failed to regenerate under the oak canopy during 32 years of monitoring, even with deer fenced out (I2).
2. **Beech** is the exception. It can wait in deep shade for many years, growing slowly and sideways (C8, B1).
3. **Sitka in a tight, unthinned stand:** some germination is plausible where the litter is damp, but nobody appears to have published a count for that exact setting. Long survival is not expected. In the closest trial, every planted Sitka seedling under less than 5% light was dead within four years (C2).
4. **Birch** seedlings can be numerous, yet few reach a second year (C10). **Alder** needs wet, open, disturbed ground. **Scots pine** needs much more light than Sitka to grow.
5. **Our engine already separates these stages for oak, but only for oak.** Sitka and beech use one light curve for both arriving and growing. Pine, birch and alder have no shaded seedlings at all.
6. **The 3D walk shows no natural seedlings of any species.** Its floor plants are decoration and do not follow the engine. A player cannot currently judge regeneration by looking at the 3D floor.

**Recommendation:** first send the seedling and ground information the engine already has to the 3D walk. Change the ecology rules later, as a separate versioned step.

## 2. What the engine does now (Pillar 1)

Paths are under `Tools/MultiRackSitkaP1Lab/src/`. The engine's light value is a **Modelled Light Index**, described in the code as "not calibrated PAR" (`Core/CanopyLightEvaluator.cs:77`). It must not be read as a field light percentage. Its "density" is an occupancy index, "not a seedling count" (`Ui/MultiApi.History.cs:581`).

### 2.1 Rules by species

| Species | Is arriving separate from surviving and growing? | Light rule for arriving | Light rule for surviving | Becomes a tree at | Where |
|---|---|---|---|---|---|
| Sitka spruce | **No.** One curve drives arrival and growth | Curve 0→0, 0.10→0.10, 0.20→0.30, 0.25→0.50, 0.55→0.90, 1.0→0.80 | Loses 20% a year below 0.125; **no light loss above it** | 3.5 m, no light test | `Core/MultiArea/Stage5Models.cs:55-65`, `Stage5Juvenile.cs:14,69`, `Stage5Bands.cs:64` |
| Sessile oak | **Yes.** Three separate curves | 0.75 at zero light, rising to 1.0 at 0.10 | Keeps 20% a year in darkness, 55% at 0.05, 75% at 0.10, 90% at 0.15, 100% from 0.20 | 3.5 m **and** light of at least 0.20 | `Core/MultiArea/Phase2Models.cs:130-137`, `Phase2Rules.cs:75-86` |
| European beech | **No.** Arrival uses the growth curve | Nothing at or below 0.02; 0.15 at 0.05; 0.35 at 0.10; full at 0.35 | Loses 20% a year below 0.05; **no light loss above it** | 3.5 m, no light test | `Core/MultiArea/Phase2Models.cs:152-156`, `Phase2Rules.cs:75-86` |
| Scots pine | **No shaded stage.** All-or-nothing gate, then one plant | Light at least 0.60, undergrowth at most 0.30 | Dies at once below 0.20 | 3.0 m | `Core/SpeciesWave2/ScotsPine/ScotsPineRegeneration.cs:39-41`, `Core/MultiArea/ScotsPine/ScotsPineLive.cs:442-451` |
| Downy birch | **No shaded stage.** Same design | Light at least 0.65, undergrowth at most 0.35 | Dies at once below 0.20 | 3.0 m | `Core/SpeciesWave2/BirchAlder/BirchAlderRegeneration.cs:61-63`, `Core/MultiArea/BirchAlder/BirchAlderLive.cs:497-505` |
| Common alder | **No shaded stage.** Same design | Light at least 0.55, undergrowth at most 0.40, suitable moisture **and** exposed mineral ground | Dies at once below 0.20 | 3.0 m | `BirchAlderRegeneration.cs:65-67,112`, `BirchAlderLive.cs:39,82` |

More detail:

- Sitka, oak and beech live in up to four blended **bands** per species in each ground cell. New bands start at 0.15 m (Sitka, beech) or 0.18 m (oak), so there is no first-weeks seedling stage.
- When bands merge, their heights and ages are averaged by abundance (`Stage5Bands.cs:189-192`). A fresh carpet and an old stalled group can blur together.
- Pine, birch and alder arrive as **single plants** 0.10 m tall. They also need a seed tree within 30 m, a good seed year and a 25% roll adjusted for moisture (`Core/MultiArea/LiveLoopGlue.cs:12-35`).
- No band records that it is stalled, dying or misshapen. Bands store abundance, height, years and last browsing (`Stage5Bands.cs:25-32`). Browse **shape** is kept only for individual young trees (`Core/MultiArea/BrowseFormDamage.cs:19-20`).
- The rules in `Assets/ForestPrototype/JuvenileEcologyRules.cs` are identical on `origin/main` and `origin/integration/2d-sim`.

### 2.2 What those rules mean in practice

This is arithmetic from the rules above, for light alone. Browsing, undergrowth and crowding are left out.

| Engine light | Sitka: left after 5 years / growth per year | Oak: left after 5 years / growth per year | Beech: left after 5 years / growth per year |
|---:|---:|---:|---:|
| 0.03 | 33% / 1 cm | 1% / under 1 cm | 33% / 2 cm |
| 0.05 | 33% / 2 cm | 5% / 1 cm | 100% / 5 cm |
| 0.10 | 33% / 4 cm | 24% / 2 cm | 100% / 12 cm |
| 0.15 | 100% / 7 cm | 59% / 5 cm | 100% / 18 cm |
| 0.20 | 100% / 11 cm | 100% / 11 cm | 100% / 23 cm |

- **Oak looks sensible.** Many arrive and most fade within about five years in deep shade, which matches the direction of C4.
- **Sitka is probably too durable in the darkest cells.** A third would remain after five years at 0.03, while the closest field trial had none after four (C2). The two light scales differ, so this is a warning and not a calibration.
- **Beech arrives too weakly in shade** for a species whose seedlings tolerate deep shade (C8). Its long waiting time looks reasonable in direction.
- **Pine, birch and alder have a very narrow window.** The engine's undergrowth target at each species' minimum light (about 0.51 for pine, 0.55 for birch, 0.48 for alder) is above the limit that species accepts. They can only arrive soon after opening or clearing, before the undergrowth catches up.

### 2.3 What reaches the player

| Information | 2D | 3D walk |
|---|---|---|
| Sitka, oak and beech bands | Species flags on the map; full height and abundance when a cell is inspected | **Not sent** |
| Natural pine, birch and alder young | Sent as separate lists and drawn in the 2.5D view | **Not sent** |
| Planted oak and beech | Yes | Yes, drawn between 0.4 and 3.5 m |
| Planted pine, birch and alder | Yes | **Silently left out** (`Ui/MultiApi.UnityBridge.cs:338-344`) |
| Light, bramble and bracken per cell | Yes (`Core/MultiArea/MultiAreaEcology.cs:310-313`) | **Not sent** |
| Seedlings that died | Not kept for bands | **Not sent** |
| Any natural young tree | From arrival | Only once it becomes a tree, at 3.5 m or 3.0 m |

The 3D payload is built in `RackSnapshotAsync` (`Ui/MultiApi.UnityBridge.cs:188-201`, contract 2).

The Unity walk code is not on `integration/2d-sim` or `main`. It was read on `origin/feat/unity-3d-playtest-tutorial-tablet-halos-20261223` (`c92d4619cc5d70769de49220ea6c6c08a1960049`). There, `RackUndergrowthSites.cs` says its rules are "artistic, not ecological data", and `RackGround.cs` says "The moss is decoration, not ecological data". Bramble and bracken are placed by pattern, not by the engine's cover. **The floor can therefore suggest conditions the engine does not have.**

## 3. What the evidence says, by species (Pillar 2)

### 3.1 Two different strategies

**Heavy seeds (oak, beech)** carry a food reserve. The seedling can appear, and look healthy, in shade that cannot feed it. Its first summer tells you about the seed, not the site.

**Small wind-blown seeds (Sitka, pine, birch, alder)** carry little reserve. Whether they start depends mostly on a damp, open surface. For conifers, light is "much less influential" at germination than temperature and moisture (C3). They then depend on their own leaves very early.

*The reserve explanation is source-backed for oak (C4). Extending it to all six species is general ecological reasoning.*

### 3.2 Species summary

"Deep shade" means under about 5–10% light, "partial" about 10–20%, "gap" above about 20–30%. These are reading aids, not measured boundaries.

| Species | Can it germinate in deep shade? | Then what, in deep shade? | Partial shade | Gap | Does it wait for release? | Confidence |
|---|---|---|---|---|---|---|
| **Sitka spruce** | Plausible on damp, thin litter or low moss. No direct count found | First-summer drying is the main early loss. Survivors commonly last two or three seasons (C3). Planted seedlings: none left at year 4 under 5% light (C2) | Survival about 65% at about 16% light after four years, planted (C2). Growth slows and side shoots outgrow the leader (C1) | Grows well; about 20–25% light is the usual minimum (C7), best near 50–60% | **Partly.** Can sit suppressed at middling light. How many years is a gap in the evidence | Good on light, weak on germination |
| **Sessile oak** | **Yes**, in large numbers after a good acorn year (C4) | Fades over about five years; a few reach eight, often with dieback (C4) | Lives longer but grows little; optimum growth needs over 20% light in Belgium (B5) | Can recruit if browsing and competing plants are low | **No**, not reliably. Browsed oak in better light can stay under 50 cm for 25 years (C4) | Good |
| **European beech** | **Yes** | Persists for many years, slow and sideways (C8, B1). First-year losses are still heavy: 44% survived the first season in Bohemia (B3) | Near its best growth by about 10% light in Belgium (B5) | Grows upright | **Yes**, the clearest of the six. Decades are possible | Good on direction; Irish data missing |
| **Scots pine** | Probable on a suitable surface; no deep-shade count found | Planted seedlings: 58% alive after one season, none after four years (C2) | 31.6% alive after four years at about 16% light (C2) | Needs roughly 30–35% light or more (C1, C2) | **Not in dark stands.** Turkish saplings waited 10–14 years under partial cover (B8) | Good on light, weak on waiting |
| **Downy birch** | Shade "had little effect on seedling establishment" in the Highlands (C10). Not tested under closed Sitka | Few reach a second year anywhere (C10). Rarely passes the seedling stage under its own canopy (C9) | Probably brief | Best on open, disturbed ground | **No** evidence that it does | Fair |
| **Common alder** | Weak. About 5% light needed for the first year (C12, second-hand) | Plants up to 5 cm tall and 2–3 years old occur in some woods, but rarely get further (C12) | About 20% light needed after the first year (C12, second-hand) | Recruits on wet, freshly exposed ground (C8) | **No** evidence that it does | Fair; relies on old British work |

### 3.3 How long seedlings last

| Period | What a dark floor may show |
|---|---|
| **First summer** | The largest conifer losses, mainly from drying (C3). Oak can still look healthy on its food reserve |
| **Years 2–3** | Sitka runs out. In C2 the biggest losses came between the second and third seasons. Birch is mostly gone (C10). Alder may linger as plants under 5 cm (C12) |
| **Years 4–5** | Most oak from one acorn year has faded. Beech is thinner but still present; in Bohemia 45.7% of the one-year-old density remained after three seasons (B3) |
| **Years 8–20** | Beech. A few oaks at most. Killarney figures of 8 and 20 years for oak are reported in search summaries of I1 and are **UNVERIFIED** |

**A warning about counting.** Fewer than 25% of conifer germinants commonly remain by year 4, and British guidance treats the third year after germination as the earliest time for a reliable count (C3). A flush of one- and two-year-olds is not yet a result.

### 3.4 The question about tight, unthinned Sitka

**Do any Sitka seedlings germinate under less than 5% light on closed needle litter?**
Probably some, in a good seed year, where the litter stays damp. Needle litter can be a very good surface for germination but dries quickly (C3). In Ireland, Sitka regenerates best on "low moss and litter" (I3), though that study covered reforestation sites. **No count from a closed, unthinned Irish stand was found.** This is a `RESEARCH GAP`.

**Where would they be visible?**
Mostly at brighter places. After four thinnings at Ballycullen, Teagasc saw seedlings "only near the edges of the plantation", and at Fossy Hill they were beginning to appear where trees had blown down (I4). Seed supply and stand age may also explain this, so it does not prove that light alone is responsible.

**What happens in years 1 to 3?**

- **Year 1:** many tiny seedlings can appear in damp spots. Drying kills many.
- **Year 2:** survivors stay very small. In shade, green spruce aphid is more numerous and cuts leader growth (C17).
- **Year 3:** most are gone. In the Scottish trial, planted Sitka under less than 5% light fell to **zero by year 4** (C2). That plot had already been respaced to 625 trees per hectare, so an untouched stand would normally be darker.

**A single thinning is not enough.** In British plots the benefit was gone after 10 years; as the canopy closes, small seedlings die (C5). In an Irish trial, Sitka and birch had significant mortality two years after thinning because the canopy closed quickly (I5).

### 3.5 Effect of the ground surface

"G" is germination and "S" is survival. A blank evidence note means no usable evidence was found.

| Surface | Sitka | Oak | Beech | Scots pine | Birch | Alder |
|---|---|---|---|---|---|---|
| **Needle litter** | G good if damp and thin; S poor when it dries (C3, I3) | Gap | Gap | G good if damp; dries out (C3, conifers generally) | Few seedlings on litter (C10) | Gap |
| **Low, thin moss** | Good (I3, C5) | Gap | Gap | Gap | Few on mosses other than *Sphagnum* (C10) | Gap |
| **Deep, dense moss** | S poor; roots may not reach soil (C3, C5) | Gap | Gap | S poor (C3, conifers generally) | Dense *Sphagnum* cushions carried **many** first-year seedlings (C10) | Gap |
| **Broadleaf litter** | Gap | **Good**; covers acorns and keeps them moist (C4) | Deep litter harmful (C8, B4) | Gap | Few (C10) | Poor by inference |
| **Bare mineral soil** | Mixing litter into the top soil improves the seedbed (C3) | Not essential | Gap; deep litter is the known problem | **Good**; often needs ground disturbance (C3). Burnt ground had 9.8 times more new seedlings (C14) | **Best** (C8, C9, C10) | **Best, if wet** (C8, C11) |
| **Wet or riverside ground** | Thin peat with sparse plants can suit it (I3) | Gap | Unsuitable by general knowledge | Small pine more common on wetter ground at Glen Tanar (C13) | Tolerates some wetness; alder copes better (C11) | **Its natural place** (C11, C12) |
| **Bramble or bracken** | Negative in conifer guidance (C3) | Harmful through shade; weakens seedlings (C4) | More than light cover is harmful (C8) | Negative (C3) | Dense cover inhibits; can appear among bracken (C8) | Poor in thick vegetation (C11) |

"Gap" means `RESEARCH GAP / UNSUPPORTED`. Do not fill it by copying Sitka values.

**Reading the ground.** If ground plants are abundant but there are no young trees, light is probably **not** the limit (C1). Look instead at seed supply, browsing and competition.

## 4. What the player should see (Pillar 3)

### 4.1 Four floor states

| State | What it means | What to look for | What it must not imply |
|---|---|---|---|
| **1. Fresh flush** (years 1–2) | Seed arrived and germinated | Many small plants of **one even height**. Oak: single upright shoots. Beech: large jade-green seed leaves (C8). Sitka: tiny green tufts in damp hollows | Success |
| **2. Stalled or fading** | Alive, but not getting enough light | Low height with **no strong leader**; thin patches, gaps and dead stems. Species signs are in 4.2 | Failure in every case. Beech can recover |
| **3. Browsed or damaged** | Animals are holding them back | Clipped tips, bushy hedge shape, forks. Often in **good light** | A light problem |
| **4. Recruiting** | Regeneration is succeeding | Clear vertical leader, full foliage, **mixed heights** rising above bramble and bracken towards 1.5–3.5 m | Certainty. It can still be browsed or shaded later |

The most useful comparison for a player: **"Are they getting taller, or are there just a lot of them?"**

### 4.2 Species signs

| Species | Stalled in shade | Growing well | Evidence |
|---|---|---|---|
| **Sitka** | Flat "umbrella": side shoots longer than the leader. Applies above about 25 cm | Leader clearly longer than side shoots. A ratio of 1.5 has been proposed as a field test | C1, C6. **Strong** |
| **Beech** | Leaning or bent top, flat layered sprays | Upright leader. Some straighten after opening, some may not | C8, B6, B7. **Strong**, recovery uncertain |
| **Oak** | Thin, weak shoot; few leaves; dead tip; white mildew. Caterpillar-stripped seedlings look like "small sticks" | Sturdy upright shoot, clean leaves | C4, B11. **Good** |
| **Scots pine** | **No umbrella.** Little or no height growth; thin crown | Strong leader | C1 for no umbrella, B8 for halted growth. Thin crown is `CALIBRATION` |
| **Birch** | Mostly **absence**: tiny plants that do not return next year | Slim, fast upright stem on open ground | C9, C10. Detailed shape is `CALIBRATION` |
| **Alder** | Tiny plants under 5 cm in wet woodland | Upright stems in groups on wet, bare edges | C12, C8. Detailed shape is `CALIBRATION` |

**Browsed oak or shaded oak?** This is a valuable lesson. Browsed oak is short, dense and woody. Shaded oak is short, thin and sparse. The remedy differs: protection for one, light for the other.

### 4.3 Forest-Floor Detail Priority Guide for 3D

Listed by teaching value. This ranking is design judgement (`CALIBRATION`), based on which cues the evidence supports. No frame-rate or polygon figures are given because nothing was measured.

| Priority | Spend detail on | Why it teaches | Practical approach |
|---:|---|---|---|
| **1** | **Young trees 0.3–3.5 m**, by species, height and shape | This is where success and stall separate | Three shapes each for Sitka, oak and beech (vigorous, stalled, browsed). Leader and side shoots must read at walking distance |
| **2** | **Ground surface**: dry needles, thin moss, deep moss, leaf litter, bare soil, wet ground | Explains why seedlings are here and not there | Blended ground materials first, geometry second |
| **3** | **Bramble and bracken at the engine's real cover** | Shows competition honestly | Reuse the current plants, but place them from engine values |
| **4** | **Seedling carpets** in years 1–2 | Shows "present, not yet successful" | Cheap instanced plants near the camera, thinning out with distance. Even height, patchy cover |
| **5** | **Pine, birch and alder young trees** | They mark real gaps, wet edges and disturbance | One upright shape each at first. Include the planted ones now left out |
| **6** | **Small landforms**: stumps, root plates, wheel marks on extraction racks, brash | Links disturbance to new seedlings | A few clear examples near racks and gaps |
| **7** | Cones, twigs, loose bark | Atmosphere only | Keep the current set; add no more |

**Rules for keeping it honest and readable**

- Never place a seedling, bramble patch or moss carpet that contradicts the engine.
- Show abundance as **sparse, patchy or carpet**. Do not show a count.
- Reduce floor decoration before reducing tree detail when performance is tight.
- Keep overhead species identification clear without clicking: bark on the lower 2–3 m, branching habit and crown outline. For example, smooth grey beech, ridged oak, scaly Sitka, orange upper stems on pine, pale birch, and dark alder with small cones. *These identification features are general field knowledge and were not source-checked here.*
- The same states should appear in 2D and 3D under the same names.

## 5. A minimal model for a future engine version (Pillar 4)

**This section is advice only. It changes no specification.**

### 5.1 The idea

```
seed arrives  →  PRESENT  →  WAITING  →  RECRUITING  →  tree
                    ↓            ↓            ↑
                  fades        fades     light improves
```

- **Present:** seedlings germinated. Depends mainly on seed and ground surface.
- **Waiting:** alive without useful height growth. How long depends on species and light.
- **Recruiting:** gaining height each year.
- Browsing and undergrowth act on every stage and stay separate from light.

### 5.2 Two steps, in order

**Step A: show what already exists. No change to ecology rules or saves.**

1. Send, for each ground cell in the walked rack: light, bramble, bracken, and each species' height, age, abundance and last browsing.
2. Send natural pine, birch and alder recruits, and the planted ones now left out.
3. Work out the display state from those values. For example, "waiting" means low light and short for its age.

This makes the 3D floor honest for Sitka, oak and beech. It does **not** give correct shaded carpets for Sitka or beech, or any for pine, birch and alder, because the engine does not produce them. Merged bands also blur ages, so "short for its age" is approximate.

**Step B: a versioned ecology change, only if the owner approves it.** The smallest useful addition per species in each 2.5 m cell:

| Addition | Purpose | Status |
|---|---|---|
| **New-seedling abundance** (none, sparse, patchy, carpet) and **its year** | Keeps a fresh flush apart from older bands | Separation is `empirically supported`; the classes are `CALIBRATION` |
| **Years in poor light**, one small counter per band | Drives waiting, fading and shape | The direction is supported; the counter is `SIMULATION ABSTRACTION` |
| **Ground surface type**, one per cell shared by all species | Drives germination | Importance is supported; the categories and their effects are `CALIBRATION` |

Nothing else is needed. Individual seedlings, exact counts and a separate disease model would add complexity without better evidence.

### 5.3 What the evidence allows

| Design point | Status |
|---|---|
| Germination and recruitment need separate light responses | **Empirically supported** (C3, C4, C10, B10) |
| Oak carpets, then fades within about five years in deep shade | **Empirically supported**, British upland (C4) |
| Beech waits far longer than the others | **Empirically supported** in direction. The number of years is `CALIBRATION` |
| Sitka below about 5% light does not last beyond a few years | **Supported for planted seedlings** (C2); applied to germinants by inference |
| Sitka umbrella shape above about 25 cm | **Empirically supported** (C1, C6) |
| Umbrella shape for pine | **Contradicted** by C1. Do not use |
| Pine, birch and alder may appear briefly in shade, then vanish | Direction supported; amounts are `CALIBRATION` |
| One light percentage per species for germination | `UNSUPPORTED` |
| Matching field light percentages to the engine's light index | `UNSUPPORTED` until someone measures the relationship |
| Numbers of seedlings per square metre in the game | `UNSUPPORTED`; the engine does not count stems |
| Years Sitka can stall at 10–20% light | `RESEARCH GAP` |
| Germination on each surface under controlled shade, all six species | `RESEARCH GAP` |
| Any seedling survival curve measured in closed Irish Sitka | `RESEARCH GAP` |

## 6. Main limits of this report

- Direct Irish evidence is thin. It is best for oak in Killarney and for Sitka on reforestation sites.
- The key Sitka and pine survival trial used **planted, protected** seedlings, not germinants.
- Kelly (2002) is the most relevant Irish oak study, but only its citation was confirmed. Someone should read the full paper before its 8-year and 20-year figures are used.
- Alder light figures are second-hand.
- Nothing was run or viewed in Unity. Statements about the 3D walk come from reading its code.

## 7. Suggested next steps

1. Decide whether to approve **Step A** as a small bridge and display task.
2. Obtain the full text of Kelly (2002) and Page *et al.* (2001).
3. Ask Teagasc or Maynooth whether the ContinuFOR project has seedling counts by canopy openness. That would fill the largest Irish gap.
4. Consider **Step B** only after players have used the Step A floor.
