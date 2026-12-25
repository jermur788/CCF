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
    }
}
