using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.Saves;
using static SitkaP1.Phase1Save.Tests.ScenarioTwoHillsideSaveTests;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Saves of the hillside Scenario 2 whose blocks come from different moments, re-signed with a correct checksum. Each must be
/// refused, and no save the engine itself writes may be.
/// </summary>
internal static class ScenarioTwoHillsideMixedSaveTests
{
    private const string Pine = ScotsPineLive.SpeciesId;

    private static string BlockText(byte[] save, string key)
    {
        var block = SaveV3Codec.Decode(save).Envelope.Blocks[key];
        return "\"" + key + "\":{\"blockVersion\":" + block.BlockVersion + ",\"data\":" + block.CanonicalDataJson + "}";
    }

    // The save with one whole block taken from another save, and the checksum worked out again.
    private static byte[] Swap(byte[] save, string key, byte[] from) => Edit(save, BlockText(save, key), BlockText(from, key));

    // Every block removed here has another block after it, so its comma goes with it.
    private static byte[] Remove(byte[] save, string key) => Edit(save, BlockText(save, key) + ",", "");

    private static byte[] Edit(byte[] save, string old, string next)
    {
        string json = Encoding.UTF8.GetString(save);
        T.True(old != next && json.Contains(old, StringComparison.Ordinal), "the edit changes the save");
        return Reseal(json.Replace(old, next, StringComparison.Ordinal));
    }

    private static void Refused(byte[] save, string because) => T.RefusesRule(because, () => Load(save));
    private static void Missing(byte[] save) => T.Refuses("SaveRequiredBlockMissing", () => Load(save));

    private static void CutRack(MultiAreaContinuation c, int centreXM)
    {
        c.QueueExtractionRack(Fence(c), centreXM);
        Execute(c);
    }

    // Two player racks in year 0 and ten years: the review's own steps. Shared, because each year is slow.
    private static readonly Lazy<(byte[] Start, byte[] OneRack, byte[] Year9, byte[] Year10)> TwoRacks = new(() =>
    {
        var c = WorkingMixedForestHillsidePreset.CreateSession().Session;
        var start = Save(c);
        CutRack(c, 6);
        var one = Save(c);
        CutRack(c, 54);
        Years(c, 9);
        var nine = Save(c);
        Years(c, 1);
        return (start, one, nine, Save(c));
    });

    internal static void Register()
    {
        T.Add("S2-HILL-M1 refuse: money from another moment or another woodland", () =>
        {
            var (start, oneRack, year9, year10) = TwoRacks.Value;
            var intact = Load(year10);
            T.Eq(2, intact.ReadEconomyView().Settlements.Count, "the intact save keeps both payments");
            T.Eq(2, intact.ReadEconomyView().ExecutedHarvestPlansCount, "and both harvests");
            const string key = SaveV3Format.EconomyBlockKey;
            var version1 = Save(WorkingMixedForestPreset.CreateSession().Session);
            Refused(Swap(year10, key, start), "money");
            Refused(Swap(year10, key, version1), "money");
            Refused(Swap(year10, key, year9), "money");
            Refused(Swap(oneRack, key, start), "money");
            Refused(Swap(start, key, oneRack), "money");
            Missing(Remove(year10, key));
        });

        T.Add("S2-HILL-M2 refuse: an older or missing Scots pine block", () =>
        {
            var (start, _, year9, year10) = TwoRacks.Value;
            const string key = SaveV3Format.ScotsPineBlockKey;
            Refused(Swap(year10, key, start), "Scots pine");
            Refused(Swap(year10, key, year9), "Scots pine");
            Missing(Remove(year10, key));
            Missing(Remove(start, key));
        });

        T.Add("S2-HILL-M3 refuse: an older jay and storm block", () =>
        {
            var (start, _, _, year10) = TwoRacks.Value;
            Refused(Swap(year10, SaveV3Format.JayWindstormsBlockKey, start), "jay");
        });

        T.Add("S2-HILL-M4: with its jay block removed, a storm-free save equals a real save of a woodland launched without jays", () =>
        {
            var (_, without) = ForestMakerGenerator.CreateSession(WorkingMixedForestHillsidePreset.Recipe,
                MultiAreaModelSelection.Phase2WithEconomy, deadwoodModel: DeadwoodModelVersion.SnagDecayV1);
            CutRack(without, 6);
            CutRack(without, 54);
            Years(without, 10);
            var removed = Load(Remove(TwoRacks.Value.Year10, SaveV3Format.JayWindstormsBlockKey));
            Same(Text(without), Text(removed), "year 10");
        });

        T.Add("S2-HILL-M5 refuse: a removed jay block, once there are oak seedlings only jays could have planted", () =>
        {
            // With oak woodland nearby, jays bring acorns in year 8, when no oak in this wood is old enough to bear any.
            var c = ForestMakerGenerator.CreateSession(WorkingMixedForestHillsidePreset.Recipe with
            {
                JayWindstorms = WorkingMixedForestPreset.JayOptions with { NearbyOakWoodland = true },
            }, MultiAreaModelSelection.Phase2WithEconomy, deadwoodModel: DeadwoodModelVersion.SnagDecayV1).Session;
            Years(c, 8);
            Refused(Remove(Save(c), SaveV3Format.JayWindstormsBlockKey), "only jays could have planted");
        });

        T.Add("S2-HILL-M6 refuse: storm records from before a felling, a storm or a salvage, or none after a storm", () =>
        {
            const string key = SaveV3Format.JayWindstormsBlockKey;
            var (_, c) = WorkingMixedForestHillsidePreset.CreateSession(StormModelVersion.WindthrowV1);
            var start = Save(c);
            CutRack(c, 6);
            var cut = Save(c);
            Refused(Swap(cut, key, start), "opening for every tree felled this year");
            Years(c, 33);
            var storm = Save(c);
            T.RefusesAny(() => Load(Remove(storm, key)));
            T.RefusesAny(() => Load(Swap(storm, key, start)));
            T.RefusesAny(() => Load(Swap(storm, key, cut)));
            c.SetSalvage(Fence(c), ScenarioTwoHillsideIntactSaveTests.FallenByStorm(c)[0], SalvageChoice.SellAndExtract);
            Execute(c);
            T.RefusesAny(() => Load(Swap(Save(c), key, storm)));

            // Without the deadwood records, only the payment shows that the stem was taken out.
            c = ScenarioTwoHillsideIntactSaveTests.Launch(StormModelVersion.WindthrowV1, deadwood: false);
            Years(c, 33);
            storm = Save(c);
            c.SetSalvage(Fence(c), ScenarioTwoHillsideIntactSaveTests.FallenByStorm(c)[0], SalvageChoice.SellAndExtract);
            Execute(c);
            Refused(Swap(Save(c), key, storm), "every salvaged stem");
        });

        T.Add("S2-HILL-M7 refuse: Scots pine, birch, alder or deer browse records from another moment than the planting", () =>
        {
            var c = WorkingMixedForestHillsidePreset.CreateSession().Session;
            var start = Save(c);
            ScenarioTwoHillsideIntactSaveTests.Plant(c, ScenarioTwoHillsideIntactSaveTests.AllSpecies);
            Execute(c);
            var planted = Save(c);
            Refused(Swap(planted, SaveV3Format.ScotsPineBlockKey, start), "every planted tree");
            T.RefusesAny(() => Load(Swap(start, SaveV3Format.ScotsPineBlockKey, planted)));

            // Enough young trees that deer browse some of them every year.
            for (int i = 0; i < 4; i++) ScenarioTwoHillsideIntactSaveTests.Plant(c, ScenarioTwoHillsideIntactSaveTests.AllSpecies);
            Execute(c);
            Years(c, 1);
            var before = Save(c);
            Years(c, 1);
            var after = Save(c);
            Refused(Swap(after, SaveV3Format.StemFormDamageBlockKey, before), "deer browse history");
            Refused(Remove(after, SaveV3Format.StemFormDamageBlockKey), "deer browse history");

            // Natural Scots pine seedlings after a thinning.
            c = WorkingMixedForestHillsidePreset.CreateSession().Session;
            CutRack(c, 6);
            Stage(c);
            Execute(c);
            Years(c, 4);
            before = Save(c);
            Years(c, 1);
            after = Save(c);
            Refused(Swap(after, SaveV3Format.StemFormDamageBlockKey, before), "each natural recruit");
            Refused(Remove(after, SaveV3Format.StemFormDamageBlockKey), "each natural recruit");

            // Birch and alder only, so no other species' records can give the change away.
            c = WorkingMixedForestHillsidePreset.CreateSession().Session;
            ScenarioTwoHillsideIntactSaveTests.Plant(c, new[] { BirchAlderLive.BirchSpeciesId, BirchAlderLive.AlderSpeciesId });
            Execute(c);
            Refused(Remove(Save(c), SaveV3Format.BirchAlderBlockKey), "every planted tree");
            Years(c, 3);
            var older = Save(c);
            Years(c, 1);
            var later = Save(c);
            T.RefusesAny(() => Load(Swap(later, SaveV3Format.BirchAlderBlockKey, older)));
            Refused(Remove(later, SaveV3Format.BirchAlderBlockKey), "every planted tree");
        });

        T.Add("S2-HILL-M8 refuse: missing soil, older or missing standing deadwood, and pine deadwood without its pine", () =>
        {
            var (start, _, year9, year10) = TwoRacks.Value;
            Missing(Remove(year10, SaveV3Format.SiteMoistureBlockKey));
            T.RefusesAny(() => Load(Remove(year10, SaveV3Format.DeadwoodLifecycleBlockKey)));
            T.RefusesAny(() => Load(Swap(year10, SaveV3Format.DeadwoodLifecycleBlockKey, start)));
            T.RefusesAny(() => Load(Swap(year10, SaveV3Format.DeadwoodLifecycleBlockKey, year9)));

            // Without the deadwood records, only the species can give it away.
            var c = ScenarioTwoHillsideIntactSaveTests.Launch(StormModelVersion.StormFree, deadwood: false);
            start = Save(c);
            var species = c.ReadPhase2View().TreeSpecies;
            var (rack, pine) = c.ReadView().Areas.SelectMany(a => a.Trees.Select(t => (a.AreaId, t.TreeId)))
                .First(t => species.GetValueOrDefault(t.TreeId) == Pine);
            c.AddPending(Fence(c), rack, pine, "Thinning");
            c.SetFellingDisposition(Fence(c), rack, pine, FellingDisposition.LeaveAsDeadwood);
            Execute(c);
            Refused(Swap(Save(c), SaveV3Format.ScotsPineBlockKey, start), "dead stems");
        });

        T.Add("S2-HILL-M9: other woodlands still load exactly what they loaded before, even older money records", () =>
        {
            var c = WorkingMixedForestPreset.CreateSession().Session;
            var start = Save(c);
            CutRack(c, 20);
            Years(c, 1);
            var loaded = Load(Swap(Save(c), SaveV3Format.EconomyBlockKey, start));
            T.Eq(0, loaded.ReadEconomyView().Settlements.Count, "the known gap outside the hillside woodland, unchanged");
            T.Eq(1, loaded.ReadView().Events.Count, "its finished work is still there");
        });
    }
}
