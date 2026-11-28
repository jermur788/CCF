using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.Saves;

namespace SitkaP1.Core.Tests;

internal static class JayWindstormsPart2Tests
{
    private static ForestMakerRecipe Recipe(int seed = 311) =>
        ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId) with
        {
            PresetId = null, Seed = seed, WidthM = 40, LengthM = 40, LaneCount = 2, StartAgeYears = 50, StemsPerHa = 900,
            JayWindstorms = new JayWindstormsOptions(true, true, OuterEdge.East, StormModelVersion.WindthrowV1),
        };

    private static MultiAreaFence Fence(MultiAreaSessionView view) => new(view.SessionId, view.Source, view.PlanStateRevision);
    private static MultiAreaFence Fence(MultiAreaContinuation session) => Fence(session.ReadView());

    internal static void Register()
    {
        T.Add("JW-P2-03: frozen stream literals join the live prefix-free registry", () =>
        {
            var expected = new[] { "STORM-OCCURS-v1", "STORM-SEVERITY-v1", "STORM-DIRECTION-v1",
                "WINDTHROW-v1-", "JAY-DIVERT-v1-", "JAY-ACORN-v1-" };
            T.True(expected.SequenceEqual(RngSalts.Families.TakeLast(expected.Length)), "fixed registry order and bytes");
            T.True(expected.SequenceEqual(NaturalProcessStreams.All), "live and standalone stream names match");
        });

        T.Add("JW-P2-01/04: default presets and explicit OFF use no natural-process draws", () =>
        {
            var draws = new List<string>();
            NaturalProcessRandom.DrawLog = draws;
            try
            {
                var off = Recipe() with { JayWindstorms = JayWindstormsOptions.Off };
                var (_, session) = ForestMakerGenerator.CreateSession(off);
                session.Advance(Fence(session), false);
                T.Eq(0, draws.Count, "zero extra annual draws");
                T.True(session.ReadCompositeUiSnapshot().Readout.JayWindstorms is null, "feature block absent");
            }
            finally { NaturalProcessRandom.DrawLog = null; }
        });

        T.Add("JW-P2-01: single annual storm observes committed management, removes victims and resolves skipped years once", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(Recipe(), MultiAreaModelSelection.Phase2WithEconomy);
            var area = session.ReadView().Areas[0];
            string felled = area.Trees.First().TreeId;
            session.AddPending(Fence(session), area.AreaId, felled, "Before the windstorm");
            var plan = session.Approve(Fence(session)).View.Approved!;
            session.Execute(Fence(session), plan.PlanId, plan.ExecutionKey);
            var draws = new List<string>();
            NaturalProcessRandom.DrawLog = draws;
            try
            {
                var result = session.AdvanceYears(Fence(session), 4);
                T.Eq(4, result.DestinationYear, "skip ends at year four");
                T.Eq(4, draws.Count(key => key == NaturalProcessStreams.StormOccurs), "one shared draw per year, not per lane");
                T.Eq(2, draws.Count(key => key == NaturalProcessStreams.StormDirection), "two fired years");
                T.True(!draws.Contains(NaturalProcessStreams.WindthrowTreePrefix + felled), "previously harvested tree is excluded");
                var data = session.ReadCompositeUiSnapshot();
                var natural = data.Readout.JayWindstorms!;
                T.Eq(4, natural.LatestStorm!.Year, "latest event year");
                var fallen = data.Readout.Areas.SelectMany(a => a.Canopy.FallenDeadwood).Where(wood => wood.Cause == "windthrow").ToArray();
                T.True(fallen.Length > 0 && fallen.Select(wood => wood.TreeId).Distinct().Count() == fallen.Length, "one record per victim");
                T.True(fallen.All(wood => data.View.Areas.SelectMany(a => a.Trees).Single(t => t.TreeId == wood.TreeId)
                    .Death is { Cause: "windthrow", Mechanism: "uprooted" }), "every log has a windthrow death");
                T.True(session.ReadHistoryYear(0).AnnualOutcomeNextYear!.NaturalProcesses!.Storm is { Year: 1 },
                    "one historical group for the first woodland event");
            }
            finally { NaturalProcessRandom.DrawLog = null; }
        });

        T.Add("JW-P2-01: local deliveries and exports both debit existing mature-oak seed rain", () =>
        {
            var recipe = Recipe() with { WidthM = 80, LengthM = 80, JayWindstorms = new(true) };
            var (_, session) = ForestMakerGenerator.CreateSession(recipe);
            var view = session.ReadStage5View();
            var ground = new MultiAreaStage5State(view.Options, view.MastSeed, view.Areas,
                view.PendingClears, view.ApprovedClears, view.ClearLog, view.Accounts, view.Blocks);
            var trees = Enumerable.Range(1, 7)
                .Select(i => new AnnualTree("o" + i, 40f, 40f, 60, 30f, 18f, 4f))
                .Append(new AnnualTree("immature", 40f, 40f, 40, 30f, 18f, 4f)).ToArray();
            var mast = Phase2Mast.FromRoll(Phase2Species.Oak, 0);
            int seed = 1;
            JaySeedRainResult result;
            do { result = JaySeedRain.Disperse(ground, trees, mast, recipe, 1, seed++); }
            while (result.Account.OnMapExported is 0 or 6 && seed < 100);
            T.Eq(6, result.Account.OnMapDiverted, "0.64 ha cap and one ordinary mature tree remains");
            T.Eq(1, result.OrdinarySources.Count, "six sources debited");
            T.True(result.Account.OnMapDelivered > 0 && result.Account.OnMapExported > 0, "both diverging fates tested");
            var all = Phase2SeedRain.Sources(trees, Phase2Species.Oak, mast.Multiplier);
            double Total(IReadOnlyList<Stage5SeedSource> sources) => ground.Areas.SelectMany(a => a.Cells)
                .Sum(cell => (double)Phase2SeedRain.SeedRainAt(Phase2Species.Oak, cell.CentreXM, cell.CentreZM, sources));
            T.True(Total(result.OrdinarySources) + result.DeliveredSeed.Values.Sum() <= Total(all), "on-map total cannot increase");
            T.Eq(result.Account.OnMapDelivered, (int)result.DeliveredSeed.Values.Sum(), "only delivered local candidate packets enter their destination cells");
            var nearby = recipe with { JayWindstorms = new(true, true, OuterEdge.East) };
            var combined = JaySeedRain.Disperse(ground, trees, mast, nearby, 1, seed - 1);
            T.Eq(4, combined.Account.NearbyDelivered + combined.Account.NearbyExported, "0.64 ha external cap is separate");
            T.Eq(result.Account.OnMapDiverted, combined.Account.OnMapDiverted, "external option does not alter the local debit");
        });

        T.Add("JW-P2-02: approved Sell and Keep share one floor, settle once and cannot be queued twice", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(Recipe(), MultiAreaModelSelection.Phase2WithEconomy);
            session.Advance(Fence(session), false);
            var frame = session.ReadCompositeUiSnapshot();
            var targets = frame.Readout.Areas.SelectMany(area => area.Canopy.FallenDeadwood).Where(wood => wood.Cause == "windthrow").Take(2).ToArray();
            T.Eq(2, targets.Length, "fixture has at least two fallen stems");
            var before = session.ReadHistoryYear(0);
            var currentBefore = before.LaterObservedComparison;
            session.SetSalvage(Fence(session), targets[0].DeadwoodId, SalvageChoice.SellAndExtract);
            session.SetSalvage(Fence(session), targets[1].DeadwoodId, SalvageChoice.KeepForUse);
            T.Refuses("WorkPlanNotApproved", () => session.Execute(Fence(session), "fake-plan", "fake-key"));
            T.Eq(frame.Readout.JayWindstorms!.FallenWindthrowStems,
                session.ReadCompositeUiSnapshot().Readout.JayWindstorms!.FallenWindthrowStems, "draft cannot extract");
            var approved = session.Approve(Fence(session)).View;
            var plan = approved.Approved!;
            T.Eq(2, plan.SalvageOrders.Count, "authoritative plan covers both exact IDs");
            T.Refuses("WorkPlanAlreadyApproved", () => session.SetSalvage(Fence(session), targets[0].DeadwoodId, SalvageChoice.KeepForUse));
            var receipt = session.Execute(Fence(approved), plan.PlanId, plan.ExecutionKey).Execution!;
            var job = receipt.Settlement!.HarvestJob!;
            T.Eq(250_000L, job.TotalHarvestContractorCostCents, "one grouped contractor minimum");
            var kept = job.StemDispositions.Single(line => line.TreeId == targets[1].TreeId);
            T.Eq(0L, kept.CreditedTimberRevenueCents, "Keep yields no revenue");
            T.True(kept.RetainedTimberCm3 > 0L, "Keep yields physical timber");
            T.True(receipt.Settlement.TimberSaleRevenueCents > 0L, "Sell has its existing graded revenue");
            T.True(session.Execute(Fence(approved), plan.PlanId, plan.ExecutionKey).Execution!.Replayed, "retry only returns receipt");
            T.Refuses("DeadwoodAlreadyExtracted", () => session.SetSalvage(Fence(session), targets[0].DeadwoodId, SalvageChoice.SellAndExtract));
            T.Eq(2, session.ReadCompositeUiSnapshot().Readout.JayWindstorms!.ExtractedStems, "extracted once");
            var after = session.ReadHistoryYear(0);
            var currentAfter = after.LaterObservedComparison;
            T.Eq(currentBefore.TotalCurrentDeadwoodCount - targets.Length, currentAfter.TotalCurrentDeadwoodCount,
                "extracted logs drop out of current deadwood count");
            double extractedVolume = targets.Sum(wood => (double)wood.EstimatedVolumeM3);
            double volumeDrop = currentBefore.TotalCurrentDeadwoodVolumeM3!.Value - currentAfter.TotalCurrentDeadwoodVolumeM3!.Value;
            T.True(Math.Abs(volumeDrop - extractedVolume) < 0.000001, "current volume drops by the volume of the extracted stems");
            var stormBefore = before.AnnualOutcomeNextYear!.NaturalProcesses!.Storm!;
            var stormAfter = after.AnnualOutcomeNextYear!.NaturalProcesses!.Storm!;
            T.Eq(stormBefore.FallenStems, stormAfter.FallenStems, "historical storm still counts the extracted victims");
            T.Eq(new HistorySalvageSummary(1, 1), session.ReadHistoryYear(1).WindthrowSalvage!, "grouped history shows Sell and Keep");
            T.Eq(2, session.ReadHistoryIndex().Items.Single(item => item.Year == 1).ExecutedActionCounts.Salvage, "salvage-only work counts in the index");
            var saved = session.CaptureSaveBytes(Fence(session), "Storm and salvage", 1);
            var (loaded, _, _) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(saved.Bytes));
            T.Eq(2, loaded.ReadCompositeUiSnapshot().Readout.JayWindstorms!.ExtractedStems, "extraction guard survives save/load");
            T.Refuses("DeadwoodAlreadyExtracted", () => loaded.SetSalvage(Fence(loaded), targets[0].DeadwoodId, SalvageChoice.SellAndExtract));
        });

        T.Add("JW-P2-02: Fell for use and Sell salvage share one contractor minimum", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(Recipe(), MultiAreaModelSelection.Phase2WithEconomy);
            session.Advance(Fence(session), false);
            var frame = session.ReadCompositeUiSnapshot();
            var salvage = frame.Readout.Areas.SelectMany(area => area.Canopy.FallenDeadwood).First(wood => wood.Cause == "windthrow");
            var area = frame.View.Areas[0];
            string fellId = area.Trees.First(tree => tree.IsLiving).TreeId;
            session.AddPending(Fence(session), area.AreaId, fellId, "Retain the felled timber");
            session.SetFellingDisposition(Fence(session), area.AreaId, fellId, FellingDisposition.KeepForUse);
            session.SetSalvage(Fence(session), salvage.DeadwoodId, SalvageChoice.SellAndExtract);

            var approved = session.Approve(Fence(session)).View;
            var plan = approved.Approved!;
            var settlement = session.Execute(Fence(approved), plan.PlanId, plan.ExecutionKey).Execution!.Settlement!;
            var job = settlement.HarvestJob!;
            T.Eq(250_000L, settlement.TotalExternalCostCents, "one contractor charge for both orders");
            T.Eq(250_000L, job.TotalHarvestContractorCostCents, "the shared harvest job meets the minimum");
            T.True(job.MinimumJobAdjustmentCents > 0, "the contractor floor is applied");
            T.Eq(2, job.StemDispositions.Count, "one disposition line per stem");
            var kept = job.StemDispositions.Single(line => line.TreeId == fellId);
            var sold = job.StemDispositions.Single(line => line.TreeId == salvage.TreeId);
            T.Eq(FellingDisposition.KeepForUse, kept.Disposition, "Fell is kept");
            T.Eq(FellingDisposition.SellAndExtract, sold.Disposition, "salvage is sold");
            T.Eq(0L, kept.CreditedTimberRevenueCents, "Fell earns no sale revenue");
            T.Eq(0L, sold.RetainedTimberCm3, "sold salvage earns no retained timber");
            T.True(kept.RetainedTimberCm3 > 0 && sold.CreditedTimberRevenueCents > 0, "each order yields its own credit");
            T.Eq(kept.RetainedTimberCm3, job.RetainedTimber.RetainedTimberCm3, "all retained volume comes from Fell");
            T.Eq(sold.CreditedTimberRevenueCents, settlement.TimberSaleRevenueCents, "all revenue comes from salvage");
        });
    }
}
