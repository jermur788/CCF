using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.SpeciesWave2.BirchAlder;
using SitkaP1.Core.SpeciesWave2.ScotsPine;
using static SitkaP1.Core.Tests.Phase2Support;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Downy birch and Common alder, Part 2 live wiring (SPEC-multi-2d-birch-alder-v1, T-07): NeutralLegacy identity on existing
/// woodlands, the Wet Valley &amp; Slope layout, native broadleaf growth and local regeneration through the Part 1 engine, the
/// alder heart-rot downgrade, bulk pricing, the two-zone preset and the RNG salt registration.
/// </summary>
internal static class BirchAlderPart2Tests
{
    private const string Birch = BirchAlderLive.BirchSpeciesId;
    private const string Alder = BirchAlderLive.AlderSpeciesId;

    internal static void Register()
    {
        T.Add("BA2-01 salts: the two native broadleaf families are registered, prefix-free against every existing family", () =>
        {
            T.True(RngSalts.Families.Contains(RngSalts.BirchAlderRecruitment, StringComparer.Ordinal), "recruitment family registered");
            T.True(RngSalts.Families.Contains(RngSalts.BirchAlderEstablishment, StringComparer.Ordinal), "establishment family registered");
            // The registered legacy families nest deliberately (ADULT-MORT- prefixes ADULT-MORT-GENERIC-), so only the two new
            // families are checked here: neither may prefix or be prefixed by any other family.
            foreach (string family in new[] { RngSalts.BirchAlderRecruitment, RngSalts.BirchAlderEstablishment })
                foreach (string other in RngSalts.Families)
                    if (!string.Equals(family, other, StringComparison.Ordinal))
                    {
                        T.True(!family.StartsWith(other, StringComparison.Ordinal), family + " is not prefixed by " + other);
                        T.True(!other.StartsWith(family, StringComparison.Ordinal), other + " is not prefixed by " + family);
                    }
            // One good seed year per four-year block, with a different schedule per species.
            for (int block = 0; block < 25; block++)
            {
                T.Eq(1, Enumerable.Range(block * 4, 4).Count(y => BirchAlderEngine.IsGoodSeedYear(Birch, 6_400_404UL, y)), "birch one good year");
                T.Eq(1, Enumerable.Range(block * 4, 4).Count(y => BirchAlderEngine.IsGoodSeedYear(Alder, 6_400_404UL, y)), "alder one good year");
            }
            T.True(Enumerable.Range(0, 40).Any(y => BirchAlderEngine.IsGoodSeedYear(Birch, 6_400_404UL, y) !=
                BirchAlderEngine.IsGoodSeedYear(Alder, 6_400_404UL, y)), "the two species do not share a seed-year schedule");
        });

        T.Add("BA2-02 neutral: an existing preset woodland run with a NeutralLegacy native state is bit-identical to the unchanged path", () =>
        {
            var recipe = ForestMakerPresets.SitkaEdgeBroadleaves064;
            var generated = ForestMakerGenerator.Generate(recipe);
            T.True(generated.BirchAlderGenesis() is null && generated.ResolveSiteMoisture(SiteMoistureSetting.Neutral) is null,
                "an existing preset with NeutralLegacy opens no native broadleaf state");
            var plain = new MultiAreaContinuation(generated.Experiment, MultiAreaModelSelection.Phase2, null, null, generated.Options,
                genesisRecipe: recipe);
            var neutral = new MultiAreaContinuation(generated.Experiment, MultiAreaModelSelection.Phase2, null, null, generated.Options,
                genesisRecipe: recipe, birchAlder: new BirchAlderGenesis(Array.Empty<string>(), Array.Empty<string>()));
            T.True(Root(plain).BirchAlder is null && Root(neutral).BirchAlder is not null, "only the second session runs the new code path");
            foreach (var c in new[] { plain, neutral })
            {
                var (x, z) = FindPoint(c, "MA-B", 1.0f);
                var v = c.AddPlant(Fence(c.ReadView()), "MA-B", Oak, x, z).View;
                foreach (var tree in v.Areas[1].Trees.Where(t => t.IsLiving).Take(3))
                    v = c.AddPending(Fence(v), "MA-B", tree.TreeId, "BA2-02 gap").View;
                ApproveAndExecute(c);
                for (int y = 0; y < 6; y++) Advance(c);
            }
            T.Eq(Digest(plain), Digest(neutral), "trees, Stage 5 cells and Phase 2 bands/juveniles identical after six years");
            T.True(Root(neutral).BirchAlder!.Accounts.Count == 6 && Root(neutral).BirchAlder!.Recruits.Count == 0,
                "the year is accounted for but no recruit exists without a local seed tree");
        });

        T.Add("BA2-03 wet valley layout: the y midpoint splits five intact lanes, the midpoint is slope, and the label never collapses", () =>
        {
            var field = new SiteMoistureField(SiteMoistureSetting.WetValleyAndSlope, new StandBounds(0, 0, 80, 80));
            var zones = field.ZoneAreas();
            T.Eq(2, zones.Count, "two zones");
            T.Eq(SiteMoistureClass.WetMovingAlluvial, zones[0].Moisture, "valley first");
            T.Eq(zones[0].AreaM2, zones[1].AreaM2, "exact 50/50 split");
            T.Eq(SiteMoistureClass.WetMovingAlluvial, field.At(10, 39.9), "y below the midpoint is the wet valley");
            T.Eq(SiteMoistureClass.FreshMoistMineral, field.At(10, 40), "the midpoint itself belongs to the slope");
            T.Eq(SiteMoistureClass.FreshMoistMineral, field.At(79.9, 79.9), "the far corner is slope");
            T.Eq("Two-Zone (Wet Valley & Slope)", SiteMoistureLabels.WholeStandLabel(field.Setting), "locked wet-valley label");
            T.Eq(new SiteResponse(1.0, 1.0), SpeciesMoistureTable.Response(Alder, SiteMoistureClass.WetMovingAlluvial),
                "alder is at full response on moving alluvial water");
            var map = WetValleyAndSlopeMap.CreateStandard();
            T.Eq(5, map.LaneCount, "five lanes");
            T.Eq(16.0, map.LaneWidthM, "16 m lanes");
            T.Eq(0.64, WetValleyAndSlopeMap.StandardAreaHectares, "0.64 ha");
            for (int lane = 0; lane < map.LaneCount; lane++)
            {
                var laneBounds = map.LaneBounds(lane);
                T.Eq(lane, map.LaneIndexOf(laneBounds.MinX), "left edge belongs to the lane");
                T.Eq(lane, map.LaneIndexOf(laneBounds.MaxX - 1e-9), "right edge inside the lane");
            }
        });

        T.Add("BA2-04 preset: 0.64 ha, 5 lanes, 1,344 stems, alder leading the valley and birch leading the slope", () =>
        {
            var recipe = ForestMakerPresets.ByPresetId("fm-064-wet-valley-birch-alder-v1");
            T.Eq(ForestMakerPresets.WetValleyBirchAlder064, recipe, "stable preset ID");
            var a = ForestMakerGenerator.Generate(recipe);
            var b = ForestMakerGenerator.Generate(recipe);
            T.Eq(a.ContentHash, b.ContentHash, "deterministic generation");
            T.Eq(1_344, a.TotalStems, "stems consistent with the other 0.64 ha presets");
            T.Eq(5, a.Experiment.Areas.Count, "five lanes");
            T.True(a.Experiment.Areas.All(area => area.PolygonMm[1].XMm - area.PolygonMm[0].XMm == 16_000 &&
                area.PolygonMm[2].YMm - area.PolygonMm[1].YMm == 80_000), "equal 16 x 80 m lanes");
            var birch = a.BirchTreeIds!.ToHashSet(StringComparer.Ordinal);
            var alder = a.AlderTreeIds!.ToHashSet(StringComparer.Ordinal);
            var trees = a.Experiment.Areas.SelectMany(area => area.Trees).ToArray();
            int valleyAlder = trees.Count(t => alder.Contains(t.TreeId) && t.YMm < 40_000), valley = trees.Count(t => t.YMm < 40_000);
            int slopeBirch = trees.Count(t => birch.Contains(t.TreeId) && t.YMm >= 40_000), slope = trees.Count(t => t.YMm >= 40_000);
            T.True(valleyAlder > 0 && slopeBirch > 0, "both species present on their own half");
            T.True((double)valleyAlder / valley > 0.6, "alder leads the wet valley");
            T.True((double)slopeBirch / slope > 0.45 && (double)slopeBirch / slope < 0.65, "birch leads the slope, with Sitka beside it");
            T.True(trees.Where(t => birch.Contains(t.TreeId)).All(t => t.AgeYears >= BirchAlderEngine.MinimumSeedTreeAgeYears(Birch)),
                "every genesis birch is old enough to be a local seed tree");
            T.Eq(a.Lanes.Sum(l => l.BirchCount), birch.Count, "lane summaries count the birch");
            T.Eq(a.Lanes.Sum(l => l.AlderCount), alder.Count, "lane summaries count the alder");
            T.True(a.Options.GenesisSpecies.Count == 0, "native broadleaves never enter the frozen Oak/Beech genesis species map");
            T.Eq(SiteMoistureSetting.WetValleyAndSlope, a.ResolveSiteMoisture(null), "wet valley site");
            T.Refuses("SiteMoistureFixedByPreset", () => a.ResolveSiteMoisture(SiteMoistureSetting.Whole(SiteMoistureClass.StagnantPoorBog)));
            var (_, session) = ForestMakerGenerator.CreateSession(recipe);
            var root = Root(session);
            T.Eq(birch.Count, root.Phase2!.TreeSpecies.Count(kv => kv.Value == Birch), "genesis birch named in the live species map");
            T.Eq(alder.Count, root.Phase2!.TreeSpecies.Count(kv => kv.Value == Alder), "genesis alder named in the live species map");
            T.Eq(SiteMoistureLabels.WetValleyTwoZoneLabel, session.ReadBirchAlderView().Site.WholeStandLabel, "wet-valley whole-stand label");
            T.True(root.ScotsPine is null, "a native broadleaf woodland carries no Scots pine state");
        });

        T.Add("BA2-05 growth: both species grow by the Part 1 site-adjusted increment at their own moisture class in the annual loop", () =>
        {
            var recipe = ForestMakerPresets.WetValleyBirchAlder064;
            var (_, session) = ForestMakerGenerator.CreateSession(recipe);
            var field = session.ReadSiteMoisture();
            var before = Root(session).Areas.SelectMany(a => a.State.Trees).Where(t => t.IsLiving)
                .ToDictionary(t => t.TreeId, StringComparer.Ordinal);
            var speciesOf = Root(session).Phase2!.SpeciesIdOf;
            var areaHa = session.ReadView().Areas.ToDictionary(a => a.AreaId, a => a.AreaHa, StringComparer.Ordinal);
            var perArea = Root(session).Areas.ToDictionary(a => a.AreaId,
                a => (Stand: WorkRules.Summarize(a.State.Trees, areaHa[a.AreaId]), Top: a.State.Trees.Where(t => t.IsLiving)
                    .Select(t => (double)t.HeightM).DefaultIfEmpty(0.0).Max()), StringComparer.Ordinal);
            var treeArea = Root(session).Areas.SelectMany(a => a.State.Trees.Select(t => (t.TreeId, a.AreaId)))
                .ToDictionary(p => p.TreeId, p => p.AreaId, StringComparer.Ordinal);
            Advance(session);
            int compared = 0;
            foreach (var area in Root(session).Areas)
                foreach (var tree in area.State.Trees.Where(t => t.IsLiving))
                {
                    string species = speciesOf(tree.TreeId);
                    if (!BirchAlderLive.IsBirchAlder(species) || !before.TryGetValue(tree.TreeId, out var prior)) continue;
                    var (stand, top) = perArea[area.AreaId];
                    var growth = BirchAlderEngine.EvaluateGrowth(new BirchAlderGrowthRequest(species, prior.AgeYears, stand.StemsPerHa,
                        stand.BasalAreaM2PerHa, top, field.At(prior.XM, prior.ZM)));
                    if (growth.SiteAdjustedDbhIncrementCm is not { } expected) continue;
                    T.True(Math.Abs((tree.DbhCm - prior.DbhCm) - expected) < 2e-3,
                        tree.TreeId + " DBH gain matches the Part 1 increment (" + expected.ToString("0.0000", CultureInfo.InvariantCulture) + ")");
                    compared++;
                }
            T.True(compared > 500, "most native stems compared (" + compared + ")");
            T.True(treeArea.Count > 0, "tree/area map built");
        });

        T.Add("BA2-06 regeneration gates: alder needs wet ground and bare mineral soil; birch colonises neutral ground; no seed tree means no draw", () =>
        {
            // One mature seed tree of the requested species in rack A; both racks at full light and zero cover.
            (MultiAreaStage5State S5, MultiAreaPhase2State S2, Stage5AreaInput[] Inputs, SiteMoistureField Field) Gap(string speciesId,
                SiteMoistureClass moisture)
            {
                static MultiAreaVertex V(double x, double z) => new(x, z);
                var seed = new AnnualTree("MA-A-P01", 0.6f, 0.6f, 30, 25f, 15f, 2f);
                var inputs = new[]
                {
                    new Stage5AreaInput("MA-A", 901, Array.AsReadOnly(new[] { V(0, 0), V(10, 0), V(10, 10), V(0, 10) }), 0.01f,
                        Array.AsReadOnly(new[] { seed })),
                    new Stage5AreaInput("MA-B", 902, Array.AsReadOnly(new[] { V(10, 0), V(20, 0), V(20, 10), V(10, 10) }), 0.01f,
                        Array.Empty<AnnualTree>()),
                };
                var species = new Dictionary<string, string>(StringComparer.Ordinal) { ["MA-A-P01"] = speciesId };
                var (s5, s2) = EmptyStates(inputs, species: species);
                s5 = s5 with
                {
                    Areas = Array.AsReadOnly(s5.Areas.Select(a => a with
                    {
                        Cells = Array.AsReadOnly(a.Cells.Select(cell => cell with { Light = 1f, Bramble = 0f, Bracken = 0f }).ToArray()),
                    }).ToArray()),
                };
                return (s5, s2, inputs, new SiteMoistureField(moisture == SiteMoistureClass.NeutralLegacy
                    ? SiteMoistureSetting.Neutral : SiteMoistureSetting.Whole(moisture), new StandBounds(0, 0, 20, 10)));
            }

            int Run(string speciesId, SiteMoistureClass moisture, uint woodlandSeed)
            {
                var (s5, s2, inputs, field) = Gap(speciesId, moisture);
                var state = MultiAreaBirchAlderState.Create();
                var result = BirchAlderAnnual.Step(state, s2, s5, inputs, field, woodlandSeed, 1, new BirchAlderAdultTally(),
                    new BirchAlderAdultTally());
                return result.NextState.Recruits.Count;
            }

            // Search a seed whose good year 0 holds, so a refusal can only come from the site gate.
            uint SeedFor(string speciesId)
            {
                for (uint candidate = 1; candidate < 10_000; candidate++)
                    if (BirchAlderEngine.IsGoodSeedYear(speciesId, candidate, 0)) return candidate;
                return 0;
            }
            uint seed = SeedFor(Alder), birchSeed = SeedFor(Birch);
            T.True(seed > 0 && birchSeed > 0, "a good seed year exists for both species");
            T.Eq(0, Run(Alder, SiteMoistureClass.NeutralLegacy, seed), "alder refuses unknown (neutral) ground");
            T.Eq(0, Run(Alder, SiteMoistureClass.DryFreeDraining, seed), "alder refuses a freely draining site");
            T.Eq(0, Run(Alder, SiteMoistureClass.StagnantPoorBog, seed), "alder refuses bog, caution or not");
            T.True(Run(Alder, SiteMoistureClass.WetMovingAlluvial, seed) > 0, "alder recruits on the wet valley when the gate passes");
            T.True(Run(Birch, SiteMoistureClass.NeutralLegacy, birchSeed) > 0, "birch colonises neutral ground (no moisture gate in FR-3)");
            // No mature seed tree of the requested species: zero draws and zero recruits.
            var (s5b, s2b, inputsB, fieldB) = Gap(Alder, SiteMoistureClass.WetMovingAlluvial);
            var speciesWithout = new Dictionary<string, string>(StringComparer.Ordinal) { ["MA-A-P01"] = Birch };
            var empty = Phase2Annual.Genesis(Phase2Options.Default, 5, s5b, speciesWithout);
            var none = BirchAlderAnnual.Step(MultiAreaBirchAlderState.Create(), empty, s5b, inputsB, fieldB, seed, 1,
                new BirchAlderAdultTally(), new BirchAlderAdultTally());
            T.Eq(0, none.NextState.Recruits.Count, "a birch seed tree does not seed alder");
            T.True(none.Account.AlderMatureSeedTrees == 0 && none.Account.BirchMatureSeedTrees == 1, "the account names the right seed trees");
        });

        T.Add("BA2-07 heart rot and bulk pricing: risk starts at 50, a downgrade is a flag not a death, and every stem earns one bulk figure", () =>
        {
            T.Eq(0.0, BirchAlderEngine.AlderHeartRotRiskProbability(50), "bit-exact zero at the onset year");
            T.True(BirchAlderEngine.AlderHeartRotRiskProbability(55) > 0.0, "risk rises after 50");
            T.Eq(0.35, BirchAlderEngine.AlderHeartRotRiskProbability(60), "declared maximum from 60");
            T.Eq(0.35, BirchAlderEngine.AlderHeartRotRiskProbability(90), "flat after the maximum");
            T.True(!BirchAlderEngine.InspectAlderHeartRot(1234UL, 30) && !BirchAlderEngine.InspectAlderHeartRot(1234UL, 50),
                "never a downgrade before the onset");
            // Determinism and order independence: the same stem and age agree whether it is inspected alone or after a thousand
            // other stems of every age.
            var alone = BirchAlderEngine.InspectAlderHeartRot(987UL, 62);
            for (int i = 1; i <= 1000; i++) BirchAlderEngine.InspectAlderHeartRot((ulong)i, 45 + i % 20);
            T.Eq(alone, BirchAlderEngine.InspectAlderHeartRot(987UL, 62), "the same stem and age agree in any call order");

            var alderHeartRot = Enumerable.Range(1, 400).Select(i => BirchAlderGrading.Grade(Alder,
                new AnnualTree("MA-A-" + i.ToString("0000", CultureInfo.InvariantCulture), 1f, 1f, 62, 55f, 22f, 3f), 1.5m,
                TreePruningState.Unpruned, 2f)).ToArray();
            T.True(alderHeartRot.Any(g => g.HeartRotDowngrade) && alderHeartRot.Any(g => !g.HeartRotDowngrade),
                "both outcomes occur across stems at age 62");
            T.True(alderHeartRot.All(g => g.UnitPriceEurPerTonne == 42m), "the downgrade never changes the money");
            T.True(alderHeartRot.Where(g => g.HeartRotDowngrade).All(g => g.Sortment == Sortment.PulpChip), "a downgrade is firewood/pulp");
            T.True(alderHeartRot.All(g => g.SpeciesId == Alder), "the grade names the species");

            var qualityBirch = BirchAlderGrading.Grade(Birch, new AnnualTree("MA-A-Q1", 1f, 1f, 55, 36f, 24f, 4f), 1.2m,
                new TreePruningState(1, 4f, 40), 1f);
            T.True(qualityBirch.QualityStemUnpriced && qualityBirch.BuyerNote == BirchAlderEngine.QualityStemBuyerNote,
                "a birch quality stem is flagged and carries the honest note");
            T.Eq(42m, qualityBirch.UnitPriceEurPerTonne, "a quality stem still earns only the bulk figure");
            decimal expectedTonnes = 1.2m * BirchAlderEngine.GreenDensityTPerM3(Birch);
            T.Eq(expectedTonnes, qualityBirch.GreenTonnes, "the card's own green density");

            // The D-062 bridge names the firewood/pulp sortment and never a premium.
            var stem = new AnnualTree("MA-A-Q2", 1f, 1f, 62, 55f, 22f, 3f);
            var yield = D062TimberAssortmentEngine.GradeStem(stem, Alder, TreePruningState.Unpruned);
            T.Eq(Alder, yield.SpeciesId, "the felled stem keeps the native species id");
            T.Eq(yield.SaleVolumeCm3, yield.StemVolumeCm3, "the whole stem is sold as bulk");
            T.True(yield.Logs.All(log => log.Assortment is TimberAssortmentKind.Firewood or TimberAssortmentKind.PulpChip),
                "no premium assortment is invented");
        });

        T.Add("BA2-08 planting: birch and alder plant on a Forest Maker woodland only, with the EUR 0.95 sapling and its own material line", () =>
        {
            var recipe = ForestMakerPresets.WetValleyBirchAlder064;
            var (_, session) = ForestMakerGenerator.CreateSession(recipe);
            var (x, z) = FindPoint(session, "MA-C", 1.0f);
            var planted = session.AddPlant(Fence(session.ReadView()), "MA-C", Alder, x, z).View;
            T.Eq(1, Root(session).Phase2!.PendingOrders.Count(o => o is MultiAreaPlantOrder p && p.SpeciesId == Alder),
                "an alder Plant order is queued");
            ApproveAndExecute(session);
            var juvenile = Root(session).Phase2!.Juveniles.Single(j => j.SpeciesId == Alder);
            T.True(juvenile.AreaId == "MA-C", "the planted alder joined the live juvenile list");
            var (material, cents) = EconomyDefaults.SaplingMaterialFor(Alder);
            T.Eq(EconomyDefaults.AlderSaplingMaterialId, material, "the alder material line");
            T.Eq(95L, cents, "EUR 0.95 sapling");
            T.Eq(EconomyDefaults.BirchSaplingMaterialId, EconomyDefaults.SaplingMaterialFor(Birch).MaterialId, "the birch material line");
            // A built-in stand (no Forest Maker recipe) refuses both native species.
            var builtIn = new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Phase2);
            var v = builtIn.ReadView();
            var area = v.Areas[0];
            T.Refuses("Phase2SpeciesUnknown", () => builtIn.AddPlant(Fence(v), area.AreaId, Birch,
                (float)area.Polygon[0].XM + 1f, (float)area.Polygon[0].ZM + 1f));
        });

        T.Add("BA2-09 planning: the Forest Maker options offer the wet-valley preset and species mix, and the recipe round-trips", () =>
        {
            T.True(ForestMakerPresets.All.Any(p => p.PresetId == ForestMakerPresets.WetValleyBirchAlderPresetId), "preset listed");
            T.Eq(ForestMakerSpeciesMix.WetValleyBirchAlder, ForestMakerRecipe.ParseSpeciesMix("WetValleyBirchAlder"), "mix wire round trip");
            T.Eq("WetValleyBirchAlder", ForestMakerRecipe.SpeciesMixWire(ForestMakerSpeciesMix.WetValleyBirchAlder), "mix wire name");
            // The preset recipe hash is stable, so a saved woodland regenerates exactly.
            T.Eq(ForestMakerPresets.WetValleyBirchAlder064.RecipeHash(), ForestMakerGenerator.Generate(
                ForestMakerPresets.WetValleyBirchAlder064).RecipeHash, "recipe hash stable");
            T.True(ForestMakerPresets.WetValleyBirchAlderTitle.Contains("Sitka", StringComparison.Ordinal),
                "the preset title names the Sitka spruce share of the slope rather than implying a broadleaf-only stand");
        });

        T.Add("BA2-09b planning: a non-preset recipe refuses either chosen two-zone site", () =>
        {
            foreach (var site in new[] { SiteMoistureSetting.DryRidgeMoistSlope, SiteMoistureSetting.WetValleyAndSlope })
                T.Refuses("SiteMoistureInvalid", () => ForestMakerGenerator.CreateSession(
                    ForestMakerPresets.PureSitka064, siteMoisture: site));
        });

        T.Add("BA2-10 mixed planting: both opening orders work, with shared site, spacing and economy", () =>
        {
            const string pine = ScotsPineLive.SpeciesId;
            var site = SiteMoistureSetting.Whole(SiteMoistureClass.FreshMoistMineral);
            foreach (var order in new[] { new[] { pine, Birch, Alder }, new[] { Birch, Alder, pine } })
            {
                var (_, session) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064,
                    MultiAreaModelSelection.Phase2WithEconomy, siteMoisture: site);
                var initial = Root(session);
                T.True(initial.ScotsPine is null && initial.BirchAlder is null && initial.SiteMoisture == site,
                    "a whole-stand site exists before either family is planted");
                var (x, z) = FindPoint(session, "MA-A", 1.0f);
                session.AddPlant(Fence(session.ReadView()), "MA-A", order[0], x, z);
                T.Refuses("PlantSpacingTooClose", () => session.AddPlant(Fence(session.ReadView()), "MA-A", order[^1], x + 0.125f, z));
                for (int i = 1; i < order.Length; i++)
                {
                    string area = i == 1 ? "MA-B" : "MA-C";
                    var (px, pz) = FindPoint(session, area, 1.0f);
                    session.AddPlant(Fence(session.ReadView()), area, order[i], px, pz);
                }
                T.True(Root(session).ScotsPine is not null && Root(session).BirchAlder is not null && Root(session).SiteMoisture == site,
                    "both species states opened while the same woodland site remained in place");
                T.Eq(site.WholeClass.ToString(), session.ReadScotsPineView().Site.WholeClass, "pine sees the shared site");
                T.Eq(site.WholeClass.ToString(), session.ReadBirchAlderView().Site.WholeClass, "natives see the shared site");
                ApproveAndExecute(session);
                var planted = Root(session).Phase2!.Juveniles;
                T.True(planted.Select(j => j.SpeciesId).SequenceEqual(order), "the three species planted in order");
                T.Refuses("PlantSpacingTooClose", () => session.AddPlant(Fence(session.ReadView()), "MA-A", order[^1], x + 0.125f, z));
                var materials = Root(session).Executed.Values.Single().Settlement!.NonHarvestLines;
                T.True(order.All(id => materials.Any(line => line.MaterialId == EconomyDefaults.SaplingMaterialFor(id).MaterialId)),
                    "the settlement has separate sapling material lines for all three species");
                Advance(session);
                T.True(Root(session).Phase2!.Juveniles.All(j => j.LastAssessmentYear == 1), "all three saplings were assessed");
            }
        });

        T.Add("BA2-11 mixed rack: density and species growth use all living stems on one woodland site", () =>
        {
            const string pine = ScotsPineLive.SpeciesId;
            var recipe = ForestMakerPresets.WetValleyBirchAlder064;
            var generated = ForestMakerGenerator.Generate(recipe);
            var sitkaIds = generated.Experiment.Areas[0].Trees.Select(t => t.TreeId)
                .Except(generated.BirchTreeIds!).Except(generated.AlderTreeIds!).Take(30).ToArray();
            var session = new MultiAreaContinuation(generated.Experiment, MultiAreaModelSelection.Phase2,
                phase2: generated.Options, genesisRecipe: recipe, scotsPine: new ScotsPineGenesis(sitkaIds),
                birchAlder: generated.BirchAlderGenesis(), siteMoisture: generated.ResolveSiteMoisture(null));
            var area = session.ReadView().Areas[0];
            var field = session.ReadSiteMoisture();
            var before = area.Trees.ToDictionary(t => t.TreeId, StringComparer.Ordinal);
            var stand = WorkRules.Summarize(area.Trees, area.AreaHa);
            double top = area.Trees.Max(t => (double)t.HeightM);
            var speciesOf = Root(session).Phase2!.SpeciesIdOf;
            var report = Stage5Support.Advance(session).Areas.Single(r => r.AreaId == area.AreaId).Report!;
            var density = Root(session).Phase2!.Accounts.Single().Density.Single(r => r.AreaId == area.AreaId);
            T.True(density.Mixed && density.Stems == stand.LivingCount && density.SitkaSubset < density.Stems,
                "the mixed density record counts every living stem, with a distinct Sitka subset");
            double totalSpace = 0, nonReferenceSpace = 0;
            foreach (var row in report.Trees.Where(r => r.Before.IsLiving))
            {
                string species = speciesOf(row.Before.TreeId);
                double weight = species == pine ? ScotsPineLive.GrowingSpaceWeight :
                    BirchAlderLive.IsBirchAlder(species) ? BirchAlderLive.GrowingSpaceWeight : Phase2Constants.SitkaGrowingSpaceWeight;
                double dbhM = row.After.DbhCm / 100.0;
                double space = weight * (Math.PI / 4.0) * dbhM * dbhM;
                totalSpace += space;
                if (species != Phase2Species.SitkaId) nonReferenceSpace += space;
            }
            double expectedOccupancy = totalSpace / area.AreaHa / Phase2Constants.OccupancyNormalization;
            T.True(Math.Abs(density.Occupancy - expectedOccupancy) < 1e-12, "occupancy includes the native adults' weighted post-growth DBH");
            T.True(Math.Abs(density.NonReferenceShare - nonReferenceSpace / totalSpace) < 1e-12,
                "non-reference share includes pine and both native species");
            var compared = new HashSet<string>(StringComparer.Ordinal);
            foreach (var tree in Root(session).Areas[0].State.Trees.Where(t => t.IsLiving))
            {
                var prior = before[tree.TreeId];
                string species = speciesOf(tree.TreeId);
                double? increment = species == pine ? ScotsPineAdult.Evaluate(prior, stand, top, field).SiteAdjustedDbhIncrementCm
                    : BirchAlderLive.IsBirchAlder(species)
                        ? BirchAlderAdult.Evaluate(prior, species, stand, top, field).SiteAdjustedDbhIncrementCm
                        : null;
                if (increment is not { } expected) continue;
                T.True(Math.Abs(tree.DbhCm - prior.DbhCm - expected) < 0.002, "full-rack growth for " + tree.TreeId);
                compared.Add(species);
            }
            T.True(compared.SetEquals(new[] { pine, Birch, Alder }), "pine, birch and alder all used the same full-rack stocking");
        });
        T.Add("BA2-12 mixed recruitment: pine then birch then alder claim each open cell with separate deterministic rolls", () =>
        {
            const string pine = ScotsPineLive.SpeciesId;
            var (inputs, s5, s2, field) = MixedRecruitmentFixture();
            var trees = inputs[0].Trees;
            int seed = inputs[0].SimulationSeed;
            ulong woodlandSeed = MixedSeedYearZero();
            var locate = Phase2Annual.Locator(s5);
            var adultCell = locate(trees[0].XM, trees[0].ZM);
            var eligibleCells = s5.Areas[0].Cells.Where(c => locate(c.CentreXM, c.CentreZM) != adultCell).ToArray();
            bool Wins(string prefix, string id, int column, int row) =>
                Phase2Random.Roll(FormattableString.Invariant($"{prefix}MA-A-{column}-{row}"), 1, seed) <
                (double)LiveLoopGlue.BaseRecruitProbability * field.CellFor(id, 1, 1).Response.EstablishmentMultiplier;
            var expected = new Dictionary<(float, float), string>();
            bool pineOverlap = false, birchOverlap = false;
            foreach (var cell in eligibleCells)
            {
                bool p = Wins(RngSalts.ScotsPineRecruitment, pine, cell.Column, cell.Row);
                bool b = Wins(RngSalts.BirchAlderRecruitment + Birch + "-", Birch, cell.Column, cell.Row);
                bool a = Wins(RngSalts.BirchAlderRecruitment + Alder + "-", Alder, cell.Column, cell.Row);
                pineOverlap |= p && (b || a);
                birchOverlap |= !p && b && a;
                if (p || b || a) expected.Add((cell.CentreXM, cell.CentreZM), p ? pine : b ? Birch : Alder);
            }
            T.True(pineOverlap && birchOverlap && expected.Values.Distinct().Count() == 3, "the fixture exercises both priority ties and each separate roll");
            for (int repeat = 0; repeat < 2; repeat++)
            {
                var p = ScotsPineAnnual.Step(MultiAreaScotsPineState.Create(), s2, s5, inputs, field, woodlandSeed, 1,
                    new ScotsPineAdultTally(), Array.Empty<BirchAlderRecruit>());
                var ba = BirchAlderAnnual.Step(MultiAreaBirchAlderState.Create(), p.NextPhase2, s5, inputs, field, woodlandSeed, 1,
                    new BirchAlderAdultTally(), new BirchAlderAdultTally(), p.NextState.Recruits);
                var actual = p.NextState.Recruits.Select(r => (r.XM, r.ZM, Species: pine))
                    .Concat(ba.NextState.Recruits.Select(r => (r.XM, r.ZM, Species: r.SpeciesId)))
                    .ToDictionary(r => (r.XM, r.ZM), r => r.Species);
                T.True(actual.Count == expected.Count && expected.All(kv => actual.GetValueOrDefault(kv.Key) == kv.Value),
                    "each gap has exactly the species selected by the ordered independent rolls");
            }

            var pineGap = expected.First(entry => entry.Value == pine).Key;
            var movedBirch = trees[1] with { XM = pineGap.Item1, ZM = pineGap.Item2 };
            var occupiedInputs = new[] { inputs[0] with { Trees = new[] { trees[0], movedBirch, trees[2] } } };
            T.True(locate(movedBirch.XM, movedBirch.ZM) != adultCell, "the moved birch occupies a separate, pine-winning cell");
            var pineWithNativeAdult = ScotsPineAnnual.Step(MultiAreaScotsPineState.Create(), s2, s5, occupiedInputs,
                field, woodlandSeed, 1, new ScotsPineAdultTally(), Array.Empty<BirchAlderRecruit>());
            T.True(pineWithNativeAdult.NextState.Recruits.All(r => (r.XM, r.ZM) != pineGap),
                "pine cannot recruit in the cell now occupied by the living birch");
        });

        T.Add("BA2-13 Advance: mixed recruits reserve cells in pine, birch, alder order", () =>
        {
            const string pine = ScotsPineLive.SpeciesId;
            const int seed = 901;
            const SiteMoistureClass moisture = SiteMoistureClass.FreshMoistMineral;
            ulong woodlandSeed = MixedSeedYearZero();
            // Three small mature seed trees in one corner leave bright gaps within seed reach of all three species.
            var squares = TwoSquares("mad-ba2-advance", new[] { (600, 600, 35, 70, 3500), (700, 600, 35, 70, 3500),
                (800, 600, 35, 70, 3500) }, new[] { (39_000, 19_000, 10, 70, 3500) });
            var rack = squares.Areas[0] with { SimulationSeed = seed };
            var experiment = squares with { GeneratorSeed = (long)woodlandSeed, Areas = new[] { rack, squares.Areas[1] } };
            var session = new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2,
                genesisRecipe: ForestMakerPresets.PureSitka064, scotsPine: new ScotsPineGenesis(new[] { rack.Trees[0].TreeId }),
                birchAlder: new BirchAlderGenesis(new[] { rack.Trees[1].TreeId }, new[] { rack.Trees[2].TreeId }),
                siteMoisture: SiteMoistureSetting.Whole(moisture));
            var stage5 = Root(session).Stage5!;
            var gapCells = stage5.Areas[0].Cells.Where(c => c.CentreXM >= 5 && c.CentreZM >= 5).ToArray();
            foreach (var cell in gapCells)
                session.AddSpotClear(Fence(session.ReadView()), rack.AreaId, cell.CentreXM, cell.CentreZM);
            ApproveAndExecute(session);
            var start = Root(session);
            bool Wins(Stage5Cell c, string prefix, double multiplier) =>
                Phase2Random.Roll(FormattableString.Invariant($"{prefix}MA-A-{c.Column}-{c.Row}"), 1, seed) <
                LiveLoopGlue.BaseRecruitProbability * multiplier;

            // Choose a separate gap with a winning pine roll and give it a year-zero birch recruit.
            var occupied = start.Stage5!.Areas[0].Cells.First(c => c.CentreXM >= 10 && c.CentreZM >= 10 &&
                Wins(c, RngSalts.ScotsPineRecruitment, SpeciesMoistureTable.Response(pine, moisture).EstablishmentMultiplier));
            var existing = new BirchAlderRecruit(BirchAlderLive.RecruitIdFor(Birch, 1), Birch, rack.AreaId, occupied.CentreXM,
                occupied.CentreZM, 0, 1f, BirchAlderLive.RecruitInitialHeightM, true, null, -1, null, 0);
            RootField.SetValue(session, start with
            {
                BirchAlder = start.BirchAlder! with { Recruits = new[] { existing }, NextRecruitNumber = 2 },
                // Start the rack grid on bare ground so the first year's undergrowth can stay below the pine gate.
                Stage5 = stage5 with { Areas = new[] { stage5.Areas[0] with
                    { Cells = stage5.Areas[0].Cells.Select(c => c with { Bramble = 0f, Bracken = 0f }).ToArray() },
                    stage5.Areas[1] } },
            });

            T.Eq(1, Stage5Support.Advance(session).YearAfter, "the real pipeline committed the year");
            var end = Root(session);
            var newRecruits = end.ScotsPine!.Recruits.Select(r => (r.XM, r.ZM, Species: pine))
                .Concat(end.BirchAlder!.Recruits.Where(r => r.EstablishYear == 1).Select(r => (r.XM, r.ZM, Species: r.SpeciesId)))
                .ToArray();
            T.Eq(newRecruits.Length, newRecruits.Select(r => (r.XM, r.ZM)).Distinct().Count(), "each newly recruited cell has one species");
            var actual = newRecruits.ToDictionary(r => (r.XM, r.ZM), r => r.Species);
            T.True(end.BirchAlder.Recruits.Single(r => r.RecruitId == existing.RecruitId).IsActive,
                "the pre-existing birch recruit survives the year");
            int pineTies = 0, birchTies = 0, alderWins = 0;
            foreach (var cell in end.Stage5!.Areas[0].Cells.Where(c => c.CentreXM >= 5 && c.CentreZM >= 5))
            {
                float cover = MathF.Max(cell.Bramble, cell.Bracken);
                bool exposed = end.Phase2!.Patches.Any(patch => patch.Contains(cell.CentreXM, cell.CentreZM));
                var pineGate = ScotsPineEngine.EvaluateRegeneration(new ScotsPineRegenerationRequest(
                    woodlandSeed, 0, 35, cell.Light, cover, moisture));
                var birchGate = BirchAlderEngine.EvaluateRegeneration(new BirchAlderRegenerationRequest(
                    Birch, woodlandSeed, 0, 35, cell.Light, cover, moisture, exposed));
                var alderGate = BirchAlderEngine.EvaluateRegeneration(new BirchAlderRegenerationRequest(
                    Alder, woodlandSeed, 0, 35, cell.Light, cover, moisture, exposed));
                bool p = pineGate.CanRegenerate && Wins(cell, RngSalts.ScotsPineRecruitment, pineGate.EstablishmentMultiplier);
                var point = (cell.CentreXM, cell.CentreZM);
                if (point == (occupied.CentreXM, occupied.CentreZM))
                {
                    T.True(p, "the occupied cell would otherwise recruit pine");
                    T.True(!actual.ContainsKey(point), "the pre-existing birch recruit reserves its cell");
                    continue;
                }
                bool b = birchGate.CanRegenerate && Wins(cell, RngSalts.BirchAlderRecruitment + Birch + "-", birchGate.EstablishmentMultiplier);
                bool a = alderGate.CanRegenerate && Wins(cell, RngSalts.BirchAlderRecruitment + Alder + "-", alderGate.EstablishmentMultiplier);
                if (p && (b || a)) pineTies++;
                if (!p && b && a) birchTies++;
                if (!p && !b && a) alderWins++;
                T.Eq(p ? pine : b ? Birch : a ? Alder : null, actual.GetValueOrDefault(point), $"recruit at {point}");
            }
            T.True(pineTies > 0 && birchTies > 0 && alderWins > 0, "the real advance exercises both contests and an alder win");
        });

        T.Add("BA2-14 mixed recruitment: a planted birch reserves a pine-winning cell", () =>
        {
            var (inputs, s5, s2, field) = MixedRecruitmentFixture();
            ulong woodlandSeed = MixedSeedYearZero();
            ScotsPineAnnualResult Step(MultiAreaPhase2State state) =>
                ScotsPineAnnual.Step(MultiAreaScotsPineState.Create(), state, s5, inputs, field, woodlandSeed, 1,
                    new ScotsPineAdultTally(), Array.Empty<BirchAlderRecruit>());

            var winner = Step(s2).NextState.Recruits.First();
            var birch = PlantedSapling(Birch, winner.AreaId, winner.XM, winner.ZM);
            var occupied = Step(s2 with { Juveniles = new[] { birch } });
            T.True(occupied.NextPhase2.Juveniles.Single().IsActive, "the planted birch is active when pine recruits");
            T.True(occupied.NextState.Recruits.All(r => (r.XM, r.ZM) != (winner.XM, winner.ZM)),
                "pine cannot recruit in the cell occupied by the planted birch");
        });

        T.Add("BA2-15 mixed recruitment: a planted pine reserves a native-winning cell", () =>
        {
            var (inputs, s5, s2, field) = MixedRecruitmentFixture();
            ulong woodlandSeed = MixedSeedYearZero();
            BirchAlderAnnualResult Step(MultiAreaPhase2State state) =>
                BirchAlderAnnual.Step(MultiAreaBirchAlderState.Create(), state, s5, inputs, field, woodlandSeed, 1,
                    new BirchAlderAdultTally(), new BirchAlderAdultTally(), Array.Empty<ScotsPineRecruit>());

            var winner = Step(s2).NextState.Recruits.First();
            var pine = PlantedSapling(ScotsPineLive.SpeciesId, winner.AreaId, winner.XM, winner.ZM);
            var occupied = Step(s2 with { Juveniles = new[] { pine } });
            T.True(occupied.NextPhase2.Juveniles.Single().IsActive, "the planted pine is active when natives recruit");
            T.True(occupied.NextState.Recruits.All(r => (r.XM, r.ZM) != (winner.XM, winner.ZM)),
                "natives cannot recruit in the cell occupied by the planted pine");
        });

        T.Add("BA2-16 mixed recruitment: a living Sitka adult reserves a native-winning cell", () =>
        {
            var (inputs, s5, s2, field) = MixedRecruitmentFixture();
            ulong woodlandSeed = MixedSeedYearZero();
            BirchAlderAnnualResult Step(Stage5AreaInput[] areas) =>
                BirchAlderAnnual.Step(MultiAreaBirchAlderState.Create(), s2, s5, areas, field, woodlandSeed, 1,
                    new BirchAlderAdultTally(), new BirchAlderAdultTally(), Array.Empty<ScotsPineRecruit>());

            var locate = Phase2Annual.Locator(s5);
            var winner = Step(inputs).NextState.Recruits.First(r =>
                inputs[0].Trees.All(tree => locate(tree.XM, tree.ZM) != locate(r.XM, r.ZM)));
            var sitka = new AnnualTree("MA-A-S01", winner.XM, winner.ZM, 35, 25f, 15f, 2f);
            var occupiedInputs = new[] { inputs[0] with { Trees = inputs[0].Trees.Append(sitka).ToArray() } };
            var occupied = Step(occupiedInputs);
            T.True(occupied.NextState.Recruits.All(r => (r.XM, r.ZM) != (winner.XM, winner.ZM)),
                "natives cannot recruit in the cell occupied by the living Sitka adult");
        });
    }

    // ---------------------------------------------------------------- helpers

    private static (Stage5AreaInput[] Inputs, MultiAreaStage5State Stage5, MultiAreaPhase2State Phase2, SiteMoistureField Field)
        MixedRecruitmentFixture()
    {
        const string pine = ScotsPineLive.SpeciesId;
        const int seed = 901;
        var trees = new[]
        {
            new AnnualTree("MA-A-P01", 0.6f, 0.6f, 35, 25f, 15f, 2f),
            new AnnualTree("MA-A-P02", 0.7f, 0.6f, 35, 25f, 15f, 2f),
            new AnnualTree("MA-A-P03", 0.8f, 0.6f, 35, 25f, 15f, 2f),
        };
        var inputs = new[] { new Stage5AreaInput("MA-A", seed,
            new MultiAreaVertex[] { new(0, 0), new(20, 0), new(20, 20), new(0, 20) }, 0.04f, trees) };
        var species = new Dictionary<string, string>(StringComparer.Ordinal)
            { [trees[0].TreeId] = pine, [trees[1].TreeId] = Birch, [trees[2].TreeId] = Alder };
        var (s5, s2) = EmptyStates(inputs, species: species);
        s5 = s5 with { Areas = new[] { s5.Areas[0] with
            { Cells = s5.Areas[0].Cells.Select(c => c with { Light = 1f, Bramble = 0f, Bracken = 0f }).ToArray() } } };
        var field = new SiteMoistureField(SiteMoistureSetting.Whole(SiteMoistureClass.FreshMoistMineral), new StandBounds(0, 0, 20, 20));
        return (inputs, s5, s2, field);
    }

    private static PlantedJuvenile PlantedSapling(string species, string area, float x, float z) =>
        new("PJ0001", area, species, x, z, 0, 3f, 0.6f, true, null, -1, null, false, 0f, 0f, -1);

    private static ulong MixedSeedYearZero() => Enumerable.Range(1, 10_000).Select(n => (ulong)n).First(n =>
        ScotsPineEngine.IsGoodSeedYear(n, 0) && BirchAlderEngine.IsGoodSeedYear(Birch, n, 0) &&
        BirchAlderEngine.IsGoodSeedYear(Alder, n, 0));

    private static void Advance(MultiAreaContinuation c) => c.Advance(Fence(c.ReadView()), consentToCancelWork: true);

    /// <summary>A SHA-256 over every tree, Stage 5 cell, Phase 2 band and juvenile, and the species map, in exact float bits.</summary>
    private static string Digest(MultiAreaContinuation c)
    {
        var r = Root(c);
        var sb = new StringBuilder();
        static string B(float f) => F32.Bits(f).ToString("x8", CultureInfo.InvariantCulture);
        foreach (var area in r.Areas)
            foreach (var t in area.State.Trees)
                sb.Append(t.TreeId).Append(':').Append(t.AgeYears).Append(B(t.XM)).Append(B(t.ZM)).Append(B(t.DbhCm)).Append(B(t.HeightM))
                    .Append(B(t.CrownRadiusM)).Append(t.Death?.Cause ?? "-").Append(';');
        foreach (var area in r.Stage5!.Areas)
            foreach (var cell in area.Cells)
            {
                sb.Append(cell.Column).Append(',').Append(cell.Row).Append(B(cell.Light)).Append(B(cell.Bramble)).Append(B(cell.Bracken));
                foreach (var band in cell.Bands) sb.Append(B(band.Density)).Append(B(band.Height)).Append(band.EstablishYear);
            }
        foreach (var area in r.Phase2!.Areas)
            foreach (var cell in area.Cells)
                foreach (var band in cell.Bands) sb.Append(band.SpeciesId).Append(B(band.Density)).Append(B(band.Height));
        foreach (var j in r.Phase2.Juveniles)
            sb.Append(j.JuvenileId).Append(j.SpeciesId).Append(B(j.HeightM)).Append(j.Alive).Append(j.PromotedTreeId ?? "-");
        foreach (var (id, sp) in r.Phase2.TreeSpecies.OrderBy(kv => kv.Key, StringComparer.Ordinal)) sb.Append(id).Append('=').Append(sp);
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(sb.ToString()))).ToLowerInvariant();
    }
}
